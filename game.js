// Hazel's Nap Drop: main game loop, drawing and input.
//
// Python analogy: this file is like a pygame main.py. There is a `step()` that advances the
// physics (Matter.js does the real work, like pymunk would), a `draw()` that paints a frame,
// and event handlers for taps/clicks. The browser calls `frame()` ~60 times a second.
(() => {
  'use strict';
  const M = window.Matter;
  const W = 800, H = 600;                 // the play area, in "world" units
  const { FLOOR_Y, BALL_R } = window.NAP_CONST;
  const STEP_MS = 1000 / 60;              // fixed physics step, so every run behaves the same
  const PAR = 2;                          // fewest taps that can win level 1 (found by sim.js)

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // Hazel's look, same as Hazel Dash (dog-sprite.js comes straight from that repo).
  const SPRITE = window.paintDog({
    colors: { harness: '#ff3e9b', harnessDark: '#cf1f77', harnessLight: '#ff7bbb' },
  });
  const DOG_SCALE = 1.25;                 // sprite units -> world units
  const DOG_OFFSET = { x: 4, y: 6 };      // where the physics box sits inside the drawing

  // ---------- screen sizing ----------
  // We draw in 800x600 world units and scale to fit the window (letterboxing with more room).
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

  // ---------- game state ----------
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('napdrop.' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('napdrop.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  let G = null; // everything about the current attempt (like a Python dataclass instance)

  function startLevel(index = 0) {
    const level = window.NAP_LEVELS[index];
    const engine = M.Engine.create();
    const L = level.build(M, engine.world);
    // Seams on each ball point a random way, purely for looks.
    for (const b of L.balls) b.plugin.seam = Math.random() * Math.PI * 2;
    G = {
      index, level, engine, L,
      taps: 0, phase: 'play', phaseT: 0, missReason: null,
      flying: [], puffs: [], t: 0, acc: 0, stars: 0,
    };
    // Let everything settle before the player sees it.
    for (let i = 0; i < 120; i++) physicsStep();
  }

  function physicsStep() {
    window.NAP_GRIP(M, G.L, G.level.gripDeg);
    M.Engine.update(G.engine, STEP_MS);
  }

  // One fixed-size tick of game rules (60 per second).
  function tick() {
    G.t++;
    G.phaseT++;
    if (G.phase !== 'won') physicsStep();
    if (G.phase === 'play') {
      // The rules live in levels.js (NAP_JUDGE) so the headless tester uses the exact same ones.
      const result = window.NAP_JUDGE(M, G.L);
      if (result === 'bed') win();
      else if (result) { G.missReason = result; setPhase('missed'); }
    }

    // Knocked-out balls fly toward the viewer and fade.
    for (const f of G.flying) {
      f.x += f.vx; f.y += f.vy; f.vy += 0.5; f.scale += 0.025; f.life--;
      if (f.y > FLOOR_Y + 10 * f.scale && f.vy > 0 && !f.bounced) { f.vy *= -0.45; f.bounced = true; }
    }
    G.flying = G.flying.filter((f) => f.life > 0);
    for (const p of G.puffs) { p.r += 0.6; p.life--; }
    G.puffs = G.puffs.filter((p) => p.life > 0);
  }

  function setPhase(p) { G.phase = p; G.phaseT = 0; }

  function win() {
    setPhase('won');
    G.stars = G.taps <= PAR ? 3 : G.taps <= PAR + 2 ? 2 : 1;
    const best = store.get('best' + G.index) || 0;
    if (G.stars > best) store.set('best' + G.index, G.stars);
    M.Body.setAngle(G.L.hazel, 0);
  }

  // ---------- input ----------
  function knock(ball) {
    M.Composite.remove(G.engine.world, ball);
    const pyr = G.L.balls.filter((b) => b.plugin.pyramid === ball.plugin.pyramid);
    const cx = pyr.reduce((a, b) => a + b.position.x, 0) / pyr.length;
    G.L.balls = G.L.balls.filter((b) => b !== ball);
    G.flying.push({
      x: ball.position.x, y: ball.position.y, seam: ball.plugin.seam,
      vx: (ball.position.x >= cx ? 1 : -1) * (2 + Math.random() * 1.5), vy: -7, scale: 1, life: 70,
    });
    G.puffs.push({ x: ball.position.x, y: ball.position.y, r: BALL_R, life: 14 });
    G.taps++;
  }

  // Buttons are plain rectangles in world units; `hit` checks if a tap landed inside one.
  const hit = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const RESET_BTN = { x: W - 64, y: 14, w: 50, h: 50 };
  const OVERLAY_BTN = { x: W / 2 - 110, y: 270, w: 220, h: 60 };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    if (hit(RESET_BTN, p)) { startLevel(G.index); return; }
    if (G.phase !== 'play') {
      if (G.phaseT > 95 && hit(OVERLAY_BTN, p)) startLevel(G.index);
      return;
    }
    // Find the closest ball within a finger-friendly distance.
    let best = null, bestD = BALL_R + 8;
    for (const b of G.L.balls) {
      const d = Math.hypot(b.position.x - p.x, b.position.y - p.y);
      if (d < bestD) { best = b; bestD = d; }
    }
    if (best) knock(best);
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'r' || e.key === 'R') startLevel(G.index); });

  // ---------- drawing ----------
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawRoom() {
    // The visible area can be wider/taller than 800x600, so paint past the edges.
    const left = -view.ox / view.s - 2, right = (view.cw - view.ox) / view.s + 2;
    const top = -view.oy / view.s - 2, bottom = (view.ch - view.oy) / view.s + 2;
    const wall = ctx.createLinearGradient(0, top, 0, FLOOR_Y);
    wall.addColorStop(0, '#f8eddc'); wall.addColorStop(1, '#f1dfc6');
    ctx.fillStyle = wall; ctx.fillRect(left, top, right - left, FLOOR_Y - top);

    // window with a sunny view
    ctx.save();
    ctx.translate(560, 90);
    ctx.fillStyle = '#fffaf2'; roundRect(-12, -12, 214, 184, 10); ctx.fill();
    const sky = ctx.createLinearGradient(0, 0, 0, 160);
    sky.addColorStop(0, '#9fd3f5'); sky.addColorStop(1, '#d6eefb');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 190, 160);
    ctx.fillStyle = '#a8d58a';
    ctx.beginPath(); ctx.ellipse(70, 165, 120, 45, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fffaf2'; ctx.fillRect(91, 0, 8, 160); ctx.fillRect(0, 76, 190, 8);
    ctx.restore();

    // framed paw print
    ctx.save();
    ctx.translate(250, 110);
    ctx.fillStyle = '#9b6a43'; roundRect(-6, -6, 112, 92, 6); ctx.fill();
    ctx.fillStyle = '#f2c7d7'; ctx.fillRect(4, 4, 92, 72);
    ctx.fillStyle = '#d6408a';
    ctx.beginPath(); ctx.ellipse(50, 48, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
    for (const [x, y] of [[33, 30], [44, 23], [57, 23], [68, 30]]) { ctx.beginPath(); ctx.ellipse(x, y, 5, 6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();

    // baseboard and wooden floor
    ctx.fillStyle = '#fffaf2'; ctx.fillRect(left, FLOOR_Y - 14, right - left, 14);
    ctx.fillStyle = '#b07a4f'; ctx.fillRect(left, FLOOR_Y, right - left, bottom - FLOOR_Y);
    ctx.strokeStyle = '#8f5f3a'; ctx.lineWidth = 2;
    for (let row = 0, y = FLOOR_Y; y < bottom; row++, y += 26) {
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
      for (let x = Math.floor(left / 160) * 160 + (row % 2) * 80; x < right; x += 160) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 26); ctx.stroke();
      }
    }
  }

  function shadow(x, w) {
    ctx.fillStyle = 'rgba(70,40,20,0.18)';
    ctx.beginPath(); ctx.ellipse(x, FLOOR_Y + 3, w / 2, 5, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawTote() {
    const t = G.L.tote.bounds;
    const x = t.min.x, y = t.min.y, w = t.max.x - x, h = t.max.y - y;
    shadow(x + w / 2, w + 10);
    // slightly tapered gray tub
    ctx.fillStyle = '#8b939c';
    ctx.beginPath(); ctx.moveTo(x + 2, y + 4); ctx.lineTo(x + w - 2, y + 4); ctx.lineTo(x + w - 7, y + h); ctx.lineTo(x + 7, y + h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#78808a'; ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) { const xx = x + (w / 6) * i; ctx.beginPath(); ctx.moveTo(xx, y + 12); ctx.lineTo(xx, y + h - 4); ctx.stroke(); }
    // lid lip
    ctx.fillStyle = '#a9b0b8'; roundRect(x - 5, y - 2, w + 10, 10, 4); ctx.fill();
    ctx.fillStyle = '#5f666e'; roundRect(x + w / 2 - 16, y + 14, 32, 7, 3.5); ctx.fill();
  }

  function drawPillow() {
    const b = G.L.pillow.bounds;
    const x = b.min.x, y = b.min.y, w = b.max.x - x, h = b.max.y - y;
    const g = ctx.createLinearGradient(0, y - 8, 0, y + h);
    g.addColorStop(0, '#ffc2dc'); g.addColorStop(1, '#f28bb8');
    ctx.fillStyle = g;
    // puffy shape: bulges a little above and below its physics box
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

  function drawBall(x, y, seam, scale = 1, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.scale(scale, scale);
    const r = BALL_R;
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r);
    g.addColorStop(0, '#f2ff7a'); g.addColorStop(1, '#b9d22c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,140,20,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.rotate(seam);
    ctx.strokeStyle = '#fbfbf0'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-r * 1.25, 0, r * 0.95, -0.75, 0.75); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 1.25, 0, r * 0.95, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
    ctx.restore();
  }

  function drawBeam() {
    const b = G.L.beam;
    const len = G.level.layout.beamL, th = 14;
    ctx.save();
    ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#c8905a'; roundRect(-len / 2, -th / 2, len, th, 3); ctx.fill();
    ctx.fillStyle = '#dcaa75'; ctx.fillRect(-len / 2 + 2, -th / 2 + 1, len - 4, 3);
    ctx.strokeStyle = '#a06c3d'; ctx.lineWidth = 1;
    for (const [x0, x1, yy] of [[-180, -60, 1], [-20, 120, 3], [140, 200, -1]]) {
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.quadraticCurveTo((x0 + x1) / 2, yy + 2, x1, yy); ctx.stroke();
    }
    ctx.strokeStyle = '#8f5f34'; ctx.lineWidth = 1.5; roundRect(-len / 2, -th / 2, len, th, 3); ctx.stroke();
    ctx.restore();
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
      // drifting Zzz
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

  function drawHud() {
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5a4636';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`Taps: ${G.taps}`, 20, 38);
    if (G.phase === 'play' && G.taps === 0) {
      ctx.textAlign = 'center'; ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = '#7a6352';
      ctx.fillText('Tap a tennis ball to knock it out.', W / 2, 30);
      ctx.fillText('Tilt the beam so Hazel slides into her bed!', W / 2, 54);
    }
    // reset button
    ctx.fillStyle = '#fffaf2'; ctx.beginPath(); ctx.arc(RESET_BTN.x + 25, RESET_BTN.y + 25, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff3e9b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(RESET_BTN.x + 25, RESET_BTN.y + 25, 11, -0.3, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = '#ff3e9b';
    ctx.beginPath(); ctx.moveTo(RESET_BTN.x + 38, RESET_BTN.y + 17); ctx.lineTo(RESET_BTN.x + 38, RESET_BTN.y + 29); ctx.lineTo(RESET_BTN.x + 27, RESET_BTN.y + 22); ctx.fill();
  }

  function drawOverlay() {
    const delay = G.phase === 'won' ? 90 : 75;   // give a miss time to play out
    if (G.phase === 'play' || G.phaseT < delay) return;
    const fade = Math.min(1, (G.phaseT - delay) / 20);
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(43,34,51,0.2)'; ctx.fillRect(-view.ox / view.s, -view.oy / view.s, view.cw / view.s, view.ch / view.s);
    ctx.fillStyle = '#fffaf2'; roundRect(W / 2 - 200, 60, 400, 290, 22); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const won = G.phase === 'won';
    ctx.fillStyle = '#5a4636'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(won ? 'Sweet dreams, Hazel!' : 'Whoops!', W / 2, 110);
    ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = '#7a6352';
    if (won) {
      for (let i = 0; i < 3; i++) drawStar(W / 2 - 60 + i * 60, 175, 24, i < G.stars);
      ctx.fillStyle = '#7a6352'; ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(G.stars === 3 ? `Perfect! Only ${G.taps} taps.` : `${G.taps} taps. Can you do it in ${PAR}?`, W / 2, 228);
    } else {
      const why = {
        'bonk': ['Too steep! She crashed into the tote.', 'Try a gentler slope.'],
        'wrong-way': ['She slid off the wrong way!', 'Her bed is on the right.'],
        'fell': ['She tumbled off before reaching her bed.', 'Try a different slope.'],
        'stuck': ['Hazel got stuck.', 'Try a different slope.'],
      }[G.missReason] || ['Hazel missed her bed.', ''];
      ctx.fillText(why[0], W / 2, 165);
      ctx.fillText(why[1], W / 2, 195);
    }
    ctx.fillStyle = '#ff3e9b'; roundRect(OVERLAY_BTN.x, OVERLAY_BTN.y, OVERLAY_BTN.w, OVERLAY_BTN.h, 30); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(won ? 'Play again' : 'Try again', W / 2, OVERLAY_BTN.y + OVERLAY_BTN.h / 2 + 1);
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
    drawRoom();
    shadow(G.level.layout.leftX, 190); shadow(G.level.layout.rightX, 190);
    drawTote();
    drawPillow();
    for (const b of G.L.balls) drawBall(b.position.x, b.position.y, b.plugin.seam + b.angle);
    drawBeam();
    drawHazel();
    for (const p of G.puffs) {
      ctx.strokeStyle = `rgba(255,255,255,${p.life / 14})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of G.flying) drawBall(f.x, f.y, f.seam, f.scale, Math.min(1, f.life / 25));
    drawHud();
    drawOverlay();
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

  startLevel(0);
  // Handy for testing from the browser console: knock out a ball by its index.
  window.NAP_DEBUG = { get G() { return G; }, knock: (i) => knock(G.L.balls[i]) };
  requestAnimationFrame(frame);
})();
