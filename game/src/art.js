// The atelier's paintbox. Every object in every room is drawn here with
// Canvas 2D paths — no images anywhere. An element is a plain record
// {kind, x, y, s, c1, c2, c3, flip, lit, seed, p}; painters are pure
// functions of (element, time-phase) so the original and its twin can
// only ever differ where a mutation says so. Scene space is 570x540.

import { makeRng, elRng, clamp, shade, alpha } from './rng.js';

export const W = 570;
export const H = 540;

/* ---------------- small shape helpers ---------------- */

export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
export function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
export function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
export function line(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
export function fill(ctx, color) { ctx.fillStyle = color; ctx.fill(); }
export function glow(ctx, x, y, r, color, a = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  circ(ctx, x, y, r); ctx.fill();
}
function groundShadow(ctx, x, y, rx, a = 0.18) {
  ell(ctx, x, y, rx, rx * 0.22); fill(ctx, `rgba(20,12,6,${a})`);
}
function outline(ctx, color = 'rgba(24,16,8,0.35)', w = 1.4) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}

/* ---------------- backgrounds ---------------- */

export function paintBackground(ctx, theme, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(0.55, theme.sky[1]);
  sky.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  paintFar(ctx, theme, t);
  paintGround(ctx, theme, t);

  // Painterly vignette, identical on both panels.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(10,6,2,0.28)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

export function paintFar(ctx, theme, t) {
  const far = theme.far;
  const rng = makeRng(theme.seed * 31 + 7);
  if (far.kind === 'ridge' || far.kind === 'hills') {
    for (let layer = 0; layer < 2; layer++) {
      const baseY = far.y + layer * 34;
      const amp = (far.kind === 'ridge' ? 120 : 56) - layer * 26;
      const pts = [[-10, baseY + 90]];
      let x = -10;
      while (x < W + 10) {
        const peakX = x + rng.range(46, 96);
        pts.push([peakX, baseY - rng.range(amp * 0.45, amp)]);
        pts.push([peakX + rng.range(30, 60), baseY - rng.range(4, amp * 0.3)]);
        x = peakX + rng.range(50, 90);
      }
      pts.push([W + 10, baseY + 90]);
      poly(ctx, pts);
      fill(ctx, layer === 0 ? far.color : far.color2);
      if (far.snow && layer === 0) {
        // Snow caps on the tallest peaks.
        ctx.save(); poly(ctx, pts); ctx.clip();
        for (const [px, py] of pts) {
          if (py < baseY - amp * 0.72) {
            poly(ctx, [[px - 17, py + 24], [px, py - 2], [px + 17, py + 24],
                       [px + 6, py + 15], [px, py + 21], [px - 7, py + 14]]);
            fill(ctx, 'rgba(245,248,252,0.92)');
          }
        }
        ctx.restore();
      }
    }
  } else if (far.kind === 'skyline') {
    let x = -8;
    while (x < W + 8) {
      const bw = rng.range(38, 74), bh = rng.range(70, 168);
      const top = far.y - bh;
      ctx.fillStyle = rng.chance(0.5) ? far.color : far.color2;
      ctx.fillRect(x, top, bw, bh + 60);
      if (rng.chance(0.55)) { // pitched cap
        poly(ctx, [[x - 3, top], [x + bw / 2, top - rng.range(14, 30)], [x + bw + 3, top]]);
        ctx.fill();
      }
      // A few dim windows.
      for (let wy = top + 12; wy < far.y - 8; wy += 17) {
        for (let wx = x + 7; wx < x + bw - 8; wx += 15) {
          if (rng.chance(0.34)) {
            ctx.fillStyle = far.win;
            ctx.fillRect(wx, wy, 6, 8);
          }
        }
      }
      x += bw + rng.range(2, 10);
    }
  } else if (far.kind === 'dunes') {
    for (let layer = 0; layer < 2; layer++) {
      const baseY = far.y + layer * 30;
      ctx.beginPath();
      ctx.moveTo(-10, baseY + 80);
      for (let x = -10; x <= W + 10; x += 38) {
        ctx.quadraticCurveTo(x + 19, baseY - 34 - layer * -8 + Math.sin(x * 0.013 + layer * 2) * 22, x + 38, baseY + Math.cos(x * 0.01 + layer) * 10);
      }
      ctx.lineTo(W + 10, baseY + 80);
      ctx.closePath();
      fill(ctx, layer === 0 ? far.color : far.color2);
      // Wind-combed crest line.
      ctx.strokeStyle = 'rgba(255,240,210,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 38) {
        const y = baseY - 16 + Math.sin(x * 0.013 + layer * 2) * 14;
        x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (far.kind === 'arches') {
    // Glasshouse: tall arched panes with a soft garden glow behind.
    ctx.fillStyle = far.color;
    ctx.fillRect(0, 0, W, far.y + 40);
    for (let i = 0; i < 5; i++) {
      const ax = 26 + i * 112, aw = 88, atop = 44, abot = far.y + 30;
      const g = ctx.createLinearGradient(0, atop, 0, abot);
      g.addColorStop(0, far.color2); g.addColorStop(1, far.win);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ax, abot); ctx.lineTo(ax, atop + aw / 2);
      ctx.arc(ax + aw / 2, atop + aw / 2, aw / 2, Math.PI, 0);
      ctx.lineTo(ax + aw, abot); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(46,64,52,0.85)'; ctx.lineWidth = 5; ctx.stroke();
      line(ctx, ax + aw / 2, atop + 2, ax + aw / 2, abot, 3, 'rgba(46,64,52,0.6)');
      line(ctx, ax + 3, atop + aw * 0.95, ax + aw - 3, atop + aw * 0.95, 3, 'rgba(46,64,52,0.6)');
      // Blurred foliage silhouettes behind glass.
      const fr = makeRng(theme.seed + i * 13);
      for (let j = 0; j < 7; j++) {
        ell(ctx, ax + fr.range(10, aw - 10), abot - fr.range(0, 130), fr.range(14, 30), fr.range(10, 22));
        fill(ctx, 'rgba(58,102,66,0.35)');
      }
    }
  } else if (far.kind === 'wall') {
    // Library wall: panelled timber with a great arched window centre-left.
    ctx.fillStyle = far.color;
    ctx.fillRect(0, 0, W, far.y + 40);
    const rng2 = makeRng(theme.seed * 17 + 3);
    for (let x = 0; x < W; x += 46) {
      ctx.fillStyle = rng2.chance(0.5) ? 'rgba(255,220,170,0.045)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(x, 0, 23, far.y + 40);
    }
    const wx = 196, ww = 178, wtop = 30, wbot = 330;
    const g = ctx.createLinearGradient(0, wtop, 0, wbot);
    g.addColorStop(0, '#2c3e5e'); g.addColorStop(0.7, '#4a5f86'); g.addColorStop(1, '#7d8fb0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(wx, wbot); ctx.lineTo(wx, wtop + ww / 2);
    ctx.arc(wx + ww / 2, wtop + ww / 2, ww / 2, Math.PI, 0);
    ctx.lineTo(wx + ww, wbot); ctx.closePath(); ctx.fill();
    // Stars + rooftops outside the window.
    const sr = makeRng(4242);
    for (let i = 0; i < 46; i++) {
      const sx = wx + sr.range(8, ww - 8), sy = wtop + sr.range(6, 190);
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + i * 1.7));
      circ(ctx, sx, sy, sr.range(0.8, 1.9));
      fill(ctx, `rgba(255,246,220,${0.75 * tw})`);
    }
    poly(ctx, [[wx, wbot], [wx, wbot - 44], [wx + 52, wbot - 78], [wx + 104, wbot - 40],
               [wx + 138, wbot - 66], [wx + ww, wbot - 34], [wx + ww, wbot]]);
    fill(ctx, '#1c2740');
    ctx.strokeStyle = '#241708'; ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(wx, wbot); ctx.lineTo(wx, wtop + ww / 2);
    ctx.arc(wx + ww / 2, wtop + ww / 2, ww / 2, Math.PI, 0);
    ctx.lineTo(wx + ww, wbot); ctx.stroke();
    line(ctx, wx + ww / 2, wtop + 4, wx + ww / 2, wbot, 5, '#241708');
    line(ctx, wx + 4, wtop + 150, wx + ww - 4, wtop + 150, 5, '#241708');
  } else if (far.kind === 'cliffs') {
    for (let layer = 0; layer < 2; layer++) {
      const baseY = far.y + layer * 26;
      const pts = [[-10, baseY + 70]];
      let x = -10;
      while (x < W + 10) {
        pts.push([x + rng.range(30, 70), baseY - rng.range(26, 86 - layer * 22)]);
        pts.push([x + rng.range(80, 120), baseY - rng.range(2, 26)]);
        x += rng.range(95, 140);
      }
      pts.push([W + 10, baseY + 70]);
      poly(ctx, pts);
      fill(ctx, layer === 0 ? far.color : far.color2);
      // Strata strokes.
      ctx.save(); poly(ctx, pts); ctx.clip();
      for (let i = 0; i < 26; i++) {
        const sx = rng.range(0, W), sy = baseY - rng.range(0, 70);
        line(ctx, sx, sy, sx + rng.range(18, 52), sy + rng.range(-3, 3), 2, 'rgba(0,0,0,0.16)');
      }
      ctx.restore();
    }
  }
}

export function paintGround(ctx, theme, t) {
  const g = theme.ground;
  const grad = ctx.createLinearGradient(0, g.y, 0, H);
  grad.addColorStop(0, g.c1);
  grad.addColorStop(1, g.c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, g.y, W, H - g.y);
  const rng = makeRng(theme.seed * 53 + 11);

  if (g.kind === 'water') {
    // Sun/moon glitter path + drifting wavelets (same phase both panels).
    for (let i = 0; i < 90; i++) {
      const wx = rng.range(0, W), wy = g.y + 6 + Math.pow(rng.next(), 1.4) * (H - g.y - 14);
      const len = rng.range(10, 42) * (0.5 + (wy - g.y) / (H - g.y));
      const ph = Math.sin(t * 1.7 + i * 2.3) * 0.5 + 0.5;
      line(ctx, wx, wy, wx + len, wy, 2, `rgba(255,244,214,${0.10 + ph * 0.30})`);
    }
    for (let i = 0; i < 26; i++) {
      const wx = rng.range(0, W), wy = g.y + rng.range(8, H - g.y - 8);
      ctx.strokeStyle = 'rgba(10,30,44,0.28)'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(wx, wy, rng.range(9, 20), Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    line(ctx, 0, g.y + 1, W, g.y + 1, 2.5, 'rgba(255,246,220,0.5)');
  } else if (g.kind === 'snow') {
    for (let i = 0; i < 60; i++) {
      ell(ctx, rng.range(0, W), g.y + rng.range(4, H - g.y - 4), rng.range(16, 52), rng.range(3, 7));
      fill(ctx, rng.chance(0.5) ? 'rgba(255,255,255,0.35)' : 'rgba(150,175,205,0.20)');
    }
    for (let i = 0; i < 130; i++) {
      circ(ctx, rng.range(0, W), g.y + rng.range(2, H - g.y - 2), rng.range(0.7, 1.8));
      fill(ctx, `rgba(255,255,255,${rng.range(0.3, 0.9)})`);
    }
  } else if (g.kind === 'sand') {
    for (let i = 0; i < 240; i++) {
      circ(ctx, rng.range(0, W), g.y + rng.range(2, H - g.y - 2), rng.range(0.8, 2.2));
      fill(ctx, rng.chance(0.5) ? 'rgba(255,238,200,0.5)' : 'rgba(150,105,55,0.35)');
    }
    for (let i = 0; i < 12; i++) {
      const sx = rng.range(0, W), sy = g.y + rng.range(14, H - g.y - 10);
      ctx.strokeStyle = 'rgba(160,112,58,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, rng.range(16, 34), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
  } else if (g.kind === 'grass' || g.kind === 'hillgrass') {
    for (let i = 0; i < 90; i++) {
      ell(ctx, rng.range(0, W), g.y + rng.range(4, H - g.y - 4), rng.range(18, 54), rng.range(4, 9));
      fill(ctx, rng.chance(0.5) ? 'rgba(255,255,220,0.07)' : 'rgba(10,40,16,0.14)');
    }
    for (let i = 0; i < 260; i++) {
      const gx = rng.range(0, W), gy = g.y + rng.range(6, H - g.y - 2);
      const sway = Math.sin(t * 1.4 + gx * 0.05) * 1.6;
      line(ctx, gx, gy, gx + sway, gy - rng.range(4, 9), 1.4,
           rng.chance(0.6) ? 'rgba(46,110,52,0.55)' : 'rgba(140,190,90,0.5)');
    }
    if (g.path) {
      // Winding pale path up the hill.
      ctx.beginPath();
      ctx.moveTo(238, H);
      ctx.bezierCurveTo(300, 486, 238, 452, 292, 414);
      ctx.bezierCurveTo(322, 392, 300, 372, 318, g.y - 6);
      ctx.lineTo(356, g.y - 6);
      ctx.bezierCurveTo(344, 380, 372, 398, 338, 428);
      ctx.bezierCurveTo(292, 466, 356, 496, 330, H);
      ctx.closePath();
      fill(ctx, 'rgba(216,196,158,0.75)');
      for (let i = 0; i < 40; i++) {
        circ(ctx, rng.range(252, 352), rng.range(g.y + 6, H - 4), rng.range(1, 2.6));
        fill(ctx, 'rgba(140,116,80,0.4)');
      }
    }
  } else if (g.kind === 'cobble') {
    for (let row = 0; row < 7; row++) {
      const cy = g.y + 12 + row * ((H - g.y - 16) / 7);
      const cw = 46 + row * 7;
      for (let x = -cw + (row % 2) * cw * 0.5; x < W + cw; x += cw) {
        rr(ctx, x + 2, cy, cw - 5, (H - g.y) / 7 - 4, 8);
        fill(ctx, rng.chance(0.5) ? 'rgba(255,240,210,0.06)' : 'rgba(0,0,0,0.13)');
        outline(ctx, 'rgba(0,0,0,0.28)', 1.2);
      }
    }
    // Warm light pools from unseen lamps.
    for (let i = 0; i < 5; i++) glow(ctx, 60 + i * 118, g.y + 60, 86, '#ffb45e', 0.10);
  } else if (g.kind === 'rock') {
    for (let i = 0; i < 46; i++) {
      const rx = rng.range(0, W), ry = g.y + rng.range(4, H - g.y - 4), rs = rng.range(8, 30);
      poly(ctx, [[rx - rs, ry + rs * 0.4], [rx - rs * 0.4, ry - rs * 0.5], [rx + rs * 0.5, ry - rs * 0.35], [rx + rs, ry + rs * 0.4]]);
      fill(ctx, rng.chance(0.5) ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.18)');
    }
    // Foam where rock meets sea.
    for (let i = 0; i < 34; i++) {
      const fx = rng.range(0, W), fy = g.y + rng.range(0, 26);
      const ph = Math.sin(t * 2 + i * 1.9) * 0.5 + 0.5;
      ell(ctx, fx, fy, rng.range(8, 24), 3.2);
      fill(ctx, `rgba(240,250,252,${0.14 + ph * 0.3})`);
    }
  } else if (g.kind === 'wood') {
    for (let x = 0; x < W; x += 54) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,220,170,0.05)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x, g.y, 27, H - g.y);
      line(ctx, x, g.y, x, H, 2, 'rgba(0,0,0,0.35)');
    }
    line(ctx, 0, g.y + 1, W, g.y + 1, 3, 'rgba(0,0,0,0.4)');
    // Great round rug.
    ell(ctx, W / 2, g.y + 74, 196, 52); fill(ctx, '#6e2f35');
    ell(ctx, W / 2, g.y + 74, 178, 45); fill(ctx, '#7d3a40');
    ell(ctx, W / 2, g.y + 74, 140, 34); fill(ctx, '#5d2830');
    ctx.strokeStyle = 'rgba(222,184,120,0.7)'; ctx.lineWidth = 2.4;
    ell(ctx, W / 2, g.y + 74, 158, 39); ctx.stroke();
    ell(ctx, W / 2, g.y + 74, 96, 22); ctx.stroke();
  }
}

/* ---------------- sky & nature painters ---------------- */

export function paintSun(ctx, el, t) {
  const r = 30 * el.s;
  glow(ctx, el.x, el.y, r * 3.1, el.c1, 0.55);
  // Slow rays.
  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(t * 0.02);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    poly(ctx, [[r * 1.12, -3.4], [r * 1.62, 0], [r * 1.12, 3.4]]);
    fill(ctx, alpha(el.c1, 0.4));
  }
  ctx.restore();
  const g = ctx.createRadialGradient(el.x - r * 0.3, el.y - r * 0.3, r * 0.1, el.x, el.y, r);
  g.addColorStop(0, '#fff8e2'); g.addColorStop(0.55, el.c1); g.addColorStop(1, el.c2);
  circ(ctx, el.x, el.y, r); fill(ctx, g);
  outline(ctx, alpha(el.c2, 0.6), 1.6);
}

export function paintMoon(ctx, el, t) {
  const r = 26 * el.s;
  glow(ctx, el.x, el.y, r * 2.7, '#dfe9ff', 0.34);
  circ(ctx, el.x, el.y, r); fill(ctx, '#f2ecd8');
  // Crescent shadow — offset depends on flip so a flip mutation reads clearly.
  const dir = el.flip ? -1 : 1;
  circ(ctx, el.x + dir * r * 0.52, el.y - r * 0.18, r * 0.86);
  fill(ctx, el.c1); // sky-coloured bite, supplied per theme
  const rng = elRng(el);
  for (let i = 0; i < 5; i++) {
    circ(ctx, el.x - dir * rng.range(2, r * 0.62), el.y + rng.range(-r * 0.6, r * 0.6), rng.range(2.4, 5));
    fill(ctx, 'rgba(190,180,150,0.5)');
  }
}

export function paintCloud(ctx, el, t) {
  const s = el.s;
  const drift = Math.sin(t * 0.11 + el.seed % 7) * 5;
  const x = el.x + drift, y = el.y;
  const rng = elRng(el);
  const puffs = [];
  for (let i = 0; i < 6; i++) {
    puffs.push([x + (i - 2.5) * 17 * s + rng.range(-4, 4), y + rng.range(-5, 5) * s,
                rng.range(15, 25) * s * (1 - Math.abs(i - 2.5) * 0.13)]);
  }
  for (const [px, py, pr] of puffs) { circ(ctx, px, py + pr * 0.34, pr); fill(ctx, alpha(el.c2, 0.85)); }
  for (const [px, py, pr] of puffs) { circ(ctx, px, py, pr); fill(ctx, alpha(el.c1, 0.94)); }
  ell(ctx, x, y + 9 * s, 52 * s, 12 * s); fill(ctx, alpha(el.c1, 0.9));
}

export function paintBirds(ctx, el, t) {
  const rng = elRng(el);
  const n = el.p?.n ?? 5;
  for (let i = 0; i < n; i++) {
    const bx = el.x + rng.range(-46, 46) * el.s;
    const by = el.y + rng.range(-20, 20) * el.s + Math.sin(t * 2.1 + i * 1.4) * 2.4;
    const w = rng.range(9, 14) * el.s;
    const flap = Math.sin(t * 6 + i * 2.1) * 0.45;
    ctx.strokeStyle = el.c1; ctx.lineWidth = 2.2 * el.s; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - w, by - w * (0.34 + flap * 0.3));
    ctx.quadraticCurveTo(bx - w * 0.4, by + w * 0.16, bx, by);
    ctx.quadraticCurveTo(bx + w * 0.4, by + w * 0.16, bx + w, by - w * (0.34 + flap * 0.3));
    ctx.stroke();
    circ(ctx, bx, by + 1, 2.1 * el.s); fill(ctx, el.c1);
  }
}

export function paintStar(ctx, el, t) {
  const tw = 0.6 + 0.4 * Math.sin(t * 2.6 + (el.seed % 11));
  const r = 11 * el.s * tw;
  glow(ctx, el.x, el.y, r * 2.6, '#fff3c4', 0.5 * tw);
  poly(ctx, [[el.x, el.y - r], [el.x + r * 0.24, el.y - r * 0.24], [el.x + r, el.y],
             [el.x + r * 0.24, el.y + r * 0.24], [el.x, el.y + r], [el.x - r * 0.24, el.y + r * 0.24],
             [el.x - r, el.y], [el.x - r * 0.24, el.y - r * 0.24]]);
  fill(ctx, el.c1);
  circ(ctx, el.x, el.y, r * 0.2); fill(ctx, '#fffbe8');
}

export function paintStarfield(ctx, el, t) {
  const rng = elRng(el);
  const n = el.p?.n ?? 70;
  for (let i = 0; i < n; i++) {
    const sx = rng.range(4, W - 4), sy = rng.range(4, el.y);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + i * 2.7));
    circ(ctx, sx, sy, rng.range(0.7, 2.1));
    fill(ctx, `rgba(255,248,226,${0.85 * tw})`);
  }
}

export function paintPine(ctx, el, t) {
  const s = el.s, h = 118 * s;
  groundShadow(ctx, el.x, el.y + 3, 30 * s);
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(el.x - 3.4 * s, el.y - 16 * s, 6.8 * s, 17 * s);
  const rng = elRng(el);
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const ty = el.y - 12 * s - i * (h * 0.21);
    const tw = (46 - i * 9.5) * s;
    const sway = Math.sin(t * 0.9 + el.x * 0.02 + i) * 1.1 * s;
    poly(ctx, [[el.x - tw, ty], [el.x + sway, ty - h * 0.34], [el.x + tw, ty],
               [el.x + tw * 0.55, ty - 5 * s], [el.x, ty - 1.5 * s], [el.x - tw * 0.55, ty - 5 * s]]);
    fill(ctx, i % 2 ? shade(el.c1, 0.07) : el.c1);
    outline(ctx, 'rgba(10,30,16,0.35)', 1.2);
    if (el.p?.snow) {
      poly(ctx, [[el.x - tw * 0.62, ty - h * 0.13], [el.x + sway, ty - h * 0.34], [el.x + tw * 0.62, ty - h * 0.13],
                 [el.x + tw * 0.3, ty - h * 0.1], [el.x, ty - h * 0.15], [el.x - tw * 0.3, ty - h * 0.1]]);
      fill(ctx, 'rgba(244,248,252,0.9)');
    }
    for (let j = 0; j < 4; j++) {
      circ(ctx, el.x + rng.range(-tw * 0.7, tw * 0.7), ty - rng.range(2, h * 0.16), 1.6 * s);
      fill(ctx, alpha(el.c2, 0.5));
    }
  }
}

export function paintRoundTree(ctx, el, t) {
  const s = el.s;
  groundShadow(ctx, el.x, el.y + 3, 34 * s);
  // Trunk with a branch fork.
  ctx.strokeStyle = '#5f4126'; ctx.lineCap = 'round';
  ctx.lineWidth = 8 * s;
  ctx.beginPath(); ctx.moveTo(el.x, el.y); ctx.quadraticCurveTo(el.x + (el.flip ? -4 : 4) * s, el.y - 26 * s, el.x, el.y - 46 * s); ctx.stroke();
  ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.moveTo(el.x, el.y - 34 * s);
  ctx.quadraticCurveTo(el.x + (el.flip ? 20 : -20) * s, el.y - 48 * s, el.x + (el.flip ? 27 : -27) * s, el.y - 62 * s); ctx.stroke();
  const rng = elRng(el);
  const cy = el.y - 74 * s;
  const blobs = [[0, 0, 36], [-27, 12, 26], [27, 10, 27], [-12, -20, 25], [15, -19, 24], [0, 16, 28]];
  for (const [bx, by, br] of blobs) {
    circ(ctx, el.x + bx * s, cy + by * s, br * s);
    fill(ctx, shade(el.c1, -0.12));
  }
  for (const [bx, by, br] of blobs) {
    circ(ctx, el.x + (bx - 3) * s, cy + (by - 4) * s, br * 0.86 * s);
    fill(ctx, el.c1);
  }
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(4, 40) * s;
    circ(ctx, el.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.82, rng.range(2.4, 4.6) * s);
    fill(ctx, rng.chance(0.72) ? alpha(el.c2, 0.75) : alpha(el.c3, 0.95));
  }
  if (el.p?.fruit) {
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, Math.PI * 2), d = rng.range(14, 42) * s;
      circ(ctx, el.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.82, 3.6 * s);
      fill(ctx, el.c3); outline(ctx, 'rgba(60,20,10,0.4)', 1);
    }
  }
}

export function paintCactus(ctx, el) {
  const s = el.s;
  groundShadow(ctx, el.x, el.y + 3, 24 * s);
  ctx.fillStyle = el.c1; ctx.strokeStyle = shade(el.c1, -0.25); ctx.lineWidth = 1.6;
  const arm = (dir, ay, ah) => {
    rr(ctx, el.x + dir * 13 * s - 5 * s, el.y - ay * s, 10 * s, ah * s, 5 * s); ctx.fill(); ctx.stroke();
    rr(ctx, el.x + (dir > 0 ? 2 : -15) * s, el.y - (ay - ah + 12) * s, 14 * s, 9 * s, 4.5 * s); ctx.fill(); ctx.stroke();
  };
  arm(el.flip ? -1 : 1, 66, 34);
  arm(el.flip ? 1 : -1, 48, 26);
  rr(ctx, el.x - 10 * s, el.y - 88 * s, 20 * s, 88 * s, 10 * s); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = alpha(el.c2, 0.65); ctx.lineWidth = 1.6 * s;
  for (const off of [-5.5, 0, 5.5]) line(ctx, el.x + off * s, el.y - 82 * s, el.x + off * s, el.y - 6 * s, 1.6 * s, alpha(el.c2, 0.55));
  // Crown flower.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ell(ctx, el.x + Math.cos(a) * 6 * s, el.y - 90 * s + Math.sin(a) * 4 * s, 5 * s, 3.4 * s, a);
    fill(ctx, el.c3);
  }
  circ(ctx, el.x, el.y - 90 * s, 3.6 * s); fill(ctx, '#ffd968');
}

export function paintRock(ctx, el) {
  const s = el.s;
  groundShadow(ctx, el.x, el.y + 3, 34 * s);
  const rng = elRng(el);
  const pts = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    pts.push([el.x + Math.cos(a) * rng.range(26, 38) * s, el.y + Math.sin(a) * rng.range(20, 34) * s]);
  }
  poly(ctx, [...pts, [el.x + 34 * s, el.y + 2], [el.x - 34 * s, el.y + 2]]);
  fill(ctx, el.c1); outline(ctx, 'rgba(10,14,18,0.4)', 1.5);
  poly(ctx, [[el.x - 30 * s, el.y - 4 * s], [el.x - 8 * s, el.y - 30 * s], [el.x + 8 * s, el.y - 6 * s], [el.x - 6 * s, el.y + 1]]);
  fill(ctx, shade(el.c1, 0.18));
  for (let i = 0; i < 5; i++) {
    circ(ctx, el.x + rng.range(-26, 26) * s, el.y - rng.range(2, 20) * s, rng.range(1.6, 3.4) * s);
    fill(ctx, alpha(el.c2, 0.6));
  }
}

export function paintFlowers(ctx, el, t) {
  const s = el.s;
  const rng = elRng(el);
  ell(ctx, el.x, el.y, 44 * s, 11 * s); fill(ctx, 'rgba(52,36,20,0.55)');
  for (let i = 0; i < 30; i++) {
    const fx = el.x + rng.range(-42, 42) * s;
    const fy = el.y - rng.range(2, 15) * s;
    line(ctx, fx, el.y, fx + Math.sin(t * 1.6 + i) * 1.4, fy, 1.5, '#3d7a3e');
    const col = [el.c1, el.c2, el.c3][i % 3];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + i;
      circ(ctx, fx + Math.cos(a) * 3.2 * s, fy + Math.sin(a) * 3.2 * s, 2.9 * s);
      fill(ctx, col);
    }
    circ(ctx, fx, fy, 2.1 * s); fill(ctx, '#ffe08a');
  }
}

export function paintPot(ctx, el) {
  const s = el.s;
  groundShadow(ctx, el.x, el.y + 2, 20 * s);
  // Foliage first, pot over the stems.
  const rng = elRng(el);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + rng.range(-0.95, 0.95);
    const len = rng.range(24, 42) * s;
    const tx = el.x + Math.cos(a) * len, ty = el.y - 26 * s + Math.sin(a) * len;
    ctx.strokeStyle = el.c2; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(el.x, el.y - 24 * s);
    ctx.quadraticCurveTo(el.x + Math.cos(a) * len * 0.5, el.y - 26 * s + Math.sin(a) * len * 0.7, tx, ty); ctx.stroke();
    ell(ctx, tx, ty, 7.5 * s, 4 * s, a); fill(ctx, i % 3 ? el.c2 : shade(el.c2, 0.22));
  }
  if (el.p?.bloom) {
    for (let i = 0; i < 5; i++) {
      circ(ctx, el.x + rng.range(-20, 20) * s, el.y - rng.range(38, 58) * s, 4.2 * s);
      fill(ctx, el.c3);
    }
  }
  poly(ctx, [[el.x - 17 * s, el.y - 28 * s], [el.x + 17 * s, el.y - 28 * s],
             [el.x + 12 * s, el.y], [el.x - 12 * s, el.y]]);
  fill(ctx, el.c1); outline(ctx, 'rgba(40,18,8,0.4)', 1.4);
  rr(ctx, el.x - 19 * s, el.y - 34 * s, 38 * s, 9 * s, 3 * s);
  fill(ctx, shade(el.c1, 0.14)); outline(ctx, 'rgba(40,18,8,0.4)', 1.4);
  line(ctx, el.x - 14 * s, el.y - 16 * s, el.x + 14 * s, el.y - 16 * s, 2.4 * s, alpha(el.c3, 0.8));
}
