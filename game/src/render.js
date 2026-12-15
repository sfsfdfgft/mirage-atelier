// Panel compositing: the painting itself (art2.paintScene) plus the
// player's layer — found rings, hint pulse, wrong-mark X, keyboard
// crosshair and the magnifying lens. Also the victory confetti.

import { paintScene } from './art2.js';
import { W, H, circ, ell, poly, line, fill, glow } from './art.js';
import { makeRng, clamp } from './rng.js';

export function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawFoundRing(ctx, diff, age) {
  // Pop-in with a slight overshoot, then a gentle breathing pulse.
  const pop = age < 0.45 ? 0.4 + 0.6 * (1 - Math.pow(1 - age / 0.45, 3)) + Math.sin(age / 0.45 * Math.PI) * 0.12 : 1;
  const breathe = 1 + Math.sin(age * 2.2) * 0.02;
  const r = clamp(diff.r * 0.82, 25, 54) * pop * breathe;
  glow(ctx, diff.x, diff.y, r * 1.5, '#eed9a4', 0.30);
  ctx.strokeStyle = 'rgba(60,38,8,0.55)';
  ctx.lineWidth = 5.4;
  circ(ctx, diff.x, diff.y, r); ctx.stroke();
  ctx.strokeStyle = '#f4d98c';
  ctx.lineWidth = 3.2;
  circ(ctx, diff.x, diff.y, r); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,226,0.9)';
  ctx.lineWidth = 1.4;
  circ(ctx, diff.x, diff.y, r - 4.6); ctx.stroke();
  // Small diamond rivet at the top of the ring.
  const dy = diff.y - r;
  poly(ctx, [[diff.x, dy - 7], [diff.x + 5.4, dy], [diff.x, dy + 7], [diff.x - 5.4, dy]]);
  fill(ctx, '#f4d98c');
  ctx.strokeStyle = 'rgba(60,38,8,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
}

function drawHintRing(ctx, hint, now) {
  const age = now - hint.start;
  const fade = clamp(1 - Math.max(0, age - 2.1) / 0.7, 0, 1);
  if (fade <= 0) return;
  const r = 66 - Math.sin(Math.min(age, 1) * Math.PI * 0.5) * 14 + Math.sin(age * 5) * 3;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = '#7fe0d8';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -age * 26;
  circ(ctx, hint.x, hint.y, r); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(127,224,216,0.5)';
  ctx.lineWidth = 1.6;
  circ(ctx, hint.x, hint.y, r + 9); ctx.stroke();
  glow(ctx, hint.x, hint.y, r * 1.25, '#3fa7a0', 0.20 * fade);
  ctx.restore();
}

function drawWrongX(ctx, wrong, now) {
  const age = now - wrong.start;
  const fade = clamp(1 - age / 0.75, 0, 1);
  if (fade <= 0) return;
  const r = 17 + age * 10;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = 'rgba(70,10,8,0.6)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  line(ctx, wrong.x - r * 0.62, wrong.y - r * 0.62, wrong.x + r * 0.62, wrong.y + r * 0.62, 7, 'rgba(70,10,8,0.6)');
  line(ctx, wrong.x + r * 0.62, wrong.y - r * 0.62, wrong.x - r * 0.62, wrong.y + r * 0.62, 7, 'rgba(70,10,8,0.6)');
  line(ctx, wrong.x - r * 0.62, wrong.y - r * 0.62, wrong.x + r * 0.62, wrong.y + r * 0.62, 4.2, '#ff6a5e');
  line(ctx, wrong.x + r * 0.62, wrong.y - r * 0.62, wrong.x - r * 0.62, wrong.y + r * 0.62, 4.2, '#ff6a5e');
  ctx.strokeStyle = 'rgba(255,106,94,0.75)'; ctx.lineWidth = 2.4;
  circ(ctx, wrong.x, wrong.y, r); ctx.stroke();
  ctx.restore();
}

function drawCrosshair(ctx, cursor, now) {
  const { x, y } = cursor;
  const pulse = 1 + Math.sin(now * 4) * 0.06;
  const r = 21 * pulse;
  ctx.save();
  ctx.strokeStyle = 'rgba(30,20,8,0.65)'; ctx.lineWidth = 4.6;
  circ(ctx, x, y, r); ctx.stroke();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.4;
  circ(ctx, x, y, r); ctx.stroke();
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    line(ctx, x + dx * (r + 2), y + dy * (r + 2), x + dx * (r + 11), y + dy * (r + 11), 2.6, '#fff3d6');
  }
  circ(ctx, x, y, 2.6); fill(ctx, '#fff3d6');
  ctx.restore();
}

let lensSnapshot = null;
function drawLens(ctx, canvas, lens) {
  const R = 94, ZOOM = 2.15;
  if (!lensSnapshot) {
    lensSnapshot = document.createElement('canvas');
    lensSnapshot.width = canvas.width;
    lensSnapshot.height = canvas.height;
  }
  const sctx = lensSnapshot.getContext('2d');
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, lensSnapshot.width, lensSnapshot.height);
  sctx.drawImage(canvas, 0, 0);

  const { x, y } = lens;
  ctx.save();
  // Soft drop shadow under the glass.
  circ(ctx, x + 5, y + 8, R); fill(ctx, 'rgba(8,5,2,0.4)');
  circ(ctx, x, y, R); ctx.clip();
  const srcLogical = (R * 2) / ZOOM;
  ctx.drawImage(
    lensSnapshot,
    (x - srcLogical / 2) * 2, (y - srcLogical / 2) * 2, srcLogical * 2, srcLogical * 2,
    x - R, y - R, R * 2, R * 2,
  );
  // Glass sheen.
  const sheen = ctx.createRadialGradient(x - R * 0.42, y - R * 0.48, 6, x, y, R * 1.15);
  sheen.addColorStop(0, 'rgba(255,255,255,0.30)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(20,14,6,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.restore();
  // Brass rim + handle nub.
  ctx.strokeStyle = '#6e5326'; ctx.lineWidth = 9;
  circ(ctx, x, y, R + 2); ctx.stroke();
  ctx.strokeStyle = '#d8b96e'; ctx.lineWidth = 4.6;
  circ(ctx, x, y, R + 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,214,0.85)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, R + 4.4, Math.PI * 1.08, Math.PI * 1.62); ctx.stroke();
  const hx = x + Math.cos(Math.PI * 0.25) * (R + 4);
  const hy = y + Math.sin(Math.PI * 0.25) * (R + 4);
  line(ctx, hx, hy, hx + 30, hy + 30, 13, '#5d4620');
  line(ctx, hx, hy, hx + 30, hy + 30, 8, '#8a6f3c');
  circ(ctx, x, y, 2.4); fill(ctx, 'rgba(255,243,214,0.9)');
}

// view: {room, found:Set, foundAt:Map, hint, wrongs:[], cursor, lens, t, now}
export function drawPanel(ctx, canvas, side, view) {
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  const elements = side === 0 ? view.room.original : view.room.twin;
  paintScene(ctx, view.room.theme, elements, view.t);
  if (view.hint) drawHintRing(ctx, view.hint, view.now);
  for (const diff of view.room.diffs) {
    if (view.found.has(diff.id)) {
      drawFoundRing(ctx, diff, view.now - (view.foundAt.get(diff.id) ?? view.now - 1));
    }
  }
  for (const wrong of view.wrongs) {
    if (wrong.panel === side) drawWrongX(ctx, wrong, view.now);
  }
  if (view.lens?.on && view.lens.active && view.lens.panel === side) {
    drawLens(ctx, canvas, view.lens);
  }
  if (view.cursor?.visible && view.cursor.panel === side) {
    drawCrosshair(ctx, view.cursor, view.now);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* ---------------- confetti ---------------- */

const CONFETTI_COLS = ['#f4d98c', '#d64541', '#3fa7a0', '#e86a9a', '#7d9ae0', '#f2b04e', '#a8d88a'];

export function makeConfetti(seed = 1234, count = 170) {
  const rng = makeRng(seed);
  return Array.from({ length: count }, () => ({
    x: rng.range(0, 1280),
    y: rng.range(-420, 120),
    vx: rng.range(-34, 34),
    vy: rng.range(88, 190),
    w: rng.range(6, 12),
    h: rng.range(4, 8),
    rot: rng.range(0, Math.PI * 2),
    vr: rng.range(-3.4, 3.4),
    sway: rng.range(14, 46),
    phase: rng.range(0, Math.PI * 2),
    color: rng.pick(CONFETTI_COLS),
    round: rng.chance(0.3),
  }));
}

export function drawConfetti(ctx, particles, age) {
  ctx.clearRect(0, 0, 1280, 800);
  if (!particles) return;
  for (const p of particles) {
    const y = p.y + p.vy * age;
    if (y > 830) continue;
    const x = p.x + p.vx * age + Math.sin(age * 2.1 + p.phase) * p.sway;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.rot + p.vr * age);
    ctx.globalAlpha = clamp(1 - Math.max(0, y - 640) / 190, 0, 1);
    ctx.fillStyle = p.color;
    if (p.round) { circ(ctx, 0, 0, p.w * 0.42); ctx.fill(); }
    else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * (0.35 + 0.65 * Math.abs(Math.sin(age * 3 + p.phase))));
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
