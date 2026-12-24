// The building kit shared by every level, plus the game rules.
//
// Python analogy: this is a small library module. `makeKit(M, world)` returns an object whose
// methods (ball, plank, string, pin, ...) create Matter.js bodies, add them to the world and
// remember them, a bit like a builder class. `kit.done()` hands back everything game.js needs.
// The play area is 800 wide x 600 tall (y grows downward, like most screen coordinates).
(() => {
  'use strict';
  const FLOOR_Y = 560;
  const BALL_R = 18;
  const CAT_HAZEL = 0x0002;          // collision category for Hazel
  const NO_HAZEL = 0xffff & ~CAT_HAZEL;

  function makeKit(M, engine) {
    const world = engine.world;
    const L = {
      engine,
      parts: [],      // every drawn body except Hazel and her bed (draw order = creation order)
      byId: {},       // parts, strings and pins by id, for tests and debugging
      strings: [],    // ropes and bungees: { c: constraint, kind, id, cut }
      welds: [],      // hidden glue holding a part onto another: { c, a }
      pins: [],       // pins (pull out) and hinges (fixed): { c, kind, id, x, y }
      gripOn: [],     // surfaces Hazel stays put on while they're nearly flat
      bedParts: [],   // the bed and its furniture; hitting their sides counts as a bonk
      sink: 0.93,
    };
    const add = (b, kind, o = {}) => {
      b.plugin = Object.assign(b.plugin || {}, { kind, tap: !!o.tap, id: o.id, color: o.color, w: o.w, h: o.h, r: o.r });
      if (o.ghost) b.collisionFilter.mask = NO_HAZEL;    // Hazel passes in front of it
      M.Composite.add(world, b);
      if (!o.hidden) L.parts.push(b);
      if (o.id) L.byId[o.id] = b;
      if (o.grip) L.gripOn.push(b);
      return b;
    };

    const kit = {
      M, L, FLOOR_Y, BALL_R,

      room() {
        add(M.Bodies.rectangle(400, FLOOR_Y + 40, 2400, 80, { isStatic: true, friction: 0.8 }), 'floor', { hidden: true, id: 'floor' });
        add(M.Bodies.rectangle(-30, 300, 60, 1400, { isStatic: true }), 'wall', { hidden: true });
      },

      hazel(x, y, o = {}) {
        L.hazel = M.Bodies.rectangle(x, y, 64, 38, {
          label: 'hazel', friction: 0, frictionStatic: 0, frictionAir: o.air ?? 0.004, density: 0.0015,
          restitution: 0.05, chamfer: { radius: 8 },
          collisionFilter: { category: CAT_HAZEL, mask: 0xffff },
        });
        M.Composite.add(world, L.hazel);
        return L.hazel;
      },

      // Gray tote with the big pink pillow, standing on a surface whose top is at `baseY`.
      // o.cart puts it on wheels: one body that rolls (slides) along but never tips.
      bed(x, baseY = FLOOR_Y, o = {}) {
        const toteW = o.toteW ?? 150, toteH = o.toteH ?? 50, pillowW = o.pillowW ?? 176, pillowH = o.pillowH ?? 28;
        const wheelH = o.cart ? 14 : 0;
        const toteY = baseY - wheelH - toteH / 2, py = baseY - wheelH - toteH - pillowH / 2;
        L.tote = M.Bodies.rectangle(x, toteY, toteW, toteH, { isStatic: !o.cart, label: 'tote', friction: 0.8 });
        L.pillow = M.Bodies.rectangle(x, py, pillowW, pillowH, {
          isStatic: !o.cart, label: 'pillow', friction: 1, frictionStatic: 5, restitution: 0, chamfer: { radius: 14 },
        });
        if (o.cart) {
          L.wheels = M.Bodies.rectangle(x, baseY - wheelH / 2, toteW - 24, wheelH, { label: 'wheels', friction: o.friction ?? 0.002 });
          L.cart = M.Body.create({ parts: [L.wheels, L.tote, L.pillow], friction: o.friction ?? 0.002, frictionStatic: 0, frictionAir: o.air ?? 0.002 });
          M.Body.setMass(L.cart, o.mass ?? 6);
          M.Body.setInertia(L.cart, Infinity);
          L.cart.plugin = { kind: 'cart', id: o.id || 'cart' };
          L.byId[L.cart.plugin.id] = L.cart;
          M.Composite.add(world, L.cart);
        } else M.Composite.add(world, [L.tote, L.pillow]);
        L.bedParts.push(L.tote, L.pillow);
        // where the bed is right now (it can move when it's on a cart)
        L.bed = {
          w: pillowW,
          get x() { return L.pillow.position.x; },
          get top() { return L.pillow.bounds.min.y; },
        };
        return L.cart || L.pillow;
      },

      // ---- things to draw and knock about ----
      ball(x, y, o = {}) {
        return add(M.Bodies.circle(x, y, BALL_R, {
          friction: o.friction ?? 0.9, frictionStatic: 4, restitution: o.bounce ?? 0.05, density: o.density ?? 0.002,
          inertia: o.spin ? undefined : Infinity, isStatic: !!o.fixed, frictionAir: o.air ?? 0.01,
        }), 'ball', { tap: o.tap ?? true, ...o, r: BALL_R });
      },

      // A pyramid of tennis balls; ids are prefix + index (0..rows-1 is the bottom row, last is the top).
      pyramid(cx, rows, prefix) {
        const dy = BALL_R * Math.sqrt(3);
        let i = 0;
        for (let r = 0; r < rows; r++) {
          const n = rows - r;
          for (let j = 0; j < n; j++) {
            // The bottom row is pinned in place (like balls nestled in carpet) so the stack
            // doesn't slowly splay apart. Knocking one out still drops everything above it.
            kit.ball(cx + (j - (n - 1) / 2) * BALL_R * 2, FLOOR_Y - BALL_R - r * dy, { fixed: r === 0, id: prefix + i++ });
          }
        }
        return FLOOR_Y - BALL_R * 2 - (rows - 1) * dy;   // y of the top of the pyramid
      },

      // Wooden plank or board. o.fixed for shelves; o.angle in degrees.
      plank(x, y, w, h, o = {}) {
        const b = M.Bodies.rectangle(x, y, w, h, {
          isStatic: !!o.fixed, friction: o.friction ?? 0.6, frictionStatic: o.friction === 0 ? 0 : 0.3, density: o.density ?? 0.003,
          restitution: 0, angle: (o.angle || 0) * Math.PI / 180, frictionAir: o.air ?? 0.01,
          collisionFilter: { group: o.group || 0, category: 1, mask: 0xffff },
        });
        return add(b, o.kind || (o.fixed ? 'shelf' : 'plank'), { ...o, w, h });
      },

      // Any box-shaped object: book, books, dresser, shoebox...
      box(kind, x, y, w, h, o = {}) {
        const b = M.Bodies.rectangle(x, y, w, h, {
          isStatic: !!o.fixed, friction: o.friction ?? 0.7, frictionStatic: 1, density: o.density ?? 0.002,
          restitution: o.bounce ?? 0.05, angle: (o.angle || 0) * Math.PI / 180, frictionAir: o.air ?? 0.01,
          chamfer: o.round ? { radius: o.round } : undefined,
        });
        return add(b, kind, { ...o, w, h });
      },

      // Stuffed toy (hippo or clam). Physically a rounded box; drawn with the Hazel Dash art.
      toy(kind, x, y, o = {}) {
        const [w, h] = kind === 'hippo' ? [40, 26] : [32, 24];
        return kit.box(kind, x, y, w * (o.size || 1), h * (o.size || 1), { round: 8, ...o });
      },

      // A round body (like a can lying on its side) that rolls over edges.
      disc(kind, x, y, r, o = {}) {
        const b = add(M.Bodies.circle(x, y, r, {
          friction: o.friction ?? 0.5, density: o.density ?? 0.002, restitution: o.bounce ?? 0.05, frictionAir: o.air ?? 0.01,
        }), kind, { ...o, r, w: r * 2, h: r * 2 });
        b.plugin.lying = !!o.lying;
        return b;
      },

      // Static triangle a seesaw rests on. (x, apexY) is the tip.
      fulcrum(x, apexY, w = 60) {
        const h = FLOOR_Y - apexY;
        const b = M.Bodies.fromVertices(x, apexY + h * 2 / 3, [[{ x: 0, y: 0 }, { x: w / 2, y: h }, { x: -w / 2, y: h }]], { isStatic: true, friction: 0.8 });
        M.Body.setPosition(b, { x, y: apexY + h * 2 / 3 });
        return add(b, 'fulcrum', {});
      },

      // Static round peg on the wall; o.tap makes it removable.
      peg(x, y, o = {}) {
        return add(M.Bodies.circle(x, y, o.r || 7, { isStatic: true, friction: 0.5 }), 'peg', { r: o.r || 7, ...o });
      },

      // Laundry basket: an open-topped U made of three parts.
      // o.tilt tilts the floor (degrees, right side lower); o.open leaves out the right wall.
      basket(x, y, w, h, o = {}) {
        const t = 8;
        const parts = [
          M.Bodies.rectangle(x, y + h / 2 - t / 2, w, t, { angle: (o.tilt || 0) * Math.PI / 180 }),
          M.Bodies.rectangle(x - w / 2 + t / 2, y, t, h),
        ];
        if (!o.open) parts.push(M.Bodies.rectangle(x + w / 2 - t / 2, y, t, h));
        const b = M.Body.create({ parts, friction: 0.5, frictionAir: 0.02, collisionFilter: { group: o.group || 0, category: 1, mask: 0xffff } });
        M.Body.setDensity(b, o.density ?? 0.002);
        if (o.upright) M.Body.setInertia(b, Infinity);   // hangs level, never tips
        return add(b, o.kind || 'basket', { ...o, w, h });
      },

      // ---- ropes and pins ----
      // String from a point on `body` (offset in the body's own frame) to a fixed world point,
      // or to a point on another body (o.toBody). Cuttable unless o.cut === false.
      string(body, offset, anchor, o = {}) {
        const c = M.Constraint.create({
          bodyA: body, pointA: offset,
          bodyB: o.toBody, pointB: anchor,
          stiffness: o.stiffness ?? 1, damping: o.damping ?? 0.02, length: o.length,
        });
        M.Composite.add(world, c);
        const s = { c, kind: o.kind || 'string', id: o.id, cut: o.cut !== false, drawFrom: o.drawFrom };
        L.strings.push(s);
        if (o.id) L.byId[o.id] = s;
        return s;
      },
      bungee(body, offset, anchor, o = {}) {
        return kit.string(body, offset, anchor, { stiffness: 0.01, damping: 0.08, kind: 'bungee', cut: false, ...o });
      },

      // A pin through `body` at world point (x, y). Hinges stay; pins (o.pull) can be tapped out.
      pin(body, x, y, o = {}) {
        const c = M.Constraint.create({
          bodyA: body, pointA: { x: x - body.position.x, y: y - body.position.y },
          pointB: { x, y }, stiffness: 1, length: 0,
        });
        M.Composite.add(world, c);
        const p = { c, kind: o.pull ? 'pin' : 'hinge', id: o.id, x, y };
        L.pins.push(p);
        if (o.id) L.byId[o.id] = p;
        return p;
      },

      // Join two bodies at world point (x, y), like a hinge between them. o.pull makes it a
      // pin that can be tapped out. Bodies in o.group (a negative number) don't collide.
      join(a, b, x, y, o = {}) {
        const c = M.Constraint.create({
          bodyA: a, pointA: { x: x - a.position.x, y: y - a.position.y },
          bodyB: b, pointB: { x: x - b.position.x, y: y - b.position.y }, stiffness: 1, length: 0,
        });
        M.Composite.add(world, c);
        const p = { c, kind: o.pull ? 'pin' : 'hinge', id: o.id, x, y };
        L.pins.push(p);
        if (o.id) L.byId[o.id] = p;
        return p;
      },

      // Glue `a` onto `b` (two hidden links), so it rides along without sliding.
      // Knocking `a` out removes the glue too.
      weld(a, b) {
        // a and b stop colliding with each other (shared negative group), so only the glue holds a
        const g = b.collisionFilter.group < 0 ? b.collisionFilter.group : -(L.welds.groupN = (L.welds.groupN || 49) + 1);
        b.collisionFilter.group = g; a.collisionFilter.group = g;
        for (const dx of [-8, 8]) {
          const x = a.position.x + dx, y = a.position.y;
          const c = M.Constraint.create({
            bodyA: a, pointA: { x: dx, y: 0 },
            bodyB: b, pointB: { x: x - b.position.x, y: y - b.position.y }, stiffness: 1, length: 0,
          });
          M.Composite.add(world, c);
          L.welds.push({ c, a });
        }
      },

      // ---- build mode ----
      // A board the player drags into place before pressing Go. It waits at (x, y) in the tray.
      // Once placed it is fixed (static); Hazel slides on it without grip.
      piece(id, x, y, w, o = {}) {
        const b = M.Bodies.rectangle(x, y, w, o.h || 12, { isStatic: true, friction: 0, frictionStatic: 0, angle: (o.angle || 0) * Math.PI / 180 });
        add(b, o.kind || 'piece', { id, w, h: o.h || 12 });
        b.plugin.piece = true; b.plugin.home = { x, y, angle: b.angle };
        b.collisionFilter.mask = 0;          // ghosts while in the tray; solid once placed
        L.pieces = L.pieces || [];
        L.pieces.push(b);
        return b;
      },
      // A gear the player drags onto a peg before pressing Go (it snaps onto the nearest free peg).
      gearPiece(id, x, y, r, o = {}) {
        const b = M.Bodies.circle(x, y, r, { isStatic: true });
        add(b, 'gearpiece', { id, r, w: r * 2, h: r * 2 });
        b.collisionFilter.mask = 0;
        Object.assign(b.plugin, { piece: true, gear: r, teeth: o.teeth || Math.round(r / 3), spin: 0, home: { x, y, angle: 0 }, color: o.color });
        L.pieces = L.pieces || [];
        L.pieces.push(b);
        return b;
      },
      // pegs that gears snap onto
      gearPeg(x, y) { (L.pegs = L.pegs || []).push({ x, y }); kit.peg(x, y, { r: 5 }).collisionFilter.mask = 0; },
      // Hazel waits, frozen, until the player presses Go.
      holdHazel() { L.held = true; M.Body.setStatic(L.hazel, true); },

      // ---- magnets ----
      // A magnet the player switches on and off by tapping it. Bodies with plugin.metal are
      // pulled toward it while it's on (only sideways if they also have plugin.rail).
      magnet(id, x, y, o = {}) {
        // o.hang: it swings on a chain instead of being fixed, and other magnets can pull it.
        const b = M.Bodies.rectangle(x, y, o.w || 44, o.h || 30, {
          isStatic: !o.hang, angle: (o.angle || 0) * Math.PI / 180,
          density: o.density ?? 0.002, frictionAir: o.air ?? 0.01,
        });
        add(b, 'magnet', { id, tap: true, w: o.w || 44, h: o.h || 30 });
        b.plugin.magnet = { on: !!o.on, range: o.range ?? 200, pull: o.pull ?? 1, round: !!o.round, hold: !!o.hold };
        b.collisionFilter.mask = o.solid ? 0xffff : 0;
        if (o.hang) { M.Body.setInertia(b, Infinity); b.plugin.metal = true; }
        L.magnets = L.magnets || [];
        L.magnets.push(b);
        return b;
      },

      // ---- wheels and machines ----
      // Run f(M, L) every physics step (like a per-frame callback), before the engine moves.
      tick(f) { (L.ticks = L.ticks || []).push(f); },
      // Keep `b` sliding straight up and down at its current x (a lift in a shaft).
      slider(b) {
        const x = b.position.x;
        M.Body.setInertia(b, Infinity);
        kit.tick(() => { if (b.position.x !== x) M.Body.setPosition(b, { x, y: b.position.y }); M.Body.setVelocity(b, { x: 0, y: b.velocity.y }); });
      },
      // A wheel drawn at (x, y): a pulley, a gear or a cart wheel. Ghost (nothing collides).
      // o.teeth draws gear teeth; o.spin is read by the drawing code (radians).
      wheel(id, x, y, r, o = {}) {
        const b = M.Bodies.circle(x, y, r, { isStatic: true });
        b.collisionFilter.mask = 0;
        add(b, o.kind || 'wheel', { id, r, ...o });
        b.plugin.teeth = o.teeth || 0; b.plugin.spin = 0; b.plugin.color = o.color; b.plugin.top = !!o.top;
        return b;
      },
      // A rope from a point on `a`, up over pulley wheel wa, across to wheel wb and down to a
      // point on `b`. It can go slack but never stretch. (Python analogy: a constraint we
      // enforce ourselves each step, since Matter.js has no pulley.)
      pulley(a, pa, b, pb, wa, wb) {
        const wpt = (w, side) => ({ x: w.position.x + side * w.plugin.r, y: w.position.y });
        const A = () => M.Vector.add(a.position, M.Vector.rotate(pa, a.angle));
        const B = () => M.Vector.add(b.position, M.Vector.rotate(pb, b.angle));
        const sa = Math.sign(A().x - wa.position.x) || -1, sb = Math.sign(B().x - wb.position.x) || 1;
        const len0 = () => M.Vector.magnitude(M.Vector.sub(wpt(wa, sa), A())) + M.Vector.magnitude(M.Vector.sub(wpt(wb, sb), B()));
        const p = { a, b, A, B, wa, wb, sa, sb, len: len0(), wpt };
        (L.pulleys = L.pulleys || []).push(p);
        let lastA = A().y;
        kit.tick(() => {
          const pA = A(), pB = B(), ta = wpt(wa, sa), tb = wpt(wb, sb);
          const dA = M.Vector.sub(ta, pA), dB = M.Vector.sub(tb, pB);
          const la = M.Vector.magnitude(dA) || 1, lb = M.Vector.magnitude(dB) || 1;
          const ex = la + lb - p.len;
          // spin the wheels as the rope runs over them, for looks
          wa.plugin.spin += (pA.y - lastA) / wa.plugin.r; wb.plugin.spin -= (pA.y - lastA) / wb.plugin.r; lastA = pA.y;
          if (ex <= 0) return;
          const ua = M.Vector.div(dA, la), ub = M.Vector.div(dB, lb);
          const ia = a.isStatic ? 0 : 1 / a.mass, ib = b.isStatic ? 0 : 1 / b.mass;
          if (ia + ib === 0) return;
          const rate = -(M.Vector.dot(a.velocity, ua) + M.Vector.dot(b.velocity, ub));
          if (rate > 0) {
            const lam = rate / (ia + ib);
            if (ia) M.Body.setVelocity(a, M.Vector.add(a.velocity, M.Vector.mult(ua, lam * ia)));
            if (ib) M.Body.setVelocity(b, M.Vector.add(b.velocity, M.Vector.mult(ub, lam * ib)));
          }
          if (ia) M.Body.setPosition(a, M.Vector.add(a.position, M.Vector.mult(ua, ex * ia / (ia + ib))));
          if (ib) M.Body.setPosition(b, M.Vector.add(b.position, M.Vector.mult(ub, ex * ib / (ia + ib))));
        });
        return p;
      },

      done(extra = {}) { return Object.assign(L, extra); },
    };
    return kit;
  }

  // ---- actions (used by taps in game.js and by the headless tester) ----
  function removePart(M, world, L, b) {
    M.Composite.remove(world, b);
    L.parts = L.parts.filter((p) => p !== b);
    L.gripOn = L.gripOn.filter((p) => p !== b);
    for (const w of L.welds.filter((w) => w.a === b)) M.Composite.remove(world, w.c);
    L.welds = L.welds.filter((w) => w.a !== b);
  }
  function cutString(M, world, L, s) {
    M.Composite.remove(world, s.c);
    L.strings = L.strings.filter((x) => x !== s);
  }
  function pullPin(M, world, L, p) {
    M.Composite.remove(world, p.c);
    L.pins = L.pins.filter((x) => x !== p);
  }
  // Perform an action by id: a part is knocked out, a string is cut, a pin is pulled.
  // Put a build-mode piece at (x, y), turned `deg` degrees. Allowed only before Go.
  function place(M, L, id, x, y, deg = 0) {
    const b = L.byId[id];
    if (!L.held || !b || !b.plugin.piece) return false;
    if (b.plugin.gear) {
      // gears snap onto the nearest free peg nearby; dropped anywhere else they're just set aside
      const free = (L.pegs || []).filter((p) => !L.pieces.some((o) => o !== b && o.plugin.onPeg === p));
      let best = null, bd = 34;
      for (const p of free) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
      b.plugin.onPeg = best;
      M.Body.setPosition(b, best ? { x: best.x, y: best.y } : { x, y });
      b.plugin.placed = !!best;
      return true;
    }
    M.Body.setPosition(b, { x, y });
    M.Body.setAngle(b, deg * Math.PI / 180);
    const h = b.plugin.home;
    b.plugin.placed = Math.hypot(x - h.x, y - h.y) > 4 || Math.abs(b.angle - h.angle) > 0.01;
    b.collisionFilter.mask = b.plugin.placed ? 0xffff : 0;
    return true;
  }
  // Let Hazel go (the Go button).
  function go(M, L) {
    if (!L.held) return;
    L.held = false;
    M.Body.setStatic(L.hazel, false);
    M.Body.setVelocity(L.hazel, { x: 0, y: 0 });
  }
  // Magnets: pull metal bodies. A spring near the magnet's center, a steady pull further out,
  // nothing beyond its range. Called every step from grip().
  function magnetForces(M, L) {
    if (!L.magnets) return;
    const metal = L.parts.filter((b) => b.plugin.metal);
    for (const m of L.magnets) {
      const mg = m.plugin.magnet;
      if (!mg.on) continue;
      for (const b of metal) {
        if (b === m) continue;
        const dx = m.position.x - b.position.x, dy = b.plugin.rail ? 0 : m.position.y - b.position.y;
        const d = Math.hypot(dx, dy);
        if (d > mg.range || d < 0.01) continue;
        // magnets pull each other three times harder than they pull plain metal
        const a = 0.0006 * mg.pull * (b.plugin.magnet ? 3 : 1) * Math.min(1, d / 40);   // gravity is 0.001 on this scale
        M.Body.applyForce(b, b.position, { x: b.mass * a * dx / d, y: b.mass * a * dy / d });
        if (d < 60) { const k = mg.hold && d < 30 ? 0.85 : 0.96; M.Body.setVelocity(b, { x: b.velocity.x * k, y: b.velocity.y * k }); }  // settles (a holding magnet settles fast)
      }
    }
  }
  function toggleMagnet(L, m) { m.plugin.magnet.on = !m.plugin.magnet.on; }

  function act(M, world, L, id) {
    if (id === 'go') return go(M, L);
    const t = L.byId[id];
    if (t && t.plugin && t.plugin.magnet) return L.held ? undefined : toggleMagnet(L, t);   // magnets wait for Go
    // machine parts (a crank, a switch...) run their own code; o.tapHeld lets them work before Go
    if (t && t.plugin && t.plugin.onTap) return L.held && !t.plugin.tapHeld ? false : t.plugin.onTap();
    if (!t) throw new Error('No such thing: ' + id);
    if (t.c && t.kind === 'pin') pullPin(M, world, L, t);
    else if (t.c) cutString(M, world, L, t);
    else removePart(M, world, L, t);
  }

  // ---- rules ----
  // Everything Hazel is touching right now, read from the engine's list of contacts.
  // (Matter's Query.collides misses resting contacts on slopes, so we don't use it.)
  function touching(L) {
    const set = new Set();
    for (const p of L.engine.pairs.list) {
      if (!p.isActive) continue;
      const a = p.bodyA.parent, b = p.bodyB.parent;
      // add both the whole body and the part touched (the pillow is a part of a bed cart)
      if (a === L.hazel) { set.add(b); set.add(p.bodyB); } else if (b === L.hazel) { set.add(a); set.add(p.bodyA); }
    }
    return set;
  }

  // Matter.js friction is "sticky" at slow speeds, so instead Hazel has no friction at all
  // and we hold her in place ourselves while she's on a surface flatter than `gripDeg`.
  // Call once per physics step (like a per-frame callback in pygame).
  function grip(M, L, gripDeg = 8) {
    magnetForces(M, L);
    if (L.ticks) for (const f of L.ticks) f(M, L);
    if (L.held) return;
    const h = L.hazel, now = touching(L);
    L.gripDeg = gripDeg;
    let held = null;
    // Contact with a slope can flicker on and off for a frame or two while she rests on it;
    // in levels marked steadyGrip, keep holding her through that so she doesn't creep away.
    const slow = h.speed < 1.5;
    let graced = null;
    if (L.steadyGrip && L.gripAt && slow && L.gripGrace > 0 && !now.has(L.gripAt.b)) { L.gripGrace--; graced = L.gripAt.b; now.add(graced); }
    for (const b of L.gripOn) {
      if (Math.abs(b.angle) < gripDeg * Math.PI / 180 && Math.abs(b.angularVelocity) < 0.01 && now.has(b)) {
        M.Body.setVelocity(h, { x: b.velocity.x, y: Math.max(h.velocity.y, b.velocity.y) });
        // On a slope she'd still creep downhill a hair each step, so remember where she is
        // along the surface and put her back there (only along it; up and down stay free).
        const dx = Math.cos(b.angle), dy = Math.sin(b.angle);
        const u = (h.position.x - b.position.x) * dx + (h.position.y - b.position.y) * dy;
        if (L.gripAt && L.gripAt.b === b) {
          const du = L.gripAt.u - u;
          if (Math.abs(du) < 3) M.Body.setPosition(h, { x: h.position.x + du * dx, y: h.position.y + du * dy });
          else L.gripAt.u = u;
        } else L.gripAt = { b, u };
        if (b !== graced) L.gripGrace = 8;
        held = b;
        break;
      }
    }
    if (!held) L.gripAt = null;
    // The soft pillow soaks up some of her speed each step (L.sink: 1 = none, 0.9 = a lot).
    if (L.sink < 1 && now.has(L.pillow)) {
      // (getVelocity reads her real motion; h.velocity can be stale after a collision push,
      // and feeding that back in can leave her spinning on the spot.)
      const v = M.Body.getVelocity(h), bv = M.Body.getVelocity(L.pillow.parent);  // (the bed may be rolling)
      M.Body.setVelocity(h, { x: bv.x + (v.x - bv.x) * L.sink, y: Math.min(v.y, bv.y + 2) });
      M.Body.setAngularVelocity(h, M.Body.getAngularVelocity(h) * 0.8);
      // Once she's slowed down on the pillow she can't tumble any more. (Matter.js can
      // otherwise get a frictionless box stuck spinning in place on a rounded surface.)
      if (Math.abs(v.x - bv.x) < 1.5 && h.inertia !== Infinity) { L.hazelInertia = h.inertia; M.Body.setInertia(h, Infinity); }
    } else if (L.hazelInertia && !now.has(L.pillow)) {
      M.Body.setInertia(h, L.hazelInertia); L.hazelInertia = 0;
    }
  }

  // Decide how the attempt is going. Call once per physics step, after grip().
  // Returns null while undecided, 'bed' for a win, or a miss reason:
  // 'wrong-way', 'fell', 'bonk' (crashed into the side of the bed) or 'stuck'.
  // Like a Python generator that keeps state between calls, it stores its counters on L.
  function judge(M, L) {
    if (L.held) return null;
    const h = L.hazel, bed = L.bed, pb = L.pillow.bounds, now = touching(L);
    if (L.still === undefined) Object.assign(L, { still: 0, rest: 0, moved: false });
    const onBed = Math.abs(h.position.x - bed.x) < bed.w / 2 && h.position.y < bed.top + 5 && h.position.y > bed.top - 60;
    if (h.speed > 1) L.moved = true;
    const wrong = L.wrongWayX !== undefined && h.position.x < L.wrongWayX;
    if (!onBed && (h.bounds.max.y > FLOOR_Y - 4 || h.position.x > 840 || h.position.x < -40)) return wrong ? 'wrong-way' : 'fell';
    // Hitting the side of the bed (below the pillow's top) means she came in too low or too fast.
    const beside = h.position.x < pb.min.x || h.position.x > pb.max.x;
    if (beside && h.bounds.max.y > bed.top + 6 && L.bedParts.some((b) => now.has(b))) {
      M.Body.setVelocity(h, { x: h.position.x < bed.x ? -2.5 : 2.5, y: -3 });
      M.Body.setAngularVelocity(h, h.position.x < bed.x ? -0.12 : 0.12);
      return 'bonk';
    }
    // Stuck = came to rest somewhere other than the bed. Resting on a grip surface (the beam,
    // a shelf, the basket) doesn't count: the player may still have moves to make.
    // (only while that surface is still nearly level: wedged on a steep board is stuck)
    const onGrip = L.gripOn.some((b) => now.has(b) && Math.abs(b.angle) < ((L.gripDeg || 8) + 2) * Math.PI / 180);
    if (L.moved && !onBed && !onGrip && h.speed < 0.15) { if (++L.rest > 90) return wrong ? 'wrong-way' : 'stuck'; } else L.rest = 0;
    // (speed measured against the bed, which may be rolling along)
    const bv = L.pillow.parent.velocity, rel = Math.hypot(h.velocity.x - bv.x, h.velocity.y - bv.y);
    if (onBed && rel < 0.4) { if (++L.still > 40) return 'bed'; } else L.still = 0;
    return null;
  }

  window.NAP = { FLOOR_Y, BALL_R, makeKit, act, place, go, toggleMagnet, touching, removePart, cutString, pullPin, grip, judge };
})();
