// The levels. Each one builds its room with the kit from kit.js.
//
// Python analogy: LEVELS is a list of dicts. Each has a `build(k, P)` function: `k` is the
// building kit and `P` is the level's `layout` (positions and sizes gathered at the top so
// they're easy to tweak, like constants in a Python script). `tests` are tap sequences that
// tools/check.js replays to make sure the level still works after you change something:
//   ids separated by commas happen one second apart; "a+b" means both at the same instant.
(() => {
  'use strict';

  const LEVELS = [
    // ------------------------------------------------------------------ 1
    {
      name: 'Tennis Ball Towers',
      par: 2,
      layout: { rows: 5, leftX: 150, rightX: 430, beamX: 275, beamL: 390, hazelX: 170, bedX: 608 },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        k.pyramid(P.leftX, P.rows, 'L');
        const top = k.pyramid(P.rightX, P.rows, 'R');
        k.plank(P.beamX, top - 7, P.beamL, 14, { id: 'beam', grip: true });
        k.hazel(P.hazelX, top - 34);
        return { wrongWayX: 300 };
      },
      tests: [
        ['R14', null, 'one row off the right: too gentle, Hazel stays put'],
        ['R14,R13,R12', 'bed', 'two rows off the right: just right'],
        ['R0,R1', 'bed', 'two bottom balls: the 2-tap solution'],
        ['R14,R13+R12+R11+R10+R9', 'bonk', 'three rows at once: too steep'],
        ['L14,L13,L12', 'wrong-way', 'tilted left'],
      ],
    },

    // ------------------------------------------------------------------ 2
    {
      name: 'Hippo Catapult',
      par: 1,
      gripDeg: 25,
      layout: {
        pivotX: 360, pivotY: 500, plankL: 320,
        rodY: 100,
        // toys are drawn 1.6x and the books 1.3x; density is per area, so mass stays as tuned
        clam: { x: 200, y: 250, density: 0.004 / 2.56 },
        hippo: { x: 240, y: 210, density: 0.03 / 2.56 },
        books: { x: 290, y: 170, density: 0.11 / 1.69 },
        bedX: 660,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        k.fulcrum(P.pivotX, P.pivotY + 6, 70);
        const half = P.plankL / 2;
        const drop = k.FLOOR_Y - 6 - P.pivotY;              // right end rests on the floor
        const ang = Math.asin(drop / half);
        const plank = k.plank(P.pivotX, P.pivotY, P.plankL, 12, { id: 'seesaw', angle: ang * 180 / Math.PI, grip: true, density: 0.002 });
        k.pin(plank, P.pivotX, P.pivotY);
        // Hazel sits near the low (right) end, standing on the slope
        const d = half - 40;
        const hx = P.pivotX + Math.cos(ang) * d, hy = P.pivotY + Math.sin(ang) * d;
        k.hazel(hx + Math.sin(ang) * 26, hy - Math.cos(ang) * 26);
        k.M.Body.setAngle(k.L.hazel, ang);
        // three things hanging from the curtain rod on strings, over the high (left) end
        const hang = (kind, Q) => {
          const b = kind === 'books'
            ? k.box('books', Q.x, Q.y, 60, 44, { id: kind, density: Q.density, ghost: true })
            : k.toy(kind, Q.x, Q.y, { id: kind, density: Q.density, ghost: true, size: 1.6 });
          k.string(b, { x: 0, y: -b.plugin.h / 2 }, { x: Q.x, y: P.rodY }, { id: 'cut-' + kind });
        };
        hang('clam', P.clam);
        hang('hippo', P.hippo);
        hang('books', P.books);
        return { rodY: P.rodY, rodX0: 120, rodX1: 360, decor: { picture: false } };
      },
      tests: [
        ['cut-hippo', 'bed', 'the hippo is just right'],
        ['cut-clam', 'miss', 'the clam is too light: she plops off the end'],
        ['cut-books', 'miss', 'the books are too heavy: she sails over the bed'],
      ],
    },
    // ------------------------------------------------------------------ 3
    {
      name: 'Drawbridge',
      par: 3,
      layout: {
        shelfX: 125, shelfY: 250, shelfW: 250, shelfAngle: 12,
        boardL: 200, boardStart: -84,     // the board starts nearly upright (degrees from flat)
        peg1Angle: 3, peg2Angle: 25, pegDist: 170,
        bookX: 205, hazelX: 115,
        dresserX: 545, dresserTop: 458, bedX: 535,
      },
      build(k, P) {
        k.room();
        const rad = (d) => d * Math.PI / 180;
        // a sloping wall shelf; Hazel would slide off if the book weren't in the way
        const sa = rad(P.shelfAngle);
        k.plank(P.shelfX, P.shelfY, P.shelfW, 14, { fixed: true, angle: P.shelfAngle, grip: true });
        const surf = (x) => P.shelfY + (x - P.shelfX) * Math.tan(sa) - 7 / Math.cos(sa);
        const hx = P.shelfX + Math.cos(sa) * P.shelfW / 2 + 2, hy = surf(hx) + 8;   // hinge at the shelf's end, board top just below the shelf top
        k.box('book', P.bookX, surf(P.bookX) - 22, 18, 44, { id: 'book', tap: true, density: 0.006, angle: P.shelfAngle, color: '#3d6fb6' });
        k.hazel(P.hazelX, surf(P.hazelX) - 20);
        k.M.Body.setAngle(k.L.hazel, sa);
        // the drawbridge board, hinged at the shelf's end and pinned upright at its top
        const ba = rad(P.boardStart), half = P.boardL / 2;
        const board = k.plank(hx + Math.cos(ba) * half, hy + Math.sin(ba) * half, P.boardL, 12, { id: 'board', angle: P.boardStart, grip: true, density: 0.003 });
        k.pin(board, hx, hy);
        k.pin(board, hx + Math.cos(ba) * (P.boardL - 8), hy + Math.sin(ba) * (P.boardL - 8), { pull: true, id: 'pin' });
        // two brass pegs on the wall that the board can land on
        const peg = (deg, id) => {
          const a = rad(deg);
          k.peg(hx + Math.cos(a) * P.pegDist - Math.sin(a) * 13, hy + Math.sin(a) * P.pegDist + Math.cos(a) * 13, { tap: true, id });
        };
        peg(P.peg1Angle, 'peg1');
        peg(P.peg2Angle, 'peg2');
        // the bed sits on a dresser
        const dresser = k.box('dresser', P.dresserX, (P.dresserTop + k.FLOOR_Y) / 2, 210, k.FLOOR_Y - P.dresserTop, { fixed: true });
        k.bed(P.bedX, P.dresserTop);
        k.L.bedParts.push(dresser);
        return { decor: { picture: false, windowX: 590, windowY: 90 } };
      },
      tests: [
        ['peg1,pin,book', 'bed', 'pull the high peg, then the pin, then the book'],
        ['pin,book,peg1', 'bed', 'board lands flat, Hazel waits on it, then drop it lower'],
        ['pin,book', null, 'board lands nearly flat: Hazel waits on it'],
        ['peg1+peg2,pin,book', 'fell', 'no pegs: the board hangs straight down'],
      ],
    },
    // ------------------------------------------------------------------ 4
    {
      name: 'Laundry Lift',
      par: 4,
      layout: {
        rodY: 90, hookX: 380, basketY: 300, basketW: 170, basketH: 60, tilt: 10,
        bungeeLen: 60, stiffness: 0.01, damping: 0.3, anchorUp: 120,   // the cord is anchored above the rod so the basket hangs higher
        dresserX: 634, dresserTop: 400, cubbyH: 125, bedX: 564,
      },
      build(k, P) {
        k.room();
        // the cubby: a dresser with a shelf above it; the bed sits between them
        const dresser = k.box('dresser', P.dresserX, (P.dresserTop + k.FLOOR_Y) / 2, 320, k.FLOOR_Y - P.dresserTop, { fixed: true });
        k.bed(P.bedX, P.dresserTop, { toteH: 34, pillowH: 24 });
        k.L.bedParts.push(dresser);
        const shelf = k.plank(P.dresserX, P.dresserTop - P.cubbyH, 320, 14, { fixed: true, id: 'topshelf' });
        k.L.bedParts.push(shelf);
        // the laundry basket: floor sloping to the right, a gate on the right held shut by a pin
        const bx = P.hookX, by = P.basketY, w = P.basketW, h = P.basketH;
        const basket = k.basket(bx, by, w, h, { id: 'basket', density: 0.002, tilt: P.tilt, open: true, group: -1, upright: true });
        const gate = k.plank(bx + w / 2 - 4, by, 8, h, { kind: 'board', id: 'gate', density: 0.002, group: -1 });
        k.join(gate, basket, bx + w / 2 - 4, by - h / 2 + 4);                     // hinge at the top: a flap
        k.join(gate, basket, bx + w / 2 - 4, by + h / 2 - 14, { pull: true, id: 'pin' });  // pin at the bottom
        // it hangs from a ring on a bungee cord
        const ring = k.box('ring', bx, by - h / 2 - 60, 12, 12, { density: 0.002, ghost: true });
        k.bungee(ring, { x: 0, y: 0 }, { x: bx, y: P.rodY - P.anchorUp }, { stiffness: P.stiffness, damping: P.damping, length: P.bungeeLen, drawFrom: { x: bx, y: P.rodY } });
        k.string(basket, { x: -w / 2 + 4, y: -h / 2 }, { x: 0, y: 0 }, { toBody: ring, cut: false });
        k.string(basket, { x: w / 2 - 12, y: -h / 2 }, { x: 0, y: 0 }, { toBody: ring, cut: false });
        // a bag of tennis balls hangs under the basket as extra weight
        const bagY = by + h / 2 + 70;
        const bag = k.basket(bx - 20, bagY, 84, 72, { id: 'bag', kind: 'bag', density: 0.001, upright: true });
        k.string(bag, { x: 0, y: -36 }, { x: -20, y: h / 2 - 4 }, { toBody: basket, cut: false });
        const fy = bagY + 36 - 8 - 18;
        k.ball(bx - 38, fy, { id: 'b1' });
        k.ball(bx - 2, fy, { id: 'b2' });
        k.ball(bx - 38, fy - 36, { id: 'b3' });
        k.ball(bx - 2, fy - 36, { id: 'b4' });
        k.hazel(bx - 20, by + 4);
        return { rodY: P.rodY, rodX0: 250, rodX1: 470, decor: { picture: false, window: false } };
      },
      tests: [
        ['b1,b2,b3,pin', 'bed', 'three balls out: the basket floor lines up with the cubby'],
        ['b1,b2,pin', null, 'too low: the gate jams against the dresser'],
        ['b1,b2,b3,b4,pin', null, 'too high: the gate jams against the top shelf'],
      ],
    },
    // ------------------------------------------------------------------ 5
    {
      name: 'Balancing Act',
      par: 2,
      gripDeg: 10,
      layout: {
        pivotX: 330, pivotY: 440, plankL: 370, startAngle: -7, endAngle: 13,
        hazelD: -60,
        clam: { d: -110, mass: 1 }, books: { d: -150, mass: 9 },
        bucketD: 120, bucketMass: 1.3, hippoMass: 1.0, ropeLen: 24,
        bedX: 640,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX, k.FLOOR_Y, { toteH: 34, pillowH: 24 });
        k.L.engine.positionIterations = 20;   // heavy things on a long plank need extra solver passes
        k.L.engine.velocityIterations = 12;
        k.fulcrum(P.pivotX, P.pivotY + 6, 90);
        const half = P.plankL / 2, a0 = P.startAngle * Math.PI / 180, a1 = P.endAngle * Math.PI / 180;
        // the left end rests on a fixed stack of books; the right end comes down on a tappable post
        const lY = P.pivotY + Math.sin(-a0) * (half - 12) + 6;
        k.box('books', P.pivotX - Math.cos(a0) * (half - 12), (lY + k.FLOOR_Y) / 2, 50, k.FLOOR_Y - lY, { fixed: true });
        const rY = P.pivotY + Math.sin(a1) * (half - 8) + 6;
        k.box('post', P.pivotX + Math.cos(a1) * (half - 8), (rY + k.FLOOR_Y) / 2, 22, k.FLOOR_Y - rY, { id: 'post', tap: true, density: 0.01, friction: 1 });
        const plank = k.plank(P.pivotX, P.pivotY, P.plankL, 12, { id: 'seesaw', angle: P.startAngle, grip: true, density: 0.002, friction: 0 });
        k.pin(plank, P.pivotX, P.pivotY);
        // things glued on top of the plank, `d` along it from the pivot (negative = left)
        const nx = Math.sin(a0), ny = -Math.cos(a0);
        const at = (d, hh) => ({ x: P.pivotX + Math.cos(a0) * d + nx * (6 + hh), y: P.pivotY + Math.sin(a0) * d + ny * (6 + hh) });
        const item = (kind, Q, w, h, id) => {
          const p = at(Q.d, h / 2);
          const b = kind === 'clam'
            ? k.toy(kind, p.x, p.y, { id, size: w / 32, tap: true, friction: 1 })
            : k.box(kind, p.x, p.y, w, h, { id, tap: true, friction: 1 });
          k.M.Body.setMass(b, Q.mass);
          k.M.Body.setAngle(b, a0);
          k.weld(b, plank);
          return b;
        };
        item('books', P.books, 50, 40, 'books');
        item('clam', P.clam, 40, 30, 'clam');
        // a bucket hangs under the right side, with the hippo in it as extra weight
        const bx = P.pivotX + Math.cos(a0) * P.bucketD, byTop = P.pivotY + Math.sin(a0) * P.bucketD + 6;
        const bucket = k.basket(bx, byTop + P.ropeLen + 25, 60, 50, { id: 'bucket', kind: 'bucket', upright: true });
        k.M.Body.setMass(bucket, P.bucketMass);
        // one rope (two would stop the seesaw turning, since the bucket always hangs level)
        k.string(bucket, { x: 0, y: -25 }, { x: P.bucketD, y: 6 }, { toBody: plank, cut: false });
        const hippo = k.toy('hippo', bx, byTop + P.ropeLen + 25, { id: 'hippo', size: 1.1, tap: true });
        k.M.Body.setMass(hippo, P.hippoMass);
        const hp = at(P.hazelD, 20);
        k.hazel(hp.x, hp.y);
        k.M.Body.setAngle(k.L.hazel, a0);
        return { decor: { picture: true, pictureX: 120, pictureY: 120 } };
      },
      tests: [
        ['books,clam', 'bed', 'books then clam: the bucket wins, she slides gently into bed'],
        ['books+clam', 'bed', 'both at once works too'],
        ['clam,books', null, 'clam first: the seesaw dips, she slides to the low end and pins it down'],
        ['books', null, 'books alone: Hazel and the clam still outweigh the bucket'],
        ['books,clam,post', 'bonk', 'knocking out the post makes the slope too steep'],
        ['hippo,books,clam', null, 'without the hippo the bucket is too light'],
      ],
    },
    {
      name: 'Rube Goldberg Nap',
      par: 2,
      gripDeg: 10,
      layout: {
        hingeX: 240, boardY: 380, boardL: 300, dominoX: 520, stopX: 330, dropAngle: 14,
        rampA: { x1: 420, y1: 130, x2: 710, y2: 200 },
        rampB: { x1: 790, y1: 350, x2: 575, y2: 415 },
        stopperX: 690, ballDensity: 0.02, dominoDensity: 0.001, bedX: 632,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX, k.FLOOR_Y, { toteH: 34, pillowH: 24 });
        // two fixed ramps zig-zag down from the top right
        const ramp = (R, id) => {
          const cx = (R.x1 + R.x2) / 2, cy = (R.y1 + R.y2) / 2, len = Math.hypot(R.x2 - R.x1, R.y2 - R.y1);
          const ang = Math.atan2(R.y2 - R.y1, R.x2 - R.x1) * 180 / Math.PI;
          return k.plank(cx, cy, len, 10, { fixed: true, angle: ang > 90 ? ang - 180 : ang < -90 ? ang + 180 : ang, kind: 'shelf', id });
        };
        ramp(P.rampA, 'rampA');
        ramp(P.rampB, 'rampB');
        // the tennis ball waits at the top of ramp A, tied back to a nail
        const aAng = Math.atan2(P.rampA.y2 - P.rampA.y1, P.rampA.x2 - P.rampA.x1);
        const bx = P.rampA.x1 + 30, by = P.rampA.y1 + Math.tan(aAng) * 30 - 5 - 18;
        const ball = k.ball(bx, by, { id: 'ball', tap: false, spin: true, density: P.ballDensity, friction: 0.3 });
        k.string(ball, { x: 0, y: 0 }, { x: P.rampA.x1 - 30, y: by - 30 }, { id: 'rope' });
        k.peg(P.rampA.x1 - 30, by - 30, { r: 4 });
        // a book standing on ramp B blocks the way
        const bAng = Math.atan2(P.rampB.y2 - P.rampB.y1, P.rampB.x2 - P.rampB.x1);
        const t = (P.stopperX - P.rampB.x1) / (P.rampB.x2 - P.rampB.x1);
        const tilt = Math.atan2(P.rampB.y1 - P.rampB.y2, P.rampB.x1 - P.rampB.x2);   // ramp B's slope
        const ry = P.rampB.y1 + t * (P.rampB.y2 - P.rampB.y1);
        k.box('book', P.stopperX + Math.sin(tilt) * 27, ry - Math.cos(tilt) * 27, 16, 44,
          { id: 'stopper', tap: true, fixed: true, angle: tilt * 180 / Math.PI, color: '#3f7fbf' });
        // Hazel's board: hinged on the left, its right end propped up by a standing book (the domino)
        const half = P.boardL / 2;
        const board = k.plank(P.hingeX + half - 6, P.boardY, P.boardL, 12, { id: 'board', grip: true, density: 0.002, friction: 0 });
        k.pin(board, P.hingeX, P.boardY);
        const domH = k.FLOOR_Y - P.boardY - 6;
        k.box('domino', P.dominoX, k.FLOOR_Y - domH / 2, 18, domH, { id: 'domino', density: P.dominoDensity, friction: 0.4 });
        // the board comes down on a stack of books (tap it away and the board drops too far)
        const stopTop = P.boardY + Math.tan(P.dropAngle * Math.PI / 180) * (P.stopX - P.hingeX) + 6;
        k.box('books', P.stopX, (stopTop + k.FLOOR_Y) / 2, 40, k.FLOOR_Y - stopTop, { id: 'stop', tap: true, density: 0.01, friction: 1 });
        k.hazel(P.hingeX + 70, P.boardY - 6 - 20);
        return { decor: { picture: true, pictureX: 110, pictureY: 120 } };
      },
      tests: [
        ['stopper,rope', 'bed', 'clear the way, then cut the rope: ball rolls, knocks the domino, board tips'],
        ['rope,stopper', 'bed', 'cut first: the ball waits at the book, then rolls on'],
        ['rope', null, 'the blue book stops the ball'],
        ['stopper,rope,stop', 'miss', 'knocking out the book stack lets the board drop too far'],
        ['stop,stopper,rope', 'miss', 'same, done first'],
      ],
    },
    {
      name: 'Swing Time',
      group: 'Challenge',
      par: 2,
      gripDeg: 10,
      layout: {
        anchorX: 300, anchorY: 90, ropeLen: 200, pullX: 130, seatW: 110,
        air: 0.004, bedX: 625, toteW: 230, pillowW: 270,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX, k.FLOOR_Y, { toteW: P.toteW, pillowW: P.pillowW });
        const w = P.seatW;
        // start pulled back to the left, on the circle the rope allows
        const dx = P.pullX - P.anchorX, ry = P.anchorY + Math.sqrt(P.ropeLen * P.ropeLen - dx * dx);
        const rx = P.pullX;
        // a small hanger that always stays level, and the seat under it
        const ring = k.plank(rx, ry, w - 8, 8, { kind: 'board', density: 0.004, ghost: true, air: P.air, group: -1 });
        k.M.Body.setInertia(ring, Infinity);
        const sy = ry + 40;
        const seat = k.plank(rx, sy, w, 10, { id: 'seat', grip: true, density: 0.003, group: -1, air: P.air });
        // two short ropes hold the seat; cut the right one and the seat tips her off
        k.string(seat, { x: -w / 2 + 6, y: -4 }, { x: -w / 2 + 6, y: 0 }, { toBody: ring, cut: false });
        k.string(seat, { x: w / 2 - 6, y: -4 }, { x: w / 2 - 6, y: 0 }, { toBody: ring, id: 'rope' });
        // (one rope only: the bar never tips, and two ropes to one point would lock it in place)
        k.string(ring, { x: 0, y: 0 }, { x: P.anchorX, y: P.anchorY }, { cut: false });
        // tied back to a hook on the wall
        k.peg(20, ry - 40, { r: 5 });
        k.string(ring, { x: 0, y: 0 }, { x: 20, y: ry - 40 }, { id: 'hold' });
        k.hazel(rx, sy - 5 - 19);
        return { rodY: P.anchorY, rodX0: P.anchorX - 60, rodX1: P.anchorX + 60, decor: { picture: false } };
      },
      tests: [
        ['hold,rope@0.8', 'bed', 'cut while she swings fast toward the bed'],
        ['hold,rope@0.35', 'bed', 'early edge of the window'],
        ['hold,rope@1.1', 'bed', 'late edge of the window'],
        ['hold,rope@1.4', 'miss', 'too late: the swing is slowing down'],
        ['hold,rope@3.35', 'bed', 'or catch the next swing toward the bed'],
        ['rope', 'miss', 'cut before swinging: she slides off at the wall'],
      ],
    },
    {
      name: 'Double Bounce',
      group: 'Challenge',
      par: 2,
      gripDeg: 25,
      layout: {
        aX: 150, aY: 485, aL: 260, rodY: 90, m: 5,
        clam: { x: 270, y: 230, d: 0.004 / 2.56 },
        hippo: { x: 235, y: 195, d: 0.015 / 2.56 },
        books: { x: 195, y: 155, d: 0.04 / 1.69 },
        ballDensity: 0.001,
        shelfX: 270, shelfY: 315, canMass: 30, trayW: 80, lipH: 24, canOver: 6,
        bX: 470, bY: 500, bL: 300, hazelD: 40,
        bedX: 730,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        // a seesaw with one end down on the floor (dir 1: right end down, -1: left end down);
        // returns the plank and a helper to place things on it (d along it, up from its surface)
        const seesaw = (x, y, len, id, dir = 1) => {
          k.fulcrum(x, y + 6, 60);
          const half = len / 2, ang = dir * Math.asin((k.FLOOR_Y - 6 - y) / half);
          const plank = k.plank(x, y, len, 12, { id, angle: ang * 180 / Math.PI, grip: true, density: 0.002 });
          k.pin(plank, x, y);
          const at = (d, up) => ({ x: x + Math.cos(ang) * d + Math.sin(ang) * up, y: y + Math.sin(ang) * d - Math.cos(ang) * up, ang });
          return { plank, at, half };
        };
        const A = seesaw(P.aX, P.aY, P.aL, 'seesawA', -1);
        const B = seesaw(P.bX, P.bY, P.bL, 'seesawB');
        // the ball waits in A's spoon (low left end)
        const bp = A.at(-A.half + 40, 6 + 18);
        const shot = k.ball(bp.x, bp.y, { id: 'shot', tap: false, density: P.ballDensity * P.m });
        shot.collisionFilter.group = -9;   // flies straight past the hanging toys
        const lp0 = A.at(-A.half + 5, 6 + 9);
        k.weld(k.box('lip', lp0.x, lp0.y, 8, 18, { angle: lp0.ang * 180 / Math.PI, density: 0.002 }), A.plank);
        // a heavy paint can on a wall shelf, right at the edge over B's raised end
        const shelf = k.plank(P.shelfX - 25, P.shelfY, 70, 10, { fixed: true, kind: 'shelf' });
        const can = k.box('paintcan', P.shelfX + P.canOver, P.shelfY - 5 - 20, 34, 40, { id: 'can', friction: 0.3 });
        k.M.Body.setMass(can, P.canMass);
        for (const body of [shelf, can]) body.collisionFilter.mask = 0xffff & ~0x0004;   // falling toys pass by
        // B is pinned so it can't move yet
        const lp = B.at(B.half - 14, 0);
        k.pin(B.plank, lp.x, lp.y, { pull: true, id: 'lock' });
        const hp = B.at(B.half - P.hazelD, 6 + 20);
        k.hazel(hp.x, hp.y);
        k.M.Body.setAngle(k.L.hazel, hp.ang);
        const hang = (kind, Q) => {
          const b = kind === 'books'
            ? k.box('books', Q.x, Q.y, 60, 44, { id: kind, ghost: true })
            : k.toy(kind, Q.x, Q.y, { id: kind, ghost: true, size: 1.6 });
          k.M.Body.setDensity(b, Q.d * P.m);
          k.M.Body.setInertia(b, Infinity);   // lands flat, so the throw is the same every time
          b.collisionFilter.group = -9;
          b.collisionFilter.category = 0x0004;   // falling toys pass the shelf and can
          k.string(b, { x: 0, y: -b.plugin.h / 2 }, { x: Q.x, y: P.rodY }, { id: 'cut-' + kind });
        };
        hang('clam', P.clam);
        hang('hippo', P.hippo);
        hang('books', P.books);
        return { rodY: P.rodY, rodX0: 160, rodX1: 300, decor: { picture: false } };
      },
      tests: [
        ['lock,cut-hippo', 'bed', 'free seesaw B, then drop the hippo: ball knocks the can, can launches Hazel'],
        ['cut-hippo,lock', 'bed', 'pulling the pin while the ball is flying works too'],
        ['cut-hippo', 'miss', 'forgot the pin: the can lands on a locked seesaw'],
        ['lock,cut-clam', null, 'the clam barely lifts the ball'],
        ['lock,cut-books', null, 'the books throw the ball right over the can'],
      ],
    },
    {
      name: 'Bed on Wheels',
      group: 'Challenge',
      par: 3,
      gripDeg: 10,
      layout: {
        cartX: 300, cartMass: 6, cartFriction: 0.004,
        swingX: 200, swingY: 60, swingLen: 430, pullX: -160, ballR: 30, ballDensity: 0.03,
        shelfX: 470, shelfY: 230, shelfW: 150, stopX: 420,
      },
      build(k, P) {
        k.room();
        // the bed cart waits on the floor at the left
        k.bed(P.cartX, k.FLOOR_Y, { cart: true, toteH: 34, pillowH: 24, mass: P.cartMass, friction: P.cartFriction });
        // a heavy ball on a long rope, pulled back and tied to a hook; let it go and it whacks the cart
        const dx = P.pullX, dy = Math.sqrt(P.swingLen * P.swingLen - dx * dx);
        const wx = P.swingX + dx, wy = P.swingY + dy;
        const wb = k.M.Bodies.circle(wx, wy, P.ballR, { density: P.ballDensity, frictionAir: 0.002, restitution: 0.3 });
        wb.plugin = { kind: 'wrecker', r: P.ballR, id: 'wrecker' };
        k.M.Composite.add(k.L.engine.world, wb); k.L.parts.push(wb); k.L.byId.wrecker = wb;
        k.string(wb, { x: 0, y: 0 }, { x: P.swingX, y: P.swingY }, { cut: false });
        k.peg(12, wy - 40, { r: 5 });
        k.string(wb, { x: 0, y: 0 }, { x: 12, y: wy - 40 }, { id: 'leash' });
        // a doorstop on the floor that would stop the cart too early
        k.box('doorstop', P.stopX, k.FLOOR_Y - 14, 30, 28, { id: 'doorstop', tap: true, fixed: true });
        // Hazel's shelf on the right: a trapdoor hinged on its left, held up by a pin on its right
        k.box('post', P.shelfX - P.shelfW / 2 - 8, P.shelfY + 20, 16, 60, { fixed: true });
        const door = k.plank(P.shelfX, P.shelfY, P.shelfW, 12, { id: 'door', grip: true, density: 0.002 });
        k.pin(door, P.shelfX - P.shelfW / 2 + 6, P.shelfY);
        k.pin(door, P.shelfX + P.shelfW / 2 - 8, P.shelfY, { pull: true, id: 'trap' });
        k.hazel(P.shelfX + 10, P.shelfY - 6 - 20);
        return { rodY: P.swingY, rodX0: P.swingX - 60, rodX1: P.swingX + 60, decor: { picture: true, pictureX: 650, pictureY: 150, window: false } };
      },
      tests: [
        ['doorstop,leash,trap@2', 'bed', 'clear the doorstop, let the ball go, drop her as the bed rolls in'],
        ['doorstop,leash,trap@1.7', 'bed', 'early edge'],
        ['doorstop,leash,trap@2.3', 'bed', 'late edge'],
        ['doorstop,leash,trap@1.4', 'miss', 'too early: the bed isn\'t there yet'],
        ['doorstop,leash,trap@2.7', 'miss', 'too late: the bed has rolled past'],
        ['leash,trap@2.5', 'miss', 'the doorstop stops the bed short'],
        ['trap', 'miss', 'dropping her straight away'],
      ],
    },
    {
      name: 'Ramp Builder',
      group: 'Challenge',
      par: 1,
      layout: {
        shelfX: 110, shelfY: 170, shelfL: 160, shelfAngle: 12,
        caseX: 420, caseW: 110, caseTop: 290,
        bedX: 675,
        pieces: { long: 200, short: 140 },
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        // Hazel's shelf, high up on the left
        const a = P.shelfAngle * Math.PI / 180, sx = P.shelfX;
        k.plank(sx, P.shelfY, P.shelfL, 12, { fixed: true, kind: 'shelf', angle: P.shelfAngle });
        const up = P.shelfAngle < 0 ? 1 : -1;   // which end is higher
        k.box('post', sx + up * (P.shelfL / 2 - 4), P.shelfY + up * Math.tan(a) * (P.shelfL / 2) - 22, 10, 36, { fixed: true });   // a bracket on the wall
        k.hazel(sx + up * 30, P.shelfY + up * Math.tan(a) * 30 - 6 - 19);
        k.M.Body.setAngle(k.L.hazel, a);
        k.holdHazel();
        // a tall bookcase in the way
        const cs = k.box('dresser', P.caseX, (P.caseTop + k.FLOOR_Y) / 2, P.caseW, k.FLOOR_Y - P.caseTop, { fixed: true });
        k.L.bedParts.push(cs);
        // the boards wait in a rack on the wall
        k.piece('long', 560, 110, P.pieces.long);
        k.piece('short', 560, 150, P.pieces.short);
        return { decor: { picture: false, window: false } };
      },
      tests: [
        ['long=200/250/10+go', 'bed', 'one long board continues her slide over the bookcase'],
        ['short=290/260/10+go', 'bed', 'the short board works too, placed further along'],
        ['long=150/180/10+short=430/370/-10+go', 'bed', 'two boards also work'],
        ['go', 'miss', 'no boards: she hits the bookcase'],
        ['long=500/450/0+go', 'miss', 'a board on the far side does not help'],
      ],
    },
    {
      name: 'Magnet Crane',
      group: 'Challenge',
      par: 5,
      layout: {
        railY: 130, magY: 82, mags: [120, 340, 550], range: 260, pull: 2.5,
        trolleyMass: 4, basketY: 330, basketW: 130, basketH: 56, tilt: 10,
        bedX: 690,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        // the ceiling rail, with stops at both ends
        k.plank(400, P.railY, 720, 10, { fixed: true, kind: 'shelf', friction: 0.02 });
        k.box('post', 45, P.railY - 14, 10, 20, { fixed: true });
        k.box('post', 755, P.railY - 14, 10, 20, { fixed: true });
        // three magnets hang from the ceiling above it; the first one starts on
        P.mags.forEach((x, i) => {
          k.box('post', x, (P.magY - 15) / 2, 6, P.magY - 15, { fixed: true });
          k.magnet('m' + (i + 1), x, P.magY, { on: i === 0, range: P.range, pull: P.pull });
        });
        // the metal trolley rides on the rail
        const tx = P.mags[0];
        const trolley = k.box('trolley', tx, P.railY - 5 - 9, 54, 18, { id: 'trolley', friction: 0.02, air: 0.02 });
        trolley.frictionStatic = 0;
        k.M.Body.setMass(trolley, P.trolleyMass);
        k.M.Body.setInertia(trolley, Infinity);
        trolley.plugin.metal = true; trolley.plugin.rail = true;
        // Hazel's basket hangs under it on a chain, with a gate held shut by a pin
        const bx = tx, by = P.basketY, w = P.basketW, h = P.basketH;
        const basket = k.basket(bx, by, w, h, { id: 'basket', density: 0.002, tilt: P.tilt, open: true, group: -1, upright: true });
        basket.frictionAir = 0.03;
        const gate = k.plank(bx + w / 2 - 4, by, 8, h, { kind: 'board', id: 'gate', density: 0.002, group: -1, air: 0.03 });
        k.join(gate, basket, bx + w / 2 - 4, by - h / 2 + 4);
        k.join(gate, basket, bx + w / 2 - 4, by + h / 2 - 14, { pull: true, id: 'pin' });
        k.string(basket, { x: 0, y: -h / 2 }, { x: 0, y: 9 }, { toBody: trolley, cut: false });
        k.hazel(bx - 12, by + 2);
        return { decor: { picture: true, pictureX: 120, pictureY: 300, window: false } };
      },
      tests: [
        ['m2,m1,wait,wait,wait,wait,m3,m2,wait,wait,wait,wait,pin', 'bed', 'hand the trolley from magnet to magnet, then open the gate'],
        ['m2,m1,m3,m2,wait,wait,wait,wait,wait,wait,pin', 'miss', 'too hasty: m2 goes off before the trolley reaches it, and m3 is out of reach'],
        ['m2,m1,wait,wait,wait,wait,m3,wait,wait,wait,wait,pin', 'miss', 'two magnets on: the trolley parks halfway between'],
        ['m3,m1,wait,wait,wait,wait,pin', 'miss', 'the far magnet is out of reach'],
        ['m2,m1,wait,wait,wait,wait,pin', 'miss', 'opening the gate at the middle magnet'],
        ['m2,m1,m3,m2,pin', 'miss', 'opening the gate while the basket is still moving'],
      ],
    },
    // ------------------------------------------------------------------ 12
    {
      name: 'Magnet Relay',
      group: 'Challenge',
      par: 4,
      gripDeg: 25,
      layout: {
        pivotX: 420, pivotY: 500, plankL: 320,
        hookX: 220, hookY: 30, chain: 175,
        hangRange: 360, hangPull: 4, hangAir: 0.12,
        wallX: 400, wallY: 175, wallRange: 250, wallPull: 0.4,
        canMass: 30, trayW: 80, lipH: 24,
        ramp: { x1: 500, y1: 270, x2: 360, y2: 360 }, hippo: { x: 480, y: 220, density: 0.015 / 2.56 },
        bedX: 680,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        // the seesaw from Hippo Catapult, with Hazel on its low end
        k.fulcrum(P.pivotX, P.pivotY + 6, 70);
        const half = P.plankL / 2;
        const ang = Math.asin((k.FLOOR_Y - 6 - P.pivotY) / half);
        const plank = k.plank(P.pivotX, P.pivotY, P.plankL, 12, { id: 'seesaw', angle: ang * 180 / Math.PI, grip: true, density: 0.002 });
        k.pin(plank, P.pivotX, P.pivotY);
        const d = half - 40;
        const hx = P.pivotX + Math.cos(ang) * d, hy = P.pivotY + Math.sin(ang) * d;
        k.hazel(hx + Math.sin(ang) * 26, hy - Math.cos(ang) * 26);
        k.M.Body.setAngle(k.L.hazel, ang);
        // a tray on the high end catches the can
        for (const along of [-half + 5, -half + P.trayW]) {
          const lx = P.pivotX + Math.cos(ang) * along + Math.sin(ang) * (6 + P.lipH / 2);
          const ly = P.pivotY + Math.sin(ang) * along - Math.cos(ang) * (6 + P.lipH / 2);
          const lip = k.box('post', lx, ly, 8, P.lipH, { angle: ang * 180 / Math.PI, density: 0.001 });
          k.weld(lip, plank);
        }
        // magnet 1 hangs from the ceiling on a chain
        const m1 = k.magnet('m1', P.hookX, P.hookY + P.chain, { hang: true, air: P.hangAir, range: P.hangRange, pull: P.hangPull, round: true });
        k.string(m1, { x: 0, y: -15 }, { x: P.hookX, y: P.hookY }, { cut: false });
        // magnet 2 is fixed to the wall on a bracket, facing left
        k.box('post', P.wallX + 34, P.wallY, 24, 10, { fixed: true });
        k.magnet('m2', P.wallX, P.wallY, { angle: 90, range: P.wallRange, pull: P.wallPull, round: true });
        // a can of dog food on the floor under magnet 1
        const can = k.box('can', P.hookX, k.FLOOR_Y - 19, 30, 38, { id: 'can', friction: 0.5 });
        k.M.Body.setMass(can, P.canMass);
        can.plugin.metal = true;
        // decoys: a ramp that slopes down toward the tray, and the hippo hanging over its top end
        const R = P.ramp, len = Math.hypot(R.x2 - R.x1, R.y2 - R.y1);
        k.plank((R.x1 + R.x2) / 2, (R.y1 + R.y2) / 2, len, 10, { fixed: true, kind: 'shelf', id: 'ramp', friction: 0.05, angle: Math.atan2(R.y2 - R.y1, R.x2 - R.x1) * 180 / Math.PI });
        const hippo = k.toy('hippo', P.hippo.x, P.hippo.y, { id: 'hippo', density: P.hippo.density, size: 1.6 });
        k.string(hippo, { x: 0, y: -hippo.plugin.h / 2 }, { x: P.hippo.x, y: 0 }, { id: 'cut-hippo' });
        return { steadyGrip: true, decor: { window: false, picture: true, pictureX: 600, pictureY: 110 } };
      },
      tests: [
        ['m1,wait,wait,m2,wait,wait,wait,m1+m2', 'bed', 'lift the can, swing it over the seesaw, switch both off'],
        ['m1@0,m2@2,m1@5,m2@5.4', 'bed', 'switching them off one quick tap after the other works too'],
        ['m1@0,m2@2,m2@5,m1@5.3', 'bed', '(either order)'],
        ['m1,wait,wait,m1', null, 'dropping the can straight down misses the seesaw'],
        ['m2,wait,wait,m1,wait,wait,wait,m1+m2', null, 'swing the magnet over first and the can is out of its reach'],
        ['m2,m1', null, 'too hasty: the can flies up through the seesaw and the tray'],
        ['cut-hippo', 'miss', 'decoy: the hippo slides down the ramp into the tray, but it is too light'],
        ['cut-hippo,m1,wait,wait,m2,wait,wait,wait,m1+m2', 'miss', 'and once the hippo has gone, the seesaw has already fired'],
        ['m1,wait,wait,m2,wait,wait,wait,cut-hippo,m1+m2', 'bed', 'cutting the hippo while the can is held over the tray does no harm'],
      ],
    },
    // ------------------------------------------------------------------ 13
    {
      name: 'Uphill Pull',
      group: 'Challenge',
      par: 1,
      gripDeg: 25,
      layout: {
        pivotX: 420, pivotY: 500, plankL: 320, trayW: 80, lipH: 24,
        shelfX: 55, shelfY: 400, shelfW: 110, stopH: 20,
        ledgeX: 272, ledgeY: 306, ledgeW: 84, ledgeTilt: 10,
        magX: 262, magY: 262, range: 300, pull: 1.5,
        canMass: 60, canFriction: 0.6,
        bedX: 680,
        pieces: { long: 200, short: 130 },
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        // the seesaw with a tray on its high end, Hazel on the low end
        k.fulcrum(P.pivotX, P.pivotY + 6, 70);
        const half = P.plankL / 2;
        const ang = Math.asin((k.FLOOR_Y - 6 - P.pivotY) / half);
        const plank = k.plank(P.pivotX, P.pivotY, P.plankL, 12, { id: 'seesaw', angle: ang * 180 / Math.PI, grip: true, density: 0.002 });
        k.pin(plank, P.pivotX, P.pivotY);
        const d = half - 40;
        const hx = P.pivotX + Math.cos(ang) * d, hy = P.pivotY + Math.sin(ang) * d;
        k.hazel(hx + Math.sin(ang) * 26, hy - Math.cos(ang) * 26);
        k.M.Body.setAngle(k.L.hazel, ang);
        k.holdHazel();
        for (const along of [-half + 5, -half + P.trayW]) {
          const lx = P.pivotX + Math.cos(ang) * along + Math.sin(ang) * (6 + P.lipH / 2);
          const ly = P.pivotY + Math.sin(ang) * along - Math.cos(ang) * (6 + P.lipH / 2);
          k.weld(k.box('post', lx, ly, 8, P.lipH, { angle: ang * 180 / Math.PI, density: 0.001 }), plank);
        }
        // a low shelf on the left with a can of dog food (lying on its side) and a stop at the end
        k.plank(P.shelfX, P.shelfY, P.shelfW, 12, { fixed: true, kind: 'shelf' });
        k.box('post', 6, P.shelfY + 24, 10, 36, { fixed: true });
        k.box('post', P.shelfX + P.shelfW / 2 - 5, P.shelfY - 6 - P.stopH / 2, 10, P.stopH, { fixed: true });
        const can = k.disc('can', P.shelfX - 20, P.shelfY - 6 - 16, 16, { id: 'can', friction: P.canFriction, lying: true });
        k.M.Body.setMass(can, P.canMass);
        can.plugin.metal = true;
        // a high ledge over the seesaw's tray, sloping down toward it
        k.plank(P.ledgeX, P.ledgeY, P.ledgeW, 12, { fixed: true, kind: 'shelf', angle: P.ledgeTilt });
        // a ceiling magnet over the ledge: strong enough to drag the can up a gentle slope, too weak to lift it
        k.box('post', P.magX, (P.magY - 15) / 2, 6, P.magY - 15, { fixed: true });
        k.magnet('mag', P.magX, P.magY, { range: P.range, pull: P.pull, round: true });
        // the boards wait in a rack on the wall
        k.piece('long', 600, 110, P.pieces.long);
        k.piece('short', 600, 150, P.pieces.short);
        return { steadyGrip: true, decor: { window: false, picture: false } };
      },
      tests: [
        ['long=158/343/-30+go,mag,wait,wait,wait,mag', 'bed', 'a board from the shelf up to the ledge: the magnet pulls the can up, switch it off and the can rolls into the tray'],
        ['long=150/337/-35+go,mag,wait,wait,wait,wait,wait,mag', 'bed', 'steeper works too, and there is no rush to switch it off'],
        ['go,mag,wait,wait,wait,mag', null, 'no board: the stop keeps the can on the shelf'],
        ['short=113/368/-30+go,mag,wait,wait,wait,mag', 'miss', 'decoy: the short board stops short of the ledge, so the can falls from too low'],
        ['long=158/343/-30+go,mag', null, 'leave the magnet on and the can just sits under it'],
        ['long=158/343/-30+go,mag,wait,mag', null, 'switch off too soon and the can rolls back down'],
      ],
    },
    // ------------------------------------------------------------------ 14
    {
      name: 'Catch and Drop',
      group: 'Challenge',
      par: 2,
      gripDeg: 25,
      layout: {
        aX: 140, aY: 485, aL: 260, rodY: 90, m: 50,
        clam: { x: 262, y: 140, d: 0.004 / 2.56 },
        hippo: { x: 225, y: 195, d: 0.0088 },
        books: { x: 185, y: 155, d: 0.04 },
        canDensity: 0.001,
        magX: 292, magY: 240, range: 80, pull: 3,
        bX: 402, bY: 500, bL: 280, trayW: 62, lipH: 24, bDensity: 0.001,
        catchX: 358, catchY: 400, catchW: 86,
        bedX: 660,
      },
      build(k, P) {
        k.room();
        k.bed(P.bedX);
        const seesaw = (x, y, len, id, dir = 1, density = 0.002) => {
          k.fulcrum(x, y + 6, 60);
          const half = len / 2, ang = dir * Math.asin((k.FLOOR_Y - 6 - y) / half);
          const plank = k.plank(x, y, len, 12, { id, angle: ang * 180 / Math.PI, grip: true, density });
          k.pin(plank, x, y);
          const at = (d, up) => ({ x: x + Math.cos(ang) * d + Math.sin(ang) * up, y: y + Math.sin(ang) * d - Math.cos(ang) * up, ang });
          return { plank, at, half };
        };
        // seesaw A throws the can; its low left end is a spoon with a lip
        const A = seesaw(P.aX, P.aY, P.aL, 'seesawA', -1, 0.002 * P.m / 5);   // everything on A scales with m, so the throw stays the same
        const cp = A.at(-A.half + 40, 6 + 19);
        const can = k.box('can', cp.x, cp.y, 30, 38, { id: 'can', friction: 0.8, angle: cp.ang * 180 / Math.PI });
        k.M.Body.setDensity(can, P.canDensity * P.m * 0.7);
        k.M.Body.setInertia(can, Infinity);
        can.plugin.metal = true;
        can.collisionFilter.group = -9;   // flies straight past the hanging toys
        const lp0 = A.at(-A.half + 5, 6 + 9);
        k.weld(k.box('lip', lp0.x, lp0.y, 8, 18, { angle: lp0.ang * 180 / Math.PI, density: 0.002 * P.m / 5 }), A.plank);
        // seesaw B, with a tray on its high left end and Hazel on its low right end
        const B = seesaw(P.bX, P.bY, P.bL, 'seesawB', 1, P.bDensity);
        const bParts = [B.plank];
        for (const along of [-B.half + 5, -B.half + P.trayW]) {
          const q = B.at(along, 6 + P.lipH / 2);
          const lip = k.box('post', q.x, q.y, 8, P.lipH, { angle: q.ang * 180 / Math.PI, density: 0.001 });
          k.weld(lip, B.plank);
          bParts.push(lip);
        }
        for (const b of bParts) b.collisionFilter.mask &= ~0x0004;   // the dropped toys stay on A's side
        const hp = B.at(B.half - 40, 6 + 20);
        k.hazel(hp.x, hp.y);
        k.M.Body.setAngle(k.L.hazel, hp.ang);
        // a little shelf just past the tray, hung from the ceiling: a can that isn't caught lands here
        const cs = k.plank(P.catchX, P.catchY, P.catchW, 10, { fixed: true, kind: 'shelf' });
        for (const sx of [-1, 1]) k.string(cs, { x: sx * (P.catchW / 2 - 6), y: -5 }, { x: P.catchX + sx * (P.catchW / 2 - 6), y: 0 }, { cut: false });
        // a weak magnet hangs over B's tray: it only reaches a little way, but it holds what it catches
        k.box('post', P.magX, (P.magY - 15) / 2, 6, P.magY - 15, { fixed: true }).collisionFilter.mask = 0;   // (drawn behind; nothing hits it)
        k.magnet('mag', P.magX, P.magY, { on: true, range: P.range, pull: P.pull, round: true, hold: true });
        const hang = (kind, Q) => {
          const b = kind === 'books'
            ? k.box('books', Q.x, Q.y, 60, 44, { id: kind, ghost: true })
            : k.toy(kind, Q.x, Q.y, { id: kind, ghost: true, size: 1.6 });
          k.M.Body.setDensity(b, Q.d * P.m);
          k.M.Body.setInertia(b, Infinity);
          b.collisionFilter.group = -9;
          b.collisionFilter.category = 0x0004;
          k.string(b, { x: 0, y: -b.plugin.h / 2 }, { x: Q.x, y: P.rodY }, { id: 'cut-' + kind });
        };
        hang('clam', P.clam);
        hang('hippo', P.hippo);
        hang('books', P.books);
        return { steadyGrip: true, rodY: P.rodY, rodX0: 160, rodX1: 300, decor: { picture: false, window: false } };
      },
      tests: [
        ['cut-hippo,wait,wait,wait,mag', 'bed', 'the hippo throws the can into the magnet; switch it off and the can drops into the tray'],
        ['wait,wait,cut-hippo,wait,wait,wait,wait,wait,wait,mag', 'bed', 'no rush either side: cut whenever, and the magnet holds the can as long as you like'],
        ['cut-hippo', null, 'the can just hangs there until you switch the magnet off'],
        ['cut-clam,wait,wait,wait,mag', null, 'the clam is too light: the can never reaches the magnet'],
        ['cut-books,wait,wait,wait,mag', null, 'the books throw the can way over the magnet'],
        ['mag,cut-hippo', 'miss', 'switch the magnet off first and nothing catches the can: it sails past the tray'],
      ],
    },
  ];

  window.NAP_LEVELS = LEVELS;
})();
