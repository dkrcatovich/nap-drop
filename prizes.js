// Copied from Hazel Dash's engine/prizes.js. Toys are drawn with { x, y, bob: 0, plain: true } (no glow).
// Prize library: every collectible any dog's game can use (and the foods/hazards for the table level).
// Each is a function that draws the prize centred at (b.x, b.y), bobbing by b.bob.
// A dog's config.js picks which of these appear and how many points they're worth.
window.makePrizeArt = function (ctx, rr) {
  'use strict';

  function glow(color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
  }

  // Stuffed dark gray hippo, plush and a little lumpy.
  function hippo(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    ctx.rotate(Math.sin(b.bob * 0.7) * 0.08);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.scale(1.2, 1.2);
    const dark = '#55555f', mid = '#686873', light = '#80808c', seam = '#3f3f47';
    // stubby legs
    ctx.fillStyle = dark;
    [[-6, 8], [1, 9], [8, 8]].forEach(([lx, ly]) => { rr(lx - 2.5, ly - 3, 5, 6, 2); ctx.fill(); });
    // body
    ctx.fillStyle = mid;
    ctx.beginPath(); ctx.ellipse(3, 2, 12, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    // tiny tail
    ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14.5, 0); ctx.quadraticCurveTo(17, -1, 16.5, 2); ctx.stroke();
    // head + big snout (facing Hazel)
    ctx.fillStyle = mid;
    ctx.beginPath(); ctx.ellipse(-8, -3, 7.5, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(-13, 0, 6.5, 5.5, -0.15, 0, Math.PI * 2); ctx.fill();
    // ears
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(-6, -10, 2.4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-10.5, -9.5, 2.2, 1.9, 0, 0, Math.PI * 2); ctx.fill();
    // nostrils and stitched eye
    ctx.fillStyle = seam;
    ctx.beginPath(); ctx.ellipse(-16, -2, 1.1, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-12.5, -2.5, 1.1, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#18181c';
    ctx.beginPath(); ctx.arc(-8, -5.5, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(-7.5, -6, 0.5, 0, Math.PI * 2); ctx.fill();
    // smile
    ctx.strokeStyle = seam; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-17, 2.5); ctx.quadraticCurveTo(-13, 5, -9.5, 2.8); ctx.stroke();
    // plush seam down the back
    ctx.setLineDash([1.4, 1.4]);
    ctx.beginPath(); ctx.moveTo(-3, -7); ctx.quadraticCurveTo(6, -9, 13, -3); ctx.stroke();
    ctx.setLineDash([]);
    // soft fabric highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.ellipse(2, -3, 7, 3, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Stuffed light blue clam, seen from the front, open to show its orangey inside.
  function clam(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    const gap = 9 + Math.sin(b.bob * 1.3) * 2; // it "breathes" open and shut
    ctx.save();
    ctx.translate(b.x, y);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.scale(1.05, 1.05);
    const blue = '#a7dcf3', blueDark = '#6fb9da', blueLight = '#d2eefa';
    const orange = '#ff944a', orangeLight = '#ffbe80';
    const half = gap / 2;
    // scalloped edge helper (5 soft bumps across the opening)
    const scallops = (yy, dir) => {
      for (let i = 0; i < 5; i++) {
        const x0 = 14 - i * 5.6, x1 = x0 - 5.6;
        ctx.quadraticCurveTo((x0 + x1) / 2, yy + dir * 2.2, x1, yy);
      }
    };
    // orange inside
    ctx.fillStyle = orange;
    ctx.beginPath(); ctx.ellipse(0, 0, 13.5, half + 1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = orangeLight;
    ctx.beginPath(); ctx.ellipse(0, 0.6, 8, half * 0.6 + 1, 0, 0, Math.PI * 2); ctx.fill();
    // bottom shell (bowl)
    ctx.fillStyle = blue;
    ctx.beginPath();
    ctx.moveTo(14, half);
    ctx.bezierCurveTo(13, half + 10, -13, half + 10, -14, half);
    ctx.lineTo(14, half);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, half); scallops(half, -1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = blueDark; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 5, half + 2.5); ctx.quadraticCurveTo(i * 3.5, half + 5, i * 1.2, half + 7); ctx.stroke();
    }
    // top shell (dome)
    ctx.fillStyle = blue;
    ctx.beginPath();
    ctx.moveTo(-14, -half);
    ctx.bezierCurveTo(-13, -half - 11, 13, -half - 11, 14, -half);
    scallops(-half, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = blueLight;
    ctx.beginPath(); ctx.ellipse(-5, -half - 6, 4, 1.6, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = blueDark;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 5, -half - 1); ctx.quadraticCurveTo(i * 3.5, -half - 5, i * 1.2, -half - 7.5); ctx.stroke();
    }
    // stitched plush eyes and a little smile on the top shell
    ctx.fillStyle = '#1d2a33';
    ctx.beginPath(); ctx.arc(-3.5, -half - 4, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.5, -half - 4, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Little scarecrow rope toy: twisted-rope limbs with frayed ends, burlap head, straw hat.
  function scarecrow(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    ctx.rotate(Math.sin(b.bob * 0.8) * 0.12);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.scale(1.15, 1.15);
    const rope = '#d9c39a', ropeDark = '#a88f62';
    // twisted rope limb with frayed tassel at the end
    const limb = (x0, y0, x1, y1) => {
      ctx.strokeStyle = rope; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = ropeDark; ctx.lineWidth = 0.8;
      const n = 4;
      for (let i = 0; i < n; i++) {                       // twist marks
        const t = (i + 0.5) / n;
        const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        const ang = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 3;
        ctx.beginPath(); ctx.moveTo(px - Math.cos(ang) * 1.6, py - Math.sin(ang) * 1.6); ctx.lineTo(px + Math.cos(ang) * 1.6, py + Math.sin(ang) * 1.6); ctx.stroke();
      }
      const a = Math.atan2(y1 - y0, x1 - x0);
      ctx.strokeStyle = rope; ctx.lineWidth = 0.9;       // frayed end
      for (let k = -2; k <= 2; k++) {
        const fa = a + k * 0.25;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + Math.cos(fa) * 4, y1 + Math.sin(fa) * 4); ctx.stroke();
      }
      ctx.fillStyle = '#c0392b';                          // little knot tie
      ctx.beginPath(); ctx.arc(x1 - Math.cos(a) * 1.5, y1 - Math.sin(a) * 1.5, 1.4, 0, Math.PI * 2); ctx.fill();
    };
    limb(-3, 6, -6, 15);      // legs
    limb(3, 6, 6, 15);
    limb(-5, -2, -15, 2);     // arms
    limb(5, -2, 15, 2);
    // plaid shirt
    ctx.fillStyle = '#e0602b';
    rr(-6.5, -5, 13, 13, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(120, 30, 10, 0.55)'; ctx.lineWidth = 0.8;
    for (let i = -4; i <= 4; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, -5); ctx.lineTo(i, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6.5, i + 1.5); ctx.lineTo(6.5, i + 1.5); ctx.stroke();
    }
    // burlap head
    ctx.fillStyle = '#e3cfa4';
    ctx.beginPath(); ctx.arc(0, -10, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9b183'; ctx.lineWidth = 0.4;
    for (let i = -5; i <= 5; i += 2) { ctx.beginPath(); ctx.moveTo(i, -16); ctx.lineTo(i, -4); ctx.stroke(); }
    // stitched face
    ctx.fillStyle = '#2b211b';
    ctx.beginPath(); ctx.arc(-2.3, -11, 1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2.3, -11, 1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b211b'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-3, -8); ctx.quadraticCurveTo(0, -6, 3, -8); ctx.stroke();
    for (let i = -2; i <= 2; i += 2) { ctx.beginPath(); ctx.moveTo(i, -8 + Math.abs(i) * -0.3 - 0.9); ctx.lineTo(i, -6.4 + Math.abs(i) * -0.3); ctx.stroke(); }
    ctx.fillStyle = '#e8703a';                            // triangle nose
    ctx.beginPath(); ctx.moveTo(-0.9, -10); ctx.lineTo(0.9, -10); ctx.lineTo(0, -8.6); ctx.closePath(); ctx.fill();
    // straw hat with poking straw
    ctx.strokeStyle = '#f2cf5b'; ctx.lineWidth = 0.9;
    [[-6, -13, -9, -11], [6, -13, 9, -11], [-5, -12, -8, -8], [5, -12, 8, -8]].forEach(([a1, b1, a2, b2]) => {
      ctx.beginPath(); ctx.moveTo(a1, b1); ctx.lineTo(a2, b2); ctx.stroke();
    });
    ctx.fillStyle = '#c9a24f';
    ctx.beginPath(); ctx.ellipse(0, -15, 10, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b38b3c';
    ctx.beginPath(); ctx.moveTo(-5, -15); ctx.quadraticCurveTo(-4.5, -22, 0, -22); ctx.quadraticCurveTo(4.5, -22, 5, -15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-5, -17, 10, 1.6);                       // hat band
    ctx.restore();
  }

  function bone(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    ctx.rotate(-0.25);
    ctx.fillStyle = 'rgba(255, 220, 90, 0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff4dc';
    ctx.strokeStyle = '#c9a46a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    rr(-11, -4, 22, 8, 3);
    ctx.fill(); ctx.stroke();
    [[-12, -4], [-12, 4], [12, -4], [12, 4]].forEach(([cx, cy]) => {
      ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.fillStyle = '#fff4dc';
    ctx.fillRect(-10, -3, 20, 6);
    ctx.restore();
  }

  // Fuzzy tennis ball, a spaniel classic.
  function tennisBall(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.rotate(b.bob * 0.6);
    const bg = ctx.createRadialGradient(-3, -3, 1, 0, 0, 10);
    bg.addColorStop(0, '#e9ff7a');
    bg.addColorStop(1, '#b5d92b');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-9.5, 0, 7.5, -0.95, 0.95); ctx.stroke();
    ctx.beginPath(); ctx.arc(9.5, 0, 7.5, Math.PI - 0.95, Math.PI + 0.95); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(-3.5, -4, 3, 1.6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // White rope toy: a twisted cotton rope with a knot and frayed tassel at each end.
  function rope(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.rotate(-0.3 + Math.sin(b.bob * 0.7) * 0.1);
    ctx.lineCap = 'round';
    // rope body with a gentle curve
    ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(0, -4, 11, 0); ctx.stroke();
    ctx.strokeStyle = '#d3cdc1'; ctx.lineWidth = 0.9;
    for (let i = -9; i <= 9; i += 2.6) {             // twist lines
      const yy = -((121 - i * i) / 121) * 2;
      ctx.beginPath(); ctx.moveTo(i - 1.2, yy - 2); ctx.lineTo(i + 1.2, yy + 2); ctx.stroke();
    }
    for (const side of [-1, 1]) {
      const kx = side * 12;
      ctx.fillStyle = '#f4f1ea';                       // knot
      ctx.beginPath(); ctx.arc(kx, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d3cdc1'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(kx, 0, 2.4, 0.3, 2.6); ctx.stroke();
      ctx.strokeStyle = '#eee9df'; ctx.lineWidth = 1;  // frayed tassel
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(kx + side * 3, k * 0.9); ctx.lineTo(kx + side * 8, k * 2 + Math.sin(k) * 0.8); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Shiny CD with a rainbow sheen.
  function cd(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.scale(1, 0.92);
    ctx.fillStyle = '#d9dde3';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    const sheen = ['rgba(255,120,160,0.45)', 'rgba(255,220,90,0.45)', 'rgba(120,230,160,0.45)', 'rgba(110,170,255,0.45)', 'rgba(200,130,255,0.45)'];
    const spin = b.bob * 0.8;
    sheen.forEach((c, i) => {                          // rainbow wedges that rotate as it bobs
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 11, spin + i * 0.5, spin + i * 0.5 + 0.45); ctx.closePath(); ctx.fill();
    });
    ctx.strokeStyle = '#aeb4bd'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#eef0f3';
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#efe0cf';                         // the hole in the middle (wall colour)
    ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#aeb4bd'; ctx.lineWidth = 0.4; ctx.stroke();
    ctx.restore();
  }

  // Bar of soap with a few bubbles.
  function soap(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.rotate(-0.12);
    ctx.fillStyle = '#b9dcf0';
    rr(-11, -3, 22, 10, 4); ctx.fill();               // side of the bar
    ctx.fillStyle = '#d8eef9';
    rr(-11, -7, 22, 9, 4); ctx.fill();                // top face
    ctx.strokeStyle = '#9fcbe3'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(0, -2.5, 6.5, 2.4, 0, 0, Math.PI * 2); ctx.stroke(); // pressed oval
    // bubbles
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 0.9;
    [[-6, -10, 2.4], [-1, -12, 1.6], [5, -10.5, 2], [9, -13, 1.2]].forEach(([bx, by, r], i) => {
      const yy = by - ((b.bob * 3 + i * 2) % 4);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(bx, yy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  // Early-2000s flip phone, flipped open: silver shell, little green-glow screen, chunky keypad, stubby antenna.
  function phone(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.rotate(0.22);
    const silver = ctx.createLinearGradient(-6, 0, 6, 0);
    silver.addColorStop(0, '#9aa1ab');
    silver.addColorStop(0.5, '#dfe3e8');
    silver.addColorStop(1, '#8b929c');
    // stubby antenna
    ctx.fillStyle = '#3a3d43';
    rr(3, -19, 2.4, 6, 1.2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.2, -19, 1.6, 0, Math.PI * 2); ctx.fill();
    // top half (lid) with the screen, tilted back a little
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(-0.12);
    ctx.fillStyle = silver;
    rr(-6, -13, 12, 13, 3); ctx.fill();
    ctx.fillStyle = '#2b2e33';
    rr(-4.6, -11.4, 9.2, 8.6, 1.2); ctx.fill();         // screen bezel
    ctx.fillStyle = '#9fd36b';
    rr(-3.8, -10.6, 7.6, 7, 0.8); ctx.fill();           // green-backlit LCD
    ctx.fillStyle = '#3d5a24';                          // signal bars + battery
    for (let i = 0; i < 4; i++) ctx.fillRect(-3.2 + i * 1.1, -9.2 - i * 0.5, 0.7, 0.9 + i * 0.5);
    ctx.fillRect(1.2, -9.6, 2, 1);
    ctx.fillRect(-2.6, -6.6, 5.2, 0.7);                 // a line of "text"
    ctx.fillRect(-2.6, -5.2, 3.6, 0.7);
    ctx.fillStyle = '#5d636c';
    rr(-1.6, -12.6, 3.2, 0.7, 0.35); ctx.fill();        // earpiece
    ctx.restore();
    // hinge
    ctx.fillStyle = '#6f757e';
    rr(-6.4, -1.4, 12.8, 2.8, 1.4); ctx.fill();
    // bottom half with the keypad
    ctx.fillStyle = silver;
    rr(-6, 1, 12, 14, 3); ctx.fill();
    ctx.fillStyle = '#c3c8cf';
    rr(-2.2, 2.6, 4.4, 2.4, 1.2); ctx.fill();          // nav button
    ctx.fillStyle = '#2f3238';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) { rr(-4.4 + c * 3.2, 6 + r * 2.1, 2.4, 1.5, 0.6); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(-5, 1.8, 2, 11, 1); ctx.fill();                  // shine along the edge
    ctx.restore();
  }

  // Brown leather bifold wallet with a card and a dollar bill poking out.
  function wallet(b) {
    const y = b.y + Math.sin(b.bob) * 4;
    ctx.save();
    ctx.translate(b.x, y);
    if (!b.plain) glow('rgba(255, 220, 90, 0.3)');
    ctx.rotate(-0.12);
    // dollar bill and a card sticking out of the top
    ctx.fillStyle = '#9dcb8f';
    rr(-9, -10, 13, 6, 1); ctx.fill();
    ctx.strokeStyle = '#5f8f52'; ctx.lineWidth = 0.6;
    ctx.strokeRect(-8, -9.2, 11, 4.4);
    ctx.fillStyle = '#5f8f52';
    ctx.beginPath(); ctx.arc(-2.5, -7, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8c547';
    rr(1, -9, 9, 6, 1); ctx.fill();
    ctx.fillStyle = '#b8952a';
    ctx.fillRect(2.2, -6.6, 3, 1.6);                    // chip
    // wallet body
    const lg = ctx.createLinearGradient(0, -6, 0, 8);
    lg.addColorStop(0, '#9a5c34');
    lg.addColorStop(1, '#6e3d1f');
    ctx.fillStyle = lg;
    rr(-12, -6, 24, 14, 2.6); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-0.5, -6, 1, 14);                      // fold in the middle
    ctx.strokeStyle = '#d9a46b'; ctx.lineWidth = 0.6;   // stitching
    ctx.setLineDash([1.2, 1]);
    rr(-10.6, -4.6, 21.2, 11.2, 1.8); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.ellipse(-5, -3, 5, 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // A whole glazed ham: the big rare jackpot.
  function ham(b) {
    const y = b.y + Math.sin(b.bob) * 3;
    ctx.save();
    ctx.translate(b.x, y);
    ctx.rotate(-0.15 + Math.sin(b.bob * 0.6) * 0.06);
    ctx.fillStyle = 'rgba(255, 215, 80, 0.4)';
    ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
    // bone sticking out, with a paper frill
    ctx.fillStyle = '#f3ead8';
    rr(14, -3, 11, 6, 3); ctx.fill();
    ctx.beginPath(); ctx.arc(25, -2.6, 3, 0, Math.PI * 2); ctx.arc(25, 2.6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) { const yy = -5 + i * 1.25; ctx.lineTo(i % 2 ? 13 : 16, yy); }
    ctx.lineTo(13, 5); ctx.lineTo(13, -5); ctx.closePath(); ctx.fill();
    // the ham itself: pear-shaped with a glazed crust
    const hg = ctx.createRadialGradient(-5, -6, 2, -2, 0, 20);
    hg.addColorStop(0, '#e99a6a');
    hg.addColorStop(0.6, '#c8653a');
    hg.addColorStop(1, '#9e4724');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.bezierCurveTo(6, -14, -20, -16, -20, 0);
    ctx.bezierCurveTo(-20, 15, 6, 13, 14, 4);
    ctx.closePath();
    ctx.fill();
    // pink cut face at the wide end
    ctx.fillStyle = '#f2a3a0';
    ctx.beginPath(); ctx.ellipse(-17.5, 0, 3.6, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fbe3d6'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(-17.5, 0, 2.2, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    // scored diamond glaze with cloves
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(14, -4); ctx.bezierCurveTo(6, -14, -20, -16, -20, 0); ctx.bezierCurveTo(-20, 15, 6, 13, 14, 4); ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 210, 140, 0.55)'; ctx.lineWidth = 0.8;
    for (let i = -30; i <= 30; i += 5) {
      ctx.beginPath(); ctx.moveTo(i, -16); ctx.lineTo(i + 16, 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, 16); ctx.lineTo(i + 16, -16); ctx.stroke();
    }
    ctx.fillStyle = '#4a2414';
    for (let i = -12; i <= 8; i += 5) for (let j = -6; j <= 6; j += 5) { ctx.beginPath(); ctx.arc(i + (j % 2 ? 2.5 : 0), j, 0.8, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.ellipse(-4, -7, 8, 2.4, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---- Table foods (no glow or bobbing: these fall and spin, using b.rot) ----

  // Roasted chicken leg (drumstick).
  function chicken(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot || 0);
    // bone end with knobby tip
    ctx.fillStyle = '#f4ead6';
    rr(5, -2, 9, 4, 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -2.2, 2.4, 0, Math.PI * 2); ctx.arc(14, 2.2, 2.4, 0, Math.PI * 2); ctx.fill();
    // meaty part
    const mg = ctx.createRadialGradient(-5, -3, 1, -3, 0, 11);
    mg.addColorStop(0, '#e9a75b');
    mg.addColorStop(0.7, '#c4742f');
    mg.addColorStop(1, '#9a5420');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(7, -3);
    ctx.bezierCurveTo(2, -10, -13, -10, -13, 0);
    ctx.bezierCurveTo(-13, 10, 2, 10, 7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 230, 170, 0.45)';     // crispy highlights
    ctx.beginPath(); ctx.ellipse(-5, -4, 5, 1.6, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120, 60, 20, 0.35)';
    [[-8, 2], [-3, 4], [0, -1], [-6, -1]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 0.8, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }

  // Fried egg, sunny side up.
  function egg(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot || 0);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {                   // wobbly white
      const a = (i / 10) * Math.PI * 2;
      const r = 11 + Math.sin(i * 2.7) * 1.6;
      const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.75;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8e2d6'; ctx.lineWidth = 0.8; ctx.stroke();
    const yg = ctx.createRadialGradient(-1.5, -1.5, 0.5, 0, 0, 5);
    yg.addColorStop(0, '#ffe27a');
    yg.addColorStop(1, '#f5a623');
    ctx.fillStyle = yg;
    ctx.beginPath(); ctx.arc(1, 0, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(-0.4, -1.6, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Juicy tomato slice.
  function tomato(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot || 0);
    ctx.fillStyle = '#d93a2b';
    ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.fill();   // skin
    ctx.fillStyle = '#f25a42';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();     // flesh
    ctx.fillStyle = '#f7a08c';                                          // pale core and walls
    ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      ctx.save(); ctx.rotate(a);
      ctx.fillStyle = '#c92e22';                                        // seed pockets
      ctx.beginPath(); ctx.ellipse(5, 0, 2.6, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.ellipse(4.4, -0.5, 0.7, 0.45, 0, 0, Math.PI * 2); ctx.ellipse(5.8, 0.6, 0.7, 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.ellipse(-3.5, -4.5, 3, 1.2, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Dinner plate: don't catch this one!
  function plate(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot || 0);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4f7fbf'; ctx.lineWidth = 1.4;                   // blue rim
    ctx.beginPath(); ctx.ellipse(0, 0, 13.6, 4.7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#eef1f5';
    ctx.beginPath(); ctx.ellipse(0, 0.4, 8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d7dce4';
    ctx.beginPath(); ctx.ellipse(0, 4.2, 9, 1.8, 0, 0, Math.PI); ctx.fill();  // underside
    ctx.restore();
  }

  return { bone, hippo, clam, scarecrow, tennisBall, rope, cd, soap, phone, wallet, ham, chicken, egg, tomato, plate };
};
