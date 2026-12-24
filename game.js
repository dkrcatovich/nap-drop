// Hazel's Nap Drop: main game loop, drawing and input.
//
// Python analogy: this file is like a pygame main.py. There is a `tick()` that advances the
// physics (Matter.js does the real work, like pymunk would), a `draw()` that paints a frame,
// and event handlers for taps and swipes. The browser calls `frame()` ~60 times a second.
// The levels themselves live in levels.js; the parts and rules in kit.js.
(() => {
  'use strict';
  const M = window.Matter;
  const NAP = window.NAP;
  const LEVELS = window.NAP_LEVELS;
  const W = 800, H = 600;                 // the play area, in "world" units
  const { FLOOR_Y, BALL_R } = NAP;
  const STEP_MS = 1000 / 60;              // fixed physics step, so every run behaves the same

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // Hazel's look, same as Hazel Dash (dog-sprite.js comes from that repo).
  const SPRITE = window.paintDog({
    colors: { harness: '#ff3e9b', harnessDark: '#cf1f77', harnessLight: '#ff7bbb' },
  });
  const DOG_SCALE = 1.25;                 // sprite units -> world units
  const DOG_OFFSET = { x: 4, y: 6 };      // where the physics box sits inside the drawing

  // ---------- screen sizing ----------
  // We draw in 800x600 world units and scale to fit the window.
  const view = { s: 1, ox: 0, oy: 0, dpr: 1, cw: 0, ch: 0 };
  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 3);
    view.cw = window.innerWidth; view.ch = window.innerHeight;
    canvas.width = Math.round(view.cw * view.dpr);
    canvas.height = Math.round(view.ch * view.dpr);
    view.s = Math.min(view.cw / W, view.ch / H);
    view.ox = (view.cw - W * view.s) / 2;
    view.oy = (view.ch - H * view.s) / 2;
  }
  window.addEventListener('resize', resize);
  resize();
  const toWorld = (cx, cy) => ({ x: (cx - view.ox) / view.s, y: (cy - view.oy) / view.s });

  // ---------- saved progress ----------
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('napdrop.' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('napdrop.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const bestStars = (i) => store.get('best' + i) || 0;

  // ---------- game state ----------
  let G = null;          // everything about the current attempt (like a Python dataclass instance)
  let menuOpen = false;  // the level picker

  // keep: on a retry of a build level, the boards stay where the player put them
  function startLevel(index, keep = false) {
    const kept = keep && G && G.index === index && G.L.pieces
      ? G.L.pieces.map((b) => [b.plugin.id, b.position.x, b.position.y, b.angle * 180 / Math.PI, b.plugin.placed]) : [];
    const level = LEVELS[index];
    const engine = M.Engine.create();
    const k = NAP.makeKit(M, engine);
    const L = k.done(level.build(k, Object.assign({}, level.layout)) || {});
    for (const b of L.parts) b.plugin.seam = Math.random() * Math.PI * 2;  // tennis ball seams, for looks
    G = {
      index, level, engine, L,
      taps: 0, phase: 'play', phaseT: 0, missReason: null,
      flying: [], puffs: [], snips: [], t: 0, acc: 0, stars: 0,
    };
    store.set('last', index);
    menuOpen = false;
    for (let i = 0; i < 120; i++) physicsStep();   // let everything settle before the player sees it
    for (const [id, x, y, a, placed] of kept) if (placed) NAP.place(M, G.L, id, x, y, a);
    countBoards();
  }
  // In a build level, the tap count is the number of boards placed.
  function countBoards() { if (G.L.pieces) G.taps = G.L.pieces.filter((b) => b.plugin.placed).length; }
  const retry = () => startLevel(G.index, true);

  function physicsStep() {
    NAP.grip(M, G.L, G.level.gripDeg);
    M.Engine.update(G.engine, STEP_MS);
  }

  // One fixed-size tick of game rules (60 per second).
  function tick() {
    G.t++;
    G.phaseT++;
    if (G.phase !== 'won') physicsStep();
    if (G.phase === 'play') {
      // The rules live in kit.js (NAP.judge) so the headless tester uses the exact same ones.
      const result = NAP.judge(M, G.L);
      if (result === 'bed') win();
      else if (result) { G.missReason = result; setPhase('missed'); }
    }
    for (const f of G.flying) {
      f.x += f.vx; f.y += f.vy; f.vy += 0.5; f.scale += 0.025; f.life--; f.angle += f.spin;
      if (f.y > FLOOR_Y + 10 * f.scale && f.vy > 0 && !f.bounced) { f.vy *= -0.45; f.bounced = true; }
    }
    G.flying = G.flying.filter((f) => f.life > 0);
    for (const p of G.puffs) { p.r += 0.6; p.life--; }
    G.puffs = G.puffs.filter((p) => p.life > 0);
    for (const s of G.snips) s.life--;
    G.snips = G.snips.filter((s) => s.life > 0);
  }

  function setPhase(p) { G.phase = p; G.phaseT = 0; }

  function win() {
    setPhase('won');
    const par = G.level.par;
    G.stars = G.taps <= par ? 3 : G.taps <= par + 2 ? 2 : 1;
    if (G.stars > bestStars(G.index)) { store.set('best' + G.index, G.stars); if (window.onNapProgress) window.onNapProgress(); }   // (copied to the cloud if signed in)
    // Curl up level, resting on the pillow. (If she landed on her side or rear, her body box
    // was standing taller, so just straightening it would leave her floating above the bed.)
    M.Body.setAngle(G.L.hazel, 0);
    M.Body.setPosition(G.L.hazel, { x: G.L.hazel.position.x, y: G.L.bed.top - 19 });
  }

  // ---------- actions ----------
  function knock(b) {
    NAP.removePart(M, G.engine.world, G.L, b);
    G.flying.push({
      kind: b.plugin.kind, plugin: b.plugin, x: b.position.x, y: b.position.y, angle: b.angle,
      vx: (b.position.x > W / 2 ? 1 : -1) * (2 + Math.random() * 1.5), vy: -7, scale: 1, life: 70,
      spin: (Math.random() - 0.5) * 0.1,
    });
    G.puffs.push({ x: b.position.x, y: b.position.y, r: 20, life: 14 });
    G.taps++;
  }
  function cut(s, at) {
    const a = M.Constraint.pointAWorld(s.c), b = M.Constraint.pointBWorld(s.c);
    NAP.cutString(M, G.engine.world, G.L, s);
    G.snips.push({ a, b, at, life: 24 });
    G.taps++;
  }
  function pull(p) {
    const q = M.Constraint.pointAWorld(p.c);
    NAP.pullPin(M, G.engine.world, G.L, p);
    G.flying.push({ kind: 'pin-out', x: q.x, y: q.y, angle: 0, vx: 2, vy: -6, scale: 1, life: 50, spin: 0.2 });
    G.taps++;
  }

  // Distance from point p to the segment a-b, and whether segments p1-p2 and a-b cross.
  function distToSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function crosses(p1, p2, a, b) {
    const d = (u, v, w) => (w.x - u.x) * (v.y - u.y) - (w.y - u.y) * (v.x - u.x);
    return d(a, b, p1) * d(a, b, p2) < 0 && d(p1, p2, a) * d(p1, p2, b) < 0;
  }
  const ends = (s) => [M.Constraint.pointAWorld(s.c), M.Constraint.pointBWorld(s.c)];

  // What a tap at point p would do, in priority order: tappable part, pin, string.
  function tapAt(p) {
    for (const b of [...G.L.parts].reverse()) {
      if (!b.plugin.tap) continue;
      const inside = b.circleRadius ? Math.hypot(b.position.x - p.x, b.position.y - p.y) < b.circleRadius + 8
        : M.Vertices.contains(b.vertices, p) || M.Query.point([b], p).length > 0 ||
          Math.hypot(b.position.x - p.x, b.position.y - p.y) < 14;
      if (inside && b.plugin.onTap) { if (NAP.act(M, G.engine.world, G.L, b.plugin.id) !== false) { if (!G.L.pieces) G.taps++; G.puffs.push({ x: b.position.x, y: b.position.y, r: 18, life: 12 }); } return true; }
      if (inside && b.plugin.magnet && !G.L.held) { NAP.toggleMagnet(G.L, b); if (!G.L.pieces) G.taps++; G.puffs.push({ x: b.position.x, y: b.position.y, r: 18, life: 12 }); return true; }
      if (inside) { knock(b); return true; }
    }
    for (const pin of G.L.pins) {
      const q = M.Constraint.pointAWorld(pin.c);
      if (pin.kind === 'pin' && Math.hypot(q.x - p.x, q.y - p.y) < 22) { pull(pin); return true; }
    }
    for (const s of G.L.strings) {
      if (!s.cut) continue;
      const [a, b] = ends(s);
      if (distToSeg(p, a, b) < 10) { cut(s, p); return true; }
    }
    return false;
  }

  // ---------- buttons ----------
  const hit = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const RESET_BTN = { x: W - 64, y: 14, w: 50, h: 50 };
  const MENU_BTN = { x: W - 124, y: 14, w: 50, h: 50 };
  const GO_BTN = { x: W / 2 - 50, y: 72, w: 100, h: 44, label: 'Go!' };
  function overlayButtons() {
    if (G.phase === 'won') {
      const hasNext = G.index < LEVELS.length - 1;
      return hasNext
        ? [{ x: W / 2 - 190, y: 270, w: 170, h: 56, label: 'Replay', go: retry, alt: true },
           { x: W / 2 + 20, y: 270, w: 170, h: 56, label: 'Next level', go: () => startLevel(G.index + 1) }]
        : [{ x: W / 2 - 110, y: 270, w: 220, h: 56, label: 'Play again', go: retry }];
    }
    return [{ x: W / 2 - 110, y: 270, w: 220, h: 56, label: 'Try again', go: retry }];
  }
  // Tiles for the level picker, in two sections: Training (small tiles) and Challenge.
  function menuTiles() {
    const tiles = [];
    const sections = [['Training', 132, 86], ['Challenge', 262, 96], ['Wheels', 368, 96]];
    for (const [group, y0, th] of sections) {
      const idx = LEVELS.map((lv, i) => i).filter((i) => (LEVELS[i].group || 'Training') === group);
      const gap = 10, tw = Math.min(210, (650 - gap * (idx.length - 1)) / idx.length);
      const x0 = W / 2 - (idx.length * tw + (idx.length - 1) * gap) / 2;
      idx.forEach((i, j) => tiles.push({ x: x0 + j * (tw + gap), y: y0, w: tw, h: th, i, group, small: tw < 150 }));
    }
    return tiles;
  }

  // ---------- input ----------
  // A tap acts on whatever is under the finger; dragging across a string cuts it.
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    if (menuOpen) {
      const tile = menuTiles().find((t) => hit(t, p));
      if (tile) startLevel(tile.i); else menuOpen = false;
      return;
    }
    if (hit(RESET_BTN, p)) { retry(); return; }
    if (hit(MENU_BTN, p)) { menuOpen = true; return; }
    if (G.phase !== 'play') {
      if (G.phaseT > 95) { const b = overlayButtons().find((r) => hit(r, p)); if (b) b.go(); }
      return;
    }
    if (G.L.held) {
      if (hit(GO_BTN, p)) { NAP.go(M, G.L); return; }
      const b = G.L.pieces ? pieceAt(p) : null;
      if (!b) {   // machine parts that work before Go (like a ratchet)
        const m = G.L.parts.find((q) => q.plugin.tapHeld && M.Query.point([q], p).length);
        if (m) tapAt(m.position);
        return;
      }
      if (b) drag = b.hand ? { rotate: b.piece } : { move: b.piece, dx: b.piece.position.x - p.x, dy: b.piece.position.y - p.y };
      return;
    }
    if (!tapAt(p)) drag = p;
  });
  // Build mode: which board (or its turning dot) is under point p?
  const handle = (b) => ({ x: b.position.x + Math.cos(b.angle) * (b.plugin.w / 2 + 14), y: b.position.y + Math.sin(b.angle) * (b.plugin.w / 2 + 14) });
  function pieceAt(p) {
    for (const b of [...G.L.pieces].reverse()) if (b.plugin.gear && Math.hypot(b.position.x - p.x, b.position.y - p.y) < b.plugin.gear + 4) return { piece: b };
    for (const b of [...G.L.pieces].reverse()) {
      if (b.plugin.gear) continue;
      const q = handle(b);
      if (Math.hypot(q.x - p.x, q.y - p.y) < 16) return { piece: b, hand: true };
    }
    for (const b of [...G.L.pieces].reverse()) {
      if (b.plugin.gear) continue;
      const c = Math.cos(b.angle), sn = Math.sin(b.angle), dx = p.x - b.position.x, dy = p.y - b.position.y;
      if (Math.abs(dx * c + dy * sn) < b.plugin.w / 2 + 6 && Math.abs(-dx * sn + dy * c) < 16) return { piece: b };
    }
    return null;
  }
  const deg = (b) => b.angle * 180 / Math.PI;
  function turnTo(b, a) {
    a = ((a + 90) % 180 + 180) % 180 - 90;                     // a board looks the same turned 180 degrees
    a = Math.max(-80, Math.min(80, Math.round(a / 5) * 5));     // snap to 5 degrees
    NAP.place(M, G.L, b.plugin.id, b.position.x, b.position.y, a);
    countBoards();
  }
  canvas.addEventListener('wheel', (e) => {
    if (!G.L.held || !G.L.pieces) return;
    const b = pieceAt(toWorld(e.clientX, e.clientY));
    if (b) { e.preventDefault(); turnTo(b.piece, deg(b.piece) + (e.deltaY > 0 ? 5 : -5)); }
  }, { passive: false });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || G.phase !== 'play') return;
    const p = toWorld(e.clientX, e.clientY);
    if (drag.move) {
      const x = Math.max(20, Math.min(W - 20, p.x + drag.dx)), y = Math.max(80, Math.min(FLOOR_Y - 8, p.y + drag.dy));
      NAP.place(M, G.L, drag.move.plugin.id, x, y, deg(drag.move)); countBoards(); return;
    }
    if (drag.rotate) {
      const b = drag.rotate;
      turnTo(b, Math.atan2(p.y - b.position.y, p.x - b.position.x) * 180 / Math.PI); return;
    }
    if (G.L.held) return;
    for (const s of [...G.L.strings]) {
      if (!s.cut) continue;
      const [a, b] = ends(s);
      if (crosses(drag, p, a, b)) cut(s, p);
    }
    drag = p;
  });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')) return;   // typing in the sign-in box
    // Space or R restarts the level right away (like the round arrow button)
    // (in a build level the boards stay put; the grid menu starts the level fresh)
    if (e.key === ' ' || e.key === 'r' || e.key === 'R') { e.preventDefault(); retry(); }
    if (e.key === 'Enter' && G.L.held) NAP.go(M, G.L);
    if (e.key === 'n' || e.key === 'N') startLevel((G.index + 1) % LEVELS.length);
  });

  // ---------- drawing helpers ----------
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  const PRIZE = window.makePrizeArt(ctx, (x, y, w, h, r) => roundRect(x, y, w, h, r));

  function drawRoom() {
    // The visible area can be wider/taller than 800x600, so paint past the edges.
    const left = -view.ox / view.s - 2, right = (view.cw - view.ox) / view.s + 2;
    const top = -view.oy / view.s - 2, bottom = (view.ch - view.oy) / view.s + 2;
    const wall = ctx.createLinearGradient(0, top, 0, FLOOR_Y);
    wall.addColorStop(0, '#f8eddc'); wall.addColorStop(1, '#f1dfc6');
    ctx.fillStyle = wall; ctx.fillRect(left, top, right - left, FLOOR_Y - top);

    const deco = G.L.decor || {};
    if (deco.window !== false) {
      ctx.save();
      ctx.translate(deco.windowX ?? 560, deco.windowY ?? 90);
      ctx.fillStyle = '#fffaf2'; roundRect(-12, -12, 214, 184, 10); ctx.fill();
      const sky = ctx.createLinearGradient(0, 0, 0, 160);
      sky.addColorStop(0, '#9fd3f5'); sky.addColorStop(1, '#d6eefb');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 190, 160);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, 190, 160); ctx.clip();   // keep the hill inside the glass
      ctx.fillStyle = '#a8d58a';
      ctx.beginPath(); ctx.ellipse(70, 165, 120, 45, 0, Math.PI, 0); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fffaf2'; ctx.fillRect(91, 0, 8, 160); ctx.fillRect(0, 76, 190, 8);
      ctx.restore();
    }
    if (deco.picture !== false) {
      ctx.save();
      ctx.translate(deco.pictureX ?? 250, deco.pictureY ?? 110);
      ctx.fillStyle = '#9b6a43'; roundRect(-6, -6, 112, 92, 6); ctx.fill();
      ctx.fillStyle = '#f2c7d7'; ctx.fillRect(4, 4, 92, 72);
      ctx.fillStyle = '#d6408a';
      ctx.beginPath(); ctx.ellipse(50, 48, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
      for (const [x, y] of [[33, 30], [44, 23], [57, 23], [68, 30]]) { ctx.beginPath(); ctx.ellipse(x, y, 5, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    ctx.fillStyle = '#fffaf2'; ctx.fillRect(left, FLOOR_Y - 14, right - left, 14);
    ctx.fillStyle = '#b07a4f'; ctx.fillRect(left, FLOOR_Y, right - left, bottom - FLOOR_Y);
    ctx.strokeStyle = '#8f5f3a'; ctx.lineWidth = 2;
    for (let row = 0, y = FLOOR_Y; y < bottom; row++, y += 26) {
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
      for (let x = Math.floor(left / 160) * 160 + (row % 2) * 80; x < right; x += 160) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 26); ctx.stroke();
      }
    }

    if (G.L.rodY !== undefined) {
      // curtain rod things hang from
      const y = G.L.rodY;
      ctx.fillStyle = '#8a6a4a'; roundRect(G.L.rodX0 ?? 60, y - 4, (G.L.rodX1 ?? 520) - (G.L.rodX0 ?? 60), 8, 4); ctx.fill();
      ctx.fillStyle = '#6e5238';
      for (const x of [G.L.rodX0 ?? 60, G.L.rodX1 ?? 520]) { ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function shadow(x, w, y = FLOOR_Y) {
    ctx.fillStyle = 'rgba(70,40,20,0.18)';
    ctx.beginPath(); ctx.ellipse(x, y + 3, w / 2, 5, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawTote() {
    const t = G.L.tote.bounds;
    const x = t.min.x, y = t.min.y, w = t.max.x - x, h = t.max.y - y;
    shadow(x + w / 2, w + 10, t.max.y);
    ctx.fillStyle = '#8b939c';
    ctx.beginPath(); ctx.moveTo(x + 2, y + 4); ctx.lineTo(x + w - 2, y + 4); ctx.lineTo(x + w - 7, y + h); ctx.lineTo(x + 7, y + h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#78808a'; ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) { const xx = x + (w / 6) * i; ctx.beginPath(); ctx.moveTo(xx, y + 12); ctx.lineTo(xx, y + h - 4); ctx.stroke(); }
    ctx.fillStyle = '#a9b0b8'; roundRect(x - 5, y - 2, w + 10, 10, 4); ctx.fill();
    ctx.fillStyle = '#5f666e'; roundRect(x + w / 2 - 16, y + 14, 32, 7, 3.5); ctx.fill();
    if (G.L.wheels) {
      // a bed cart: a dark base with three wheels that turn as it rolls
      const wb = G.L.wheels.bounds, r = (wb.max.y - wb.min.y) / 2 + 1, turn = G.L.wheels.position.x / r;
      ctx.fillStyle = '#6b5442'; roundRect(wb.min.x, wb.min.y - 2, wb.max.x - wb.min.x, 5, 2); ctx.fill();
      for (const f of [0.12, 0.5, 0.88]) {
        const cx = wb.min.x + (wb.max.x - wb.min.x) * f, cy = wb.max.y - r + 1;
        ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#bbb'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(cx + Math.cos(turn) * r * 0.6, cy + Math.sin(turn) * r * 0.6); ctx.lineTo(cx - Math.cos(turn) * r * 0.6, cy - Math.sin(turn) * r * 0.6); ctx.stroke();
      }
    }
  }

  function drawPillow() {
    const b = G.L.pillow.bounds;
    const x = b.min.x, y = b.min.y, w = b.max.x - x, h = b.max.y - y;
    const g = ctx.createLinearGradient(0, y - 8, 0, y + h);
    g.addColorStop(0, '#ffc2dc'); g.addColorStop(1, '#f28bb8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + h / 2);
    ctx.bezierCurveTo(x - 6, y - 4, x + w * 0.3, y - 10, x + w / 2, y - 6);
    ctx.bezierCurveTo(x + w * 0.7, y - 10, x + w + 6, y - 4, x + w - 6, y + h / 2);
    ctx.bezierCurveTo(x + w + 4, y + h + 6, x + w * 0.6, y + h + 4, x + w / 2, y + h + 2);
    ctx.bezierCurveTo(x + w * 0.4, y + h + 4, x - 4, y + h + 6, x + 6, y + h / 2);
    ctx.fill();
    ctx.strokeStyle = '#e06aa0'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(x + w * 0.32, y + 2, w * 0.18, 4, -0.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e46da5';
    for (const f of [0.25, 0.5, 0.75]) { ctx.beginPath(); ctx.arc(x + w * f, y + h * 0.55, 3, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawBall(seam) {
    const r = BALL_R;
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r);
    g.addColorStop(0, '#f2ff7a'); g.addColorStop(1, '#b9d22c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,140,20,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.rotate(seam || 0);
    ctx.strokeStyle = '#fbfbf0'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-r * 1.25, 0, r * 0.95, -0.75, 0.75); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 1.25, 0, r * 0.95, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
  }

  function drawWood(w, h, light = '#c8905a') {
    ctx.fillStyle = light; roundRect(-w / 2, -h / 2, w, h, Math.min(3, h / 3)); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-w / 2 + 2, -h / 2 + 1, w - 4, Math.min(3, h / 4));
    ctx.strokeStyle = 'rgba(110,70,35,0.45)'; ctx.lineWidth = 1;
    for (let i = 0; i < Math.floor(w / 90); i++) {
      const x0 = -w / 2 + 20 + i * 90, yy = ((i * 37) % 5) - 2;
      if (h > 8) { ctx.beginPath(); ctx.moveTo(x0, yy); ctx.quadraticCurveTo(x0 + 30, yy + 2, x0 + 60, yy); ctx.stroke(); }
    }
    ctx.strokeStyle = '#8f5f34'; ctx.lineWidth = 1.5; roundRect(-w / 2, -h / 2, w, h, Math.min(3, h / 3)); ctx.stroke();
  }

  const BOOK_COLORS = ['#3d6fb6', '#c9473d', '#3f8f5a', '#e0a83a', '#7a4fa0'];
  function drawBook(w, h, color) {
    ctx.fillStyle = color; roundRect(-w / 2, -h / 2, w, h, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    if (h > w) { ctx.fillRect(-w / 2 + 2, -h / 2 + 5, w - 4, 2.5); ctx.fillRect(-w / 2 + 2, h / 2 - 8, w - 4, 2.5); }
    else { ctx.fillRect(-w / 2 + 4, -h / 2 + 2, 2.5, h - 4); ctx.fillRect(w / 2 - 7, -h / 2 + 2, 2.5, h - 4); }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; roundRect(-w / 2, -h / 2, w, h, 2); ctx.stroke();
  }

  // Draw one part. `b` is a Matter body, or a stand-in { position, angle, plugin, ... } for
  // parts that were knocked out and are flying off screen.
  // A wheel: a pulley (grooved), a gear (with teeth) or a cart wheel. plugin.spin turns it.
  function drawWheel(b) {
    const P = b.plugin, r = P.r;
    ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(P.spin || 0);
    if (P.teeth) {
      const n = P.teeth, ri = r - 5;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 0.25) / n) * Math.PI * 2, a2 = ((i + 0.5) / n) * Math.PI * 2, a3 = ((i + 0.75) / n) * Math.PI * 2;
        ctx.lineTo(Math.cos(a0) * ri, Math.sin(a0) * ri); ctx.lineTo(Math.cos(a1) * (r + 1), Math.sin(a1) * (r + 1));
        ctx.lineTo(Math.cos(a2) * (r + 1), Math.sin(a2) * (r + 1)); ctx.lineTo(Math.cos(a3) * ri, Math.sin(a3) * ri);
      }
      ctx.closePath(); ctx.fillStyle = P.color || '#b8bec6'; ctx.fill(); ctx.strokeStyle = '#6f767e'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.arc(0, 0, ri * 0.62, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = P.color || '#8d959d'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5b6168'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#c3c9d0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#6f767e'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); ctx.stroke(); }
    ctx.fillStyle = '#4a4f55'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // A toothed rack (a post with teeth) pushed up by a gear, holding up the end of a ramp.
  function drawRack(R) {
    const x = R.x, top = R.top, w = R.w;
    ctx.fillStyle = '#9aa1a9'; ctx.fillRect(x - w / 2, top, w, FLOOR_Y - top);
    ctx.fillStyle = '#7d848c';
    const pitch = 2 * Math.PI * R.gear.plugin.r / R.gear.plugin.teeth;   // tooth spacing matches the gear's
    for (let y = FLOOR_Y - 4; y > top + 4; y -= pitch) { ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2 + 6, y - pitch / 4); ctx.lineTo(x + w / 2 + 6, y - pitch * 3 / 4); ctx.lineTo(x + w / 2, y - pitch); ctx.fill(); }
    ctx.fillStyle = '#6f767e'; roundRect(x - w / 2 - 3, top - 4, w + 6, 8, 3); ctx.fill();
    // the pawl: a little catch that lets the gear turn one way only
    const g = R.gear.position, r = R.gear.plugin.r;
    ctx.strokeStyle = '#5b6168'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(g.x + r + 16, g.y - r - 4); ctx.lineTo(g.x + r * 0.55, g.y - r * 0.75); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#4a4f55'; ctx.beginPath(); ctx.arc(g.x + r + 16, g.y - r - 4, 4, 0, Math.PI * 2); ctx.fill();
    // a bracket holding the gear
    ctx.fillStyle = '#b98352'; ctx.fillRect(g.x - 5, g.y, 10, FLOOR_Y - g.y);
  }

  function drawPart(b) {
    const P = b.plugin, kind = P.kind;
    if (kind === 'wheel' || kind === 'gear') { if (!P.top) drawWheel(b); return; }
    if (kind === 'gearpiece') {
      drawWheel(b);
      if (!P.placed) { ctx.strokeStyle = 'rgba(90,70,54,0.6)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.position.x, b.position.y, P.r + 5, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      return;
    }
    if (kind === 'paddlewheel') {   // hub and paddles, in painted wood
      for (const part of b.parts.slice(1)) {
        ctx.beginPath(); part.vertices.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y))); ctx.closePath();
        ctx.fillStyle = part.circleRadius ? '#7d5a3c' : '#5aa9d6'; ctx.fill(); ctx.strokeStyle = '#2f7aa8'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(47,122,168,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(b.position.x, b.position.y, P.r * 0.75, 0, Math.PI * 2); ctx.stroke();
      return;
    }
    if (kind === 'lift') {   // drawn straight from its outline, in wood
      for (const part of b.parts.length > 1 ? b.parts.slice(1) : [b]) {
        ctx.save(); ctx.translate(part.position.x, part.position.y); ctx.rotate(part.angle);
        const w = Math.hypot(part.vertices[1].x - part.vertices[0].x, part.vertices[1].y - part.vertices[0].y);
        const h = Math.hypot(part.vertices[2].x - part.vertices[1].x, part.vertices[2].y - part.vertices[1].y);
        drawWood(w, h, '#c8905a'); ctx.restore();
      }
      return;
    }
    if (kind === 'fulcrum' || ((kind === 'basket' || kind === 'bag' || kind === 'bucket') && b.parts)) {
      // shapes drawn straight from their outline
      const parts = b.parts && b.parts.length > 1 ? b.parts.slice(1) : [b];
      for (const part of parts) {
        ctx.beginPath();
        part.vertices.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)));
        ctx.closePath();
        ctx.fillStyle = { fulcrum: '#7d5a3c', basket: '#d9b47a', bag: '#c9a874', bucket: '#5aa9d6' }[kind]; ctx.fill();
        ctx.strokeStyle = { fulcrum: '#5e4129', basket: '#a9814a', bag: '#93733f', bucket: '#2f7aa8' }[kind]; ctx.lineWidth = 1.5; ctx.stroke();
      }
      if (kind === 'basket') {
        // wicker weave across the walls
        ctx.save();
        ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
        ctx.strokeStyle = 'rgba(140,100,50,0.6)'; ctx.lineWidth = 1;
        for (let y = -P.h / 2 + 6; y < P.h / 2; y += 7) {
          for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * (P.w / 2 - 8), y); ctx.lineTo(sx * P.w / 2, y + 3); ctx.stroke(); }
        }
        ctx.restore();
      }
      return;
    }
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    switch (kind) {
      case 'ball': drawBall(P.seam); break;
      case 'wrecker': {
        // a heavy bowling ball
        const g = ctx.createRadialGradient(-P.r * 0.35, -P.r * 0.4, P.r * 0.1, 0, 0, P.r);
        g.addColorStop(0, '#7a6cc9'); g.addColorStop(1, '#2e2463');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, P.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#16112f';
        for (const [hx, hy] of [[-6, -10], [6, -10], [0, 2]]) { ctx.beginPath(); ctx.arc(hx, hy, 3.5, 0, Math.PI * 2); ctx.fill(); }
        break;
      }
      case 'doorstop': {
        ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(-P.w / 2, P.h / 2); ctx.lineTo(P.w / 2, P.h / 2); ctx.lineTo(-P.w / 2, -P.h / 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#8e2a20'; ctx.lineWidth = 1.5; ctx.stroke();
        break;
      }
      case 'belt': {   // a conveyor belt: dark rubber with ridges that move as it runs
        ctx.fillStyle = '#3d4248'; roundRect(-P.w / 2, -P.h / 2, P.w, P.h, P.h / 2); ctx.fill();
        ctx.save(); ctx.beginPath(); roundRect(-P.w / 2 + 2, -P.h / 2 + 2, P.w - 4, P.h - 4, P.h / 2 - 2); ctx.clip();
        ctx.strokeStyle = '#6a727b'; ctx.lineWidth = 2;
        const off = ((P.offset || 0) % 14 + 14) % 14;
        for (let x = -P.w / 2 - 14 + off; x < P.w / 2 + 14; x += 14) { ctx.beginPath(); ctx.moveTo(x, -P.h / 2); ctx.lineTo(x - 4, P.h / 2); ctx.stroke(); }
        ctx.restore();
        break;
      }
      case 'button': {   // an arrow button; lit while the belt runs that way
        const lit = P.lit && P.lit();
        ctx.fillStyle = lit ? '#ff3e9b' : '#fff'; roundRect(-P.w / 2, -P.h / 2, P.w, P.h, 8); ctx.fill();
        ctx.strokeStyle = '#ff3e9b'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = lit ? '#fff' : '#ff3e9b';
        ctx.beginPath(); ctx.moveTo(P.dir * 10, 0); ctx.lineTo(-P.dir * 6, -9); ctx.lineTo(-P.dir * 6, 9); ctx.closePath(); ctx.fill();
        break;
      }
      case 'motor': {   // a little electric motor that turns the crank gear
        ctx.fillStyle = '#6f7a85'; roundRect(-P.w / 2, -P.h / 2, P.w, P.h, 8); ctx.fill();
        ctx.fillStyle = '#56606a'; for (let x = -P.w / 2 + 10; x < P.w / 2 - 6; x += 9) ctx.fillRect(x, -P.h / 2 + 8, 4, P.h - 16);
        ctx.fillStyle = (G.L.held || G.phase !== 'play') ? '#9aa1a9' : '#5ad06a'; ctx.beginPath(); ctx.arc(P.w / 2 - 10, -P.h / 2 + 10, 4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'mat': {   // a rubber brake mat
        ctx.fillStyle = '#3d4248'; roundRect(-P.w / 2, -P.h / 2, P.w, P.h, 2); ctx.fill();
        ctx.strokeStyle = '#5c636b'; ctx.lineWidth = 1;
        for (let x = -P.w / 2 + 5; x < P.w / 2; x += 6) { ctx.beginPath(); ctx.moveTo(x, -P.h / 2); ctx.lineTo(x, P.h / 2); ctx.stroke(); }
        if (!P.placed) { ctx.strokeStyle = 'rgba(90,70,54,0.6)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5; ctx.strokeRect(-P.w / 2 - 3, -P.h / 2 - 3, P.w + 6, P.h + 6); ctx.setLineDash([]); }
        break;
      }
      case 'piece': {
        drawWood(P.w, P.h, '#e0a868');
        if (!P.placed) { ctx.strokeStyle = 'rgba(90,70,54,0.6)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5; ctx.strokeRect(-P.w / 2 - 3, -P.h / 2 - 3, P.w + 6, P.h + 6); ctx.setLineDash([]); }
        if (G.L.held) {
          // the turning dot at the right end
          ctx.strokeStyle = '#ff3e9b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(P.w / 2, 0); ctx.lineTo(P.w / 2 + 8, 0); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(P.w / 2 + 14, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(P.w / 2 + 14, 0, 3.5, -0.5, 2.6); ctx.stroke();
        }
        break;
      }
      case 'magnet': {
        const on = P.magnet.on, w = P.w, h = P.h;
        if (on && P.magnet.round) {   // how far it reaches, all round
          ctx.strokeStyle = 'rgba(80,140,255,0.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 7]);
          ctx.beginPath(); ctx.arc(0, 0, P.magnet.range, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        } else if (on) {   // how far it reaches, along the rail
          ctx.strokeStyle = 'rgba(80,140,255,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.moveTo(-P.magnet.range, 40); ctx.lineTo(P.magnet.range, 40); ctx.stroke(); ctx.setLineDash([]);
          for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * P.magnet.range, 32); ctx.lineTo(sx * P.magnet.range, 48); ctx.stroke(); }
        }
        if (on) {   // field lines
          ctx.strokeStyle = 'rgba(80,140,255,0.35)'; ctx.lineWidth = 2;
          for (let i = 1; i <= 3; i++) { const r = 10 + i * 12 + (G.t % 30) / 3; ctx.beginPath(); ctx.arc(0, h / 2, r, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
        }
        ctx.fillStyle = on ? '#e0453a' : '#9a6b66'; roundRect(-w / 2, -h / 2, w, h, 6); ctx.fill();
        ctx.fillStyle = '#d8dde3'; ctx.fillRect(-w / 2, h / 2 - 9, w / 2 - 4, 9); ctx.fillRect(4, h / 2 - 9, w / 2 - 4, 9);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.save(); ctx.translate(0, -3); ctx.rotate(-b.angle); ctx.fillText(on ? 'ON' : 'OFF', 0, 0); ctx.restore();
        break;
      }
      case 'can': {   // a can of dog food
        if (P.lying) {   // on its side, seen end-on: the lid, with a pull tab that turns as it rolls
          const r = P.r;
          ctx.fillStyle = '#e7a23b'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#c3c9d0'; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#9aa1a9'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r - 6, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#8d949c'; ctx.beginPath(); ctx.ellipse(0, -r / 2 + 1, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#b0b7bf'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
          break;
        }
        const w = P.w, h = P.h;
        ctx.fillStyle = '#b8bec6'; ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = '#e7a23b'; ctx.fillRect(-w / 2, -h / 2 + 6, w, h - 12);
        ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8a5a2b';
        ctx.beginPath(); ctx.arc(0, 1.2, 2, 0, Math.PI * 2); ctx.fill();
        for (const [x, y] of [[-2.6, -2], [-0.9, -3.2], [0.9, -3.2], [2.6, -2]]) { ctx.beginPath(); ctx.arc(x, y, 0.9, 0, Math.PI * 2); ctx.fill(); }
        ctx.strokeStyle = '#8d949c'; ctx.lineWidth = 1;
        for (const y of [-h / 2 + 3, h / 2 - 3]) { ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.stroke(); }
        break;
      }
      case 'trolley': {
        ctx.fillStyle = '#8d959d'; roundRect(-P.w / 2, -P.h / 2, P.w, P.h, 4); ctx.fill();
        ctx.fillStyle = '#333'; for (const x of [-P.w / 4, P.w / 4]) { ctx.beginPath(); ctx.arc(x, P.h / 2, 5, 0, Math.PI * 2); ctx.fill(); }
        break;
      }
      case 'domino': drawBook(P.w, P.h, '#8e5bb5'); break;
      case 'post': ctx.rotate(Math.PI / 2); drawWood(P.h, P.w, '#b98352'); break;
      case 'plank': case 'shelf': case 'board': case 'ramp': drawWood(P.w, P.h, kind === 'shelf' ? '#b98352' : '#c8905a'); break;
      case 'book': drawBook(P.w, P.h, P.color || BOOK_COLORS[0]); break;
      case 'books': {
        const n = 3, hh = P.h / n;
        for (let i = 0; i < n; i++) { ctx.save(); ctx.translate((i % 2 ? 2 : -2), -P.h / 2 + hh * (i + 0.5)); drawBook(P.w - (i === 1 ? 6 : 0), hh - 1, BOOK_COLORS[(i + 1) % 5]); ctx.restore(); }
        break;
      }
      case 'hippo': ctx.scale(P.w / 40, P.w / 40); PRIZE.hippo({ x: 0, y: 0, bob: 0, plain: true }); break;
      case 'clam': ctx.scale(P.w / 32, P.w / 32); PRIZE.clam({ x: 0, y: 0, bob: 0, plain: true }); break;
      case 'peg': {
        ctx.fillStyle = '#c99a2e'; ctx.beginPath(); ctx.arc(0, 0, P.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2d06b'; ctx.beginPath(); ctx.arc(-P.r * 0.3, -P.r * 0.3, P.r * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8a6514'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, P.r, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'dresser': {
        ctx.fillStyle = '#9c6b45'; ctx.fillRect(-P.w / 2, -P.h / 2, P.w, P.h);
        ctx.fillStyle = '#b07c52'; ctx.fillRect(-P.w / 2 - 4, -P.h / 2, P.w + 8, 8);
        const rows = Math.max(1, Math.round((P.h - 16) / 50));
        for (let i = 0; i < rows; i++) {
          const y = -P.h / 2 + 14 + i * (P.h - 20) / rows;
          ctx.fillStyle = '#b5845a'; ctx.fillRect(-P.w / 2 + 8, y, P.w - 16, (P.h - 20) / rows - 6);
          ctx.fillStyle = '#e3c27a'; ctx.beginPath(); ctx.arc(0, y + ((P.h - 20) / rows - 6) / 2, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'can': {
        ctx.fillStyle = '#b8c0c8'; ctx.beginPath(); ctx.arc(0, 0, P.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8d959d'; ctx.lineWidth = 2;
        for (const rr of [P.r - 3, P.r * 0.65, P.r * 0.35]) { ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke(); }
        break;
      }
      case 'pin-out': {
        ctx.fillStyle = '#e0453a'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#999'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke();
        break;
      }
      default: {
        ctx.fillStyle = '#999'; ctx.fillRect(-(P.w || 20) / 2, -(P.h || 20) / 2, P.w || 20, P.h || 20);
      }
    }
    ctx.restore();
  }

  function drawStrings() {
    for (const s of G.L.strings) {
      const [a, b0] = ends(s);
      const b = s.drawFrom || b0;   // a cord can be anchored higher than where it's drawn from
      if (s.kind === 'bungee') {
        // a coiled bungee cord
        const n = 14, dx = (a.x - b.x) / n, dy = (a.y - b.y) / n, len = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const px = -(a.y - b.y) / len * 5, py = (a.x - b.x) / len * 5;
        ctx.strokeStyle = '#3a7bd5'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(b.x, b.y);
        for (let i = 1; i < n; i++) ctx.lineTo(b.x + dx * i + (i % 2 ? px : -px), b.y + dy * i + (i % 2 ? py : -py));
        ctx.lineTo(a.x, a.y); ctx.stroke();
      } else if (!s.cut) {
        // ropes you can't cut are drawn as a metal chain, so they look different
        const len = Math.hypot(a.x - b.x, a.y - b.y) || 1, n = Math.max(2, Math.round(len / 7));
        ctx.strokeStyle = '#7d8590'; ctx.lineWidth = 2;
        for (let i = 0; i < n; i++) {
          const x = b.x + (a.x - b.x) * (i + 0.5) / n, y = b.y + (a.y - b.y) * (i + 0.5) / n;
          ctx.beginPath(); ctx.ellipse(x, y, 4.2, 2.2, Math.atan2(a.y - b.y, a.x - b.x) + (i % 2 ? Math.PI / 2 : 0), 0, Math.PI * 2); ctx.stroke();
        }
      } else {
        ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = '#b8a888'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (!s.c.bodyB) { ctx.fillStyle = '#6e5238'; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); }
    }
    // pulley ropes: up from one end, over both wheels, down to the other end
    for (const p of G.L.pulleys || []) {
      const a = p.A(), b = p.B(), ta = p.wpt(p.wa, p.sa), tb = p.wpt(p.wb, p.sb);
      const ra = p.wa.plugin.r, rb = p.wb.plugin.r;
      ctx.strokeStyle = '#d9c9a6'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ta.x, ta.y);
      ctx.arc(p.wa.position.x, p.wa.position.y, ra, p.sa < 0 ? Math.PI : 0, -Math.PI / 2, p.sa > 0);
      ctx.lineTo(p.wb.position.x, p.wb.position.y - rb);
      ctx.arc(p.wb.position.x, p.wb.position.y, rb, -Math.PI / 2, p.sb > 0 ? 0 : Math.PI, p.sb < 0);
      ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#8f7b5a'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
    }
    // freshly cut strings: two loose ends that fade away
    for (const s of G.snips) {
      ctx.globalAlpha = s.life / 24;
      ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 3;
      for (const e of [s.a, s.b]) {
        const mx = e.x + (s.at.x - e.x) * 0.35, my = e.y + (s.at.y - e.y) * 0.35 + (24 - s.life);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(mx, my); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawPins() {
    for (const pin of G.L.pins) {
      const p = M.Constraint.pointAWorld(pin.c);
      if (pin.kind === 'hinge') {
        ctx.fillStyle = '#5b5f66'; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(p.x - 1, p.y - 1, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        // a red push pin you can pull out; pulses gently so it reads as tappable
        const pulse = 1 + Math.sin(G.t / 12) * 0.08;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(224,69,58,0.18)'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0453a'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff8a80'; ctx.beginPath(); ctx.arc(-2.5, -2.5, 3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawHazel() {
    const h = G.L.hazel;
    let img;
    if (G.phase === 'won') img = SPRITE.curl;   // curled up like a donut
    else if (h.speed > 0.6) img = SPRITE.jump;
    else img = SPRITE.run[0];
    ctx.save();
    ctx.translate(h.position.x, h.position.y);
    ctx.rotate(h.angle);
    ctx.scale(DOG_SCALE, DOG_SCALE);
    ctx.translate(-DOG_OFFSET.x, -DOG_OFFSET.y);
    ctx.drawImage(img, SPRITE.X0, SPRITE.Y0, SPRITE.FW, SPRITE.FH);
    ctx.restore();
    if (G.phase === 'won') {
      ctx.fillStyle = '#6d5a8a'; ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const k = ((G.t / 70) + i / 3) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI);
        ctx.font = `bold ${14 + k * 14}px system-ui, sans-serif`;
        ctx.fillText('z', h.position.x + 30 + k * 30, h.position.y - 40 - k * 60);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawStar(x, y, r, on) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = on ? '#ffc93c' : '#e6dccb'; ctx.fill();
    ctx.strokeStyle = on ? '#e0a10f' : '#cbbfa9'; ctx.lineWidth = 2; ctx.stroke();
  }

  function roundButton(r) {
    ctx.fillStyle = '#fffaf2'; ctx.beginPath(); ctx.arc(r.x + 25, r.y + 25, 24, 0, Math.PI * 2); ctx.fill();
  }

  function drawHud() {
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5a4636';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${G.index + 1}. ${G.level.name}`, 20, 30);
    ctx.font = '600 17px system-ui, sans-serif'; ctx.fillStyle = '#7a6352';
    ctx.fillText(`${G.L.pieces ? (G.L.pieceLabel || "Boards") : "Taps"}: ${G.taps}`, 20, 56);
    if (G.L.held && G.phase === 'play') pinkButton(GO_BTN);
    // reset button
    roundButton(RESET_BTN);
    ctx.strokeStyle = '#ff3e9b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(RESET_BTN.x + 25, RESET_BTN.y + 25, 11, -0.3, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = '#ff3e9b';
    ctx.beginPath(); ctx.moveTo(RESET_BTN.x + 38, RESET_BTN.y + 17); ctx.lineTo(RESET_BTN.x + 38, RESET_BTN.y + 29); ctx.lineTo(RESET_BTN.x + 27, RESET_BTN.y + 22); ctx.fill();
    // level picker button: a 2x2 grid of squares
    roundButton(MENU_BTN);
    ctx.fillStyle = '#ff3e9b';
    for (const [dx, dy] of [[-8, -8], [2, -8], [-8, 2], [2, 2]]) { roundRect(MENU_BTN.x + 25 + dx, MENU_BTN.y + 25 + dy, 7, 7, 1.5); ctx.fill(); }
  }

  function dim() {
    ctx.fillStyle = 'rgba(43,34,51,0.2)';
    ctx.fillRect(-view.ox / view.s, -view.oy / view.s, view.cw / view.s, view.ch / view.s);
  }

  function pinkButton(r) {
    ctx.fillStyle = r.alt ? '#fff' : '#ff3e9b'; roundRect(r.x, r.y, r.w, r.h, r.h / 2); ctx.fill();
    if (r.alt) { ctx.strokeStyle = '#ff3e9b'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = r.alt ? '#ff3e9b' : '#fff'; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(r.label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  }

  const MISS_TEXT = {
    bonk: ['She crashed into the side of her bed.', ''],
    'wrong-way': ['She slid off the wrong way!', 'Her bed is on the right.'],
    fell: ['She tumbled off before reaching her bed.', 'Try something different.'],
    stuck: ['Hazel got stuck.', 'Try something different.'],
  };

  function drawOverlay() {
    const delay = G.phase === 'won' ? 90 : 75;   // give a win or miss time to play out
    if (G.phase === 'play' || G.phaseT < delay) return;
    ctx.globalAlpha = Math.min(1, (G.phaseT - delay) / 20);
    dim();
    ctx.fillStyle = '#fffaf2'; roundRect(W / 2 - 220, 70, 440, 280, 22); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const won = G.phase === 'won';
    ctx.fillStyle = '#5a4636'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(won ? 'Good night, Hazel!' : 'Whoops!', W / 2, 115);
    ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = '#7a6352';
    if (won) {
      for (let i = 0; i < 3; i++) drawStar(W / 2 - 60 + i * 60, 175, 24, i < G.stars);
      ctx.fillStyle = '#7a6352'; ctx.font = '600 18px system-ui, sans-serif';
      const par = G.level.par;
      ctx.fillText(G.stars === 3 ? `Perfect! ${G.taps} ${G.taps === 1 ? 'move' : 'moves'}.` : `${G.taps} moves. Can you do it in ${par}?`, W / 2, 228);
    } else {
      const why = MISS_TEXT[G.missReason] || ['Hazel missed her bed.', ''];
      ctx.fillText(why[0], W / 2, 170);
      ctx.fillText(why[1], W / 2, 200);
    }
    overlayButtons().forEach(pinkButton);
    ctx.globalAlpha = 1;
  }

  function drawMenu() {
    document.body.classList.toggle('menu-open', menuOpen);   // shows the sign-in box (an HTML element)
    if (!menuOpen) return;
    dim(); dim();
    ctx.fillStyle = '#fffaf2'; roundRect(W / 2 - 345, 50, 690, 434, 24); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5a4636'; ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('Pick a level', W / 2, 84);
    // your progress: stars so far out of all there are
    const total = LEVELS.reduce((n, lv, i) => n + bestStars(i), 0);
    ctx.textAlign = 'right'; ctx.fillStyle = '#9a7f66'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${total} / ${LEVELS.length * 3}`, W / 2 + 312, 84);
    drawStar(W / 2 + 326, 83, 8, true);
    ctx.textAlign = 'center';
    const tiles = menuTiles();
    for (const group of ['Training', 'Challenge']) {   // (the third row has no heading)
      const first = tiles.find((t) => t.group === group);
      if (!first) continue;
      ctx.textAlign = 'left'; ctx.fillStyle = '#9a7f66'; ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(group.toUpperCase(), first.x + 2, first.y - 14);
      ctx.textAlign = 'center';
    }
    for (const t of tiles) {
      const cur = t.i === G.index;
      ctx.fillStyle = cur ? '#ffe1ee' : ({ Challenge: '#f3e2cc', Wheels: '#e8e4d6' }[t.group] || '#f6ead8'); roundRect(t.x, t.y, t.w, t.h, 14); ctx.fill();
      if (cur) { ctx.strokeStyle = '#ff3e9b'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.fillStyle = '#ff3e9b'; ctx.font = `bold ${t.small ? 24 : 30}px system-ui, sans-serif`;
      ctx.fillText(String(t.i + 1), t.x + t.w / 2, t.y + 24);
      ctx.fillStyle = '#5a4636'; ctx.font = `600 ${t.small ? 11 : 16}px system-ui, sans-serif`;
      ctx.fillText(LEVELS[t.i].name, t.x + t.w / 2, t.y + (t.small ? 52 : 58), t.w - 8);
      const best = bestStars(t.i), sp = t.small ? 22 : 28, r = t.small ? 8 : 10;
      for (let s = 0; s < 3; s++) drawStar(t.x + t.w / 2 - sp + s * sp, t.y + t.h - 20, r, s < best);
    }
  }

  function draw() {
    ctx.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
    drawRoom();
    if (G.L.rack) drawRack(G.L.rack);
    for (const b of G.L.parts) drawPart(b);
    drawStrings();
    if (G.L.chain) {   // a bike chain looped round two gears
      const [a, c] = G.L.chain, r = a.plugin.r - 2, dx = c.position.x - a.position.x, dy = c.position.y - a.position.y, d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d * r, ny = dx / d * r;
      ctx.strokeStyle = '#4a4f55'; ctx.lineWidth = 3; ctx.setLineDash([4, 2]); ctx.lineDashOffset = -(a.plugin.spin || 0) * r;
      ctx.beginPath(); ctx.moveTo(a.position.x + nx, a.position.y + ny); ctx.lineTo(c.position.x + nx, c.position.y + ny);
      ctx.moveTo(a.position.x - nx, a.position.y - ny); ctx.lineTo(c.position.x - nx, c.position.y - ny); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }
    for (const b of G.L.parts) if ((b.plugin.kind === 'wheel' || b.plugin.kind === 'gear') && b.plugin.top) drawWheel(b);
    drawPins();
    drawTote();
    drawPillow();
    drawHazel();
    for (const p of G.puffs) {
      ctx.strokeStyle = `rgba(255,255,255,${p.life / 14})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of G.flying) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life / 25);
      ctx.translate(f.x, f.y); ctx.scale(f.scale, f.scale);
      drawPart({ position: { x: 0, y: 0 }, angle: f.angle, plugin: f.plugin || { kind: f.kind } });
      ctx.restore();
    }
    drawHud();
    drawOverlay();
    drawMenu();
  }

  // ---------- main loop ----------
  // requestAnimationFrame is the browser's "call me before the next repaint" hook.
  // We run physics in fixed 1/60 s steps no matter the screen's refresh rate.
  let last = performance.now();
  function frame(now) {
    G.acc += Math.min(100, now - last);
    last = now;
    while (G.acc >= STEP_MS) { tick(); G.acc -= STEP_MS; }
    draw();
    requestAnimationFrame(frame);
  }

  // Start on the level in the address (#3), else the last one played.
  const fromHash = parseInt(location.hash.slice(1), 10);
  startLevel(fromHash >= 1 && fromHash <= LEVELS.length ? fromHash - 1 : Math.min(store.get('last') || 0, LEVELS.length - 1));
  // Handy for testing from the browser console: NAP_DEBUG.act('cut-hippo')
  window.NAP_DEBUG = {
    get G() { return G; },
    start: (i) => startLevel(i),
    act: (id) => { NAP.act(M, G.engine.world, G.L, id); G.taps++; },
  };
  requestAnimationFrame(frame);
})();
