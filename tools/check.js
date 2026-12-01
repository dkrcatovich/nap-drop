// Headless tester: replays tap sequences with the real level code and reports what happens.
// Run from the repo folder:   node tools/check.js
// (Like running a pytest file: it uses the same physics + rules as the game, minus drawing.)
// Ball names: L or R pyramid, then its index. 0-4 bottom row, 5-8 next, 9-11, 12-13, 14 top.
// "R13+R12" means both knocked out in the same instant (a very fast double tap).
const Matter = require('../vendor/matter.min.js'); const fs = require('fs'); const vm = require('vm');
const ctx = { window: {}, Math }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../levels.js', 'utf8'), ctx);
function run(knock, verbose, over) {
  const engine = Matter.Engine.create(); engine.positionIterations = 10; engine.velocityIterations = 8;
  const L = ctx.window.NAP_LEVELS[0].build(Matter, engine.world, over);
  const LV = ctx.window.NAP_LEVELS[0]; const step = (n) => { for (let i = 0; i < n; i++) { ctx.window.NAP_GRIP(Matter, L, LV.gripDeg); Matter.Engine.update(engine, 1000 / 60); } };
  step(120);
  const settle = { x: L.hazel.position.x|0, y: L.hazel.position.y|0, beamA: (L.beam.angle*57.3).toFixed(1) };
  const orig = { L: L.balls.filter(b => b.plugin.pyramid === 'L'), R: L.balls.filter(b => b.plugin.pyramid === 'R') };
  for (const group of knock) {   // "R14+R13" = knocked out at the same moment
    for (const k of group.split('+')) Matter.Composite.remove(engine.world, orig[k[0]][+k.slice(1)]);
    step(60);
  }
  let outcome = 'waiting', t = 0;
  let path=[]; for (; t < 600; t++) {
    step(1);
    const h = L.hazel; if(t%15==0) path.push((h.position.x|0)+':'+(h.position.y|0));
    const r = ctx.window.NAP_JUDGE(Matter, L);
    if (r) { outcome = r === 'bed' ? 'BED' : r === 'stuck' ? 'STUCK' : 'F-' + r; break; }
  }
  return { knock: knock.join(','), settle, outcome, beamA: (L.beam.angle*57.3).toFixed(1), hx: L.hazel.position.x|0, hy: L.hazel.position.y|0, hA: (L.hazel.angle*57.3).toFixed(0), path: verbose?path.join(' '):undefined };
}
module.exports = run;
if (require.main === module) {
  const cases = [
    ['R14', 'waiting', 'one row off the right: too gentle, Hazel stays put'],
    ['R14,R13,R12', 'BED', 'two rows off the right: just right'],
    ['R0,R1', 'BED', 'two bottom balls (the 2-tap solution)'],
    ['R14,R13+R12+R11+R10+R9', 'F-bonk', 'three rows at once: too steep, crashes into the tote'],
    ['L14,L13,L12', 'F-wrong-way', 'tilted left: slides off the wrong end'],
  ];
  let bad = 0;
  for (const [taps, want, note] of cases) {
    const r = run(taps.split(','), false, {});
    const ok = r.outcome === want || (want === 'waiting' && r.outcome === 'waiting');
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${taps.padEnd(26)} -> ${r.outcome.padEnd(12)} (${note})`);
  }
  process.exit(bad ? 1 : 0);
}
