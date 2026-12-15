// All sound is synthesised with WebAudio — no files, no network.
// A soft gallery ambience (slow detuned pad) under small, tactile effects.

let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ctx.destination);
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.linearRampToValueAtTime(m ? 0 : 0.9, ctx.currentTime + 0.15);
}
export const isMuted = () => muted;

function tone({ freq, freqEnd, type = 'sine', dur = 0.25, gain = 0.16, delay = 0, attack = 0.008 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.12, gain = 0.05, delay = 0, freq = 1800 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  click() { tone({ freq: 660, type: 'triangle', dur: 0.07, gain: 0.06 }); },
  hover() { tone({ freq: 880, type: 'sine', dur: 0.05, gain: 0.02 }); },
  // A little bell arpeggio that climbs with the combo.
  found(combo = 1) {
    const base = 523.25 * Math.pow(2, Math.min(combo - 1, 7) / 12);
    [0, 4, 7, 12].forEach((semi, i) => {
      tone({ freq: base * Math.pow(2, semi / 12), type: 'sine', dur: 0.5, gain: 0.13, delay: i * 0.055 });
      tone({ freq: base * 2 * Math.pow(2, semi / 12), type: 'triangle', dur: 0.3, gain: 0.035, delay: i * 0.055 });
    });
    noiseBurst({ dur: 0.08, gain: 0.02, freq: 5200 });
  },
  wrong() {
    tone({ freq: 196, freqEnd: 130, type: 'sawtooth', dur: 0.28, gain: 0.07 });
    tone({ freq: 147, freqEnd: 98, type: 'square', dur: 0.28, gain: 0.045 });
  },
  hint() {
    [1568, 2093, 2637].forEach((f, i) =>
      tone({ freq: f, type: 'sine', dur: 0.6, gain: 0.05, delay: i * 0.09 }));
  },
  tick() { tone({ freq: 1175, type: 'square', dur: 0.045, gain: 0.03 }); },
  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      tone({ freq: f, type: 'triangle', dur: 0.65, gain: 0.14, delay: i * 0.13 });
      tone({ freq: f / 2, type: 'sine', dur: 0.65, gain: 0.06, delay: i * 0.13 });
    });
    noiseBurst({ dur: 0.5, gain: 0.025, freq: 6400, delay: 0.2 });
  },
  lose() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.55, gain: 0.11, delay: i * 0.2 }));
  },
  page() { noiseBurst({ dur: 0.16, gain: 0.045, freq: 900 }); },
};

// Slow breathing pad in D major — quiet enough to think over.
export function startAmbient() {
  if (!ctx || ambientNodes) return;
  const g = ctx.createGain(); g.gain.value = 0;
  g.gain.linearRampToValueAtTime(0.028, ctx.currentTime + 2.5);
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 720;
  g.connect(filter); filter.connect(master);
  const oscs = [146.83, 220, 293.66, 369.99].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i % 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    o.detune.value = (i - 1.5) * 4;
    const og = ctx.createGain(); og.gain.value = 0.25;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + i * 0.017;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.11;
    lfo.connect(lfoG); lfoG.connect(og.gain);
    o.connect(og); og.connect(g);
    o.start(); lfo.start();
    return [o, lfo];
  });
  ambientNodes = { g, oscs };
}

export function stopAmbient() {
  if (!ctx || !ambientNodes) return;
  const { g, oscs } = ambientNodes;
  g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
  setTimeout(() => oscs.flat().forEach((o) => { try { o.stop(); } catch { /* already stopped */ } }), 1000);
  ambientNodes = null;
}
