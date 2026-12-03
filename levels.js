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
      hint: ['Tap a tennis ball to knock it out.', 'Tilt the beam so Hazel slides into her bed!'],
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
      hint: ['Swipe across a string to cut it.', 'Drop the right toy to launch Hazel into bed!'],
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
      hint: ['Tap red pins and brass pegs to pull them out.', 'Lower the board, then let Hazel go!'],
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
      hint: ['Take balls out of the bag to raise the basket.', 'Then pull the pin to open the gate!'],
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
      hint: ['Help the bucket win the tug of war.', 'Order matters!'],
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
      hint: ['Set the tennis ball rolling.', 'Something has to knock the prop away.'],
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
  ];

  window.NAP_LEVELS = LEVELS;
})();
