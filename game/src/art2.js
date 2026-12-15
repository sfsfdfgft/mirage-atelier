// Structure & prop painters, plus the scene compositor. Split from art.js
// only to keep files readable; same element contract.
import { elRng, shade, alpha } from './rng.js';
import { W, H, rr, circ, ell, poly, line, fill, glow, paintBackground } from './art.js';

function groundShadow(ctx, x, y, rx, a = 0.18) {
  ell(ctx, x, y, rx, rx * 0.22); fill(ctx, `rgba(20,12,6,${a})`);
}
function outline(ctx, color = 'rgba(24,16,8,0.35)', w = 1.4) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}
function windowPane(ctx, x, y, w, h, lit, frame = '#3a2a18') {
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 2); fill(ctx, frame);
  rr(ctx, x, y, w, h, 1.5);
  if (lit) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#f5a83d');
    fill(ctx, g);
    glow(ctx, x + w / 2, y + h / 2, w * 1.5, '#ffb45e', 0.32);
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#9db8c8'); g.addColorStop(0.5, '#5d7d94'); g.addColorStop(1, '#41586c');
    fill(ctx, g);
    line(ctx, x + 2, y + h - 2, x + w - 3, y + 2, 2, 'rgba(255,255,255,0.35)');
  }
  line(ctx, x + w / 2, y, x + w / 2, y + h, 1.8, frame);
  line(ctx, x, y + h / 2, x + w, y + h / 2, 1.8, frame);
}

function paintHouse(ctx, el, t) {
  const s = el.s, w = 94 * s, wallH = 62 * s, roofH = 40 * s;
  const x = el.x - w / 2, base = el.y, wallTop = base - wallH;
  groundShadow(ctx, el.x, base + 4, w * 0.56);
  const rng = elRng(el);
  // Chimney (side flips with the element) + drifting smoke.
  const chX = el.x + (el.flip ? -w * 0.3 : w * 0.3);
  ctx.fillStyle = '#8a5a48';
  ctx.fillRect(chX - 6 * s, wallTop - roofH * 0.86, 12 * s, roofH * 0.8);
  ctx.fillRect(chX - 8 * s, wallTop - roofH * 0.92, 16 * s, 6 * s);
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.14 + i * 0.25 + (el.seed % 5) * 0.1) % 1;
    circ(ctx, chX + ph * 20 * s, wallTop - roofH * 0.95 - ph * 30 * s, (4 + ph * 8) * s);
    fill(ctx, `rgba(240,238,235,${0.4 * (1 - ph)})`);
  }
  // Walls with subtle plaster speckle + timber corners.
  const wg = ctx.createLinearGradient(x, wallTop, x, base);
  wg.addColorStop(0, shade(el.c2, 0.1)); wg.addColorStop(1, shade(el.c2, -0.12));
  rr(ctx, x, wallTop, w, wallH, 3); fill(ctx, wg); outline(ctx, 'rgba(30,20,10,0.4)', 1.5);
  for (let i = 0; i < 22; i++) {
    circ(ctx, x + rng.range(4, w - 4), wallTop + rng.range(4, wallH - 4), rng.range(0.8, 2));
    fill(ctx, 'rgba(90,64,40,0.16)');
  }
  if (el.p?.timber) {
    ctx.fillStyle = '#5a4028';
    ctx.fillRect(x, wallTop, 6 * s, wallH); ctx.fillRect(x + w - 6 * s, wallTop, 6 * s, wallH);
    ctx.fillRect(x, wallTop, w, 6 * s); ctx.fillRect(x, base - 6 * s, w, 6 * s);
  }
  // Roof: two slabs with shingle rows.
  poly(ctx, [[x - 9 * s, wallTop + 2], [el.x, wallTop - roofH], [el.x, wallTop + 2]]);
  fill(ctx, shade(el.c1, -0.16));
  poly(ctx, [[el.x, wallTop - roofH], [x + w + 9 * s, wallTop + 2], [el.x, wallTop + 2]]);
  fill(ctx, el.c1);
  outline(ctx, 'rgba(24,14,6,0.45)', 1.6);
  ctx.save();
  poly(ctx, [[x - 9 * s, wallTop + 2], [el.x, wallTop - roofH], [x + w + 9 * s, wallTop + 2]]);
  ctx.clip();
  for (let i = 1; i < 5; i++) {
    const ry = wallTop + 2 - (roofH / 5) * i;
    line(ctx, x - 10 * s, ry, x + w + 10 * s, ry, 1.6, 'rgba(0,0,0,0.18)');
  }
  if (el.p?.snow) {
    poly(ctx, [[x - 9 * s, wallTop - roofH * 0.32], [el.x, wallTop - roofH], [x + w + 9 * s, wallTop - roofH * 0.32],
               [x + w * 0.7, wallTop - roofH * 0.42], [el.x, wallTop - roofH * 0.66], [x + w * 0.3, wallTop - roofH * 0.42]]);
    fill(ctx, 'rgba(246,249,252,0.94)');
  }
  ctx.restore();
  // Round attic window.
  circ(ctx, el.x, wallTop - roofH * 0.34, 7.5 * s);
  fill(ctx, el.lit ? '#ffd97a' : '#5d7d94'); outline(ctx, '#3a2a18', 2.4 * s);
  if (el.lit) glow(ctx, el.x, wallTop - roofH * 0.34, 17 * s, '#ffb45e', 0.4);
  // Door + step + knob.
  const doorX = el.x + (el.flip ? w * 0.24 : -w * 0.24);
  rr(ctx, doorX - 11 * s, base - 38 * s, 22 * s, 38 * s, 8 * s);
  fill(ctx, el.c3); outline(ctx, 'rgba(24,14,6,0.5)', 1.6);
  circ(ctx, doorX + 6 * s, base - 19 * s, 2.2 * s); fill(ctx, '#e8c97a');
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(doorX - 14 * s, base - 3 * s, 28 * s, 4 * s);
  // Two windows; lit state is a classic mutation.
  windowPane(ctx, el.x - w * 0.36, wallTop + 14 * s, 17 * s, 21 * s, el.lit);
  windowPane(ctx, el.x + w * 0.2, wallTop + 14 * s, 17 * s, 21 * s, el.lit && el.p?.bothLit !== false);
  // Flower box under one window.
  const fbX = el.x - w * 0.36;
  rr(ctx, fbX - 2, wallTop + 37 * s, 21 * s, 7 * s, 2); fill(ctx, '#6b4a2c');
  for (let i = 0; i < 6; i++) {
    circ(ctx, fbX + 2 + i * 3.6 * s, wallTop + 36 * s, 3 * s);
    fill(ctx, i % 2 ? '#e86a7a' : '#f2b04e');
  }
}

function paintLighthouse(ctx, el, t) {
  const s = el.s, h = 196 * s, baseW = 52 * s, topW = 34 * s;
  const base = el.y, top = base - h;
  groundShadow(ctx, el.x, base + 5, baseW * 0.85);
  // Rotating beams when lit.
  if (el.lit) {
    const ang = Math.sin(t * 0.45 + (el.seed % 3)) * 0.5;
    for (const dir of [1, -1]) {
      ctx.save();
      ctx.translate(el.x, top + 16 * s);
      ctx.rotate(dir * (0.32 + ang * dir));
      const bg = ctx.createLinearGradient(0, 0, dir * 230 * s, 0);
      bg.addColorStop(0, 'rgba(255,236,170,0.5)');
      bg.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = bg;
      poly(ctx, [[0, -6 * s], [dir * 230 * s, -34 * s], [dir * 230 * s, 34 * s], [0, 6 * s]]);
      ctx.fill();
      ctx.restore();
    }
  }
  // Striped tapered tower (stripes = c1/c2; recolour mutation is obvious).
  const bands = el.p?.bands ?? 5;
  for (let i = 0; i < bands; i++) {
    const y1 = base - (h / bands) * i, y0 = base - (h / bands) * (i + 1);
    const w1 = baseW + (topW - baseW) * (i / bands);
    const w0 = baseW + (topW - baseW) * ((i + 1) / bands);
    poly(ctx, [[el.x - w1 / 2, y1], [el.x - w0 / 2, y0], [el.x + w0 / 2, y0], [el.x + w1 / 2, y1]]);
    fill(ctx, i % 2 ? el.c2 : el.c1);
    // Cylindrical shading.
    poly(ctx, [[el.x + w1 * 0.14, y1], [el.x + w0 * 0.14, y0], [el.x + w0 / 2, y0], [el.x + w1 / 2, y1]]);
    fill(ctx, 'rgba(20,16,30,0.20)');
    poly(ctx, [[el.x - w1 / 2, y1], [el.x - w0 / 2, y0], [el.x - w0 * 0.22, y0], [el.x - w1 * 0.22, y1]]);
    fill(ctx, 'rgba(255,255,255,0.20)');
  }
  outline(ctx, 'rgba(16,14,24,0.45)', 1.6);
  // Gallery rail + lamp room + cap.
  rr(ctx, el.x - topW * 0.78, top - 8 * s, topW * 1.56, 9 * s, 3); fill(ctx, '#2c3242');
  for (let i = 0; i < 7; i++) {
    line(ctx, el.x - topW * 0.7 + i * topW * 0.235, top - 8 * s,
         el.x - topW * 0.7 + i * topW * 0.235, top - 20 * s, 2 * s, '#2c3242');
  }
  line(ctx, el.x - topW * 0.78, top - 20 * s, el.x + topW * 0.78, top - 20 * s, 2.6 * s, '#2c3242');
  rr(ctx, el.x - 13 * s, top - 42 * s, 26 * s, 24 * s, 3);
  fill(ctx, el.lit ? '#ffe9a8' : '#54687e'); outline(ctx, '#2c3242', 2.6 * s);
  line(ctx, el.x, top - 42 * s, el.x, top - 18 * s, 2.4 * s, '#2c3242');
  if (el.lit) glow(ctx, el.x, top - 30 * s, 44 * s, '#ffd97a', 0.65);
  poly(ctx, [[el.x - 19 * s, top - 42 * s], [el.x, top - 64 * s], [el.x + 19 * s, top - 42 * s]]);
  fill(ctx, el.c3); outline(ctx, 'rgba(16,14,24,0.5)', 1.6);
  circ(ctx, el.x, top - 66 * s, 3.4 * s); fill(ctx, el.c3);
  // Door + two slit windows up the tower.
  rr(ctx, el.x - 8 * s, base - 30 * s, 16 * s, 30 * s, 7 * s);
  fill(ctx, '#2c3242'); outline(ctx, 'rgba(0,0,0,0.4)', 1.4);
  for (const fy of [0.42, 0.68]) {
    rr(ctx, el.x - 5 * s, base - h * fy, 10 * s, 14 * s, 4 * s);
    fill(ctx, el.lit ? '#ffd97a' : '#41586c'); outline(ctx, 'rgba(16,14,24,0.5)', 1.4);
  }
}

function paintBoat(ctx, el, t) {
  const s = el.s;
  const bob = Math.sin(t * 1.25 + (el.seed % 9)) * 2.6;
  const tilt = Math.sin(t * 0.9 + (el.seed % 5)) * 0.022;
  ctx.save();
  ctx.translate(el.x, el.y + bob);
  ctx.rotate(tilt);
  ctx.scale(el.flip ? -1 : 1, 1);
  // Reflection smudge.
  ell(ctx, 0, 16 * s, 52 * s, 6 * s); fill(ctx, 'rgba(16,34,48,0.30)');
  // Hull with painted stripe + portholes.
  poly(ctx, [[-52 * s, -8 * s], [52 * s, -8 * s], [38 * s, 14 * s], [-34 * s, 14 * s]]);
  fill(ctx, el.c1); outline(ctx, 'rgba(20,14,8,0.5)', 1.7);
  poly(ctx, [[-52 * s, -8 * s], [52 * s, -8 * s], [48 * s, 0], [-47 * s, 0]]);
  fill(ctx, el.c2);
  for (let i = 0; i < 4; i++) {
    circ(ctx, (-30 + i * 19) * s, 7 * s, 3.4 * s);
    fill(ctx, '#ffe9a8'); outline(ctx, 'rgba(20,14,8,0.55)', 1.3);
  }
  // Mast, boom, rigging.
  line(ctx, 0, -8 * s, 0, -88 * s, 3.4 * s, '#5a4028');
  line(ctx, 0, -88 * s, 50 * s, -10 * s, 1.4, 'rgba(40,30,20,0.65)');
  line(ctx, 0, -88 * s, -48 * s, -10 * s, 1.4, 'rgba(40,30,20,0.65)');
  // Main sail (c3) with seams; jib in cream.
  const belly = 9 * s + Math.sin(t * 1.8 + el.seed % 4) * 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(3 * s, -86 * s);
  ctx.quadraticCurveTo((30 * s) + belly, -50 * s, 40 * s, -13 * s);
  ctx.lineTo(3 * s, -13 * s);
  ctx.closePath();
  fill(ctx, el.c3); outline(ctx, 'rgba(60,40,20,0.45)', 1.5);
  ctx.save(); ctx.clip();
  for (let i = 1; i < 4; i++) {
    line(ctx, 3 * s, (-86 + i * 18) * s, 46 * s, (-86 + i * 18) * s, 1.3, 'rgba(90,60,30,0.35)');
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-3 * s, -82 * s);
  ctx.quadraticCurveTo(-26 * s - belly * 0.6, -48 * s, -40 * s, -13 * s);
  ctx.lineTo(-3 * s, -13 * s);
  ctx.closePath();
  fill(ctx, '#f4ead2'); outline(ctx, 'rgba(60,40,20,0.45)', 1.5);
  // Pennant at the masthead.
  const wave = Math.sin(t * 5 + el.seed % 6) * 3 * s;
  poly(ctx, [[0, -88 * s], [20 * s, -84 * s + wave], [0, -79 * s]]);
  fill(ctx, el.c2);
  // Lantern at the stern when lit.
  if (el.lit) {
    line(ctx, -46 * s, -8 * s, -46 * s, -30 * s, 2.4 * s, '#4a3826');
    rr(ctx, -51 * s, -42 * s, 10 * s, 13 * s, 2); fill(ctx, '#ffd97a');
    outline(ctx, '#3a2a18', 1.6);
    glow(ctx, -46 * s, -35 * s, 26 * s, '#ffb45e', 0.55);
  }
  ctx.restore();
}

function paintStall(ctx, el, t) {
  const s = el.s, w = 108 * s;
  const x = el.x - w / 2, base = el.y;
  groundShadow(ctx, el.x, base + 4, w * 0.55);
  const rng = elRng(el);
  // Posts.
  ctx.fillStyle = '#5f4126';
  ctx.fillRect(x + 4 * s, base - 84 * s, 6 * s, 84 * s);
  ctx.fillRect(x + w - 10 * s, base - 84 * s, 6 * s, 84 * s);
  // Counter + goods (fruit piles / jars / cloth bolts by seed).
  rr(ctx, x + 2 * s, base - 40 * s, w - 4 * s, 40 * s, 3);
  fill(ctx, '#7a5636'); outline(ctx, 'rgba(30,18,8,0.5)', 1.6);
  for (let i = 0; i < 5; i++) line(ctx, x + 8 * s, base - (34 - i * 7) * s, x + w - 8 * s, base - (34 - i * 7) * s, 1.4, 'rgba(0,0,0,0.18)');
  const goods = el.p?.goods ?? 0;
  if (goods === 0) {
    for (let pile = 0; pile < 3; pile++) {
      const px = x + (20 + pile * 34) * s;
      const col = [el.c3, '#e8862e', '#7fae4c'][pile % 3];
      for (let i = 0; i < 7; i++) {
        circ(ctx, px + rng.range(-11, 11) * s, base - 44 * s - rng.range(0, 9) * s, 5.4 * s);
        fill(ctx, col); outline(ctx, 'rgba(50,26,8,0.4)', 1.1);
      }
    }
  } else if (goods === 1) {
    for (let i = 0; i < 5; i++) {
      const jx = x + (16 + i * 20) * s;
      rr(ctx, jx - 7 * s, base - 62 * s, 14 * s, 22 * s, 5 * s);
      fill(ctx, [el.c3, el.c1, '#c9a45c'][i % 3]); outline(ctx, 'rgba(40,24,10,0.45)', 1.3);
      rr(ctx, jx - 5 * s, base - 67 * s, 10 * s, 6 * s, 2); fill(ctx, '#5f4126');
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const bx = x + (18 + i * 25) * s;
      rr(ctx, bx - 10 * s, base - 58 * s, 20 * s, 18 * s, 3);
      fill(ctx, [el.c3, el.c1, '#3fa7a0', '#e8c97a'][i % 4]); outline(ctx, 'rgba(40,24,10,0.45)', 1.3);
      line(ctx, bx - 10 * s, base - 49 * s, bx + 10 * s, base - 49 * s, 2, 'rgba(255,255,255,0.4)');
    }
  }
  // Striped awning with scalloped edge. Stripe count is a mutation target.
  const stripes = el.p?.stripes ?? 6;
  const awY = base - 88 * s, awH = 30 * s;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, awY + awH);
  ctx.lineTo(el.x, awY - 12 * s);
  ctx.lineTo(x + w + 6 * s, awY + awH);
  for (let i = 0; i <= 8; i++) {
    const sx = x + w + 6 * s - (i / 8) * (w + 12 * s);
    ctx.arc(sx - (w + 12 * s) / 16, awY + awH, (w + 12 * s) / 16, 0, Math.PI, false);
  }
  ctx.closePath(); ctx.clip();
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? el.c2 : el.c1;
    ctx.fillRect(x - 8 * s + (i / stripes) * (w + 16 * s), awY - 14 * s, (w + 16 * s) / stripes + 1, awH + 26 * s);
  }
  const sh = ctx.createLinearGradient(0, awY - 12 * s, 0, awY + awH + 8 * s);
  sh.addColorStop(0, 'rgba(255,255,255,0.20)'); sh.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sh; ctx.fillRect(x - 8 * s, awY - 14 * s, w + 16 * s, awH + 26 * s);
  ctx.restore();
  outline(ctx, 'rgba(30,18,8,0.4)', 1.4);
  // Hanging lanterns under the awning when lit.
  if (el.lit) {
    for (const lx of [x + 18 * s, el.x, x + w - 18 * s]) {
      const sway = Math.sin(t * 1.7 + lx * 0.05) * 2.4;
      line(ctx, lx, awY + awH - 2, lx + sway, awY + awH + 12 * s, 1.6, 'rgba(30,20,10,0.7)');
      ell(ctx, lx + sway, awY + awH + 20 * s, 7 * s, 8.5 * s);
      fill(ctx, '#ffb45e'); outline(ctx, 'rgba(90,40,10,0.55)', 1.3);
      glow(ctx, lx + sway, awY + awH + 20 * s, 24 * s, '#ffb45e', 0.5);
    }
  }
}

function paintTent(ctx, el) {
  const s = el.s, w = 118 * s, h = 92 * s, base = el.y;
  groundShadow(ctx, el.x, base + 4, w * 0.55);
  // Guy ropes + pegs.
  line(ctx, el.x - w * 0.42, base - h * 0.42, el.x - w * 0.62, base, 1.6, 'rgba(70,50,30,0.7)');
  line(ctx, el.x + w * 0.42, base - h * 0.42, el.x + w * 0.62, base, 1.6, 'rgba(70,50,30,0.7)');
  // Canvas body with vertical seams and a shaded side.
  poly(ctx, [[el.x - w / 2, base], [el.x, base - h], [el.x + w / 2, base]]);
  fill(ctx, el.c1); outline(ctx, 'rgba(60,40,20,0.45)', 1.6);
  poly(ctx, [[el.x, base - h], [el.x + w / 2, base], [el.x + w * 0.12, base]]);
  fill(ctx, 'rgba(90,55,25,0.20)');
  ctx.save();
  poly(ctx, [[el.x - w / 2, base], [el.x, base - h], [el.x + w / 2, base]]); ctx.clip();
  for (let i = -3; i <= 3; i++) {
    line(ctx, el.x + i * w * 0.14, base, el.x + i * w * 0.035, base - h, 1.5, 'rgba(90,60,30,0.3)');
  }
  // Decorative band.
  ctx.fillStyle = el.c2;
  ctx.fillRect(el.x - w / 2, base - h * 0.3, w, 9 * s);
  for (let i = 0; i < 9; i++) {
    poly(ctx, [[el.x - w / 2 + i * w / 9, base - h * 0.3 + 9 * s],
               [el.x - w / 2 + (i + 0.5) * w / 9, base - h * 0.3 + 17 * s],
               [el.x - w / 2 + (i + 1) * w / 9, base - h * 0.3 + 9 * s]]);
    fill(ctx, el.c2);
  }
  ctx.restore();
  // Door flap (side flips) + warm interior when lit.
  const dx = el.x + (el.flip ? w * 0.16 : -w * 0.16);
  poly(ctx, [[dx - 15 * s, base], [dx, base - h * 0.52], [dx + 15 * s, base]]);
  fill(ctx, el.lit ? '#ffca7a' : '#3a2a1a'); outline(ctx, 'rgba(40,26,12,0.6)', 1.6);
  if (el.lit) glow(ctx, dx, base - h * 0.24, 34 * s, '#ffb45e', 0.45);
  // Finial flag.
  line(ctx, el.x, base - h, el.x, base - h - 18 * s, 2.4 * s, '#5a4028');
  poly(ctx, [[el.x, base - h - 18 * s], [el.x + (el.flip ? -22 : 22) * s, base - h - 13 * s], [el.x, base - h - 8 * s]]);
  fill(ctx, el.c3);
}

function paintLamp(ctx, el, t) {
  const s = el.s, h = 104 * s, base = el.y;
  groundShadow(ctx, el.x, base + 3, 16 * s);
  if (el.lit) {
    glow(ctx, el.x, base - h + 8 * s, 52 * s, '#ffb45e', 0.5);
    ell(ctx, el.x, base + 2, 34 * s, 7 * s); fill(ctx, 'rgba(255,180,94,0.20)');
  }
  ctx.fillStyle = '#2e2a33';
  poly(ctx, [[el.x - 9 * s, base], [el.x - 4 * s, base - 14 * s], [el.x + 4 * s, base - 14 * s], [el.x + 9 * s, base]]);
  ctx.fill();
  ctx.fillRect(el.x - 2.6 * s, base - h + 16 * s, 5.2 * s, h - 28 * s);
  circ(ctx, el.x, base - h * 0.52, 5 * s); ctx.fill();
  // Lantern head: tapered glass + cap + finial. Glass colour = c1.
  poly(ctx, [[el.x - 11 * s, base - h + 18 * s], [el.x - 8 * s, base - h - 8 * s],
             [el.x + 8 * s, base - h - 8 * s], [el.x + 11 * s, base - h + 18 * s]]);
  fill(ctx, el.lit ? '#ffe2a0' : el.c1);
  outline(ctx, '#2e2a33', 2.2 * s);
  if (el.lit) {
    const flicker = 0.85 + 0.15 * Math.sin(t * 9 + el.seed % 8);
    circ(ctx, el.x, base - h + 5 * s, 5.4 * s * flicker); fill(ctx, '#fff6d8');
  }
  poly(ctx, [[el.x - 14 * s, base - h - 8 * s], [el.x, base - h - 22 * s], [el.x + 14 * s, base - h - 8 * s]]);
  fill(ctx, '#2e2a33');
  circ(ctx, el.x, base - h - 25 * s, 3 * s); fill(ctx, '#2e2a33');
}

function paintCrate(ctx, el) {
  const s = el.s, w = 44 * s, h = 36 * s, base = el.y;
  groundShadow(ctx, el.x, base + 3, w * 0.55);
  const drawBox = (bx, by, bw, bh, col) => {
    rr(ctx, bx, by, bw, bh, 2); fill(ctx, col); outline(ctx, 'rgba(40,24,10,0.55)', 1.6);
    line(ctx, bx, by, bx + bw, by + bh, 2.4 * s, 'rgba(60,38,18,0.55)');
    line(ctx, bx + bw, by, bx, by + bh, 2.4 * s, 'rgba(60,38,18,0.55)');
    rr(ctx, bx, by, bw, bh, 2); outline(ctx, 'rgba(40,24,10,0.55)', 2 * s);
  };
  drawBox(el.x - w / 2, base - h, w, h, el.c1);
  if (el.p?.stack) drawBox(el.x - w * 0.36 + (el.flip ? 6 * s : -2 * s), base - h - h * 0.82, w * 0.72, h * 0.82, el.c2);
  // Stencilled mark.
  circ(ctx, el.x, base - h / 2, 7 * s);
  ctx.strokeStyle = alpha(el.c3, 0.85); ctx.lineWidth = 2 * s; ctx.stroke();
}

function paintBarrel(ctx, el) {
  const s = el.s, w = 36 * s, h = 48 * s, base = el.y;
  groundShadow(ctx, el.x, base + 3, w * 0.55);
  ctx.beginPath();
  ctx.moveTo(el.x - w / 2, base - h);
  ctx.quadraticCurveTo(el.x - w * 0.62, base - h / 2, el.x - w / 2, base);
  ctx.lineTo(el.x + w / 2, base);
  ctx.quadraticCurveTo(el.x + w * 0.62, base - h / 2, el.x + w / 2, base - h);
  ctx.closePath();
  fill(ctx, el.c1); outline(ctx, 'rgba(40,24,10,0.55)', 1.6);
  ctx.save(); ctx.clip();
  for (const fx of [-0.3, -0.1, 0.1, 0.3]) {
    line(ctx, el.x + fx * w, base - h, el.x + fx * w * 1.15, base, 1.6, 'rgba(60,38,18,0.4)');
  }
  ctx.restore();
  for (const fy of [0.16, 0.5, 0.84]) {
    const bw = w * (fy === 0.5 ? 1.22 : 1.06);
    rr(ctx, el.x - bw / 2, base - h * fy - 3 * s, bw, 6 * s, 3 * s);
    fill(ctx, el.c2);
  }
  ell(ctx, el.x, base - h, w / 2, 6 * s); fill(ctx, shade(el.c1, 0.22));
  outline(ctx, 'rgba(40,24,10,0.5)', 1.4);
}

function paintFence(ctx, el) {
  const s = el.s, w = 120 * s, h = 40 * s, base = el.y;
  ctx.fillStyle = el.c1;
  ctx.fillRect(el.x - w / 2, base - h * 0.78, w, 5.5 * s);
  ctx.fillRect(el.x - w / 2, base - h * 0.36, w, 5.5 * s);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const px = el.x - w / 2 + (i / (n - 1)) * w;
    poly(ctx, [[px - 5 * s, base], [px - 5 * s, base - h + 7 * s], [px, base - h],
               [px + 5 * s, base - h + 7 * s], [px + 5 * s, base]]);
    fill(ctx, i % 2 ? shade(el.c1, 0.08) : el.c1);
    outline(ctx, 'rgba(40,26,12,0.4)', 1.2);
  }
  if (el.p?.snow) {
    rr(ctx, el.x - w / 2, base - h - 1, w, 5 * s, 2.5); fill(ctx, 'rgba(246,249,252,0.92)');
  }
}

function paintFlagpole(ctx, el, t) {
  const s = el.s, h = 128 * s, base = el.y;
  groundShadow(ctx, el.x, base + 3, 14 * s);
  line(ctx, el.x, base, el.x, base - h, 3.6 * s, '#6b5636');
  circ(ctx, el.x, base - h - 4 * s, 4.4 * s); fill(ctx, '#e8c97a');
  const dir = el.flip ? -1 : 1;
  const fw = 52 * s, fh = 32 * s, fy = base - h;
  const wave = (x) => Math.sin(t * 3.4 + x * 0.09 + el.seed % 5) * 3.4 * s * (x / fw);
  ctx.beginPath();
  ctx.moveTo(el.x, fy);
  for (let x = 0; x <= fw; x += 6) ctx.lineTo(el.x + dir * x, fy + wave(x));
  for (let x = fw; x >= 0; x -= 6) ctx.lineTo(el.x + dir * x, fy + fh + wave(x));
  ctx.closePath();
  fill(ctx, el.c1); outline(ctx, 'rgba(40,24,10,0.4)', 1.4);
  ctx.save(); ctx.clip();
  ctx.fillStyle = el.c2;
  ctx.fillRect(el.x + (dir > 0 ? 0 : -fw), fy + fh * 0.38, fw, fh * 0.26);
  circ(ctx, el.x + dir * fw * 0.3, fy + fh * 0.5, 7.5 * s); fill(ctx, el.c3);
  ctx.restore();
}

function paintBanner(ctx, el, t) {
  // Sagging string of pennants between two points.
  const s = el.s, w = 190 * s;
  const x1 = el.x - w / 2, x2 = el.x + w / 2, y = el.y;
  const sag = 30 * s;
  ctx.strokeStyle = 'rgba(40,28,16,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y);
  ctx.quadraticCurveTo(el.x, y + sag * 2, x2, y); ctx.stroke();
  const cols = [el.c1, el.c2, el.c3, '#e8c97a', '#3fa7a0'];
  const n = el.p?.n ?? 9;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const px = x1 + u * w;
    const py = y + 2 * sag * u * (1 - u) * 2 * 0.5 + sag * 2 * u * (1 - u) * 0.5;
    const sway = Math.sin(t * 2.2 + i * 1.3) * 2.2;
    poly(ctx, [[px - 10 * s, py], [px + 10 * s, py], [px + sway, py + 24 * s]]);
    fill(ctx, cols[i % cols.length]);
    outline(ctx, 'rgba(40,24,10,0.35)', 1.1);
  }
}

function paintLanternString(ctx, el, t) {
  const s = el.s, w = 210 * s;
  const x1 = el.x - w / 2, x2 = el.x + w / 2, y = el.y;
  const sag = 34 * s;
  ctx.strokeStyle = 'rgba(20,14,10,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x1, y);
  ctx.quadraticCurveTo(el.x, y + sag * 2, x2, y); ctx.stroke();
  const n = el.p?.n ?? 7;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const px = x1 + u * w;
    const py = y + sag * 4 * u * (1 - u) * 0.5 + 6;
    const sway = Math.sin(t * 1.6 + i * 1.7 + el.seed % 4) * 2.6;
    line(ctx, px, py - 6, px + sway, py + 4 * s, 1.6, 'rgba(20,14,10,0.8)');
    const col = [el.c1, el.c2, el.c3][i % 3];
    if (el.lit) glow(ctx, px + sway, py + 16 * s, 30 * s, col, 0.5);
    ell(ctx, px + sway, py + 16 * s, 11 * s, 13 * s);
    fill(ctx, el.lit ? col : shade(col, -0.35));
    outline(ctx, 'rgba(40,20,10,0.5)', 1.3);
    ctx.strokeStyle = 'rgba(90,40,16,0.5)'; ctx.lineWidth = 1.2;
    for (const fx of [-0.55, 0, 0.55]) {
      ctx.beginPath();
      ctx.ellipse(px + sway, py + 16 * s, Math.max(2, 11 * s * (1 - Math.abs(fx))), 13 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    rr(ctx, px + sway - 4 * s, py + 1.5 * s, 8 * s, 4.5 * s, 1.5); fill(ctx, '#8a6f3c');
    line(ctx, px + sway, py + 29 * s, px + sway, py + 38 * s, 2, '#c9a45c');
  }
}

function paintLantern(ctx, el, t) {
  // Single hanging paper lantern (add-mutation favourite).
  const s = el.s;
  const sway = Math.sin(t * 1.8 + el.seed % 6) * 3;
  line(ctx, el.x, el.y - 46 * s, el.x + sway, el.y - 16 * s, 1.8, 'rgba(30,20,12,0.8)');
  if (el.lit) glow(ctx, el.x + sway, el.y, 46 * s, el.c1, 0.55);
  ell(ctx, el.x + sway, el.y, 19 * s, 22 * s);
  fill(ctx, el.lit ? el.c1 : shade(el.c1, -0.3));
  outline(ctx, 'rgba(50,24,10,0.55)', 1.5);
  ctx.strokeStyle = 'rgba(90,40,16,0.55)'; ctx.lineWidth = 1.3;
  for (const fx of [-0.6, -0.3, 0, 0.3, 0.6]) {
    ctx.beginPath();
    ctx.ellipse(el.x + sway, el.y, Math.max(2.4, 19 * s * Math.sqrt(1 - fx * fx)), 22 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  rr(ctx, el.x + sway - 7 * s, el.y - 25 * s, 14 * s, 6 * s, 2); fill(ctx, '#8a6f3c');
  rr(ctx, el.x + sway - 7 * s, el.y + 19 * s, 14 * s, 6 * s, 2); fill(ctx, '#8a6f3c');
  line(ctx, el.x + sway, el.y + 25 * s, el.x + sway, el.y + 40 * s, 2.4, '#c9a45c');
}

function paintFountain(ctx, el, t) {
  const s = el.s, base = el.y;
  groundShadow(ctx, el.x, base + 4, 62 * s);
  // Basin.
  ell(ctx, el.x, base - 12 * s, 58 * s, 15 * s); fill(ctx, el.c1);
  outline(ctx, 'rgba(30,40,44,0.5)', 1.6);
  ell(ctx, el.x, base - 15 * s, 50 * s, 11.5 * s); fill(ctx, '#7fc4c9');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * 0.4;
    ell(ctx, el.x + Math.cos(a) * 34 * s, base - 15 * s + Math.sin(a) * 7 * s, 9 * s, 2.2 * s);
    fill(ctx, 'rgba(255,255,255,0.4)');
  }
  poly(ctx, [[el.x - 44 * s, base - 8 * s], [el.x + 44 * s, base - 8 * s], [el.x + 34 * s, base + 2], [el.x - 34 * s, base + 2]]);
  fill(ctx, shade(el.c1, -0.14));
  // Central column + upper bowl + finial.
  rr(ctx, el.x - 7 * s, base - 66 * s, 14 * s, 54 * s, 4); fill(ctx, el.c1);
  outline(ctx, 'rgba(30,40,44,0.45)', 1.4);
  ell(ctx, el.x, base - 66 * s, 30 * s, 8.5 * s); fill(ctx, shade(el.c1, 0.1));
  outline(ctx, 'rgba(30,40,44,0.5)', 1.5);
  ell(ctx, el.x, base - 68 * s, 24 * s, 6 * s); fill(ctx, '#8fd0d4');
  circ(ctx, el.x, base - 84 * s, 8 * s); fill(ctx, el.c2);
  outline(ctx, 'rgba(30,40,44,0.45)', 1.4);
  // Arcing water jets.
  ctx.strokeStyle = 'rgba(190,235,240,0.85)'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const spread = (30 + j * 9) * s;
      ctx.beginPath();
      ctx.moveTo(el.x, base - 82 * s);
      ctx.quadraticCurveTo(el.x + dir * spread * 0.7, base - 104 * s, el.x + dir * spread, base - 66 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(el.x + dir * 26 * s, base - 64 * s);
      ctx.quadraticCurveTo(el.x + dir * 44 * s, base - 52 * s, el.x + dir * 48 * s, base - 16 * s);
      ctx.stroke();
    }
  }
  // Falling droplets (deterministic phase).
  const rng = elRng(el);
  for (let i = 0; i < 22; i++) {
    const dir = rng.chance(0.5) ? -1 : 1;
    const u = (t * 0.55 + rng.next()) % 1;
    const dx = dir * (8 + u * 42) * s;
    const dy = base - (82 - u * u * 64) * s;
    circ(ctx, el.x + dx, dy, 1.9 * s); fill(ctx, 'rgba(210,242,246,0.9)');
  }
}

function paintBookshelf(ctx, el) {
  const s = el.s, w = 104 * s, h = 196 * s, base = el.y;
  const x = el.x - w / 2, top = base - h;
  groundShadow(ctx, el.x, base + 3, w * 0.54, 0.3);
  rr(ctx, x, top, w, h, 3); fill(ctx, el.c1); outline(ctx, 'rgba(20,12,6,0.6)', 2);
  rr(ctx, x + 6 * s, top + 8 * s, w - 12 * s, h - 16 * s, 2); fill(ctx, shade(el.c1, -0.32));
  const rng = elRng(el);
  const bookCols = ['#a63d40', '#2e6f73', '#c9a45c', '#4a5f86', '#7d4a6e', '#5d7a3a', '#b8642e', '#8a3324', '#33658a', '#e0cfa8'];
  const shelves = 4;
  for (let sh = 0; sh < shelves; sh++) {
    const shelfY = top + 14 * s + sh * ((h - 24 * s) / shelves);
    const shelfH = (h - 24 * s) / shelves;
    let bx = x + 10 * s;
    while (bx < x + w - 16 * s) {
      if (rng.chance(0.08)) { bx += rng.range(8, 18) * s; continue; }
      const bw = rng.range(6.5, 11) * s;
      const bh = shelfH * rng.range(0.72, 0.92);
      const lean = rng.chance(0.07) ? rng.range(-0.16, 0.16) : 0;
      ctx.save();
      ctx.translate(bx + bw / 2, shelfY + shelfH - 5 * s);
      ctx.rotate(lean);
      rr(ctx, -bw / 2, -bh, bw, bh, 1.2);
      fill(ctx, rng.pick(bookCols));
      outline(ctx, 'rgba(20,12,6,0.45)', 1);
      ctx.fillStyle = 'rgba(232,201,122,0.85)';
      ctx.fillRect(-bw / 2 + 1.5, -bh + 5 * s, bw - 3, 2 * s);
      ctx.fillRect(-bw / 2 + 1.5, -9 * s, bw - 3, 2 * s);
      ctx.restore();
      bx += bw + 1.6 * s;
    }
    ctx.fillStyle = shade(el.c1, 0.12);
    ctx.fillRect(x + 6 * s, shelfY + shelfH - 5 * s, w - 12 * s, 5 * s);
  }
  // Cornice.
  rr(ctx, x - 4 * s, top - 7 * s, w + 8 * s, 10 * s, 2); fill(ctx, shade(el.c1, 0.16));
  outline(ctx, 'rgba(20,12,6,0.55)', 1.6);
}

function paintGlobe(ctx, el) {
  const s = el.s, base = el.y, r = 34 * s;
  groundShadow(ctx, el.x, base + 3, 30 * s, 0.3);
  // Stand.
  poly(ctx, [[el.x - 22 * s, base], [el.x + 22 * s, base], [el.x + 10 * s, base - 12 * s], [el.x - 10 * s, base - 12 * s]]);
  fill(ctx, '#5a3d22'); outline(ctx, 'rgba(20,12,6,0.55)', 1.5);
  line(ctx, el.x, base - 12 * s, el.x, base - 30 * s, 5 * s, '#8a6f3c');
  const cy = base - 30 * s - r;
  // Meridian arc.
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.arc(el.x, cy, r + 5 * s, Math.PI * 0.72, Math.PI * 2.28); ctx.stroke();
  // Ocean + continents (seeded blobs; flip mirrors the landmasses).
  ctx.save();
  ctx.translate(el.x, cy);
  ctx.scale(el.flip ? -1 : 1, 1);
  circ(ctx, 0, 0, r); fill(ctx, el.c1);
  circ(ctx, 0, 0, r); ctx.clip();
  const rng = elRng(el);
  for (let i = 0; i < 7; i++) {
    const bx = rng.range(-r * 0.75, r * 0.75), by = rng.range(-r * 0.7, r * 0.7);
    for (let j = 0; j < 5; j++) {
      ell(ctx, bx + rng.range(-11, 11) * s, by + rng.range(-8, 8) * s, rng.range(7, 15) * s, rng.range(5, 10) * s, rng.range(0, 3));
      fill(ctx, el.c2);
    }
  }
  const sh = ctx.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.2, 0, 0, r * 1.25);
  sh.addColorStop(0, 'rgba(255,255,255,0.34)'); sh.addColorStop(0.6, 'rgba(255,255,255,0)');
  sh.addColorStop(1, 'rgba(8,16,30,0.42)');
  circ(ctx, 0, 0, r); fill(ctx, sh);
  ctx.restore();
  circ(ctx, el.x, cy, r); outline(ctx, 'rgba(20,16,10,0.55)', 1.8);
}

function paintLadder(ctx, el) {
  const s = el.s, h = 178 * s, base = el.y;
  const lean = (el.flip ? -1 : 1) * 26 * s;
  ctx.strokeStyle = el.c1; ctx.lineCap = 'round';
  for (const off of [-15, 15]) {
    line(ctx, el.x + off * s, base, el.x + off * s + lean, base - h, 6 * s, el.c1);
  }
  for (let i = 1; i <= 7; i++) {
    const u = i / 8;
    line(ctx, el.x - 15 * s + lean * u, base - h * u, el.x + 15 * s + lean * u, base - h * u, 4.4 * s, shade(el.c1, 0.18));
  }
  circ(ctx, el.x - 15 * s + lean, base - h - 4 * s, 6 * s); fill(ctx, '#8a6f3c');
  circ(ctx, el.x + 15 * s + lean, base - h - 4 * s, 6 * s); fill(ctx, '#8a6f3c');
}

function paintArmchair(ctx, el) {
  const s = el.s, base = el.y, w = 74 * s;
  groundShadow(ctx, el.x, base + 3, w * 0.55, 0.32);
  // Back + wings.
  rr(ctx, el.x - w / 2, base - 92 * s, w, 66 * s, 16 * s);
  fill(ctx, el.c1); outline(ctx, 'rgba(24,12,10,0.5)', 1.7);
  rr(ctx, el.x - w / 2 + 9 * s, base - 84 * s, w - 18 * s, 52 * s, 12 * s);
  fill(ctx, shade(el.c1, 0.13));
  // Button tufting.
  const rng = elRng(el);
  for (let i = 0; i < 12; i++) {
    circ(ctx, el.x + rng.range(-w * 0.34, w * 0.34), base - rng.range(40, 78) * s, 2.2 * s);
    fill(ctx, 'rgba(0,0,0,0.3)');
  }
  // Arms + seat cushion (c2) + skirt + feet.
  for (const dir of [-1, 1]) {
    rr(ctx, el.x + dir * w * 0.5 - 11 * s, base - 58 * s, 22 * s, 44 * s, 10 * s);
    fill(ctx, shade(el.c1, -0.06)); outline(ctx, 'rgba(24,12,10,0.5)', 1.6);
    ell(ctx, el.x + dir * w * 0.5, base - 58 * s, 11 * s, 7 * s); fill(ctx, shade(el.c1, 0.16));
  }
  rr(ctx, el.x - w * 0.36, base - 40 * s, w * 0.72, 24 * s, 8 * s);
  fill(ctx, el.c2); outline(ctx, 'rgba(24,12,10,0.45)', 1.5);
  rr(ctx, el.x - w * 0.44, base - 20 * s, w * 0.88, 16 * s, 4);
  fill(ctx, shade(el.c1, -0.14));
  ctx.fillStyle = '#3a2818';
  ctx.fillRect(el.x - w * 0.4, base - 5 * s, 7 * s, 6 * s);
  ctx.fillRect(el.x + w * 0.4 - 7 * s, base - 5 * s, 7 * s, 6 * s);
  // A book left open on the seat.
  if (el.p?.book) {
    poly(ctx, [[el.x - 16 * s, base - 38 * s], [el.x, base - 42 * s], [el.x, base - 30 * s], [el.x - 16 * s, base - 27 * s]]);
    fill(ctx, '#f2e7cf'); outline(ctx, 'rgba(60,40,20,0.5)', 1.2);
    poly(ctx, [[el.x + 16 * s, base - 38 * s], [el.x, base - 42 * s], [el.x, base - 30 * s], [el.x + 16 * s, base - 27 * s]]);
    fill(ctx, '#e9dcbc'); outline(ctx, 'rgba(60,40,20,0.5)', 1.2);
  }
}

function paintTableLamp(ctx, el, t) {
  const s = el.s, base = el.y;
  groundShadow(ctx, el.x, base + 3, 34 * s, 0.3);
  // Side table.
  rr(ctx, el.x - 32 * s, base - 44 * s, 64 * s, 8 * s, 3); fill(ctx, '#5a3d22');
  outline(ctx, 'rgba(20,12,6,0.55)', 1.5);
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(el.x - 27 * s, base - 36 * s, 6 * s, 36 * s);
  ctx.fillRect(el.x + 21 * s, base - 36 * s, 6 * s, 36 * s);
  // Stack of books beside the lamp.
  const rng = elRng(el);
  let by = base - 44 * s;
  for (let i = 0; i < 3; i++) {
    const bw = rng.range(24, 32) * s;
    rr(ctx, el.x + 4 * s, by - 8 * s, bw, 8 * s, 1.5);
    fill(ctx, ['#a63d40', '#2e6f73', '#c9a45c'][i]); outline(ctx, 'rgba(20,12,6,0.5)', 1.2);
    by -= 8 * s;
  }
  // Lamp stem + shade (c1), lit glow.
  line(ctx, el.x - 14 * s, base - 44 * s, el.x - 14 * s, base - 84 * s, 4 * s, '#8a6f3c');
  ell(ctx, el.x - 14 * s, base - 44 * s, 11 * s, 3.6 * s); fill(ctx, '#8a6f3c');
  if (el.lit) glow(ctx, el.x - 14 * s, base - 92 * s, 62 * s, '#ffb45e', 0.55);
  poly(ctx, [[el.x - 34 * s, base - 78 * s], [el.x - 24 * s, base - 106 * s],
             [el.x - 4 * s, base - 106 * s], [el.x + 6 * s, base - 78 * s]]);
  fill(ctx, el.lit ? '#ffd9a0' : el.c1); outline(ctx, 'rgba(60,36,14,0.55)', 1.6);
  ell(ctx, el.x - 14 * s, base - 78 * s, 20 * s, 4.4 * s);
  fill(ctx, el.lit ? '#fff0c8' : shade(el.c1, -0.2));
}

function paintObservatory(ctx, el, t) {
  const s = el.s, base = el.y, w = 168 * s, wallH = 84 * s;
  const x = el.x - w / 2, wallTop = base - wallH;
  groundShadow(ctx, el.x, base + 5, w * 0.58);
  // Stone drum with coursing lines.
  const wg = ctx.createLinearGradient(x, wallTop, x, base);
  wg.addColorStop(0, shade(el.c2, 0.12)); wg.addColorStop(1, shade(el.c2, -0.16));
  rr(ctx, x, wallTop, w, wallH, 4); fill(ctx, wg); outline(ctx, 'rgba(16,18,28,0.5)', 1.8);
  ctx.save(); rr(ctx, x, wallTop, w, wallH, 4); ctx.clip();
  for (let i = 1; i < 5; i++) line(ctx, x, wallTop + i * wallH / 5, x + w, wallTop + i * wallH / 5, 1.6, 'rgba(20,22,34,0.25)');
  const rng = elRng(el);
  for (let i = 0; i < 26; i++) {
    circ(ctx, x + rng.range(4, w - 4), wallTop + rng.range(4, wallH - 4), rng.range(1, 2.6));
    fill(ctx, 'rgba(20,22,34,0.18)');
  }
  ctx.restore();
  // Cornice + dome (c1) with ribs and a shutter slit.
  rr(ctx, x - 6 * s, wallTop - 9 * s, w + 12 * s, 11 * s, 3); fill(ctx, shade(el.c2, -0.2));
  outline(ctx, 'rgba(16,18,28,0.5)', 1.6);
  const domeR = w * 0.44, domeCy = wallTop - 8 * s;
  ctx.beginPath(); ctx.arc(el.x, domeCy, domeR, Math.PI, 0); ctx.closePath();
  const dg = ctx.createRadialGradient(el.x - domeR * 0.4, domeCy - domeR * 0.7, domeR * 0.2, el.x, domeCy, domeR * 1.2);
  dg.addColorStop(0, shade(el.c1, 0.34)); dg.addColorStop(0.6, el.c1); dg.addColorStop(1, shade(el.c1, -0.3));
  fill(ctx, dg); outline(ctx, 'rgba(16,18,28,0.55)', 1.8);
  ctx.save();
  ctx.beginPath(); ctx.arc(el.x, domeCy, domeR, Math.PI, 0); ctx.closePath(); ctx.clip();
  for (const fx of [-0.66, -0.33, 0.33, 0.66]) {
    ctx.strokeStyle = 'rgba(16,20,32,0.35)'; ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.ellipse(el.x, domeCy, Math.abs(fx) * domeR, domeR, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // Shutter slit (side flips) — dark opening with a hint of telescope.
  const slitX = el.x + (el.flip ? -domeR * 0.42 : domeR * 0.42);
  rr(ctx, slitX - 11 * s, domeCy - domeR * 0.94, 22 * s, domeR * 0.94, 8 * s);
  fill(ctx, '#10182c');
  line(ctx, slitX, domeCy - domeR * 0.2, slitX + (el.flip ? -16 : 16) * s, domeCy - domeR * 0.86, 7 * s, '#c9a45c');
  ctx.restore();
  circ(ctx, el.x, domeCy - domeR - 4 * s, 4.6 * s); fill(ctx, '#c9a45c');
  // Door + lit windows.
  rr(ctx, el.x - 13 * s, base - 46 * s, 26 * s, 46 * s, 11 * s);
  fill(ctx, el.c3); outline(ctx, 'rgba(16,18,28,0.55)', 1.7);
  circ(ctx, el.x + 7 * s, base - 23 * s, 2.4 * s); fill(ctx, '#e8c97a');
  windowPane(ctx, x + 18 * s, wallTop + 20 * s, 18 * s, 24 * s, el.lit, '#232838');
  windowPane(ctx, x + w - 36 * s, wallTop + 20 * s, 18 * s, 24 * s, el.lit, '#232838');
}

function paintTelescope(ctx, el, t) {
  const s = el.s, base = el.y;
  groundShadow(ctx, el.x, base + 3, 34 * s);
  const dir = el.flip ? -1 : 1;
  // Tripod.
  for (const lx of [-26, 0, 26]) {
    line(ctx, el.x, base - 52 * s, el.x + lx * s, base, 4.6 * s, '#4a3a28');
  }
  circ(ctx, el.x, base - 54 * s, 7 * s); fill(ctx, '#8a6f3c');
  outline(ctx, 'rgba(30,20,10,0.5)', 1.4);
  // Brass tube angled at the sky.
  ctx.save();
  ctx.translate(el.x, base - 58 * s);
  ctx.rotate(dir * -0.62);
  const tg = ctx.createLinearGradient(0, -9 * s, 0, 9 * s);
  tg.addColorStop(0, '#e8c97a'); tg.addColorStop(0.5, el.c1); tg.addColorStop(1, shade(el.c1, -0.35));
  rr(ctx, -34 * s, -8 * s, 88 * s, 16 * s, 7 * s); fill(ctx, tg);
  outline(ctx, 'rgba(50,34,12,0.55)', 1.6);
  rr(ctx, 44 * s, -10.5 * s, 14 * s, 21 * s, 4); fill(ctx, shade(el.c1, -0.18));
  outline(ctx, 'rgba(50,34,12,0.55)', 1.6);
  ell(ctx, 58 * s, 0, 3.6 * s, 9 * s); fill(ctx, '#bfe0ea');
  rr(ctx, -44 * s, -5 * s, 12 * s, 10 * s, 3); fill(ctx, '#3a2c1c');
  for (const bx of [-16, 14]) {
    ctx.fillStyle = 'rgba(60,40,16,0.65)';
    ctx.fillRect(bx * s, -8 * s, 4.6 * s, 16 * s);
  }
  ctx.restore();
  // Little stool + star chart.
  rr(ctx, el.x - dir * 40 * s - 12 * s, base - 20 * s, 24 * s, 5 * s, 2); fill(ctx, '#6b4a2c');
  ctx.fillStyle = '#54381e';
  ctx.fillRect(el.x - dir * 40 * s - 10 * s, base - 15 * s, 4.6 * s, 15 * s);
  ctx.fillRect(el.x - dir * 40 * s + 6 * s, base - 15 * s, 4.6 * s, 15 * s);
}

function paintWindmill(ctx, el, t) {
  const s = el.s, base = el.y, h = 150 * s;
  groundShadow(ctx, el.x, base + 4, 40 * s);
  poly(ctx, [[el.x - 30 * s, base], [el.x - 17 * s, base - h], [el.x + 17 * s, base - h], [el.x + 30 * s, base]]);
  fill(ctx, el.c2); outline(ctx, 'rgba(40,28,16,0.5)', 1.7);
  poly(ctx, [[el.x, base - h], [el.x + 17 * s, base - h], [el.x + 30 * s, base], [el.x + 4 * s, base]]);
  fill(ctx, 'rgba(70,45,25,0.18)');
  poly(ctx, [[el.x - 22 * s, base - h], [el.x, base - h - 30 * s], [el.x + 22 * s, base - h]]);
  fill(ctx, el.c1); outline(ctx, 'rgba(40,28,16,0.5)', 1.6);
  rr(ctx, el.x - 9 * s, base - 36 * s, 18 * s, 36 * s, 8 * s); fill(ctx, '#4a3420');
  windowPane(ctx, el.x - 7 * s, base - h * 0.62, 14 * s, 17 * s, el.lit);
  // Sails turning slowly (same phase both panels).
  const hubY = base - h - 8 * s;
  ctx.save();
  ctx.translate(el.x, hubY);
  ctx.rotate(t * 0.16 + (el.seed % 4));
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    line(ctx, 0, 0, 0, -66 * s, 3.6 * s, '#5a4028');
    poly(ctx, [[2 * s, -62 * s], [19 * s, -58 * s], [19 * s, -26 * s], [2 * s, -30 * s]]);
    fill(ctx, el.c3); outline(ctx, 'rgba(60,40,20,0.45)', 1.3);
    for (let j = 1; j < 4; j++) line(ctx, 2 * s, (-62 + j * 9) * s, 19 * s, (-58 + j * 9) * s, 1.2, 'rgba(90,60,30,0.4)');
  }
  ctx.restore();
  circ(ctx, el.x, hubY, 6.4 * s); fill(ctx, '#8a6f3c');
  outline(ctx, 'rgba(40,28,16,0.55)', 1.5);
}

function paintSignpost(ctx, el) {
  const s = el.s, base = el.y, h = 96 * s;
  groundShadow(ctx, el.x, base + 3, 15 * s);
  line(ctx, el.x, base, el.x, base - h, 6 * s, '#5f4126');
  circ(ctx, el.x, base - h - 4 * s, 5 * s); fill(ctx, '#8a6f3c');
  const boards = [
    { dir: el.flip ? -1 : 1, y: base - h + 12 * s, col: el.c1, len: 56 },
    { dir: el.flip ? 1 : -1, y: base - h + 36 * s, col: el.c2, len: 48 },
  ];
  for (const b of boards) {
    const x0 = el.x, x1 = el.x + b.dir * b.len * s;
    poly(ctx, [[x0, b.y], [x1 - b.dir * 10 * s, b.y], [x1, b.y + 8 * s],
               [x1 - b.dir * 10 * s, b.y + 16 * s], [x0, b.y + 16 * s]]);
    fill(ctx, b.col); outline(ctx, 'rgba(40,26,12,0.55)', 1.5);
    // Painted squiggle "lettering".
    ctx.strokeStyle = 'rgba(255,246,224,0.85)'; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
    ctx.beginPath();
    const sx = x0 + b.dir * 8 * s;
    ctx.moveTo(sx, b.y + 8 * s);
    for (let i = 1; i <= 4; i++) {
      ctx.quadraticCurveTo(sx + b.dir * i * 8 * s - b.dir * 4 * s, b.y + (i % 2 ? 3 : 13) * s,
                           sx + b.dir * i * 8 * s, b.y + 8 * s);
    }
    ctx.stroke();
  }
}

function paintUmbrella(ctx, el, t) {
  const s = el.s, base = el.y;
  groundShadow(ctx, el.x, base + 3, 40 * s);
  line(ctx, el.x, base, el.x, base - 86 * s, 3.6 * s, '#6b5636');
  const topY = base - 86 * s, r = 54 * s;
  const stripes = el.p?.stripes ?? 8;
  ctx.save();
  ctx.beginPath(); ctx.arc(el.x, topY, r, Math.PI, 0); ctx.closePath(); ctx.clip();
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? el.c2 : el.c1;
    ctx.beginPath();
    ctx.moveTo(el.x, topY);
    ctx.arc(el.x, topY, r, Math.PI + (i / stripes) * Math.PI, Math.PI + ((i + 1) / stripes) * Math.PI);
    ctx.closePath(); ctx.fill();
  }
  const sh = ctx.createLinearGradient(el.x - r, topY - r, el.x + r, topY);
  sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = sh; ctx.fillRect(el.x - r, topY - r, r * 2, r);
  ctx.restore();
  ctx.beginPath(); ctx.arc(el.x, topY, r, Math.PI, 0);
  outline(ctx, 'rgba(40,26,12,0.45)', 1.6);
  for (let i = 0; i <= 6; i++) {
    const sx = el.x - r + (i / 6) * r * 2;
    ctx.beginPath(); ctx.arc(sx + r / 6, topY, r / 6, 0, Math.PI); ctx.stroke();
  }
  line(ctx, el.x, topY - r, el.x, topY - r - 10 * s, 3 * s, '#6b5636');
  circ(ctx, el.x, topY - r - 12 * s, 3.6 * s); fill(ctx, el.c1);
}

function paintCat(ctx, el, t) {
  const s = el.s, base = el.y;
  const dir = el.flip ? -1 : 1;
  groundShadow(ctx, el.x, base + 2, 24 * s);
  ctx.save();
  ctx.translate(el.x, base);
  ctx.scale(dir, 1);
  // Tail curling up, tip swaying.
  const sway = Math.sin(t * 1.9 + el.seed % 5) * 4 * s;
  ctx.strokeStyle = el.c1; ctx.lineWidth = 6.4 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16 * s, -8 * s);
  ctx.quadraticCurveTo(-30 * s, -20 * s, -24 * s + sway, -40 * s);
  ctx.stroke();
  circ(ctx, -24 * s + sway, -41 * s, 4.4 * s); fill(ctx, el.c2);
  // Sitting body, chest, head, ears.
  ell(ctx, -4 * s, -17 * s, 19 * s, 18 * s); fill(ctx, el.c1);
  ell(ctx, 6 * s, -22 * s, 13 * s, 20 * s); fill(ctx, el.c1);
  ell(ctx, 10 * s, -18 * s, 8 * s, 14 * s); fill(ctx, el.c2);
  circ(ctx, 9 * s, -46 * s, 12.5 * s); fill(ctx, el.c1);
  poly(ctx, [[0, -54 * s], [2 * s, -68 * s], [9 * s, -56 * s]]); fill(ctx, el.c1);
  poly(ctx, [[12 * s, -56 * s], [19 * s, -67 * s], [20 * s, -52 * s]]); fill(ctx, el.c1);
  poly(ctx, [[2.6 * s, -56 * s], [3.6 * s, -63 * s], [7 * s, -56 * s]]); fill(ctx, '#e8a0a8');
  poly(ctx, [[14.6 * s, -56 * s], [18 * s, -62 * s], [18.4 * s, -54 * s]]); fill(ctx, '#e8a0a8');
  // Closed contented eyes + nose + whiskers.
  ctx.strokeStyle = 'rgba(30,20,14,0.8)'; ctx.lineWidth = 1.7 * s;
  ctx.beginPath(); ctx.arc(5 * s, -47 * s, 3.4 * s, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.arc(14 * s, -47 * s, 3.4 * s, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  poly(ctx, [[8 * s, -42 * s], [11.4 * s, -42 * s], [9.7 * s, -39.6 * s]]); fill(ctx, '#d66a76');
  for (const wy of [-42, -39.5]) {
    line(ctx, 15 * s, wy * s, 26 * s, (wy - 1.5) * s, 1.1, 'rgba(40,30,22,0.55)');
    line(ctx, 4 * s, wy * s, -6 * s, (wy - 1.5) * s, 1.1, 'rgba(40,30,22,0.55)');
  }
  // Front paws.
  ell(ctx, 12 * s, -3 * s, 8 * s, 4.4 * s); fill(ctx, el.c1);
  ell(ctx, 1 * s, -3 * s, 8 * s, 4.4 * s); fill(ctx, shade(el.c1, -0.08));
  ctx.restore();
}

function paintMushrooms(ctx, el) {
  const s = el.s, base = el.y;
  const rng = elRng(el);
  groundShadow(ctx, el.x, base + 2, 30 * s);
  const caps = [[0, 1], [-24, 0.66], [23, 0.78], [10, 0.5]];
  for (const [off, sc] of caps) {
    const mx = el.x + off * s, ms = s * sc;
    rr(ctx, mx - 5 * ms, base - 26 * ms, 10 * ms, 26 * ms, 4 * ms);
    fill(ctx, '#f0e2c8'); outline(ctx, 'rgba(70,50,30,0.4)', 1.2);
    ctx.beginPath(); ctx.arc(mx, base - 24 * ms, 17 * ms, Math.PI, 0); ctx.closePath();
    fill(ctx, el.c1); outline(ctx, 'rgba(70,26,20,0.5)', 1.4);
    for (let i = 0; i < 5; i++) {
      circ(ctx, mx + rng.range(-12, 12) * ms, base - 24 * ms - rng.range(2, 12) * ms, rng.range(1.8, 3.4) * ms);
      fill(ctx, 'rgba(255,246,230,0.92)');
    }
  }
  for (let i = 0; i < 10; i++) {
    const gx = el.x + rng.range(-36, 36) * s;
    line(ctx, gx, base, gx + rng.range(-3, 3), base - rng.range(6, 13) * s, 1.6, '#3d7a3e');
  }
}

function paintButterfly(ctx, el, t) {
  const s = el.s;
  const bobX = Math.sin(t * 0.9 + el.seed % 7) * 9;
  const bobY = Math.sin(t * 1.7 + el.seed % 5) * 6;
  const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 7 + el.seed % 9));
  ctx.save();
  ctx.translate(el.x + bobX, el.y + bobY);
  ctx.rotate(Math.sin(t * 0.9 + el.seed % 7) * 0.25);
  for (const dir of [-1, 1]) {
    ell(ctx, dir * 13 * s * flap, -7 * s, 14 * s * flap, 9 * s, dir * -0.5);
    fill(ctx, el.c1); outline(ctx, 'rgba(40,24,40,0.45)', 1.2);
    ell(ctx, dir * 10 * s * flap, 7 * s, 10.5 * s * flap, 7.5 * s, dir * 0.45);
    fill(ctx, el.c2); outline(ctx, 'rgba(40,24,40,0.45)', 1.2);
    circ(ctx, dir * 15 * s * flap, -8 * s, 3.4 * s); fill(ctx, el.c3);
  }
  ell(ctx, 0, 0, 3.4 * s, 11 * s); fill(ctx, '#33241e');
  circ(ctx, 0, -12 * s, 3.8 * s); fill(ctx, '#33241e');
  ctx.strokeStyle = '#33241e'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, -14 * s); ctx.quadraticCurveTo(-7 * s, -22 * s, -11 * s, -21 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -14 * s); ctx.quadraticCurveTo(7 * s, -22 * s, 11 * s, -21 * s); ctx.stroke();
  ctx.restore();
}

function paintSnowman(ctx, el) {
  const s = el.s, base = el.y;
  groundShadow(ctx, el.x, base + 3, 30 * s);
  circ(ctx, el.x, base - 24 * s, 25 * s); fill(ctx, '#f4f8fc');
  outline(ctx, 'rgba(120,150,180,0.55)', 1.6);
  circ(ctx, el.x, base - 62 * s, 18 * s); fill(ctx, '#f8fbfe');
  outline(ctx, 'rgba(120,150,180,0.55)', 1.6);
  circ(ctx, el.x, base - 90 * s, 13.5 * s); fill(ctx, '#ffffff');
  outline(ctx, 'rgba(120,150,180,0.55)', 1.6);
  // Twig arms.
  ctx.strokeStyle = '#5a4028'; ctx.lineCap = 'round'; ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.moveTo(el.x - 15 * s, base - 66 * s);
  ctx.lineTo(el.x - 38 * s, base - 84 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(el.x + 15 * s, base - 66 * s);
  ctx.lineTo(el.x + 38 * s, base - (el.flip ? 52 : 84) * s); ctx.stroke();
  // Scarf (c1), hat (c2), carrot nose, coal eyes/buttons.
  rr(ctx, el.x - 14 * s, base - 80 * s, 28 * s, 9 * s, 4 * s); fill(ctx, el.c1);
  rr(ctx, el.x + 6 * s, base - 74 * s, 9 * s, 24 * s, 3 * s); fill(ctx, shade(el.c1, -0.12));
  rr(ctx, el.x - 15 * s, base - 104 * s, 30 * s, 5.5 * s, 2.5); fill(ctx, el.c2);
  rr(ctx, el.x - 10.5 * s, base - 124 * s, 21 * s, 21 * s, 2.5); fill(ctx, el.c2);
  rr(ctx, el.x - 10.5 * s, base - 108 * s, 21 * s, 5 * s, 2); fill(ctx, el.c1);
  circ(ctx, el.x - 4.6 * s, base - 93 * s, 1.9 * s); fill(ctx, '#22262e');
  circ(ctx, el.x + 4.6 * s, base - 93 * s, 1.9 * s); fill(ctx, '#22262e');
  poly(ctx, [[el.x, base - 90 * s], [el.x + (el.flip ? -17 : 17) * s, base - 87.5 * s], [el.x, base - 85.5 * s]]);
  fill(ctx, '#e8862e');
  for (const by of [-64, -52, -30, -17]) {
    circ(ctx, el.x, base + by * s, 2.4 * s); fill(ctx, '#22262e');
  }
}

function paintSled(ctx, el) {
  const s = el.s, base = el.y;
  const dir = el.flip ? -1 : 1;
  groundShadow(ctx, el.x, base + 3, 44 * s);
  ctx.save(); ctx.translate(el.x, base); ctx.scale(dir, 1);
  // Runners.
  ctx.strokeStyle = '#8a3324'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
  for (const oy of [0, -7]) {
    ctx.beginPath();
    ctx.moveTo(-40 * s, oy * s);
    ctx.lineTo(30 * s, oy * s);
    ctx.quadraticCurveTo(46 * s, oy * s, 44 * s, (oy - 13) * s);
    ctx.stroke();
  }
  for (const lx of [-30, -6, 20]) line(ctx, lx * s, -4 * s, lx * s, -18 * s, 4 * s, '#6b4a2c');
  // Slatted seat + backrest + gift sack.
  for (let i = 0; i < 4; i++) {
    rr(ctx, -38 * s, (-26 + i * 0.1) * s, 74 * s, 5.4 * s, 2);
    fill(ctx, i % 2 ? el.c1 : shade(el.c1, 0.14));
    ctx.translate(0, 0); // slats stacked via offsets below
    rr(ctx, -38 * s, (-26 + i * 6.4) * s, 74 * s, 5.4 * s, 2);
    fill(ctx, i % 2 ? shade(el.c1, 0.1) : el.c1);
    outline(ctx, 'rgba(50,26,12,0.45)', 1.2);
  }
  rr(ctx, -42 * s, -52 * s, 7 * s, 30 * s, 3); fill(ctx, shade(el.c1, -0.1));
  rr(ctx, -42 * s, -52 * s, 26 * s, 7 * s, 3); fill(ctx, shade(el.c1, -0.1));
  ell(ctx, 8 * s, -38 * s, 19 * s, 15 * s); fill(ctx, el.c2);
  outline(ctx, 'rgba(50,30,14,0.45)', 1.4);
  line(ctx, -4 * s, -48 * s, 20 * s, -28 * s, 2.6 * s, el.c3);
  line(ctx, 20 * s, -48 * s, -4 * s, -28 * s, 2.6 * s, el.c3);
  circ(ctx, 8 * s, -52 * s, 4.6 * s); fill(ctx, el.c3);
  ctx.restore();
}

function paintWave(ctx, el, t) {
  // A curling breaker for the storm room.
  const s = el.s;
  const rise = Math.sin(t * 1.1 + el.seed % 6) * 3;
  ctx.save(); ctx.translate(el.x, el.y + rise); ctx.scale(el.flip ? -1 : 1, 1);
  ctx.beginPath();
  ctx.moveTo(-64 * s, 10 * s);
  ctx.quadraticCurveTo(-40 * s, -38 * s, 6 * s, -44 * s);
  ctx.quadraticCurveTo(46 * s, -48 * s, 52 * s, -18 * s);
  ctx.quadraticCurveTo(40 * s, -30 * s, 22 * s, -24 * s);
  ctx.quadraticCurveTo(44 * s, -8 * s, 64 * s, 10 * s);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -48 * s, 0, 12 * s);
  g.addColorStop(0, shade(el.c1, 0.3)); g.addColorStop(1, el.c1);
  fill(ctx, g); outline(ctx, 'rgba(14,36,48,0.5)', 1.6);
  // Foam crest.
  const rng = elRng(el);
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const fx = (-52 + u * 104) * s;
    const fy = (-30 - Math.sin(u * Math.PI) * 16 + rng.range(-3, 3)) * s;
    circ(ctx, fx, fy, rng.range(4.5, 8.5) * s);
    fill(ctx, 'rgba(242,250,252,0.92)');
  }
  ell(ctx, 0, 12 * s, 62 * s, 6 * s); fill(ctx, 'rgba(242,250,252,0.35)');
  ctx.restore();
}

function paintRainCloud(ctx, el, t) {
  const s = el.s;
  const drift = Math.sin(t * 0.13 + el.seed % 7) * 4;
  const x = el.x + drift;
  const rng = elRng(el);
  // Rain streaks first (behind the cloud belly).
  ctx.strokeStyle = 'rgba(174,205,228,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const rx = x + rng.range(-52, 52) * s;
    const phase = (t * 0.9 + rng.next()) % 1;
    const ry = el.y + 14 * s + phase * 64 * s;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 13 * s); ctx.stroke();
  }
  const puffs = [[-38, 4, 24], [-14, -10, 30], [14, -12, 32], [40, 2, 25], [0, 6, 30]];
  for (const [px, py, pr] of puffs) { circ(ctx, x + px * s, el.y + (py + 7) * s, pr * s); fill(ctx, shade(el.c1, -0.28)); }
  for (const [px, py, pr] of puffs) { circ(ctx, x + px * s, el.y + py * s, pr * s); fill(ctx, el.c1); }
  ell(ctx, x, el.y + 12 * s, 58 * s, 13 * s); fill(ctx, shade(el.c1, -0.14));
}

function paintArchWindow(ctx, el) {
  // Tall glowing arch for glasshouse/library walls.
  const s = el.s, w = 62 * s, h = 118 * s, base = el.y;
  const x = el.x - w / 2, top = base - h;
  const g = ctx.createLinearGradient(0, top, 0, base);
  if (el.lit) { g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#f0a848'); }
  else { g.addColorStop(0, el.c1); g.addColorStop(1, el.c2); }
  ctx.beginPath();
  ctx.moveTo(x, base); ctx.lineTo(x, top + w / 2);
  ctx.arc(el.x, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, base); ctx.closePath();
  fill(ctx, g);
  if (el.lit) glow(ctx, el.x, base - h / 2, 70 * s, '#ffb45e', 0.4);
  ctx.strokeStyle = '#2e2113'; ctx.lineWidth = 5 * s; ctx.stroke();
  line(ctx, el.x, top + 3, el.x, base, 3.4 * s, '#2e2113');
  line(ctx, x + 3, top + h * 0.42, x + w - 3, top + h * 0.42, 3.4 * s, '#2e2113');
  line(ctx, x + 3, top + h * 0.72, x + w - 3, top + h * 0.72, 3.4 * s, '#2e2113');
  // Silhouette plant behind the glass.
  ell(ctx, el.x - 12 * s, base - 16 * s, 15 * s, 22 * s); fill(ctx, 'rgba(30,52,36,0.55)');
  ell(ctx, el.x + 14 * s, base - 10 * s, 12 * s, 16 * s); fill(ctx, 'rgba(30,52,36,0.45)');
}

import {
  paintSun, paintMoon, paintCloud, paintBirds, paintStar, paintStarfield,
  paintPine, paintRoundTree, paintCactus, paintRock, paintFlowers, paintPot,
} from './art.js';

export const PAINTERS = {
  sun: paintSun, moon: paintMoon, cloud: paintCloud, birds: paintBirds,
  star: paintStar, starfield: paintStarfield, pine: paintPine,
  roundTree: paintRoundTree, cactus: paintCactus, rock: paintRock,
  flowers: paintFlowers, pot: paintPot,
  house: paintHouse, lighthouse: paintLighthouse, boat: paintBoat,
  stall: paintStall, tent: paintTent, lamp: paintLamp, crate: paintCrate,
  barrel: paintBarrel, fence: paintFence, flagpole: paintFlagpole,
  banner: paintBanner, lanternString: paintLanternString, lantern: paintLantern,
  fountain: paintFountain, bookshelf: paintBookshelf, globe: paintGlobe,
  ladder: paintLadder, armchair: paintArmchair, tableLamp: paintTableLamp,
  observatory: paintObservatory, telescope: paintTelescope, windmill: paintWindmill,
  signpost: paintSignpost, umbrella: paintUmbrella, cat: paintCat,
  mushrooms: paintMushrooms, butterfly: paintButterfly, snowman: paintSnowman,
  sled: paintSled, wave: paintWave, rainCloud: paintRainCloud,
  archWindow: paintArchWindow,
};

// Paint one full painting: background, then elements in layer order.
// `elements` is the (possibly mutated) list for this side.
export function paintScene(ctx, theme, elements, t) {
  paintBackground(ctx, theme, t);
  const sorted = elements.slice().sort((a, b) => (a.layer - b.layer) || (a.y - b.y));
  for (const el of sorted) {
    const painter = PAINTERS[el.kind];
    if (painter) painter(ctx, el, t);
  }
}
