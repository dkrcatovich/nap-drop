// Level layouts. Each level is a function that adds bodies to a Matter.js world.
// Think of this like a Python module of "level factory" functions: game.js calls
// LEVELS[0].build(Matter, world) and gets back the important pieces.
// The play area is always 800 wide x 600 tall; the floor top is at y = 560.
(() => {
  'use strict';
  const FLOOR_Y = 560;
  const BALL_R = 18;

  // A pyramid of tennis balls, `rows` tall, centred on x. Returns the list of balls.
  function pyramid(M, cx, rows, label) {
    const balls = [];
    const dy = BALL_R * Math.sqrt(3);          // vertical gap between rows of a snug stack
    for (let r = 0; r < rows; r++) {           // r = 0 is the bottom row
      const n = rows - r;
      for (let i = 0; i < n; i++) {
        const x = cx + (i - (n - 1) / 2) * BALL_R * 2;
        const y = FLOOR_Y - BALL_R - r * dy;
        balls.push(M.Bodies.circle(x, y, BALL_R, {
          label: 'ball', friction: 0.9, frictionStatic: 4, restitution: 0.05, density: 0.002,
          inertia: Infinity,   // no spinning, so the beam can't roll off the top ball
          // The bottom row is pinned in place (like balls nestled in carpet) so the stack
          // doesn't slowly splay apart. Knocking one out still drops everything above it.
          isStatic: r === 0,
          plugin: { pyramid: label, row: r },
        }));
      }
    }
    return balls;
  }

  const LEVELS = [
    {
      name: 'Tennis Ball Towers',
      gripDeg: 8,          // Hazel stays put until the beam tilts more than this (one row off = 7.4 degrees)
      // Positions and sizes, gathered here so they're easy to tweak (like constants at the top
      // of a Python script). After changing them, run `node tools/check.js` to re-test the level.
      layout: {
        rows: 5,                       // tennis-ball pyramid height
        leftX: 150, rightX: 430,       // pyramid centres
        beamX: 275, beamL: 390,        // beam centre and length
        hazelX: 170,                   // where Hazel starts on the beam
        toteX: 608, toteW: 150, toteH: 50, pillowH: 28,
        air: 0.004,                    // air drag on Hazel
        sink: 0.93,                    // how much the pillow slows her each step (1 = not at all)
      },
      build(M, world, over = {}) {
        const P = Object.assign({}, this.layout, over);
        const rows = P.rows;
        const left = pyramid(M, P.leftX, rows, 'L');
        const right = pyramid(M, P.rightX, rows, 'R');
        const topY = FLOOR_Y - BALL_R - (rows - 1) * BALL_R * Math.sqrt(3) - BALL_R;  // top of the top ball

        const beamT = 14, beamL = P.beamL;
        const beam = M.Bodies.rectangle(P.beamX, topY - beamT / 2, beamL, beamT, {
          label: 'beam', friction: 0.6, frictionStatic: 0.3, density: 0.003, restitution: 0,
        });

        // Hazel's physics shape is a simple box; the drawing is laid over it.
        const hazel = M.Bodies.rectangle(P.hazelX, topY - beamT - 20, 64, 38, {
          label: 'hazel', friction: 0, frictionStatic: 0, frictionAir: P.air, density: 0.0015, restitution: 0.05,
          chamfer: { radius: 8 },
        });

        // The gray storage tote with the big pink pillow on top.
        const toteX = P.toteX, toteW = P.toteW, toteH = P.toteH;
        const tote = M.Bodies.rectangle(toteX, FLOOR_Y - toteH / 2, toteW, toteH, {
          isStatic: true, label: 'tote', friction: 0.8,
        });
        const pillowW = 176, pillowH = P.pillowH;
        const pillowY = FLOOR_Y - toteH - pillowH / 2;
        const pillow = M.Bodies.rectangle(toteX, pillowY, pillowW, pillowH, {
          isStatic: true, label: 'pillow', friction: 1, frictionStatic: 5, restitution: 0,
          chamfer: { radius: 14 },
        });

        const floor = M.Bodies.rectangle(400, FLOOR_Y + 40, 2000, 80, { isStatic: true, label: 'floor', friction: 0.8 });
        const wallL = M.Bodies.rectangle(-30, 300, 60, 1200, { isStatic: true, label: 'wall' });

        M.Composite.add(world, [floor, wallL, tote, pillow, ...left, ...right, beam, hazel]);
        return {
          hazel, beam, tote, pillow, balls: [...left, ...right],
          sink: P.sink,
          bed: { x: toteX, w: pillowW, top: pillowY - pillowH / 2 },
        };
      },
    },
  ];

  // Matter.js friction is "sticky" at slow speeds, so instead Hazel has no friction at all
  // and we hold her in place ourselves while the beam is flatter than `gripDeg`.
  // Call once per physics step (like a per-frame callback in pygame).




  function grip(M, L, gripDeg) {
    const touching = M.Query.collides(L.hazel, [L.beam]).length > 0;
    if (touching && Math.abs(L.beam.angle) < gripDeg * Math.PI / 180) {
      M.Body.setVelocity(L.hazel, { x: L.beam.velocity.x, y: Math.max(L.hazel.velocity.y, L.beam.velocity.y) });
    }
    // The soft pillow soaks up some of her speed each step (L.sink: 1 = none, 0.9 = a lot).
    if (L.sink < 1 && M.Query.collides(L.hazel, [L.pillow]).length > 0) {
      M.Body.setVelocity(L.hazel, { x: L.hazel.velocity.x * L.sink, y: L.hazel.velocity.y });
      M.Body.setAngularVelocity(L.hazel, L.hazel.angularVelocity * 0.8);
    }
    return touching;
  }

  // Decide how the attempt is going. Call once per physics step, after grip().
  // Returns null while undecided, 'bed' for a win, or a miss reason:
  // 'wrong-way', 'fell', 'bonk' (crashed into the side of the bed) or 'stuck'.
  // Like a Python generator that keeps state between calls, it stores its counters on L.
  function judge(M, L) {
    const h = L.hazel, bed = L.bed, pb = L.pillow.bounds;
    if (L.still === undefined) Object.assign(L, { still: 0, rest: 0, moved: false });
    const onBed = Math.abs(h.position.x - bed.x) < bed.w / 2 && h.position.y < bed.top + 5 && h.position.y > bed.top - 60;
    if (h.speed > 1) L.moved = true;
    if (!onBed && (h.position.y > 530 || h.position.x > 840 || h.position.x < -40)) return h.position.x < 300 ? 'wrong-way' : 'fell';
    // Hitting the side of the pillow (below its top) means the slope was too steep.
    if (h.position.x < pb.min.x && h.bounds.max.y > bed.top + 6 && M.Query.collides(h, [L.pillow, L.tote]).length) {
      M.Body.setVelocity(h, { x: -2.5, y: -3 });
      M.Body.setAngularVelocity(h, -0.12);
      return 'bonk';
    }
    // Stuck = came to rest somewhere other than the bed. Standing on the beam doesn't count:
    // the beam just isn't tilted enough yet, so the player can keep tapping.
    const onBeam = M.Query.collides(h, [L.beam]).length > 0;
    if (L.moved && !onBed && !onBeam && h.speed < 0.05) { if (++L.rest > 90) return h.position.x < 300 ? 'wrong-way' : 'stuck'; } else L.rest = 0;
    if (onBed && h.speed < 0.2) { if (++L.still > 40) return 'bed'; } else L.still = 0;
    return null;
  }

  window.NAP_LEVELS = LEVELS;
  window.NAP_GRIP = grip;
  window.NAP_JUDGE = judge;
  window.NAP_CONST = { FLOOR_Y, BALL_R };
})();
