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
    // ---------------- Wheels 1 ----------------
    // Pulley Lift: Hazel's lift hangs from a rope over two pulley wheels, with a basket on the
    // other end and a spring under the lift. The heavier the basket, the higher the lift settles.
    // Drop the right toys in, then knock out the gate: she slides out at whatever height she's at.
    // Too low and she slams into the tote; too high and she lands on the shelf above the bed.
    {
      name: 'Pulley Lift',
      group: 'Wheels',
      par: 3,
      layout: {
        liftX: 150, liftY: 536, liftW: 120, tilt: 14, liftD: 0.0008, air: 0.03,
        wAX: 150, wBX: 650, wY: 92, wR: 20,
        bkX: 650, bkY: 240, bkD: 0.0008,
        spring: 0.0003, sdamp: 0.01, rodY: 128,
        bedX: 312, bedBase: 450, shelfY: 316,
        clam: { x: 608, y: 166, d: 0.0015 }, hippo: { x: 650, y: 162, d: 0.002 }, books: { x: 689, y: 168, d: 0.0056 },
      },
      build(k, P) {
        const M = k.M;
        k.room();
        // the bed on a table, and the shelf above it
        k.box('dresser', P.bedX, (P.bedBase + k.FLOOR_Y) / 2, 190, k.FLOOR_Y - P.bedBase, { fixed: true });
        k.bed(P.bedX, P.bedBase);
        k.plank(P.bedX + 40, P.shelfY, 220, 12, { fixed: true });
        // the lift: a tilted floor with a gate at its low end
        const t = P.tilt * Math.PI / 180;
        const floor = M.Bodies.rectangle(P.liftX, P.liftY, P.liftW, 12, { angle: t });
        const gate = M.Bodies.rectangle(P.liftX + P.liftW / 2 * Math.cos(t) - 6, P.liftY + P.liftW / 2 * Math.sin(t) - 26, 8, 44);
        const lift = M.Body.create({ parts: [floor], friction: 0.5, frictionAir: P.air });
        M.Body.setDensity(lift, P.liftD);
        lift.plugin = {};
        M.Composite.add(k.L.engine.world, lift);
        lift.plugin = { kind: 'lift', id: 'lift', w: P.liftW, tilt: t };
        k.L.parts.push(lift); k.L.byId.lift = lift;
        k.slider(lift);
        const g = k.box('post', gate.position.x, gate.position.y, 8, 44, { id: 'gate', tap: true, density: 0.001 });
        k.weld(g, lift);
        k.hazel(P.liftX + 6, P.liftY - 40);
        // basket on the other end of the rope
        const bk = k.basket(P.bkX, P.bkY, 130, 50, { id: 'basket', density: P.bkD, upright: true });
        bk.frictionAir = P.air;
        k.slider(bk);
        const wa = k.wheel('wA', P.wAX, P.wY, P.wR, { top: true }), wb = k.wheel('wB', P.wBX, P.wY, P.wR, { top: true });
        k.box('post', (P.wAX + P.wBX) / 2, P.wY, P.wBX - P.wAX, 6, { fixed: true }).collisionFilter.mask = 0;
        k.pulley(lift, { x: 0, y: 0 }, bk, { x: 0, y: -25 }, wa, wb);
        // spring from the floor to the lift's underside
        k.bungee(lift, { x: 0, y: 6 }, { x: P.liftX, y: k.FLOOR_Y }, { stiffness: P.spring, length: 0, damping: P.sdamp });
        // toys hanging over the basket
        const toys = [];
        for (const n of ['clam', 'hippo', 'books']) {
          const q = P[n];
          const b = n === 'books' ? k.box('books', q.x, q.y, 34, 22, { id: n, density: q.d }) : k.toy(n, q.x, q.y, { id: n, density: q.d });
          M.Body.setInertia(b, Infinity);
          k.string(b, { x: 0, y: -8 }, { x: q.x, y: P.rodY }, { id: 'cut-' + n });
          toys.push(b);
        }
        // a toy that lands in the basket stays put in it (glued), so the basket's weight is exact
        k.tick(() => {
          for (const p of k.L.engine.pairs.list) {
            if (!p.isActive) continue;
            const a = p.bodyA.parent, c = p.bodyB.parent;
            const toy = toys.includes(a) && c === bk ? a : toys.includes(c) && a === bk ? c : null;
            if (toy && !toy.plugin.inBasket) {
              // it drops out of the physics and just rides along; the basket gets its weight
              toy.plugin.inBasket = { x: toy.position.x - bk.position.x, y: Math.min(toy.position.y - bk.position.y, 10) };
              M.Composite.remove(k.L.engine.world, toy);
              M.Body.setMass(bk, bk.mass + toy.mass); M.Body.setInertia(bk, Infinity);
            }
          }
          for (const toy of toys) if (toy.plugin.inBasket) M.Body.setPosition(toy, { x: bk.position.x + toy.plugin.inBasket.x, y: bk.position.y + toy.plugin.inBasket.y });
        });
        return { wrongWayX: 40, rodY: P.rodY, rodX0: 590, rodX1: 710, decor: { window: false } };
      },
      tests: [
        ['cut-clam,cut-books,wait,wait,wait,wait,gate', 'bed', 'books plus the clam: the lift settles right between the pillow and the shelf'],
        ['cut-books,wait,wait,wait,wait,gate', 'miss', 'books alone: too low, she slams into the tote'],
        ['cut-hippo,cut-books,wait,wait,wait,wait,gate', 'miss', 'books plus the hippo: too high, she ends up on the shelf'],
        ['cut-clam,cut-hippo,cut-books,wait,wait,wait,wait,gate', 'miss', 'everything: far too high'],
        ['cut-clam,cut-hippo,wait,wait,wait,wait,gate', null, 'the two light toys together are lighter than the lift: it never moves'],
      ],
    },
    // ---------------- Wheels 2 ----------------
    // Ratchet Ramp: each tap on the ratchet wheel raises the ramp one notch (5 degrees); the pawl
    // stops it slipping back. Count the notches, then press Go: the steeper the ramp, the faster
    // she leaves the lip and the further she flies.
    {
      name: 'Ratchet Ramp',
      group: 'Wheels',
      par: 5,
      layout: { px: 280, py: 230, len: 230, fil: 50, start: 5, step: 5, max: 50, bedX: 590, tableW: 110, run: 40, pillowW: 150, toteW: 130, rackX: 110, gearY: 420 },
      build(k, P) {
        const M = k.M;
        k.room();
        k.box('dresser', P.px + P.run - P.tableW / 2, (P.py + k.FLOOR_Y) / 2, P.tableW, k.FLOOR_Y - P.py, { fixed: true, friction: 0 });
        k.bed(P.bedX, k.FLOOR_Y, { pillowW: P.pillowW, toteW: P.toteW });
        const ramp = k.plank(0, 0, P.len, 12, { fixed: true, kind: 'board', id: 'ramp' });
        const fillet = k.plank(0, 0, P.fil + 4, 12, { fixed: true, kind: 'board' });   // a short bend at the bottom, so she doesn't stub her nose

        // the ratchet gear turns a toothed post (a rack) that pushes the ramp's high end up
        const gear = k.wheel('ratchet', P.rackX + 9 + 30, P.gearY, 30, { teeth: 12, tap: true, color: '#c9a35a' });
        gear.plugin.tapHeld = true;
        k.hazel(0, 0);
        k.holdHazel();
        let notch = 0;
        k.L.rack = { x: P.rackX, top: 0, w: 18, gear };
        const setAngle = () => {
          const th = (P.start + notch * P.step) * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
          // the bend meets the table top at (px, py) at half the ramp's angle; the ramp meets the bend
          const h2 = th / 2, c2 = Math.cos(h2), s2 = Math.sin(h2);
          M.Body.setAngle(fillet, h2);
          M.Body.setPosition(fillet, { x: P.px - P.fil / 2 * c2 - s2 * 6, y: P.py - P.fil / 2 * s2 + c2 * 6 });
          const qx = P.px - P.fil * c2, qy = P.py - P.fil * s2;
          M.Body.setAngle(ramp, th);
          M.Body.setPosition(ramp, { x: qx - P.len / 2 * c - s * 6, y: qy - P.len / 2 * s + c * 6 });
          const u = P.len - 40, px = qx, py = qy;
          M.Body.setAngle(k.L.hazel, th);
          M.Body.setPosition(k.L.hazel, { x: px - u * c + s * 19, y: py - u * s - c * 19 });
          gear.plugin.spin = -notch * Math.PI / 6;
          // top of the rack: where the ramp's underside crosses x = rackX
          k.L.rack.top = qy - (qx - P.rackX) * Math.tan(th) + 6 / Math.cos(th);
          k.L.rack.shift = notch;
          k.L.notch = notch;
        };
        gear.plugin.onTap = () => {
          if (!k.L.held || P.start + (notch + 1) * P.step > P.max) return false;
          notch++; setAngle();
        };
        setAngle();
        return { ramp };
      },
      tests: [
        ['ratchet+ratchet+ratchet+go', 'bed', 'three notches is just enough'],
        ['ratchet+ratchet+ratchet+ratchet+ratchet+ratchet+go', 'bed', 'six notches still lands on the pillow'],
        ['ratchet+ratchet+go', 'miss', 'two notches: too slow, she hits the side of the tote'],
        ['ratchet+ratchet+ratchet+ratchet+ratchet+ratchet+ratchet+go', 'miss', 'seven notches: too fast, she clips the far side'],
        ['go', 'miss', 'no notches: she barely leaves the table'],
      ],
    },
    // ---------------- Wheels 3 ----------------
    // Runaway Cart: Hazel rides a little cart down a long slope. When it hits the bumper by the
    // bed she keeps going and flies in. Place brake pads on the floor to slow the cart down:
    // too fast and she sails past the bed, too slow and she falls short.
    {
      name: 'Runaway Cart',
      group: 'Wheels',
      par: 1,
      gripDeg: 40,
      layout: { x0: 60, y0: 110, x1: 300, T: 330, fil: 60, tableR: 520, bumpX: 511, bedX: 595, brake: 0.93, cartD: 0.002 },
      build(k, P) {
        const M = k.M;
        k.room();
        k.bed(P.bedX, k.FLOOR_Y, { pillowW: 100, toteW: 86 });
        // a board whose top surface runs from (xa, ya) to (xb, yb)
        const surf = (xa, ya, xb, yb, extra = 0) => {
          const a = Math.atan2(yb - ya, xb - xa), l = Math.hypot(xb - xa, yb - ya);
          return k.plank((xa + xb) / 2 - Math.sin(a) * 6, (ya + yb) / 2 + Math.cos(a) * 6, l + extra, 12, { fixed: true, kind: 'board', angle: a * 180 / Math.PI, friction: 0 });
        };
        // the slope, then a short bend down onto the table
        const ang = Math.atan2(P.T - P.y0, P.x1 - P.x0), fa = ang / 2;
        const bx = P.x1 - P.fil * Math.cos(fa), by = P.T - P.fil * Math.sin(fa);
        surf(bx, by, P.x1, P.T, 2);
        const t0 = (by - P.y0) / Math.tan(ang);
        surf(bx - (by - P.y0) / Math.tan(ang), P.y0, bx, by, 2);
        k.box('post', P.x0 - 20, (P.y0 + k.FLOOR_Y) / 2, 14, k.FLOOR_Y - P.y0, { fixed: true });
        // a long low table the cart runs along
        k.box('dresser', (P.x1 + P.tableR) / 2 - 10, (P.T + k.FLOOR_Y) / 2, P.tableR - P.x1 + 20, k.FLOOR_Y - P.T, { fixed: true, friction: 0 });
        // the bumper that stops the cart
        k.box('doorstop', P.bumpX, P.T - 9, 18, 18, { fixed: true, id: 'bumper' });
        // the cart, held at the top by a pin
        const sx = bx - (by - P.y0) / Math.tan(ang);
        const cx = sx + 60 * Math.cos(ang) + Math.sin(ang) * 11, cy = P.y0 + 60 * Math.sin(ang) - Math.cos(ang) * 11;
        const cart = k.box('trolley', cx, cy, 90, 22, { id: 'cart', friction: 0, density: P.cartD, angle: ang * 180 / Math.PI, air: 0 });
        cart.frictionStatic = 0;
        M.Body.setStatic(cart, true);   // waits for Go
        const h = k.hazel(cx + Math.sin(ang) * 30, cy - Math.cos(ang) * 30);
        M.Body.setAngle(h, ang);
        // Hazel rides along (two hidden links) until the cart hits the bumper
        const links = [-14, 14].map((dx) => M.Constraint.create({
          bodyA: h, pointA: M.Vector.rotate({ x: dx, y: 0 }, ang), bodyB: cart, pointB: M.Vector.rotate({ x: dx, y: -30 }, ang), stiffness: 0.9, length: 0,
        }));
        h.collisionFilter.mask = 0xffff & ~0x0008; cart.collisionFilter.category = 0x0008;
        M.Composite.add(k.L.engine.world, links);
        const bumper = k.L.byId.bumper;
        let riding = true;
        k.tick(() => {
          if (cart.isStatic && !k.L.held) { M.Body.setStatic(cart, false); M.Body.setDensity(cart, P.cartD); M.Body.setInertia(cart, Infinity); }
          // the cart's wheels keep it flat on the track: tilted on the slope, level on the floor
          if (!cart.isStatic) {
            const want = cart.position.x < P.x1 + 20 ? ang : 0;
            const a = cart.angle + Math.max(-0.08, Math.min(0.08, want - cart.angle));
            M.Body.setAngle(cart, a); M.Body.setAngularVelocity(cart, 0);
            if (riding) { M.Body.setAngle(h, a); M.Body.setAngularVelocity(h, 0); }
          }
          for (const p of k.L.engine.pairs.list) {
            if (!p.isActive) continue;
            const a = p.bodyA.parent, b = p.bodyB.parent;
            if (riding && ((a === cart && b === bumper) || (b === cart && a === bumper))) {
              riding = false; M.Composite.remove(k.L.engine.world, links); h.collisionFilter.mask = 0xffff;
            }
            // brake pads slow the cart while it rolls over them
            const pad = a === cart && b.plugin && b.plugin.brake ? b : b === cart && a.plugin && a.plugin.brake ? a : null;
            if (pad) M.Body.setVelocity(cart, { x: cart.velocity.x * P.brake, y: cart.velocity.y });
          }
        });
        // brake pads to place (rubber mats)
        for (const [id, w, x] of [['mat1', 60, 560], ['mat2', 60, 640]]) {
          const b = k.piece(id, x, 110, w, { h: 6, kind: 'mat' });
          b.plugin.brake = true;
        }
        k.holdHazel();
        return { cart, pieceLabel: 'Mats' };
      },
      tests: [
        ['mat1=380/327/0+go', 'bed', 'one mat on the table slows the cart just enough'],
        ['go', 'miss', 'no mats: too fast, she sails past the bed'],
        ['mat1=200/220/43+go', 'miss', 'a mat on the slope stops the cart dead'],
      ],
    },
    // ---------------- Wheels 4 ----------------
    // Conveyor Belt: a belt runs left or right (tap the arrow buttons). Its right end drops things
    // into the tray of the seesaw that launches Hazel. The can is the right weight but it's held
    // up by a magnet; the heavy books are on the belt and would go first. Send the books off the
    // other end (they slide under the hanging can), then drop the can and run the belt right.
    {
      name: 'Conveyor Belt',
      group: 'Wheels',
      par: 3,
      gripDeg: 25,
      layout: {
        beltX0: 75, beltX1: 335, beltY: 300, speed: 2.4,
        magX: 170, magY: 212, canX: 170, canY: 240, canD: 0.035, booksX: 255, booksD: 0.01,
        bX: 450, bY: 500, bL: 280, trayW: 62, lipH: 24, bDensity: 0.001, bedX: 700,
      },
      build(k, P) {
        const M = k.M;
        k.room();
        k.bed(P.bedX);
        // the belt: a long static bar; whatever touches its top gets carried along
        const bw = P.beltX1 - P.beltX0;
        const belt = k.box('belt', (P.beltX0 + P.beltX1) / 2, P.beltY, bw, 16, { fixed: true, friction: 0 });
        belt.plugin.offset = 0;
        for (const x of [P.beltX0 + 8, P.beltX1 - 8]) k.wheel(null, x, P.beltY, 8, { top: true });
        k.box('post', P.beltX0 + 40, (P.beltY + k.FLOOR_Y) / 2, 10, k.FLOOR_Y - P.beltY, { fixed: true }).collisionFilter.mask = 0;
        let dir = 0;
        const btn = (id, d, x) => {
          const b = k.box('button', x, P.beltY + 60, 40, 32, { fixed: true, id, tap: true });
          b.collisionFilter.mask = 0;
          b.plugin.dir = d;
          b.plugin.onTap = () => { dir = dir === d ? 0 : d; };
          b.plugin.lit = () => dir === d;
          return b;
        };
        btn('left', -1, P.beltX0 + 120); btn('right', 1, P.beltX0 + 170);
        k.L.beltDir = () => dir;
        k.tick(() => {
          belt.plugin.offset += dir * P.speed;
          if (!dir) return;
          for (const p of k.L.engine.pairs.list) {
            if (!p.isActive) continue;
            const o = p.bodyA.parent === belt ? p.bodyB.parent : p.bodyB.parent === belt ? p.bodyA.parent : null;
            if (o && !o.isStatic && o.position.y < P.beltY) M.Body.setVelocity(o, { x: o.velocity.x + (dir * P.speed - o.velocity.x) * 0.3, y: o.velocity.y });
          }
        });
        // seesaw with a tray on its high left end and Hazel on its low right end (as in Catch and Drop)
        k.fulcrum(P.bX, P.bY + 6, 60);
        const half = P.bL / 2, ang = Math.asin((k.FLOOR_Y - 6 - P.bY) / half);
        const plank = k.plank(P.bX, P.bY, P.bL, 12, { id: 'seesaw', angle: ang * 180 / Math.PI, grip: true, density: P.bDensity });
        k.pin(plank, P.bX, P.bY);
        const at = (d, up) => ({ x: P.bX + Math.cos(ang) * d + Math.sin(ang) * up, y: P.bY + Math.sin(ang) * d - Math.cos(ang) * up });
        for (const along of [-half + 5, -half + P.trayW]) {
          const q = at(along, 6 + P.lipH / 2);
          k.weld(k.box('post', q.x, q.y, 8, P.lipH, { angle: ang * 180 / Math.PI, density: 0.001 }), plank);
        }
        const hp = at(half - 40, 6 + 20);
        k.hazel(hp.x, hp.y);
        M.Body.setAngle(k.L.hazel, ang);
        // the magnet holding the can up, and the books
        k.box('post', P.magX, (P.magY - 15 + 120) / 2, 6, P.magY - 15 - 120, { fixed: true }).collisionFilter.mask = 0;
        k.plank(P.magX, 116, 80, 10, { fixed: true, kind: 'shelf' }).collisionFilter.mask = 0;
        k.magnet('mag', P.magX, P.magY, { on: true, range: 70, pull: 3, round: true, hold: true });
        const can = k.box('can', P.canX, P.canY, 30, 38, { id: 'can', friction: 0.8 });
        M.Body.setDensity(can, P.canD); M.Body.setInertia(can, Infinity);
        can.plugin.metal = true;
        const books = k.box('books', P.booksX, P.beltY - 8 - 10, 44, 20, { id: 'books', friction: 0.8 });
        M.Body.setDensity(books, P.booksD); M.Body.setInertia(books, Infinity);
        return { steadyGrip: true, decor: { window: false } };
      },
      tests: [
        ['left,wait,wait,wait,wait,left,mag,right', 'bed', 'books off the left end, belt stopped, can dropped, belt right: the can lands in the tray'],
        ['left,wait,wait,wait,wait,right,mag', 'bed', 'switching straight to right before dropping the can works too'],
        ['right', 'miss', 'the books go first: too light to launch her'],
        ['mag,right', 'miss', 'drop the can first and the books still reach the end ahead of it'],
        ['left,mag', null, 'drop the can while the belt runs left and it goes off the wrong end'],
      ],
    },
    // ---------------- Wheels 5 ----------------
    // Paddle Wheel: balls rolled onto the paddle wheel turn it, a notch for each tennis ball and a
    // lot for the bowling ball. A ratchet stops it turning back, and a chain turns the drawbridge
    // Hazel sits on by the same amount. Tilt the bridge just enough for her to slide off into bed.
    // (A ball landing on the wheel's left side pushes it the wrong way: the ratchet just holds.)
    {
      name: 'Paddle Wheel',
      group: 'Wheels',
      par: 2,
      layout: {
        wX: 150, wY: 330, wR: 78, paddles: 8, kick: 0.075, turn: 0.04,
        chute: [430, 205, 238, 250],
        pX: 330, pY: 410, bridgeL: 200, start: -20, ratio: 0.7,
        bedX: 640, bedBase: 540,
        balls: [['ball1', 300, 130], ['ball2', 360, 120]], bowl: [410, 120], decoy: [110, 160],
      },
      build(k, P) {
        const M = k.M;
        k.room();
        k.bed(P.bedX, P.bedBase);
        // the paddle wheel: a hub and paddles on an axle. It's turned by our own rule (below), so it's
        // a fixed body that we rotate.
        const parts = [M.Bodies.circle(P.wX, P.wY, 16)];
        for (let i = 0; i < P.paddles; i++) {
          const a = i / P.paddles * Math.PI * 2;
          parts.push(M.Bodies.rectangle(P.wX + Math.cos(a) * P.wR / 2, P.wY + Math.sin(a) * P.wR / 2, P.wR, 8, { angle: a }));
        }
        const wheel = M.Body.create({ parts, isStatic: true, friction: 0.3 });
        wheel.plugin = { kind: 'paddlewheel', id: 'wheel', r: P.wR, n: P.paddles };
        M.Composite.add(k.L.engine.world, wheel);
        k.L.parts.push(wheel); k.L.byId.wheel = wheel;
        // the chute the balls roll down onto the wheel
        const [cx0, cy0, cx1, cy1] = P.chute, ca = Math.atan2(cy1 - cy0, cx1 - cx0);
        k.plank((cx0 + cx1) / 2, (cy0 + cy1) / 2, Math.hypot(cx1 - cx0, cy1 - cy0), 10, { fixed: true, kind: 'board', angle: ca * 180 / Math.PI });
        // the drawbridge, turned with the wheel through two gears and a chain
        const bridge = k.plank(0, 0, P.bridgeL, 12, { fixed: true, kind: 'board', id: 'bridge', grip: true });
        const stop = k.box('post', 0, 0, 8, 30, { fixed: true });
        const g1 = k.wheel(null, P.wX, P.wY, 22, { kind: 'gear', teeth: 10, top: true, color: '#c9a35a' });
        const g2 = k.wheel(null, P.pX, P.pY, 22, { kind: 'gear', teeth: 10, top: true, color: '#c9a35a' });
        k.L.chain = [g1, g2];
        let target = 0, ang = 0;
        const place = () => {
          const a = (P.start * Math.PI / 180) + P.ratio * ang, c = Math.cos(a), s = Math.sin(a);
          M.Body.setPosition(bridge, { x: P.pX + c * P.bridgeL / 2 + s * 6, y: P.pY + s * P.bridgeL / 2 - c * 6 });
          M.Body.setAngle(bridge, a);
          M.Body.setPosition(stop, { x: P.pX + c * 4 + s * 21, y: P.pY + s * 4 - c * 21 });
          M.Body.setAngle(stop, a);
          g1.plugin.spin = ang; g2.plugin.spin = ang;
        };
        place();
        const counted = new Set();
        k.tick(() => {
          // each thing landing on the wheel's right side gives it a turn, by its weight; on the
          // left side it would turn it backwards, which the ratchet doesn't allow
          for (const p of k.L.engine.pairs.list) {
            if (!p.isActive) continue;
            const o = p.bodyA.parent === wheel ? p.bodyB.parent : p.bodyB.parent === wheel ? p.bodyA.parent : null;
            if (!o || o.isStatic || counted.has(o) || o === k.L.hazel) continue;
            counted.add(o);
            if (o.position.x > P.wX) target += P.kick * o.mass;
          }
          if (ang < target) {
            const d = Math.min(P.turn, target - ang);
            ang += d;
            M.Body.rotate(wheel, d);
          }
          place();
        });
        const a0 = P.start * Math.PI / 180;
        k.hazel(P.pX + Math.cos(a0) * 50 + Math.sin(a0) * 19, P.pY + Math.sin(a0) * 50 - Math.cos(a0) * 19);
        M.Body.setAngle(k.L.hazel, a0);
        // balls hanging over the chute, and one over the wheel's left side
        for (const [id, x, y] of [...P.balls, ['ball3', ...P.decoy]]) {
          const b = k.ball(x, y, { id, tap: false, spin: true });
          k.string(b, { x: 0, y: -16 }, { x, y: 40 }, { id: 'cut-' + id });
        }
        const bw = k.disc('wrecker', P.bowl[0], P.bowl[1], 22, { id: 'bowl', density: 0.006 });
        k.string(bw, { x: 0, y: -20 }, { x: P.bowl[0], y: 40 }, { id: 'cut-bowl' });
        return { rodY: 40, rodX0: 90, rodX1: 430, decor: { window: false } };
      },
      tests: [
        ['cut-bowl,cut-ball1', 'bed', 'the bowling ball and one tennis ball tilt the bridge just enough'],
        ['cut-ball2,wait,wait,cut-bowl', 'bed', 'either tennis ball, either order'],
        ['cut-bowl', null, 'the bowling ball alone: not quite steep enough for her to slide'],
        ['cut-ball1,cut-ball2,cut-bowl', 'miss', 'everything: too steep, she leaves the bridge too low and hits the tote'],
        ['cut-ball3,cut-bowl', null, 'the ball over the left side pushes the wheel backwards: the ratchet just holds'],
      ],
    },
    // ---------------- Wheels 6 ----------------
    // Gear Train: a motor turns the crank gear clockwise. Drag gears onto the pegs to connect it to
    // the winch gear, which tips Hazel's platform through a chain. Gears that touch turn opposite
    // ways, so the number of gears in the train decides which way the platform tips: the right way
    // slides her into bed, the wrong way dumps her on the floor. Two big gears reach, but turn the
    // winch the wrong way; three smaller ones turn it the right way.
    {
      name: 'Gear Train',
      group: 'Wheels',
      par: 3,
      layout: {
        cX: 130, gY: 400, cR: 30, wX: 380, wR: 30, pegs: [200, 265, 295, 320],
        gears: [['g25', 25, 470, 120], ['g30', 30, 540, 120], ['g40', 40, 625, 120], ['g55', 55, 725, 150]],
        pX: 540, pY: 400, platL: 170, rate: 0.012, maxTilt: 10, bedX: 690, hzX: 30,
      },
      build(k, P) {
        const M = k.M;
        k.room();
        k.bed(P.bedX, k.FLOOR_Y, { pillowW: 150, toteW: 130 });
        // the motor and its crank gear, and the winch gear
        k.box('motor', P.cX, P.gY + 58, 70, 44, { fixed: true }).collisionFilter.mask = 0;
        const crank = k.wheel('crank', P.cX, P.gY, P.cR, { teeth: 10, color: '#d9a03f' });
        const winch = k.wheel('winch', P.wX, P.gY, P.wR, { teeth: 10, color: '#7fb0d6' });
        k.box('post', P.wX, (P.gY + k.FLOOR_Y) / 2, 10, k.FLOOR_Y - P.gY, { fixed: true }).collisionFilter.mask = 0;
        for (const x of P.pegs) k.gearPeg(x, P.gY);
        for (const [id, r, x, y] of P.gears) k.gearPiece(id, x, y, r, { teeth: Math.round(r / 2.6), color: '#b8bec6' });
        // Hazel's platform on a pivot gear, linked to the winch by a chain
        const pg = k.wheel(null, P.pX, P.pY, 20, { kind: 'gear', teeth: 9, top: true, color: '#7fb0d6' });
        k.L.chain = [winch, pg];
        k.box('post', P.pX, (P.pY + k.FLOOR_Y) / 2, 10, k.FLOOR_Y - P.pY, { fixed: true }).collisionFilter.mask = 0;
        const plat = k.plank(P.pX, P.pY - 6, P.platL, 12, { fixed: true, kind: 'board', id: 'platform', grip: true });
        k.hazel(P.pX + P.hzX, P.pY - 12 - 19);
        k.holdHazel();
        // After Go, the motor runs: work out which gears mesh (their edges touch), spin them all,
        // and tip the platform whichever way the winch turns.
        let dir = null, tilt = 0;
        const all = () => [crank, winch, ...k.L.pieces.filter((g) => g.plugin.placed)];
        const rOf = (g) => g.plugin.gear || g.plugin.r;
        const solve = () => {
          const gs = all(), spin = new Map([[crank, 1]]), queue = [crank];
          while (queue.length) {
            const a = queue.shift();
            for (const b of gs) {
              if (spin.has(b)) continue;
              const d = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
              if (Math.abs(d - rOf(a) - rOf(b)) < 4) { spin.set(b, -spin.get(a)); queue.push(b); }
            }
          }
          return spin;
        };
        let spins = null;
        k.tick(() => {
          if (k.L.held) return;
          if (!spins) { spins = solve(); dir = spins.get(winch) || 0; k.L.winchDir = dir; }
          for (const [g, sgn] of spins) g.plugin.spin += sgn * 0.05 * 30 / rOf(g);
          if (dir && Math.abs(tilt) < P.maxTilt * Math.PI / 180) {
            tilt += dir * P.rate;
            pg.plugin.spin = winch.plugin.spin;
            M.Body.setAngle(plat, tilt);
            M.Body.setPosition(plat, { x: P.pX + Math.sin(tilt) * 6, y: P.pY - Math.cos(tilt) * 6 });
          }
        });
        k.L.solveGears = solve;
        return { pieceLabel: 'Gears', decor: { window: false } };
      },
      tests: [
        ['g40=200/400+g25=265/400+g30=320/400+go', 'bed', 'big, small, medium: three gears turn the winch clockwise, and the platform tips her into bed'],
        ['g40=200/400+g55=295/400+go', 'miss', 'the two biggest gears reach too, but turn the winch the wrong way: she slides off the back'],
        ['g30=200/400+g25=265/400+g40=320/400+go', null, 'wrong order: the teeth do not meet, so nothing turns'],
        ['go', null, 'no gears: the motor turns the crank and nothing else'],
      ],
    },
  ];

  window.NAP_LEVELS = LEVELS;
})();
