// Mirage Atelier — The Twin Galleries.
// Eight rooms, each an original painting hung beside its almost-perfect
// twin. Mark every difference before the gallery clock runs out.

import { ROOMS, buildRoom } from './scenes.js';
import { paintScene } from './art2.js';
import { drawPanel, drawConfetti, makeConfetti, formatTime } from './render.js';
import { bindInput } from './input.js';
import { initAudio, startAmbient, setMuted, isMuted, sfx } from './audio.js';
import { clamp } from './rng.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SHOT_ROOM = params.has('room')
  ? clamp(parseInt(params.get('room'), 10) || 0, 0, ROOMS.length - 1)
  : null;

const canvases = [$('panel-l'), $('panel-r')];
const ctxs = canvases.map((c) => c.getContext('2d'));
const confettiCtx = $('confetti').getContext('2d');

/* ---------------- progression ---------------- */

const SAVE_KEY = 'mirage-atelier-v1';
function loadProgress() {
  if (SHOT === 'title') {
    return { unlocked: 5, stars: { 0: 3, 1: 3, 2: 2, 3: 2, 4: 1 }, best: { 0: 2140, 1: 1985, 2: 1760, 3: 1690, 4: 1210 } };
  }
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { unlocked: 0, stars: {}, best: {}, ...JSON.parse(raw) };
  } catch { /* private mode etc. — play without saving */ }
  return { unlocked: 0, stars: {}, best: {} };
}
let progress = loadProgress();
function saveProgress() {
  if (SHOT) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch { /* ignore */ }
}

/* ---------------- game state ---------------- */

const roomCache = new Map();
function getRoom(i) {
  if (!roomCache.has(i)) roomCache.set(i, buildRoom(i));
  return roomCache.get(i);
}

const G = {
  screen: 'title', // title | playing | paused | won | lost | campaign
  roomIndex: 0,
  room: getRoom(0),
  found: new Set(),
  foundAt: new Map(),
  score: 0,
  combo: 1,
  comboExpires: 0,
  mistakes: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  timeLeft: 0,
  elapsed: 0,
  hint: null,
  wrongs: [],
  cursor: { panel: 1, x: 285, y: 270, visible: false },
  lens: { on: true, active: false, panel: 0, x: 285, y: 270 },
  t: 0,          // scene animation phase (shared by both panels)
  now: 0,        // gameplay clock for marker/hint animations
  confetti: null,
  confettiAge: 0,
  lastTickSecond: -1,
  endMode: 'win',
};

function toast(html) { $('toast').innerHTML = html; }

function showOverlay(id) {
  for (const el of document.querySelectorAll('.overlay')) {
    el.classList.toggle('show', el.id === id);
  }
}

/* ---------------- HUD ---------------- */

const hudCache = {};
function setText(id, value) {
  if (hudCache[id] !== value) { hudCache[id] = value; $(id).textContent = value; }
}

function updateHud() {
  const left = G.room.diffs.length - G.found.size;
  setText('left-num', String(left));
  setText('room-no', G.room.roman);
  setText('room-name', G.room.name);
  setText('score', String(G.score));
  setText('combo', `×${G.combo}`);
  setText('clock', formatTime(G.timeLeft));
  setText('mistakes', String(G.mistakes));
  setText('hints-left', String(G.hintsLeft));
  $('btn-hint').disabled = G.hintsLeft <= 0 || G.screen !== 'playing';
  const frac = clamp(G.timeLeft / G.room.timeLimit, 0, 1);
  const fill = $('timerfill');
  fill.style.width = `${frac * 100}%`;
  fill.classList.toggle('low', G.timeLeft <= 30 && G.screen === 'playing');
  $('clock').classList.toggle('warn', G.timeLeft <= 30 && G.screen === 'playing');
  const pips = $('pips').children;
  for (let i = 0; i < pips.length; i++) {
    pips[i].classList.toggle('on', i < G.found.size);
  }
}

function rebuildPips() {
  const wrap = $('pips');
  wrap.innerHTML = '';
  for (let i = 0; i < G.room.diffs.length; i++) {
    const pip = document.createElement('div');
    pip.className = 'pip';
    wrap.appendChild(pip);
  }
}

function bumpCounter() {
  const el = $('counter');
  el.classList.remove('bump');
  void el.offsetWidth; // restart the animation
  el.classList.add('bump');
}

/* ---------------- room flow ---------------- */

function startRoom(index) {
  G.roomIndex = index;
  G.room = getRoom(index);
  G.screen = 'playing';
  G.found = new Set();
  G.foundAt = new Map();
  G.score = 0;
  G.combo = 1;
  G.comboExpires = 0;
  G.mistakes = 0;
  G.hintsLeft = 3;
  G.hintsUsed = 0;
  G.timeLeft = G.room.timeLimit;
  G.elapsed = 0;
  G.hint = null;
  G.wrongs = [];
  G.confetti = null;
  G.lastTickSecond = -1;
  G.cursor.visible = false;
  G.lens.active = false;
  rebuildPips();
  showOverlay(null);
  toast(`Room ${G.room.roman} — <b>${G.room.name}</b>. ${G.room.diffs.length} differences hide in the twin. Click either painting to mark one.`);
  updateHud();
}

function starsFor() {
  if (G.mistakes <= 1 && G.hintsUsed === 0) return 3;
  if (G.mistakes <= 4 && G.hintsUsed <= 1) return 2;
  return 1;
}

function fillEndCard({ title, sub, stars, rows, primaryLabel, showPrimary }) {
  $('end-title').textContent = title;
  $('end-sub').textContent = sub;
  $('stars').innerHTML = [1, 2, 3]
    .map((i) => `<span class="${i <= stars ? 'lit' : ''}">★</span>`).join('');
  $('breakdown').innerHTML = rows.map(([k, v, cls]) =>
    `<tr class="${cls || ''}"><td>${k}</td><td>${v}</td></tr>`).join('');
  const next = $('btn-next');
  next.textContent = primaryLabel;
  next.style.display = showPrimary ? '' : 'none';
  $('btn-replay').textContent = G.endMode === 'lose' ? 'Try again' : 'Replay';
}

function winRoom() {
  G.screen = 'won';
  G.endMode = 'win';
  const timeBonus = Math.ceil(G.timeLeft) * 5;
  const total = G.score + timeBonus;
  const stars = starsFor();
  progress.unlocked = Math.max(progress.unlocked, Math.min(G.roomIndex + 1, ROOMS.length - 1));
  progress.stars[G.roomIndex] = Math.max(progress.stars[G.roomIndex] || 0, stars);
  progress.best[G.roomIndex] = Math.max(progress.best[G.roomIndex] || 0, total);
  saveProgress();
  G.score = total;
  G.confetti = makeConfetti(9000 + G.roomIndex * 131);
  G.confettiAge = SHOT ? 1.5 : 0;
  sfx.win();
  const last = G.roomIndex === ROOMS.length - 1;
  fillEndCard({
    title: 'ROOM COMPLETE',
    sub: `${G.room.name} — every secret ringed`,
    stars,
    rows: [
      ['Differences found', `${G.found.size} / ${G.room.diffs.length}`],
      ['Time to spare', formatTime(G.timeLeft)],
      ['Mistakes', String(G.mistakes)],
      ['Hints used', String(G.hintsUsed)],
      ['Time bonus', `+${timeBonus}`],
      ['Total score', String(total), 'total'],
    ],
    primaryLabel: last ? 'Finish the exhibition →' : 'Next room →',
    showPrimary: true,
  });
  showOverlay('screen-end');
  updateHud();
}

function loseRoom() {
  G.screen = 'lost';
  G.endMode = 'lose';
  G.timeLeft = 0;
  sfx.lose();
  fillEndCard({
    title: 'THE CLOCK WINS',
    sub: `${G.room.name} keeps its remaining secrets`,
    stars: 0,
    rows: [
      ['Differences found', `${G.found.size} / ${G.room.diffs.length}`],
      ['Still hiding', String(G.room.diffs.length - G.found.size)],
      ['Mistakes', String(G.mistakes)],
      ['Score', String(G.score), 'total'],
    ],
    primaryLabel: '',
    showPrimary: false,
  });
  showOverlay('screen-end');
  updateHud();
}

function campaignComplete() {
  G.screen = 'campaign';
  G.endMode = 'campaign';
  const totalStars = ROOMS.reduce((sum, _r, i) => sum + (progress.stars[i] || 0), 0);
  const totalBest = ROOMS.reduce((sum, _r, i) => sum + (progress.best[i] || 0), 0);
  G.confetti = makeConfetti(424242, 240);
  G.confettiAge = SHOT ? 1.5 : 0;
  sfx.win();
  fillEndCard({
    title: 'EXHIBITION COMPLETE',
    sub: 'All eight rooms unmasked — the atelier bows to you',
    stars: totalStars >= 21 ? 3 : totalStars >= 14 ? 2 : 1,
    rows: [
      ['Rooms completed', `${ROOMS.length} / ${ROOMS.length}`],
      ['Stars earned', `${totalStars} / ${ROOMS.length * 3}`],
      ['Combined best score', String(totalBest), 'total'],
    ],
    primaryLabel: 'All rooms',
    showPrimary: true,
  });
  showOverlay('screen-end');
}

/* ---------------- marking ---------------- */

function mark(panel, x, y) {
  if (G.screen !== 'playing') return;
  // Clicking an already-ringed secret is free.
  for (const diff of G.room.diffs) {
    if (G.found.has(diff.id) &&
        (diff.x - x) ** 2 + (diff.y - y) ** 2 <= (diff.r * 0.85) ** 2) {
      toast('Already ringed — that secret is told. Keep looking.');
      sfx.click();
      return;
    }
  }
  let best = null;
  let bestDist = Infinity;
  for (const diff of G.room.diffs) {
    if (G.found.has(diff.id)) continue;
    const d = Math.hypot(diff.x - x, diff.y - y);
    if (d <= Math.max(diff.r, 30) && d < bestDist) { best = diff; bestDist = d; }
  }
  if (best) {
    G.found.add(best.id);
    G.foundAt.set(best.id, G.now);
    G.combo = G.now < G.comboExpires ? Math.min(G.combo + 1, 5) : 1;
    G.comboExpires = G.now + 12;
    const points = 100 * G.combo;
    G.score += points;
    if (G.hint && Math.hypot(G.hint.x - best.x, G.hint.y - best.y) < 4) G.hint = null;
    bumpCounter();
    sfx.found(G.combo);
    const left = G.room.diffs.length - G.found.size;
    toast(left > 0
      ? `Found — <b>${best.label}</b>. +${points}${G.combo > 1 ? ` (combo ×${G.combo})` : ''} · ${left} still hiding.`
      : `Found — <b>${best.label}</b>. That was the last one!`);
    updateHud();
    if (left === 0) winRoom();
  } else {
    G.mistakes += 1;
    G.combo = 1;
    G.comboExpires = 0;
    G.score = Math.max(0, G.score - 50);
    G.timeLeft -= 5;
    G.wrongs.push({ panel, x, y, start: G.now });
    const frame = panel === 0 ? $('frame-l') : $('frame-r');
    frame.classList.remove('shake');
    void frame.offsetWidth;
    frame.classList.add('shake');
    sfx.wrong();
    toast('<span class="bad">No difference there.</span> −5 seconds, −50 points, combo lost.');
    updateHud();
    if (G.timeLeft <= 0) loseRoom();
  }
}

function useHint() {
  if (G.screen !== 'playing' || G.hintsLeft <= 0) return;
  const remaining = G.room.diffs.filter((d) => !G.found.has(d.id));
  if (!remaining.length) return;
  const diff = remaining[Math.floor(Math.random() * remaining.length)];
  G.hintsLeft -= 1;
  G.hintsUsed += 1;
  G.score = Math.max(0, G.score - 150);
  G.hint = { x: diff.x, y: diff.y, start: G.now };
  sfx.hint();
  toast('The curator taps the glass — <b>one secret lives inside the teal ring</b>. −150 points.');
  updateHud();
}

/* ---------------- title / rooms ---------------- */

function buildTitle() {
  const wrap = $('rooms');
  wrap.innerHTML = '';
  ROOMS.forEach((room, i) => {
    const locked = i > progress.unlocked;
    const btn = document.createElement('button');
    btn.className = `room${locked ? ' locked' : ''}`;
    const thumb = document.createElement('canvas');
    thumb.width = 566; thumb.height = 316;
    const tctx = thumb.getContext('2d');
    const s = 566 / 570;
    tctx.setTransform(s, 0, 0, s, 0, -104 * s);
    paintScene(tctx, room.theme, getRoom(i).original, 1.7);
    btn.appendChild(thumb);
    const stars = progress.stars[i] || 0;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.innerHTML =
      `<span><span class="no">Room ${room.roman} · ${room.diffs} secrets</span><br>` +
      `<span class="name">${room.name}</span></span>` +
      `<span class="stars">${[1, 2, 3].map((n) =>
        `<span class="${n <= stars ? '' : 'dim'}">★</span>`).join('')}</span>`;
    btn.appendChild(meta);
    if (locked) {
      const lock = document.createElement('div');
      lock.className = 'lock';
      lock.innerHTML = '<svg width="30" height="34" viewBox="0 0 30 34"><path d="M7 15V10a8 8 0 0 1 16 0v5" fill="none" stroke="#c9a45c" stroke-width="3.4"/><rect x="3" y="14" width="24" height="17" rx="3" fill="#c9a45c"/><circle cx="15" cy="21" r="3.2" fill="#241a08"/><rect x="13.8" y="21" width="2.4" height="6" fill="#241a08"/></svg><span>Finish the room before</span>';
      btn.appendChild(lock);
    } else {
      btn.addEventListener('click', () => {
        initAudio(); startAmbient(); sfx.page();
        startRoom(i);
      });
    }
    wrap.appendChild(btn);
  });
  const totalStars = ROOMS.reduce((sum, _r, i) => sum + (progress.stars[i] || 0), 0);
  $('title-note').textContent = totalStars > 0
    ? `You hold ${totalStars} of ${ROOMS.length * 3} stars. Click either painting to mark a difference; wrong marks cost 5 seconds.`
    : 'Click either painting to mark a difference. Wrong marks cost 5 seconds.';
}

function goTitle() {
  G.screen = 'title';
  G.confetti = null;
  buildTitle();
  showOverlay('screen-title');
}

function pauseGame() {
  if (G.screen !== 'playing') return;
  G.screen = 'paused';
  showOverlay('screen-pause');
  sfx.click();
}
function resumeGame() {
  if (G.screen !== 'paused') return;
  G.screen = 'playing';
  showOverlay(null);
  sfx.click();
}

function toggleMute() {
  setMuted(!isMuted());
  $('btn-sound').textContent = `Sound: ${isMuted() ? 'off' : 'on'}`;
  toast(isMuted() ? 'Sound off — the gallery falls silent.' : 'Sound on.');
}

function toggleLens() {
  G.lens.on = !G.lens.on;
  if (!G.lens.on) G.lens.active = false;
  $('btn-lens').textContent = G.lens.on ? 'Lens · on' : 'Lens · off';
  toast(G.lens.on
    ? 'Lens on — rest your cursor on a painting to magnify it.'
    : 'Lens off.');
}

/* ---------------- wiring ---------------- */

$('btn-hint').addEventListener('click', () => { initAudio(); useHint(); });
$('btn-lens').addEventListener('click', () => { initAudio(); toggleLens(); });
$('btn-lens').textContent = 'Lens · on';
$('btn-pause').addEventListener('click', () => { initAudio(); pauseGame(); });
$('btn-rooms').addEventListener('click', () => { initAudio(); sfx.page(); goTitle(); });
$('btn-resume').addEventListener('click', resumeGame);
$('btn-restart-p').addEventListener('click', () => startRoom(G.roomIndex));
$('btn-rooms-p').addEventListener('click', goTitle);
$('btn-how').addEventListener('click', () => { initAudio(); sfx.click(); showOverlay('screen-how'); });
$('btn-how-close').addEventListener('click', () => { sfx.click(); goTitle(); });
$('btn-sound').addEventListener('click', () => { initAudio(); toggleMute(); });
$('btn-replay').addEventListener('click', () => { sfx.page(); startRoom(G.roomIndex); });
$('btn-rooms-e').addEventListener('click', goTitle);
$('btn-next').addEventListener('click', () => {
  sfx.page();
  if (G.endMode === 'campaign') goTitle();
  else if (G.roomIndex === ROOMS.length - 1) campaignComplete();
  else startRoom(G.roomIndex + 1);
});

bindInput(canvases, {
  onAnyGesture() { initAudio(); startAmbient(); },
  onMark(panel, x, y) {
    G.cursor.panel = panel;
    mark(panel, x, y);
  },
  onHover(panel, x, y) {
    if (G.lens.on && G.screen === 'playing') {
      G.lens.active = true;
      G.lens.panel = panel;
      G.lens.x = x;
      G.lens.y = y;
    }
  },
  onLeave(panel) {
    if (G.lens.panel === panel) G.lens.active = false;
  },
  onCursorMove() { /* crosshair state lives in G.cursor */ },
  onKey(action) {
    if (action === 'hint') useHint();
    else if (action === 'pause') { G.screen === 'paused' ? resumeGame() : pauseGame(); }
    else if (action === 'restart') {
      if (['playing', 'paused', 'won', 'lost'].includes(G.screen)) startRoom(G.roomIndex);
    } else if (action === 'mute') toggleMute();
    else if (action === 'lens') toggleLens();
    else if (action === 'switchPanel') {
      G.cursor.panel = 1 - G.cursor.panel;
      G.cursor.visible = true;
      toast(G.cursor.panel === 0
        ? 'Crosshair on <b>the original</b>. Arrows move, Enter marks.'
        : 'Crosshair on <b>the twin</b>. Arrows move, Enter marks.');
    } else if (action === 'markCursor') {
      if (G.screen === 'playing') {
        G.cursor.visible = true;
        mark(G.cursor.panel, G.cursor.x, G.cursor.y);
      }
    } else if (action === 'escape') {
      if (G.screen === 'paused') resumeGame();
      else if (G.screen === 'playing' || G.screen === 'won' || G.screen === 'lost') goTitle();
    }
  },
}, G.cursor);

/* ---------------- main loop ---------------- */

let lastFrame = performance.now();
function frame(nowMs) {
  const dt = clamp((nowMs - lastFrame) / 1000, 0, 0.05);
  lastFrame = nowMs;
  if (!SHOT) {
    if (G.screen === 'playing') {
      G.now += dt;
      G.t += dt;
      G.elapsed += dt;
      G.timeLeft -= dt;
      if (G.combo > 1 && G.now >= G.comboExpires) G.combo = 1;
      const whole = Math.ceil(G.timeLeft);
      if (G.timeLeft <= 30 && whole !== G.lastTickSecond && whole > 0) {
        G.lastTickSecond = whole;
        sfx.tick();
      }
      if (G.timeLeft <= 0) loseRoom();
      updateHud();
    } else if (G.screen === 'title' || G.screen === 'won' || G.screen === 'campaign') {
      G.t += dt * 0.6;
      G.now += dt;
    }
    if (G.confetti) G.confettiAge += dt;
    G.wrongs = G.wrongs.filter((w) => G.now - w.start < 0.8);
    if (G.hint && G.now - G.hint.start > 2.9) G.hint = null;
  }
  const view = {
    room: G.room, found: G.found, foundAt: G.foundAt, hint: G.hint,
    wrongs: G.wrongs, cursor: G.cursor, lens: G.lens, t: G.t, now: G.now,
  };
  drawPanel(ctxs[0], canvases[0], 0, view);
  drawPanel(ctxs[1], canvases[1], 1, view);
  drawConfetti(confettiCtx, G.confetti, G.confettiAge);
  requestAnimationFrame(frame);
}

/* ---------------- shot modes (deterministic screenshots) ---------------- */

function presetFound(count, score, combo, mistakes, hintsLeft, timeLeft, toastHtml) {
  const picks = [0, 2, 4, 1, 3, 5, 6, 7, 8, 9].slice(0, count);
  for (const i of picks) {
    const diff = G.room.diffs[i];
    if (diff) { G.found.add(diff.id); G.foundAt.set(diff.id, G.now - 3); }
  }
  G.score = score;
  G.combo = combo;
  G.mistakes = mistakes;
  G.hintsLeft = hintsLeft;
  G.hintsUsed = 3 - hintsLeft;
  G.timeLeft = timeLeft;
  toast(toastHtml);
  updateHud();
}

function setupShot() {
  G.t = 1.7;
  G.now = 40;
  G.lens.on = false;
  $('btn-lens').textContent = 'Lens · off';
  if (SHOT === 'title') {
    startRoom(0);
    goTitle();
  } else if (SHOT === 'cover') {
    startRoom(SHOT_ROOM ?? 4);
    presetFound(3, 1450, 3, 1, 2, 132,
      'Three secrets ringed — <b>six still hide</b> in the lantern light.');
  } else if (SHOT === 'level') {
    startRoom(SHOT_ROOM ?? 0);
    presetFound(2, 700, 2, 0, 3, 148,
      `Found — <b>${G.room.diffs[2].label}</b>. +200 (combo ×2) · ${G.room.diffs.length - 2} still hiding.`);
  } else if (SHOT === 'victory') {
    startRoom(SHOT_ROOM ?? 0);
    presetFound(G.room.diffs.length, 1900, 4, 0, 3, 96, 'That was the last one!');
    winRoom();
  } else {
    startRoom(0);
  }
}

if (SHOT) setupShot();
else {
  startRoom(0);
  goTitle();
}
requestAnimationFrame(frame);

/* ---------------- debug / test handle ---------------- */

window.__game = {
  get screen() { return G.screen; },
  get found() { return G.found.size; },
  get left() { return G.room.diffs.length - G.found.size; },
  get score() { return G.score; },
  get mistakes() { return G.mistakes; },
  get hintsLeft() { return G.hintsLeft; },
  get timeLeft() { return G.timeLeft; },
  get roomIndex() { return G.roomIndex; },
  diffs: () => G.room.diffs.map((d) => ({ ...d })),
  startRoom,
  mark,
  hint: useHint,
  pause: pauseGame,
  resume: resumeGame,
  setTimeLeft(s) { G.timeLeft = s; updateHud(); },
  forceWin() {
    for (const diff of G.room.diffs) {
      if (!G.found.has(diff.id)) mark(1, diff.x, diff.y);
    }
  },
};
