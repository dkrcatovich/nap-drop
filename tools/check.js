// Headless tester: replays tap sequences with the real level code and reports what happens.
// (Like running a pytest file: same physics and rules as the game, minus the drawing.)
//
//   node tools/check.js            run every level's tests
//   node tools/check.js 2          run level 2's tests
//   node tools/check.js 2 cut-hippo,R3     try your own sequence on level 2 (prints Hazel's path)
//
// Sequence format: ids separated by commas happen one second apart; "a+b" = same instant;
// "id@2.35" happens at exactly 2.35 seconds (for timing puzzles); "piece=x/y/deg" places a
// build-mode piece and "go" lets Hazel go.
// Ids are the `id`s given to parts, strings and pins in levels.js. "wait" skips a second.
// A test expecting 'miss' passes on any miss (fell, bonk, stuck, wrong-way).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const Matter = require(path.join(root, 'vendor/matter.min.js'));

const ctx = { window: { Matter }, Math, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
for (const f of ['kit.js', 'levels.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const { NAP, NAP_LEVELS } = ctx.window;

// Build level `n` (1-based) with optional layout overrides, like game.js does.
function build(n, over = {}) {
  const level = NAP_LEVELS[n - 1];
  const engine = Matter.Engine.create();
  const P = Object.assign({}, level.layout, over);
  const k = NAP.makeKit(Matter, engine);
  const L = k.done(level.build(k, P) || {});
  const step = () => { NAP.grip(Matter, L, level.gripDeg); Matter.Engine.update(engine, 1000 / 60); };
  for (let i = 0; i < 120; i++) step();
  return { level, engine, L, step };
}

function run(n, seq, over = {}, trace = false) {
  const { engine, L, step } = build(n, over);
  const groups = seq ? seq.split(',') : [];
  // "id@2.5" happens at exactly 2.5 seconds, whatever its place in the list
  const timed = groups.flatMap((g) => g.split('+')).filter((id) => id.includes('@'))
    .map((tok) => { const [id, s] = tok.split('@'); return [id, Math.round(+s * 60)]; });
  const path = [];
  let outcome = null, t = 0;
  // "plank1=300/420/15" places a build-mode piece at x 300, y 420, turned 15 degrees
  const doIt = (id) => {
    if (id.includes('=')) { const [pid, v] = id.split('='); const [x, y, a] = v.split('/').map(Number); NAP.place(Matter, L, pid, x, y, a || 0); }
    else NAP.act(Matter, engine.world, L, id);
  };
  const end = Math.max(groups.length * 60, ...timed.map((x) => x[1])) + 900;
  for (; t < end; t++) {
    if (t % 60 === 0 && groups[t / 60]) for (const id of groups[t / 60].split('+')) if (id !== 'wait' && !id.includes('@')) doIt(id);
    for (const [id, at] of timed) if (at === t) doIt(id);
    step();
    if (trace && t % 15 === 0) path.push(`${L.hazel.position.x | 0},${L.hazel.position.y | 0}`);
    outcome = NAP.judge(Matter, L);
    if (outcome) break;
  }
  return { outcome, x: L.hazel.position.x | 0, y: L.hazel.position.y | 0, t, path: path.join(' ') };
}

module.exports = { run, build, NAP_LEVELS, NAP, Matter };

if (require.main === module) {
  const [lv, seq] = process.argv.slice(2);
  const over = process.env.O ? JSON.parse(process.env.O) : {};
  if (seq !== undefined) {
    console.log(run(+lv, seq, over, true));
    process.exit(0);
  }
  let bad = 0;
  const which = lv ? [+lv] : NAP_LEVELS.map((_, i) => i + 1);
  for (const n of which) {
    console.log(`Level ${n}: ${NAP_LEVELS[n - 1].name}`);
    for (const [s, want, note] of NAP_LEVELS[n - 1].tests) {
      const r = run(n, s, over);
      // 'miss' in a test accepts any way of missing (fell, bonk, stuck, wrong-way)
      const ok = want === 'miss' ? !!r.outcome && r.outcome !== 'bed' : r.outcome === want;
      if (!ok) bad++;
      console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${s.padEnd(28)} -> ${String(r.outcome).padEnd(10)} at ${r.x},${r.y}  (${note})`);
    }
  }
  process.exit(bad ? 1 : 0);
}
