// Dog sprite painter, shared by every dog's game.
// window.paintDog(look) paints a dog once at high resolution into offscreen canvases
// (8 running frames, a jump pose, a sleep pose, and a curled-up 'donut' nap pose). Because it's pre-rendered, we can afford
// lots of fine fur detail. `look` comes from the dog's config.js; see dogs/hazel/config.js.
// Coordinates: body centre is (0, 0), the dog faces right, feet touch y = +20.
(() => {
  'use strict';

  const R = 5;                       // resolution multiplier for crisp phones
  const X0 = -36, Y0 = -44;          // top-left of the frame in sprite units
  const FW = 84, FH = 68;            // frame size in sprite units

  // Default colours (sampled from Hazel's photos). A dog's look.colors overrides any of these.
  const DEFAULT_COL = {
    fur: '#d8bd93',
    furLight: '#ecdcc0',
    furCream: '#f4ead8',
    furMid: '#c7a676',
    furDark: '#a98456',
    furShade: '#b39467',
    beard: '#e6dccb',
    beardGrey: '#b9ad9b',
    earBrown: '#7b4a2b',
    earDark: '#5e3620',
    eye: '#120b09',
    eyeRim: '#3d2a1e',
    nose: '#1d1614',
    paw: '#efe2c9',
    pawShade: '#d1bc98',
    harness: '#ff3e9b',
    harnessDark: '#cf1f77',
    harnessLight: '#ff7bbb',
    mark: '#f3f0ea',        // white markings (spots, socks, chest, blaze)
    markShade: '#d6d1c8',
    markSpeck: '#2a2422',   // little dark flecks inside white markings
    collar: '#d33a2f',
    collarDark: '#a0261e',
    tag: '#f2c14e',
  };
  let COL = DEFAULT_COL; // set per dog by paintDog()

  // Default shape options (Hazel). A dog's look overrides any of these.
  const DEFAULT_LOOK = {
    coat: 'wiry',           // 'wiry' (scruffy terrier) or 'silky' (smooth, long feathering like a spaniel)
    ears: 'folded',         // 'folded' (stand up, tip folds over) or 'long' (spaniel drop ears)
    muzzle: 'short',        // 'short' or 'long'
    beard: true,            // scruffy beard, moustache and eyebrows
    tail: 'up',             // 'up' (scruffy, held high) or 'feathered' (held out, with long fur underneath)
    gear: 'harness',        // 'harness', 'collar' or 'none'
    // Leg colours: 'fur' (same as the coat) or 'sock' (white at the bottom). nf/ff = near/far front, nb/fb = near/far back.
    legs: { nf: 'fur', ff: 'fur', nb: 'fur', fb: 'fur' },
    // White markings painted over the coat.
    markings: { spots: false, chest: false, nape: false, blaze: false, specks: false }, // blaze: true (wide) or 'thin'
  };
  let LOOK = DEFAULT_LOOK; // set per dog by paintDog()

  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = FW * R;
    c.height = FH * R;
    const g = c.getContext('2d');
    g.scale(R, R);
    g.translate(-X0, -Y0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    return [c, g];
  }

  const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

  // Short fur strokes inside the current clip, flowing in direction `dir`.
  function furStrokes(g, rand, n, x0, x1, y0, y1, dir, colorsFor, len = [1.4, 3], width = 0.55) {
    // Silky coats get fewer, softer, wider strokes: a smooth sheen instead of scruff.
    const silky = LOOK.coat === 'silky';
    if (silky) { n = Math.round(n * 0.4); width *= 1.6; }
    g.lineWidth = width;
    for (let i = 0; i < n; i++) {
      const x = x0 + rand() * (x1 - x0);
      const y = y0 + rand() * (y1 - y0);
      const a = dir(x, y) + (rand() - 0.5) * 0.7;
      const l = len[0] + rand() * (len[1] - len[0]);
      g.strokeStyle = colorsFor(x, y, rand);
      g.globalAlpha = silky ? 0.2 + rand() * 0.25 : 0.55 + rand() * 0.4;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rand() - 0.5), y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Wispy tufts poking out from a line of points (the wiry terrier outline).
  function tufts(g, rand, pts, dirA, len, colors, width = 0.7) {
    // Silky coats: one shorter, smoother, thicker wisp per point instead of two scraggly ones.
    const silky = LOOK.coat === 'silky';
    g.lineWidth = silky ? width * 1.5 : width;
    for (const [x, y] of pts) {
      for (let k = 0; k < (silky ? 1 : 2); k++) {
        const a = dirA + (rand() - 0.5) * (silky ? 0.4 : 0.9);
        const l = (len[0] + rand() * (len[1] - len[0])) * (silky ? 0.6 : 1);
        g.strokeStyle = pick(rand, colors);
        g.globalAlpha = silky ? 0.85 : 0.7 + rand() * 0.3;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + (rand() - 0.5) * 1.2, y + Math.sin(a) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  // ---- Body parts ----
  function torsoPath(g) {
    g.beginPath();
    g.moveTo(19, -8);                         // front of chest, under the neck
    g.bezierCurveTo(23, -3, 21, 5, 14, 8);    // deep chest
    g.bezierCurveTo(6, 9.5, -2, 6.5, -9, 6);  // tucked belly
    g.bezierCurveTo(-16, 6, -22, 4, -23, -2); // back of the thigh
    g.bezierCurveTo(-24, -8, -21, -11.5, -15, -11.5); // rump
    g.bezierCurveTo(-6, -12.5, 2, -12, 8, -12.5);     // back line
    g.bezierCurveTo(12, -13, 16, -12, 19, -8);
    g.closePath();
  }

  function neckPath(g) {
    g.beginPath();
    g.moveTo(5, -12);
    g.bezierCurveTo(10, -16, 15, -24, 19, -27);
    g.lineTo(27, -17);
    g.bezierCurveTo(25, -10, 23, -6, 19, -3);
    g.closePath();
  }

  function leg(g, rand, hx, hy, a1, a2, l1, l2, w1, w2, far, sock) {
    const kx = hx + Math.sin(a1) * l1;
    const ky = hy + Math.cos(a1) * l1;
    const fx = kx + Math.sin(a1 + a2) * l2;
    const fy = ky + Math.cos(a1 + a2) * l2;
    const base = far ? COL.furShade : COL.fur;
    // upper leg: a tapered shape so it blends into the body
    g.fillStyle = base;
    g.beginPath();
    const nx = Math.cos(a1), ny = -Math.sin(a1);
    g.moveTo(hx + nx * w1, hy + ny * w1);
    g.lineTo(kx + nx * w2 * 0.6, ky + ny * w2 * 0.6);
    g.lineTo(kx - nx * w2 * 0.6, ky - ny * w2 * 0.6);
    g.lineTo(hx - nx * w1, hy - ny * w1);
    g.closePath();
    g.fill();
    g.strokeStyle = base;
    g.lineWidth = w2 * 1.2;
    g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    if (sock) {
      // white sock: from just below the knee/hock down to the paw
      g.strokeStyle = far ? COL.markShade : COL.mark;
      g.lineWidth = w2 * 1.25;
      g.beginPath(); g.moveTo(kx + (fx - kx) * 0.25, ky + (fy - ky) * 0.25); g.lineTo(fx, fy); g.stroke();
    }
    // fur on the leg
    g.strokeStyle = far ? COL.furMid : COL.furLight;
    g.lineWidth = 0.5;
    for (let i = 0; i < 7; i++) {
      const t = rand();
      const px = hx + (kx - hx) * t * 1.6 + (rand() - 0.5) * w1;
      const py = hy + (ky - hy) * t * 1.6;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px - 0.8 - rand(), py + 1.5 + rand()); g.stroke();
    }
    // feathery wisps at the back of the leg
    if (LOOK.coat === 'silky') {
      // long silky feathering down the back of the leg
      const fpts = [];
      for (let t = 0.1; t <= 0.9; t += 0.2) fpts.push([hx + (kx - hx) * t - nx * w1 * 0.7, hy + (ky - hy) * t - ny * w1 * 0.7]);
      tufts(g, rand, fpts, Math.PI * 0.7, [2, 4], far ? [COL.furShade, COL.furMid] : [COL.fur, COL.furLight], 0.6);
    } else {
      tufts(g, rand, [[kx - nx * w2 * 0.5, ky - ny * w2 * 0.5]], Math.PI * 0.75, [1.2, 2.4], far ? [COL.furMid] : [COL.furLight, COL.fur]);
    }
    // paw
    g.fillStyle = sock ? (far ? COL.markShade : COL.mark) : (far ? COL.pawShade : COL.paw);
    g.beginPath(); g.ellipse(fx + 0.9, fy - 0.3, 2.5, 1.7, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = far ? COL.furMid : COL.pawShade;
    g.lineWidth = 0.4;
    g.beginPath(); g.moveTo(fx + 1.4, fy - 1.4); g.lineTo(fx + 1.6, fy + 0.6); g.stroke();
  }

  function tail(g, rand, wag) {
    if (LOOK.tail === 'feathered') return featheredTail(g, rand, wag);
    const bx = -21, by = -9;
    const tx = -26 - wag, ty = -23;
    g.strokeStyle = COL.fur;
    g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(-28, -13, tx, ty); g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = COL.furLight;
    g.beginPath(); g.moveTo(bx + 0.5, by - 1); g.quadraticCurveTo(-27, -13.5, tx + 0.6, ty + 0.5); g.stroke();
    const pts = [];
    for (let t = 0.15; t <= 1; t += 0.12) {
      const x = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * -28 + t * t * tx;
      const y = (1 - t) * (1 - t) * by + 2 * (1 - t) * t * -13 + t * t * ty;
      pts.push([x - 1, y]);
    }
    tufts(g, rand, pts, Math.PI * 1.1, [1.5, 3.2], [COL.furLight, COL.fur, COL.furMid]);
  }

  // Spaniel tail: held out behind, with long silky fur hanging underneath and a white tip.
  function featheredTail(g, rand, wag) {
    const bx = -21, by = -8;
    const cx = -27, cy = -11;
    const tx = -32, ty = -14 - wag * 1.2;
    g.strokeStyle = COL.fur;
    g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(cx, cy, tx, ty); g.stroke();
    const pts = [];
    for (let t = 0.1; t <= 1.001; t += 0.1) {
      const x = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * cx + t * t * tx;
      const y = (1 - t) * (1 - t) * by + 2 * (1 - t) * t * cy + t * t * ty;
      pts.push([x, y + 1]);
    }
    tufts(g, rand, pts, Math.PI * 0.62, [2.5, 5.5], [COL.fur, COL.furLight, COL.furMid], 0.7);
    if (LOOK.markings.spots) {
      g.fillStyle = COL.mark;
      g.beginPath(); g.ellipse(tx + 0.5, ty + 0.3, 2.4, 1.8, -0.5, 0, Math.PI * 2); g.fill();
      tufts(g, rand, [[tx, ty], [tx - 1, ty + 1]], Math.PI + 0.4, [1.5, 3], [COL.mark, COL.markShade], 0.6);
    }
  }

  // Simple collar with a dangling tag.
  function collar(g) {
    g.strokeStyle = COL.collar;
    g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(14.6, -22.5); g.quadraticCurveTo(19.5, -16.5, 24.6, -11.5); g.stroke();
    g.strokeStyle = COL.collarDark;
    g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(15.2, -21.2); g.quadraticCurveTo(19.8, -15.6, 24.4, -10.6); g.stroke();
    g.fillStyle = COL.tag;
    g.beginPath(); g.arc(23.6, -9.2, 1.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 0.3;
    g.stroke();
  }

  // ---- White markings (springer-style) ----
  // Irregular white blobs on the body, softened with fur strokes and flecked with dark specks.
  function bodySpots(g, rand) {
    const spots = [[-15, -3, 3.2, 2.3], [-7, -8, 2.4, 1.7], [0, 1, 3, 2.4], [-10, 3.5, 2.2, 1.5], [6, -8.5, 1.8, 1.4], [-19.5, -7, 1.7, 1.3], [-3, -3.5, 1.5, 1.1], [9, 1, 1.6, 1.2]];
    g.save();
    torsoPath(g); g.clip();
    for (const [x, y, rx, ry] of spots) {
      g.fillStyle = COL.mark;
      g.beginPath();
      for (let k = 0; k <= 12; k++) {             // wobbly outline so it looks like a real patch
        const a = (k / 12) * Math.PI * 2;
        const wob = 0.8 + rand() * 0.35;
        const px = x + Math.cos(a) * rx * wob, py = y + Math.sin(a) * ry * wob;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      furStrokes(g, rand, 10, x - rx, x + rx, y - ry, y + ry, () => Math.PI + 0.35, (xx, yy, r) => pick(r, [COL.mark, COL.markShade]), [1.2, 2.4], 0.5);
      if (LOOK.markings.specks) specks(g, rand, x - rx * 0.7, x + rx * 0.7, y - ry * 0.7, y + ry * 0.7, Math.round(rx * ry * 0.35));
    }
    // fine white flecks scattered through the black coat (springer "ticking")
    g.fillStyle = COL.mark;
    for (let i = 0; i < 40; i++) {
      g.globalAlpha = 0.5 + rand() * 0.5;
      g.beginPath(); g.arc(-22 + rand() * 40, -9 + rand() * 16, 0.35 + rand() * 0.4, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
  }

  function whiteChest(g, rand) {
    g.save();
    const clip = new Path2D();
    clip.moveTo(19, -8); clip.bezierCurveTo(23, -3, 21, 5, 14, 8); clip.lineTo(12, -6); clip.closePath();
    clip.moveTo(16, -18); clip.lineTo(27, -17); clip.bezierCurveTo(25, -10, 23, -6, 19, -3); clip.lineTo(17, -6); clip.closePath();
    g.fillStyle = COL.mark;
    g.fill(clip);
    g.clip(clip);
    furStrokes(g, rand, 40, 12, 26, -18, 8, () => Math.PI * 0.6, (x, y, r) => pick(r, [COL.mark, COL.markShade]), [1.5, 3.2], 0.5);
    g.restore();
    // feathering hanging off the chest
    const pts = [];
    for (let t = 0; t <= 1; t += 0.15) pts.push([21 - t * 6, -2 + t * 9]);
    tufts(g, rand, pts, Math.PI * 0.6, [2, 4.5], [COL.mark, COL.markShade], 0.6);
  }

  // White band across the back of the neck (the nape), wrapping down toward the throat.
  function whiteNape(g, rand) {
    g.save();
    // clip to torso + neck so the band hugs his shape
    const clip = new Path2D();
    clip.moveTo(19, -8); clip.bezierCurveTo(23, -3, 21, 5, 14, 8); clip.bezierCurveTo(6, 9.5, -2, 6.5, -9, 6);
    clip.bezierCurveTo(-16, 6, -22, 4, -23, -2); clip.bezierCurveTo(-24, -8, -21, -11.5, -15, -11.5);
    clip.bezierCurveTo(-6, -12.5, 2, -12, 8, -12.5); clip.bezierCurveTo(12, -13, 16, -12, 19, -8); clip.closePath();
    clip.moveTo(5, -12); clip.bezierCurveTo(10, -16, 15, -24, 19, -27); clip.lineTo(27, -17); clip.bezierCurveTo(25, -10, 23, -6, 19, -3); clip.closePath();
    g.clip(clip);
    // a broad band from the top of the neck (behind the ears) down around the throat to the chest
    const band = new Path2D();
    band.moveTo(2.5, -12.5);
    band.quadraticCurveTo(6, -15.5, 9.5, -18.5);
    band.lineTo(15, -12);
    band.quadraticCurveTo(19.5, -7, 23, -4);
    band.lineTo(22, 3);
    band.quadraticCurveTo(15, -2.5, 8.5, -7.5);
    band.quadraticCurveTo(5, -10, 2.5, -12.5);
    band.closePath();
    g.fillStyle = COL.mark;
    g.fill(band);
    g.clip(band);
    furStrokes(g, rand, 50, 2, 24, -19, 3, () => Math.PI * 0.75, (x, y, r) => pick(r, [COL.mark, COL.markShade]), [1.6, 3.2], 0.5);
    g.restore();
    // soft white feathering hanging off the chest
    const pts = [];
    for (let t = 0; t <= 1; t += 0.2) pts.push([22.5 - t * 3, -2 + t * 5]);
    tufts(g, rand, pts, Math.PI * 0.6, [2, 4], [COL.mark, COL.markShade], 0.6);
  }

  function specks(g, rand, x0, x1, y0, y1, n) {
    g.fillStyle = COL.markSpeck;
    for (let i = 0; i < n; i++) {
      g.globalAlpha = 0.6 + rand() * 0.4;
      g.beginPath(); g.arc(x0 + rand() * (x1 - x0), y0 + rand() * (y1 - y0), 0.3 + rand() * 0.35, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  // Hot pink mesh step-in harness: wraps the chest and climbs over the shoulders.
  function vestPath(g) {
    g.beginPath();
    g.moveTo(3.5, -12.5);
    g.quadraticCurveTo(7, -16, 10.5, -18.5);   // over the shoulder onto the neck
    g.quadraticCurveTo(16, -12, 21.5, -7.5);   // collar edge down to the chest
    g.quadraticCurveTo(22.5, -1, 17, 7.5);     // front of the chest
    g.quadraticCurveTo(11, 9.5, 6.5, 9.5);     // under the chest
    g.quadraticCurveTo(5.5, -2, 3.5, -12.5);   // back edge
    g.closePath();
  }

  function harness(g) {
    g.save();
    // clip to body + neck (same outlines as torsoPath and neckPath) so the vest hugs her shape
    const t = new Path2D();
    t.moveTo(19, -8); t.bezierCurveTo(23, -3, 21, 5, 14, 8); t.bezierCurveTo(6, 9.5, -2, 6.5, -9, 6);
    t.bezierCurveTo(-16, 6, -22, 4, -23, -2); t.bezierCurveTo(-24, -8, -21, -11.5, -15, -11.5);
    t.bezierCurveTo(-6, -12.5, 2, -12, 8, -12.5); t.bezierCurveTo(12, -13, 16, -12, 19, -8); t.closePath();
    t.moveTo(5, -12); t.bezierCurveTo(10, -16, 15, -24, 19, -27); t.lineTo(27, -17); t.bezierCurveTo(25, -10, 23, -6, 19, -3); t.closePath();
    g.clip(t, 'nonzero');

    const vg = g.createLinearGradient(0, -18, 0, 10);
    vg.addColorStop(0, COL.harnessLight);
    vg.addColorStop(0.3, COL.harness);
    vg.addColorStop(1, COL.harnessDark);
    g.fillStyle = vg;
    vestPath(g); g.fill();

    // mesh texture
    g.save();
    vestPath(g); g.clip();
    g.fillStyle = COL.harnessDark;
    g.globalAlpha = 0.4;
    for (let y = -19; y < 10; y += 1.4) {
      for (let x = 3; x < 23; x += 1.4) {
        g.beginPath(); g.arc(x + (Math.round(y / 1.4) % 2 ? 0.7 : 0), y, 0.32, 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = 1;
    g.restore();

    // soft padded binding around the edges
    g.strokeStyle = COL.harnessDark;
    g.lineWidth = 1.1;
    vestPath(g); g.stroke();
    g.restore();

    // fur poking over the collar edge
    g.strokeStyle = COL.furLight;
    g.lineWidth = 0.5;
    for (let i = 0; i < 8; i++) {
      const t2 = i / 7;
      const x = 10.5 + t2 * 11, y = -18.5 + t2 * 11;
      g.beginPath(); g.moveTo(x + 0.6, y - 0.6); g.lineTo(x - 0.5, y + 1.2); g.stroke();
    }
    // reflective tag on the shoulder
    g.save();
    g.translate(8.5, -14.2);
    g.rotate(-0.6);
    g.fillStyle = '#f2f2f2';
    g.fillRect(-1.6, -0.6, 3.4, 1.3);
    g.restore();
  }

  // Long spaniel drop ear hanging from the side of the head, with wavy silky fur.
  function longEar(g, rand, far, lift) {
    g.save();
    g.translate(20, -27);
    g.rotate(lift);
    const col = far ? COL.furShade : COL.fur;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-2, 0);
    g.bezierCurveTo(-7, 2, -9, 10, -7.5, 17);
    g.bezierCurveTo(-6, 21, 0, 21.5, 2, 17);
    g.bezierCurveTo(4, 11, 4, 4, 3, 0);
    g.closePath();
    g.fill();
    if (!far) {
      g.save(); g.clip();
      furStrokes(g, rand, 50, -9, 4, 0, 21, () => Math.PI / 2 + 0.15, (x, y, r) => pick(r, [COL.furMid, COL.furLight, COL.fur]), [2.5, 5], 0.55);
      g.restore();
      // wavy fringe at the bottom of the ear
      const pts = [];
      for (let x = -7; x <= 2; x += 1.2) pts.push([x, 17.5 + Math.sin(x) * 0.6 + (x < -2 ? 0 : 1)]);
      tufts(g, rand, pts, Math.PI / 2 + 0.2, [1.5, 3.5], [COL.fur, COL.furLight, COL.furMid], 0.6);
    }
    g.restore();
  }

  function head(g, rand, sleeping, earLift) {
    const M = LOOK.muzzle === 'long' ? 1.8 : 0;   // shift the muzzle forward for a longer nose
    // far ear peeks out behind the head
    if (LOOK.ears === 'long') {
      longEar(g, rand, true, -0.15 + earLift);
    } else {
      g.fillStyle = COL.earDark;
      g.beginPath();
      g.moveTo(16.5, -26); g.lineTo(15, -36); g.quadraticCurveTo(19, -37.5, 22, -31); g.closePath(); g.fill();
    }

    // skull
    const sg = g.createRadialGradient(23, -25, 1, 23, -22, 11);
    sg.addColorStop(0, COL.furLight);
    sg.addColorStop(0.7, COL.fur);
    sg.addColorStop(1, COL.furMid);
    g.fillStyle = sg;
    g.beginPath(); g.ellipse(23, -22, 8.6, 7.8, -0.1, 0, Math.PI * 2); g.fill();
    // muzzle: short and blunt like a terrier
    const mg = g.createLinearGradient(28, -24, 30, -14);
    mg.addColorStop(0, COL.fur);
    mg.addColorStop(1, COL.furLight);
    g.fillStyle = mg;
    g.beginPath(); g.ellipse(31.2 + M / 2, -19.6, 6 + M / 2, 4.4, 0.12, 0, Math.PI * 2); g.fill();

    // fur texture over head and muzzle
    g.save();
    g.beginPath();
    g.ellipse(23, -22, 8.6, 7.8, -0.1, 0, Math.PI * 2);
    g.ellipse(31.2 + M / 2, -19.6, 6 + M / 2, 4.4, 0.12, 0, Math.PI * 2);
    g.clip();
    furStrokes(g, rand, 110, 14, 38, -31, -13,
      (x, y) => Math.atan2(y + 21, x - 27) + 0.2,
      (x, y, r) => (y < -24 ? pick(r, [COL.furMid, COL.fur, COL.furDark]) : pick(r, [COL.furLight, COL.fur, COL.furCream])),
      [1.2, 2.6], 0.5);
    if (LOOK.markings.blaze === 'thin') {
      // narrow white stripe down the middle of the face, widening a little over the front of the muzzle
      g.fillStyle = COL.mark;
      g.beginPath();
      g.moveTo(23.2, -30.4);
      g.quadraticCurveTo(28, -29, 30.6, -25.2);
      g.quadraticCurveTo(34, -23.2, 37.4, -22.6);
      g.lineTo(40, -21.5);
      g.lineTo(40, -16.5);
      g.quadraticCurveTo(36.5, -17.5, 35.2, -19.8);
      g.quadraticCurveTo(32.8, -21.6, 30, -23.4);
      g.quadraticCurveTo(27.2, -27.2, 23, -29.2);
      g.closePath();
      g.fill();
      furStrokes(g, rand, 16, 24, 40, -30, -17, () => 0.35, (x, y, r) => pick(r, [COL.mark, COL.markShade]), [1, 2], 0.4);
    } else if (LOOK.markings.blaze) {
      // white blaze: down the front of the forehead and over the muzzle
      g.fillStyle = COL.mark;
      g.beginPath();
      g.moveTo(25, -30.5);
      g.quadraticCurveTo(29, -28, 30.5, -24.5);
      g.lineTo(40, -22.5);
      g.lineTo(40, -14);
      g.lineTo(29, -14);
      g.quadraticCurveTo(28.5, -18.5, 30, -21);
      g.quadraticCurveTo(27.5, -25.5, 23.5, -29.5);
      g.closePath();
      g.fill();
      furStrokes(g, rand, 30, 25, 40, -30, -14, () => 0.3, (x, y, r) => pick(r, [COL.mark, COL.markShade]), [1.2, 2.4], 0.45);
      if (LOOK.markings.specks) specks(g, rand, 31, 37, -21, -15, 14);
    }
    g.restore();

    // wiry tufts on top of the head and cheeks
    if (LOOK.coat === 'wiry') {
      const top = [];
      for (let a = -2.7; a < -0.6; a += 0.22) top.push([23 + Math.cos(a) * 8, -22 + Math.sin(a) * 7.4]);
      tufts(g, rand, top, -Math.PI / 2 - 0.4, [1.2, 2.8], [COL.furMid, COL.fur, COL.furLight]);
      const cheek = [];
      for (let a = 1.2; a < 2.6; a += 0.25) cheek.push([23 + Math.cos(a) * 8, -22 + Math.sin(a) * 7.4]);
      tufts(g, rand, cheek, Math.PI * 0.6, [1.5, 3], [COL.furLight, COL.furCream]);
    }

    // beard and moustache: the scruffy grey-cream wisps from the photos
    if (LOOK.beard) {
      const beard = [];
      for (let x = 26.5; x <= 35.5; x += 0.9) beard.push([x, -16.2 + Math.abs(x - 31) * 0.12]);
      tufts(g, rand, beard, Math.PI / 2 + 0.25, [2.2, 5], [COL.beard, COL.beardGrey, COL.furCream], 0.6);
      const stache = [];
      for (let y = -21.5; y <= -17.5; y += 0.8) stache.push([35, y]);
      tufts(g, rand, stache, 0.35, [1.5, 3.2], [COL.beard, COL.beardGrey], 0.5);
    }

    // nose
    g.fillStyle = COL.nose;
    g.beginPath(); g.ellipse(36.6 + M, -20.4, 2.2, 1.8, 0.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.ellipse(36.2 + M, -21.4, 0.8, 0.45, 0, 0, Math.PI * 2); g.fill();
    // mouth (with soft spaniel flews on a long muzzle)
    g.strokeStyle = '#5b4434';
    g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(31.5, -16.3); g.quadraticCurveTo(33.5 + M / 2, -15.6, 35.6 + M, -17); g.stroke();
    if (M) {
      g.fillStyle = LOOK.markings.blaze ? COL.markShade : COL.furMid;
      g.beginPath(); g.moveTo(30, -15.8); g.quadraticCurveTo(34, -13.2, 37.5, -16.2); g.quadraticCurveTo(34, -15, 30, -15.8); g.fill();
    }

    // eye: big, dark and soulful, with darker fur around it
    if (sleeping) {
      g.strokeStyle = COL.eyeRim;
      g.lineWidth = 0.8;
      g.beginPath(); g.arc(27.8, -23.4, 2, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    } else {
      g.fillStyle = COL.eyeRim;
      g.beginPath(); g.ellipse(27.8, -23.2, 3, 2.8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = COL.eye;
      g.beginPath(); g.ellipse(28, -23.2, 2.4, 2.35, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath(); g.arc(28.9, -24.2, 0.75, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.arc(27.3, -22.3, 0.4, 0, Math.PI * 2); g.fill();
    }
    // bushy eyebrow
    if (LOOK.beard) {
      const brow = [];
      for (let x = 25.5; x <= 29.5; x += 0.8) brow.push([x, -26.4 - (x - 25.5) * 0.1]);
      tufts(g, rand, brow, -0.7, [1.6, 3], [COL.furLight, COL.beard, COL.fur], 0.55);
    }

    if (LOOK.ears === 'long') { longEar(g, rand, false, earLift); return; }

    // near ear: stands up, then the brown tip folds forward
    g.save(); g.translate(21.5, -26.5); g.scale(1.35, 1.35); g.translate(-21.5, 26.5);
    const eg = g.createLinearGradient(20, -26, 22, -35);
    eg.addColorStop(0, COL.fur);
    eg.addColorStop(0.55, COL.furMid);
    eg.addColorStop(1, COL.earBrown);
    g.fillStyle = eg;
    g.beginPath();
    g.moveTo(18.5, -25.5);
    g.lineTo(19.8, -34.6);
    g.quadraticCurveTo(23.8, -35.8, 26.4, -30.6);
    g.lineTo(24.6, -27.4);
    g.closePath();
    g.fill();
    g.fillStyle = COL.earBrown;
    g.beginPath();
    g.moveTo(19.8, -34.6);
    g.quadraticCurveTo(24.2, -35.8, 26.8, -30.2);
    g.quadraticCurveTo(23.6, -30.6, 21, -32.4);
    g.closePath();
    g.fill();
    g.strokeStyle = COL.earDark;
    g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(21, -32.4); g.quadraticCurveTo(23.6, -30.6, 26.8, -30.2); g.stroke();
    tufts(g, rand, [[19.5, -31], [19.2, -28.5], [20, -33.5]], Math.PI + 0.3, [1, 2.2], [COL.furLight, COL.fur], 0.5);
    g.restore();
  }

  // ---- Full dog ----
  // legs: { ff:[a1,a2], nf:[a1,a2], fb:[a1,a2], nb:[a1,a2] } angles in radians (0 = straight down, + = forward)
  function paint(legs, opts = {}) {
    const [c, g] = makeCanvas();
    const rand = rng(opts.seed || 7);

    const sock = (k) => LOOK.legs[k] === 'sock';
    const silky = LOOK.coat === 'silky';

    // far legs (in shadow)
    leg(g, rand, 12, 2, legs.ff[0], legs.ff[1], 9, 9.5, 3.4, 2.2, true, sock('ff'));
    leg(g, rand, -14, 0, legs.fb[0], legs.fb[1], 10, 10, 4.6, 2.3, true, sock('fb'));

    tail(g, rand, opts.wag || 0);

    // torso with shading: lighter belly, darker saddle
    const bg = g.createLinearGradient(0, -13, 0, 9);
    bg.addColorStop(0, COL.furMid);
    bg.addColorStop(0.35, COL.fur);
    bg.addColorStop(1, COL.furLight);
    g.fillStyle = bg;
    torsoPath(g); g.fill();

    // neck
    const ng = g.createLinearGradient(8, -20, 24, -6);
    ng.addColorStop(0, COL.fur);
    ng.addColorStop(1, COL.furLight);
    g.fillStyle = ng;
    neckPath(g); g.fill();

    // fur texture across the body
    g.save();
    torsoPath(g); g.clip();
    furStrokes(g, rand, silky ? 260 : 420, -25, 23, -14, 10,
      (x, y) => Math.PI + (silky ? 0.15 + Math.sin(y * 0.8) * 0.25 : 0.35) + (x > 12 ? 0.6 : 0),
      (x, y, r) => (y < -6 ? pick(r, [COL.furMid, COL.furDark, COL.fur]) : y < 2 ? pick(r, [COL.fur, COL.furMid, COL.furLight]) : pick(r, [COL.furLight, COL.furCream, COL.fur])),
      silky ? [2.6, 5] : [1.6, 3.4], 0.55);
    g.restore();
    if (LOOK.markings.spots) bodySpots(g, rand);
    g.save();
    neckPath(g); g.clip();
    furStrokes(g, rand, 90, 4, 28, -28, -2, () => Math.PI * 0.75,
      (x, y, r) => pick(r, x > 18 ? [COL.furLight, COL.furCream] : [COL.fur, COL.furMid]), [1.6, 3], 0.5);
    g.restore();

    if (LOOK.markings.chest) whiteChest(g, rand);
    if (LOOK.markings.nape) whiteNape(g, rand);

    if (silky) {
      // smooth topline with a few soft waves, and long feathering under the belly
      const back = [];
      for (let x = -18; x <= 8; x += 2.4) back.push([x, -12]);
      tufts(g, rand, back, Math.PI + 0.25, [1.5, 2.5], [COL.fur, COL.furLight], 0.6);
      const belly = [];
      for (let x = -9; x <= 14; x += 1) belly.push([x, x < 6 ? 6 + (x + 10) * 0.08 : 8]);
      tufts(g, rand, belly, Math.PI / 2 + 0.45, [2, 4], LOOK.markings.chest ? [COL.fur, COL.furLight, COL.mark] : [COL.fur, COL.furLight, COL.furMid], 0.65);
    } else {
      // wiry outline: back, rump and a shaggy belly fringe
      const back = [];
      for (let x = -18; x <= 8; x += 1.3) back.push([x, -12 + Math.sin(x * 0.4) * 0.3]);
      tufts(g, rand, back, -Math.PI / 2 - 0.9, [1.2, 3], [COL.furMid, COL.furDark, COL.fur]);
      const rump = [];
      for (let a = 3.3; a < 4.5; a += 0.18) rump.push([-17 + Math.cos(a) * 6, -4 + Math.sin(a) * 7]);
      tufts(g, rand, rump, Math.PI + 0.2, [1.2, 2.8], [COL.fur, COL.furMid]);
      const belly = [];
      for (let x = -10; x <= 14; x += 1.1) belly.push([x, x < 6 ? 6.2 + (x + 10) * 0.08 : 8.2]);
      tufts(g, rand, belly, Math.PI / 2 + 0.5, [1.5, 3.4], [COL.furLight, COL.furCream, COL.fur]);
      const scruff = [];
      for (let t = 0; t <= 1; t += 0.12) scruff.push([5 + t * 13, -12.5 - t * 13]);
      tufts(g, rand, scruff, -Math.PI / 2 - 1, [1.5, 3.4], [COL.furMid, COL.fur, COL.furLight]);
    }

    if (LOOK.gear === 'harness') harness(g);
    else if (LOOK.gear === 'collar') collar(g);

    // near legs
    leg(g, rand, -13, 1, legs.nb[0], legs.nb[1], 10, 10, 5, 2.5, false, sock('nb'));
    leg(g, rand, 14, 3, legs.nf[0], legs.nf[1], 9, 9.5, 3.6, 2.4, false, sock('nf'));

    head(g, rand, !!opts.sleeping, opts.earLift || 0);
    return c;
  }


  // Curled-up "donut" nap pose: lying on her side in a ring, head tucked, tail wrapped round her nose.
  // Same frame and origin as the other poses, with the bottom of the curl on the feet line (y = +20).
  function paintCurl() {
    const [c, g] = makeCanvas();
    const rand = rng(23);

    // body mound
    const body = new Path2D();
    body.moveTo(-24, 20);
    body.bezierCurveTo(-31, 8, -23, -10, -5, -10);
    body.bezierCurveTo(9, -10, 17, -1, 16, 9);
    body.bezierCurveTo(15.5, 14, 13, 18, 10, 20);
    body.closePath();
    const bg = g.createLinearGradient(0, -4, 0, 20);
    bg.addColorStop(0, COL.furMid); bg.addColorStop(0.35, COL.fur); bg.addColorStop(1, COL.furShade);
    g.fillStyle = bg; g.fill(body);
    g.save(); g.clip(body);
    furStrokes(g, rand, 260, -30, 20, -5, 20, (x, y) => Math.atan2(y - 14, x + 4) + Math.PI / 2,
      (x, y, r) => pick(r, y < 4 ? [COL.furMid, COL.furDark, COL.fur] : [COL.fur, COL.furLight, COL.furMid]), [1.4, 3], 0.55);
    // haunch: the back leg folded against her side
    g.fillStyle = COL.furLight; g.globalAlpha = 0.55;
    g.beginPath(); g.ellipse(-14, 11, 10, 8, -0.2, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = COL.furDark; g.lineWidth = 0.7;
    g.beginPath(); g.ellipse(-14, 11, 10, 8, -0.2, Math.PI * 0.95, Math.PI * 1.9); g.stroke();
    furStrokes(g, rand, 60, -24, -4, 3, 19, (x, y) => Math.atan2(y - 11, x + 14) + Math.PI / 2,
      (x, y, r) => pick(r, [COL.furLight, COL.furCream, COL.fur]), [1.2, 2.4], 0.5);
    // harness: a pink saddle over her shoulders
    const vest = new Path2D();
    vest.moveTo(-3, -10); vest.bezierCurveTo(4, -10, 10, -5, 12, 2);
    vest.bezierCurveTo(11, 9, 8, 15, 5, 20); vest.lineTo(-3, 20);
    vest.bezierCurveTo(-2, 12, -3, 2, -6, -10); vest.closePath();
    const vg = g.createLinearGradient(0, -6, 0, 20);
    vg.addColorStop(0, COL.harnessLight); vg.addColorStop(0.3, COL.harness); vg.addColorStop(1, COL.harnessDark);
    g.fillStyle = vg; g.fill(vest);
    g.save(); g.clip(vest);
    g.fillStyle = COL.harnessDark; g.globalAlpha = 0.4;
    for (let y = -6; y < 20; y += 1.4) for (let x = -3; x < 15; x += 1.4) {
      g.beginPath(); g.arc(x + (Math.round(y / 1.4) % 2 ? 0.7 : 0), y, 0.32, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1; g.restore();
    g.strokeStyle = COL.harnessDark; g.lineWidth = 1.1; g.stroke(vest);
    g.restore();
    // scruffy outline along her back
    const back = [];
    for (let t = 0; t <= 1; t += 0.06) {
      const x = -25 + t * 39, y = -10 + Math.pow((x + 5) / 20, 2) * 12;
      if (x < -3 || x > 11) back.push([x, Math.min(y, 14)]);
    }
    tufts(g, rand, back, -Math.PI / 2 - 0.5, [1.2, 2.8], [COL.furMid, COL.furDark, COL.fur]);

    // front paws peeking out under her chin
    g.fillStyle = COL.paw;
    g.beginPath(); g.ellipse(16, 19.2, 3.2, 1.8, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(11.5, 19.6, 3, 1.7, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = COL.pawShade; g.lineWidth = 0.4;
    g.beginPath(); g.moveTo(17, 18); g.lineTo(17.2, 20.2); g.stroke();

    // head, tucked down and resting with eyes closed (reuses the normal head drawing)
    g.save();
    g.translate(8, 8); g.rotate(0.6); g.scale(0.95, 0.95); g.translate(-23, 22);
    head(g, rand, true, 0.2);
    g.restore();

    // tail wraps round the front and over the tip of her nose
    const tailPts = [];
    const P = [[-25, 16], [-14, 25.5], [12, 26], [20, 19]];   // cubic curve under and round the front
    for (let t = 0; t <= 1.0001; t += 0.04) {
      const u = 1 - t;
      tailPts.push([0, 1].map((k) => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]));
    }
    tailPts.push([20.5, 15.5], [19, 13]);                     // tip curls up over her nose
    const n = tailPts.length;
    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      g.strokeStyle = t > 0.85 ? COL.furMid : COL.fur;
      g.lineWidth = 5.5 - t * 2.5;
      g.beginPath(); g.moveTo(...tailPts[i - 1]); g.lineTo(...tailPts[i]); g.stroke();
    }
    g.strokeStyle = COL.furLight; g.lineWidth = 1.2; g.globalAlpha = 0.7;
    g.beginPath(); tailPts.slice(3, n - 4).forEach(([x, y], i) => (i ? g.lineTo(x, y - 1.2) : g.moveTo(x, y - 1.2))); g.stroke();
    g.globalAlpha = 1;
    tufts(g, rand, tailPts.slice(2), Math.PI / 2 + 0.3, [1, 2.2], [COL.fur, COL.furMid]);
    tufts(g, rand, tailPts.slice(4, n - 2), -Math.PI / 2 + 0.3, [0.8, 2], [COL.furLight, COL.fur]);
    tufts(g, rand, tailPts.slice(-3), -0.9, [1.6, 3.2], [COL.furMid, COL.furDark, COL.fur]);
    return c;
  }

  function paintDog(look = {}) {
    COL = Object.assign({}, DEFAULT_COL, look.colors || {});
    LOOK = Object.assign({}, DEFAULT_LOOK, look, {
      legs: Object.assign({}, DEFAULT_LOOK.legs, look.legs || {}),
      markings: Object.assign({}, DEFAULT_LOOK.markings, look.markings || {}),
    });
    // Running gait: 8 frames.
    const run = [];
    for (let i = 0; i < 8; i++) {
      const p = (i / 8) * Math.PI * 2;
      const front = (q) => [Math.sin(q) * 0.6, -Math.max(0, Math.cos(q)) * 1.3];
      const back = (q) => [0.35 + Math.sin(q) * 0.55, -0.75 - Math.max(0, Math.cos(q)) * 0.5];
      run.push(paint({
        nf: front(p), ff: front(p + 0.7),
        nb: back(p + Math.PI), fb: back(p + Math.PI + 0.7),
      }, { seed: 11, wag: Math.sin(p) * 1.5, earLift: Math.sin(p) * 0.12 }));
    }
    const jump = paint({ nf: [1.0, -0.35], ff: [0.85, -0.5], nb: [-0.7, -0.1], fb: [-0.55, -0.25] }, { seed: 11, wag: -1, earLift: -0.5 });
    const sleep = paint({ nf: [1.2, -1.9], ff: [1.0, -1.8], nb: [0.9, -1.6], fb: [0.8, -1.5] }, { seed: 11, sleeping: true });

    const curl = paintCurl();

    return { run, jump, sleep, curl, X0, Y0, FW, FH };
  }

  window.paintDog = paintDog;
})();
