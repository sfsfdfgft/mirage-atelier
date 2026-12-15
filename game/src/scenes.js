// The eight rooms. Each builder composes a painting from element records
// with a seeded RNG; the difference engine then picks well-spread elements
// and mutates a clone to make the twin. Everything is deterministic: the
// same room always hides the same secrets in the same places.

import { makeRng, clamp } from './rng.js';
import { W, H } from './art.js';

// Per-kind metadata: display name, click-centre offset (×s from anchor y),
// click radius (×s), and which mutations read clearly for that kind.
export const META = {
  sun:          { name: 'sun', cy: 0, r: 40, muts: ['resize', 'remove', 'move'] },
  moon:         { name: 'moon', cy: 0, r: 36, muts: ['flip', 'resize', 'remove', 'move'] },
  cloud:        { name: 'cloud', cy: 0, r: 52, muts: ['remove', 'move', 'resize'] },
  rainCloud:    { name: 'storm cloud', cy: 6, r: 58, muts: ['remove', 'move', 'resize'] },
  birds:        { name: 'flock of birds', cy: 0, r: 50, muts: ['remove', 'move'] },
  star:         { name: 'bright star', cy: 0, r: 30, muts: ['remove', 'resize'] },
  starfield:    { name: 'stars', cy: 0, r: 10, muts: [] },
  pine:         { name: 'pine tree', cy: -60, r: 50, muts: ['recolor', 'remove', 'resize', 'move'] },
  roundTree:    { name: 'round tree', cy: -70, r: 56, muts: ['recolor', 'flip', 'remove', 'resize', 'move'] },
  cactus:       { name: 'cactus', cy: -48, r: 44, muts: ['flip', 'recolor', 'remove', 'resize'] },
  rock:         { name: 'rock', cy: -16, r: 42, muts: ['remove', 'resize', 'move', 'recolor'] },
  flowers:      { name: 'flower bed', cy: -10, r: 46, muts: ['recolor', 'remove', 'move'] },
  pot:          { name: 'potted plant', cy: -32, r: 36, muts: ['recolor', 'remove', 'resize', 'move'] },
  house:        { name: 'house', cy: -54, r: 56, muts: ['recolor', 'lit', 'flip', 'remove', 'resize', 'move'] },
  lighthouse:   { name: 'lighthouse', cy: -112, r: 64, muts: ['recolor', 'lit', 'remove', 'resize'] },
  boat:         { name: 'sailing boat', cy: -40, r: 56, muts: ['recolor', 'flip', 'lit', 'remove', 'move', 'resize'] },
  stall:        { name: 'market stall', cy: -54, r: 60, muts: ['stripes', 'recolor', 'lit', 'remove', 'move', 'resize'] },
  tent:         { name: 'tent', cy: -46, r: 62, muts: ['recolor', 'flip', 'lit', 'remove', 'resize'] },
  lamp:         { name: 'street lamp', cy: -62, r: 38, muts: ['lit', 'remove', 'resize', 'move'] },
  crate:        { name: 'crate', cy: -26, r: 38, muts: ['recolor', 'remove', 'move', 'resize'] },
  barrel:       { name: 'barrel', cy: -26, r: 32, muts: ['recolor', 'remove', 'move', 'resize'] },
  fence:        { name: 'fence', cy: -20, r: 56, muts: ['recolor', 'remove', 'move'] },
  flagpole:     { name: 'flag', cy: -112, r: 44, muts: ['recolor', 'flip', 'remove'] },
  banner:       { name: 'pennant banner', cy: 18, r: 78, muts: ['remove', 'recolor'] },
  lanternString:{ name: 'lantern string', cy: 24, r: 84, muts: ['lit', 'remove', 'recolor'] },
  lantern:      { name: 'paper lantern', cy: 0, r: 38, muts: ['lit', 'recolor', 'remove', 'resize'] },
  fountain:     { name: 'fountain', cy: -50, r: 60, muts: ['recolor', 'remove', 'resize', 'move'] },
  bookshelf:    { name: 'bookshelf', cy: -100, r: 66, muts: ['recolor', 'remove', 'resize', 'move'] },
  globe:        { name: 'globe', cy: -66, r: 46, muts: ['flip', 'recolor', 'remove', 'resize'] },
  ladder:       { name: 'library ladder', cy: -90, r: 48, muts: ['flip', 'recolor', 'remove', 'move'] },
  armchair:     { name: 'armchair', cy: -48, r: 48, muts: ['recolor', 'remove', 'move', 'resize'] },
  tableLamp:    { name: 'reading lamp', cy: -58, r: 48, muts: ['lit', 'recolor', 'remove', 'move'] },
  observatory:  { name: 'observatory', cy: -84, r: 88, muts: ['recolor', 'flip', 'lit', 'resize'] },
  telescope:    { name: 'telescope', cy: -54, r: 52, muts: ['flip', 'recolor', 'remove', 'move'] },
  windmill:     { name: 'windmill', cy: -100, r: 66, muts: ['recolor', 'lit', 'remove', 'resize'] },
  signpost:     { name: 'signpost', cy: -68, r: 44, muts: ['flip', 'recolor', 'remove', 'move'] },
  umbrella:     { name: 'parasol', cy: -92, r: 56, muts: ['stripes', 'recolor', 'remove', 'resize'] },
  cat:          { name: 'cat', cy: -34, r: 40, muts: ['flip', 'recolor', 'remove', 'move', 'resize'] },
  mushrooms:    { name: 'mushrooms', cy: -18, r: 40, muts: ['recolor', 'remove', 'move', 'resize'] },
  butterfly:    { name: 'butterfly', cy: 0, r: 34, muts: ['recolor', 'remove', 'move'] },
  snowman:      { name: 'snowman', cy: -64, r: 48, muts: ['flip', 'recolor', 'remove', 'resize'] },
  sled:         { name: 'sled', cy: -30, r: 48, muts: ['flip', 'recolor', 'remove', 'move'] },
  wave:         { name: 'breaking wave', cy: -24, r: 58, muts: ['flip', 'remove', 'resize', 'move'] },
  archWindow:   { name: 'arched window', cy: -60, r: 52, muts: ['lit', 'recolor', 'remove'] },
};

const CONTRAST = ['#d64541', '#1f8a80', '#f2b04e', '#8a5a9e', '#4a6fa5',
                  '#e86a9a', '#5d9e46', '#f4ead2', '#4a4038', '#e8862e'];

function builder(rng) {
  const els = [];
  let uid = 0;
  const add = (kind, x, y, s, c1, c2, c3, o = {}) => {
    const el = {
      uid: uid++,
      kind, x, y, s, c1, c2, c3,
      flip: !!o.flip, lit: !!o.lit,
      seed: rng.int(1, 0x7fffffff),
      layer: o.layer ?? 2,
      p: o.p || {},
      diffable: o.diffable !== false && (META[kind]?.muts.length ?? 0) > 0,
      name: o.name || META[kind]?.name || kind,
    };
    els.push(el);
    return el;
  };
  return { els, add, rng };
}

/* ---------------- room builders ---------------- */

function buildHarbour(rng) {
  const { els, add } = builder(rng);
  add('sun', 452, 128, 1.25, '#ffb45e', '#f07f3c', null, { layer: 0 });
  add('cloud', 120, 74, 1.05, '#fff1dc', '#f2b8a0', null, { layer: 0 });
  add('cloud', 316, 52, 0.8, '#ffe8d2', '#eaa88e', null, { layer: 0 });
  add('cloud', 512, 210, 0.66, '#ffdcc4', '#e29a82', null, { layer: 0 });
  add('birds', 196, 132, 1, '#4a3a44', null, null, { layer: 0, p: { n: 6 } });
  add('birds', 392, 88, 0.8, '#5a4450', null, null, { layer: 0, p: { n: 4 } });
  add('lighthouse', 66, 434, 0.62, '#d64541', '#f4ead2', '#2c3242', { layer: 1, lit: false, p: { bands: 5 } });
  add('house', 176, 434, 1.02, '#b8503c', '#f2dfc0', '#2e6f73', { layer: 1, lit: true });
  add('house', 292, 434, 1.14, '#7d4a6e', '#e8d3ae', '#a63d40', { layer: 1, lit: false, flip: true });
  add('house', 416, 434, 0.98, '#2e6f73', '#f4e7cf', '#b8642e', { layer: 1, lit: true });
  add('house', 514, 434, 0.86, '#c98a3d', '#efe0c2', '#4a5f86', { layer: 1, lit: false });
  add('flagpole', 238, 436, 0.92, '#d64541', '#f4ead2', '#f2b04e', { layer: 2 });
  add('lamp', 122, 440, 0.92, '#9db8c8', null, null, { layer: 3, lit: true });
  add('lamp', 356, 440, 0.92, '#9db8c8', null, null, { layer: 3, lit: false });
  add('crate', 214, 442, 0.95, '#a97c4c', '#8a6238', '#d64541', { layer: 3, p: { stack: true } });
  add('barrel', 466, 444, 0.95, '#8a6238', '#4a4038', null, { layer: 3 });
  add('barrel', 498, 446, 0.82, '#7a5636', '#4a4038', null, { layer: 3 });
  add('pot', 320, 444, 0.9, '#b85c38', '#3d7a4e', '#e86a7a', { layer: 3, p: { bloom: true } });
  add('cat', 148, 446, 0.85, '#3a3230', '#f4ead2', null, { layer: 3 });
  add('boat', 150, 496, 1.06, '#a63d40', '#f2b04e', '#f7efdb', { layer: 3, lit: true });
  add('boat', 368, 484, 0.88, '#2e6f73', '#e86a7a', '#f2b04e', { layer: 3, flip: true });
  add('boat', 500, 514, 0.72, '#4a5f86', '#f4ead2', '#e86a7a', { layer: 3 });
  add('rock', 52, 470, 0.9, '#6e6258', '#9a8a76', null, { layer: 3 });
  add('flowers', 268, 448, 0.8, '#e86a7a', '#f2b04e', '#b388d9', { layer: 3 });
  return els;
}

function buildAlpine(rng) {
  const { els, add } = builder(rng);
  add('sun', 96, 92, 1.05, '#ffd97a', '#f2a83d', null, { layer: 0 });
  add('cloud', 300, 66, 0.95, '#ffffff', '#c8d8ea', null, { layer: 0 });
  add('cloud', 486, 116, 0.78, '#f4f8fc', '#b9cde4', null, { layer: 0 });
  add('birds', 408, 150, 0.85, '#3c4a5e', null, null, { layer: 0, p: { n: 5 } });
  for (const [x, y, s] of [[44, 428, 1.06], [104, 414, 0.86], [486, 420, 1.0], [538, 438, 1.18], [430, 406, 0.74]]) {
    add('pine', x, y, s, '#2c5a44', '#7fae8c', null, { layer: 1, p: { snow: true } });
  }
  add('house', 262, 458, 1.3, '#8a4a34', '#e8d9bc', '#5d7a3a',
      { layer: 2, lit: true, p: { timber: true, snow: true }, name: 'cabin' });
  add('pine', 128, 472, 1.22, '#26503c', '#7fae8c', null, { layer: 3, p: { snow: true } });
  add('pine', 404, 478, 1.12, '#2c5a44', '#8fbc9c', null, { layer: 3, p: { snow: true } });
  add('snowman', 356, 492, 1.0, '#d64541', '#333a45', null, { layer: 3 });
  add('sled', 168, 506, 1.0, '#a63d40', '#7a5636', '#f2b04e', { layer: 3 });
  add('fence', 84, 492, 0.95, '#8a6a48', null, null, { layer: 3, p: { snow: true } });
  add('fence', 492, 500, 0.9, '#7d6040', null, null, { layer: 3, p: { snow: true } });
  add('lamp', 318, 470, 0.95, '#c8d8ea', null, null, { layer: 3, lit: true });
  add('crate', 196, 470, 0.9, '#a97c4c', '#8a6238', '#2e6f73', { layer: 3, p: { stack: true } });
  add('barrel', 332, 466, 0.88, '#8a6238', '#4a4038', null, { layer: 3 });
  add('signpost', 452, 470, 0.92, '#b8503c', '#2e6f73', null, { layer: 3 });
  add('cat', 238, 512, 0.85, '#e8862e', '#f4ead2', null, { layer: 3, flip: true });
  add('flagpole', 372, 452, 0.85, '#3a6fd8', '#f4ead2', '#d64541', { layer: 2 });
  return els;
}

function buildBazaar(rng) {
  const { els, add } = builder(rng);
  add('sun', 486, 96, 1.35, '#ffc65e', '#f07f3c', null, { layer: 0 });
  add('cloud', 140, 70, 0.85, '#fff3dc', '#f2c49a', null, { layer: 0 });
  add('birds', 300, 118, 0.9, '#6e4a34', null, null, { layer: 0, p: { n: 5 } });
  add('cloud', 356, 164, 0.68, '#fff0d8', '#eebd92', null, { layer: 0 });
  add('birds', 118, 196, 0.72, '#7d563c', null, null, { layer: 0, p: { n: 4 } });
  add('cloud', 84, 262, 0.55, '#ffe8cc', '#e8b088', null, { layer: 0 });
  add('tent', 118, 438, 1.06, '#e8d3ae', '#b8503c', '#d64541', { layer: 1, lit: false });
  add('tent', 452, 432, 0.94, '#dfc49c', '#2e6f73', '#f2b04e', { layer: 1, flip: true, lit: true });
  add('stall', 284, 446, 1.08, '#d64541', '#f4ead2', '#e8862e', { layer: 2, p: { goods: 0, stripes: 6 } });
  add('stall', 96, 498, 0.96, '#2e6f73', '#f2e3c2', '#a63d40', { layer: 3, p: { goods: 1, stripes: 6 } });
  add('stall', 478, 500, 0.98, '#7d4a6e', '#f4ead2', '#3fa7a0', { layer: 3, p: { goods: 2, stripes: 8 } });
  add('banner', 284, 244, 1.05, '#d64541', '#f2b04e', '#2e6f73', { layer: 2, p: { n: 9 } });
  add('cactus', 196, 472, 1.0, '#3d7a4e', '#8fbc9c', '#e86a9a', { layer: 3 });
  add('cactus', 386, 462, 0.82, '#35704a', '#8fbc9c', '#f2b04e', { layer: 2, flip: true });
  add('cactus', 540, 516, 1.12, '#3d7a4e', '#9cc8a8', '#e86a7a', { layer: 3 });
  add('pot', 210, 508, 1.0, '#b85c38', '#3d7a4e', '#f2b04e', { layer: 3, p: { bloom: true } });
  add('pot', 366, 514, 0.9, '#a64e30', '#35704a', '#e86a9a', { layer: 3, p: { bloom: true } });
  add('crate', 288, 518, 0.92, '#a97c4c', '#8a6238', '#7d4a6e', { layer: 3, p: { stack: true } });
  add('barrel', 170, 452, 0.9, '#8a6238', '#4a4038', null, { layer: 2 });
  add('umbrella', 392, 506, 0.92, '#e8862e', '#f4ead2', null, { layer: 3, p: { stripes: 8 } });
  add('cat', 250, 470, 0.88, '#c98a5a', '#f4ead2', null, { layer: 3 });
  add('signpost', 44, 486, 0.9, '#2e6f73', '#b8503c', null, { layer: 3 });
  add('rock', 330, 452, 0.8, '#b08a62', '#d8b98c', null, { layer: 2 });
  add('lantern', 284, 330, 0.95, '#f2b04e', null, null, { layer: 2, lit: true });
  return els;
}

function buildGlasshouse(rng) {
  const { els, add } = builder(rng);
  add('butterfly', 150, 150, 1.0, '#e86a9a', '#b388d9', '#ffe08a', { layer: 1 });
  add('butterfly', 430, 118, 0.85, '#5aa7d8', '#3fa7a0', '#ffffff', { layer: 1 });
  add('roundTree', 96, 448, 1.12, '#3d7a4e', '#7fae6c', '#e86a7a', { layer: 2, p: { fruit: true } });
  add('roundTree', 478, 444, 1.04, '#35704a', '#8fbc7c', '#f2b04e', { layer: 2, flip: true, p: { fruit: true } });
  add('roundTree', 286, 420, 0.8, '#46855a', '#9cc88c', '#e86a9a', { layer: 1 });
  add('fountain', 286, 502, 1.12, '#b8c4c2', '#7d9a98', null, { layer: 3 });
  add('pine', 188, 438, 0.82, '#2c5a44', '#7fae8c', null, { layer: 2 });
  add('pine', 388, 434, 0.76, '#26503c', '#8fbc9c', null, { layer: 2 });
  add('pot', 168, 498, 1.05, '#b85c38', '#3d7a4e', '#e86a7a', { layer: 3, p: { bloom: true } });
  add('pot', 404, 500, 1.0, '#a64e30', '#46855a', '#f2b04e', { layer: 3, p: { bloom: true } });
  add('pot', 64, 514, 0.9, '#c06840', '#35704a', '#b388d9', { layer: 3 });
  add('pot', 514, 516, 0.92, '#b85c38', '#3d7a4e', '#e86a9a', { layer: 3, p: { bloom: true } });
  add('flowers', 222, 452, 0.95, '#e86a7a', '#f2b04e', '#b388d9', { layer: 2 });
  add('flowers', 356, 454, 0.9, '#e86a9a', '#ffffff', '#f28c4e', { layer: 2 });
  add('flowers', 120, 530, 0.85, '#f2b04e', '#e86a7a', '#ffffff', { layer: 3 });
  add('mushrooms', 452, 524, 0.95, '#d64541', null, null, { layer: 3 });
  add('lamp', 216, 486, 0.9, '#cfe4d8', null, null, { layer: 3, lit: true });
  add('lamp', 362, 488, 0.9, '#cfe4d8', null, null, { layer: 3, lit: false });
  add('cat', 318, 534, 0.82, '#8a7a72', '#f4ead2', null, { layer: 3 });
  add('banner', 286, 196, 0.95, '#3fa7a0', '#f2b04e', '#e86a9a', { layer: 1, p: { n: 8 } });
  add('signpost', 44, 472, 0.85, '#3d7a4e', '#b85c38', null, { layer: 3 });
  add('crate', 500, 472, 0.85, '#a97c4c', '#8a6238', '#3d7a4e', { layer: 3 });
  return els;
}

function buildNightMarket(rng) {
  const { els, add } = builder(rng);
  add('starfield', 285, 250, 1, null, null, null, { layer: 0, diffable: false, p: { n: 80 } });
  add('moon', 492, 84, 1.05, '#1d2440', null, null, { layer: 0 });
  add('star', 96, 74, 1.0, '#ffe9a8', null, null, { layer: 0 });
  add('cloud', 210, 66, 0.8, '#39466e', '#232c4a', null, { layer: 0 });
  add('lanternString', 150, 150, 1.02, '#e86a4e', '#f2b04e', '#e86a9a', { layer: 1, lit: true, p: { n: 7 } });
  add('lanternString', 424, 138, 1.02, '#3fa7a0', '#f2b04e', '#d64541', { layer: 1, lit: true, p: { n: 7 } });
  add('stall', 110, 452, 1.06, '#a63d40', '#f2e3c2', '#e8862e', { layer: 2, lit: true, p: { goods: 0, stripes: 6 } });
  add('stall', 292, 440, 1.12, '#2e6f73', '#f4ead2', '#e86a9a', { layer: 2, lit: true, p: { goods: 1, stripes: 8 } });
  add('stall', 472, 454, 1.04, '#7d4a6e', '#f2e3c2', '#3fa7a0', { layer: 2, lit: false, p: { goods: 2, stripes: 6 } });
  add('lamp', 204, 486, 0.95, '#9db8c8', null, null, { layer: 3, lit: true });
  add('lamp', 388, 488, 0.95, '#9db8c8', null, null, { layer: 3, lit: true });
  add('crate', 52, 510, 0.95, '#a97c4c', '#8a6238', '#d64541', { layer: 3, p: { stack: true } });
  add('crate', 520, 512, 0.9, '#9a7044', '#7d5830', '#3fa7a0', { layer: 3 });
  add('barrel', 246, 500, 0.92, '#8a6238', '#3a3230', null, { layer: 3 });
  add('barrel', 338, 504, 0.85, '#7a5636', '#3a3230', null, { layer: 3 });
  add('pot', 160, 518, 0.95, '#b85c38', '#3d7a4e', '#f2b04e', { layer: 3, p: { bloom: true } });
  add('pot', 436, 520, 0.9, '#a64e30', '#35704a', '#e86a9a', { layer: 3 });
  add('cat', 292, 528, 0.88, '#2c2c34', '#f4ead2', null, { layer: 3, flip: true });
  add('banner', 286, 252, 1.0, '#d64541', '#f2b04e', '#3fa7a0', { layer: 1, p: { n: 9 } });
  add('lantern', 66, 300, 0.95, '#e86a4e', null, null, { layer: 2, lit: true });
  add('lantern', 510, 292, 0.9, '#f2b04e', null, null, { layer: 2, lit: true });
  add('flagpole', 292, 404, 0.8, '#d64541', '#f4ead2', '#f2b04e', { layer: 1 });
  return els;
}

function buildStorm(rng) {
  const { els, add } = builder(rng);
  add('moon', 92, 78, 0.95, '#33404f', null, null, { layer: 0 });
  add('rainCloud', 210, 92, 1.12, '#4a5866', null, null, { layer: 0 });
  add('rainCloud', 446, 70, 1.0, '#42505e', null, null, { layer: 0 });
  add('rainCloud', 348, 150, 0.82, '#55636f', null, null, { layer: 0 });
  add('birds', 128, 196, 0.9, '#232c36', null, null, { layer: 0, p: { n: 4 } });
  add('lighthouse', 168, 462, 1.14, '#d64541', '#eef0ea', '#2c3242', { layer: 2, lit: true, p: { bands: 5 } });
  add('rock', 104, 476, 1.15, '#4c565e', '#7d8a92', null, { layer: 3 });
  add('rock', 238, 484, 0.95, '#454f58', '#74828c', null, { layer: 3 });
  add('house', 330, 448, 0.9, '#54687e', '#c8ccd2', '#a63d40', { layer: 1, lit: true, name: "keeper's cottage" });
  add('boat', 452, 492, 0.98, '#7d3a34', '#f2b04e', '#dfe6ea', { layer: 3, lit: true, flip: true });
  add('wave', 120, 522, 1.05, '#2e5a6e', null, null, { layer: 3 });
  add('wave', 330, 530, 0.92, '#356276', null, null, { layer: 3, flip: true });
  add('wave', 508, 534, 0.85, '#2a5264', null, null, { layer: 3 });
  add('lamp', 268, 472, 0.9, '#9db8c8', null, null, { layer: 3, lit: true });
  add('crate', 292, 484, 0.88, '#8a6a48', '#6e5234', '#d64541', { layer: 3 });
  add('barrel', 398, 474, 0.9, '#7a5a3a', '#333a40', null, { layer: 3 });
  add('signpost', 56, 500, 0.9, '#54687e', '#a63d40', null, { layer: 3 });
  add('cat', 214, 500, 0.82, '#3a3230', '#dfe6ea', null, { layer: 3 });
  add('flagpole', 392, 440, 0.85, '#d64541', '#eef0ea', '#2c3242', { layer: 2 });
  return els;
}

function buildLibrary(rng) {
  const { els, add } = builder(rng);
  add('bookshelf', 66, 452, 1.06, '#6e4a2c', null, null, { layer: 1 });
  add('bookshelf', 506, 452, 1.06, '#654326', null, null, { layer: 1 });
  add('bookshelf', 152, 446, 0.88, '#75502f', null, null, { layer: 1 });
  add('lantern', 286, 128, 1.05, '#f2b04e', null, null, { layer: 2, lit: true });
  add('ladder', 448, 468, 1.02, '#8a6238', null, null, { layer: 2 });
  add('globe', 398, 484, 1.02, '#3a6f9e', '#c9b078', null, { layer: 3 });
  add('armchair', 222, 498, 1.08, '#7d3a40', '#a65a5e', null, { layer: 3, p: { book: true } });
  add('armchair', 96, 514, 0.88, '#2e5a5e', '#4a7d80', null, { layer: 3, flip: true });
  add('tableLamp', 322, 492, 1.0, '#e8c97a', null, null, { layer: 3, lit: true });
  add('cat', 282, 528, 0.9, '#4a3a34', '#f4ead2', null, { layer: 3 });
  add('pot', 478, 514, 0.95, '#a64e30', '#3d7a4e', '#e86a7a', { layer: 3, p: { bloom: true } });
  add('crate', 356, 524, 0.85, '#8a6238', '#6e4a2c', '#a63d40', { layer: 3, p: { stack: true }, name: 'crate of books' });
  add('archWindow', 286, 432, 0.8, '#8fb0d8', '#5d7fae', null, { layer: 1, lit: false });
  add('mushrooms', 160, 532, 0.8, '#b85c38', null, null, { layer: 3 });
  add('flowers', 438, 534, 0.75, '#e86a7a', '#f2b04e', '#ffffff', { layer: 3 });
  return els;
}

function buildObservatory(rng) {
  const { els, add } = builder(rng);
  add('starfield', 285, 300, 1, null, null, null, { layer: 0, diffable: false, p: { n: 110 } });
  add('moon', 84, 86, 1.1, '#141c36', null, null, { layer: 0 });
  add('star', 470, 70, 1.15, '#ffe9a8', null, null, { layer: 0 });
  add('star', 356, 128, 0.8, '#fff3c4', null, null, { layer: 0 });
  add('cloud', 220, 72, 0.78, '#2c3a5e', '#1c2745', null, { layer: 0 });
  add('observatory', 252, 458, 1.08, '#7d8aa8', '#c8c2b2', '#5d3a34', { layer: 2, lit: true });
  add('pine', 66, 452, 1.14, '#1e4034', '#4a7d5e', null, { layer: 2 });
  add('pine', 122, 434, 0.9, '#26503c', '#5d8f6e', null, { layer: 1 });
  add('pine', 508, 448, 1.08, '#1e4034', '#4a7d5e', null, { layer: 2 });
  add('pine', 458, 428, 0.84, '#26503c', '#5d8f6e', null, { layer: 1 });
  add('telescope', 430, 506, 1.05, '#c9a45c', null, null, { layer: 3 });
  add('roundTree', 96, 508, 0.92, '#2c5a44', '#5d9e6c', '#e86a7a', { layer: 3 });
  add('fence', 150, 492, 0.9, '#6e5638', null, null, { layer: 3 });
  add('fence', 452, 478, 0.85, '#65502f', null, null, { layer: 2 });
  add('lamp', 348, 490, 0.95, '#c8d8ea', null, null, { layer: 3, lit: true });
  add('lamp', 176, 502, 0.9, '#c8d8ea', null, null, { layer: 3, lit: false });
  add('signpost', 286, 516, 0.9, '#7d4a6e', '#2e6f73', null, { layer: 3 });
  add('cat', 330, 530, 0.85, '#2c2c34', '#f4ead2', null, { layer: 3 });
  add('crate', 216, 518, 0.88, '#8a6a48', '#6e5234', '#c9a45c', { layer: 3 });
  add('mushrooms', 512, 524, 0.9, '#b85c38', null, null, { layer: 3 });
  add('flowers', 70, 534, 0.8, '#b388d9', '#e86a9a', '#ffffff', { layer: 3 });
  add('flagpole', 140, 448, 0.82, '#3a6fd8', '#f4ead2', '#f2b04e', { layer: 2 });
  return els;
}

/* ---------------- room catalogue ---------------- */

export const ROOMS = [
  { name: 'Dawn Harbour', roman: 'I', diffs: 7, time: 170, build: buildHarbour,
    theme: { seed: 101, sky: ['#f7c98b', '#f2a56e', '#e88a72'],
             far: { kind: 'skyline', y: 434, color: '#a86a72', color2: '#96606e', win: 'rgba(255,222,160,0.75)' },
             ground: { kind: 'water', y: 434, c1: '#3d7d8c', c2: '#26586e' } },
    addPool: [
      { kind: 'birds', zone: 'sky', c1: '#4a3a44', p: { n: 4 } },
      { kind: 'cat', zone: 'ground', c1: '#e8862e', c2: '#f4ead2' },
      { kind: 'barrel', zone: 'ground', c1: '#8a6238', c2: '#4a4038' },
      { kind: 'pot', zone: 'ground', c1: '#b85c38', c2: '#3d7a4e', c3: '#e86a7a', p: { bloom: true } },
    ] },
  { name: 'Alpine Cabin', roman: 'II', diffs: 7, time: 180, build: buildAlpine,
    theme: { seed: 202, sky: ['#a8c8e8', '#cfe0f2', '#eef2f0'],
             far: { kind: 'ridge', y: 392, color: '#7d9ab8', color2: '#5d7fa0', snow: true },
             ground: { kind: 'snow', y: 392, c1: '#eef3f8', c2: '#c9d8e8' } },
    addPool: [
      { kind: 'birds', zone: 'sky', c1: '#3c4a5e', p: { n: 4 } },
      { kind: 'cat', zone: 'ground', c1: '#3a3230', c2: '#f4ead2' },
      { kind: 'crate', zone: 'ground', c1: '#a97c4c', c2: '#8a6238', c3: '#d64541' },
      { kind: 'pine', zone: 'ground', c1: '#2c5a44', c2: '#7fae8c', p: { snow: true } },
    ] },
  { name: 'Desert Bazaar', roman: 'III', diffs: 8, time: 190, build: buildBazaar,
    theme: { seed: 303, sky: ['#f7d9a0', '#f2b978', '#e89a62'],
             far: { kind: 'dunes', y: 408, color: '#e0aa6e', color2: '#d1985a' },
             ground: { kind: 'sand', y: 408, c1: '#eec088', c2: '#d8a468' } },
    addPool: [
      { kind: 'birds', zone: 'sky', c1: '#6e4a34', p: { n: 4 } },
      { kind: 'cactus', zone: 'ground', c1: '#3d7a4e', c2: '#8fbc9c', c3: '#e86a9a' },
      { kind: 'cat', zone: 'ground', c1: '#3a3230', c2: '#f4ead2' },
      { kind: 'pot', zone: 'ground', c1: '#b85c38', c2: '#3d7a4e', c3: '#f2b04e', p: { bloom: true } },
    ] },
  { name: 'Glasshouse Garden', roman: 'IV', diffs: 8, time: 200, build: buildGlasshouse,
    theme: { seed: 404, sky: ['#cfe4d8', '#e2eed8', '#eef2dc'],
             far: { kind: 'arches', y: 404, color: '#8aab96', color2: '#cfe6cf', win: '#a4c8ac' },
             ground: { kind: 'grass', y: 404, c1: '#6fa85e', c2: '#4a7d42' } },
    addPool: [
      { kind: 'butterfly', zone: 'sky', c1: '#f28c4e', c2: '#d64541', c3: '#ffe08a' },
      { kind: 'mushrooms', zone: 'ground', c1: '#d64541' },
      { kind: 'cat', zone: 'ground', c1: '#e8862e', c2: '#f4ead2' },
      { kind: 'pot', zone: 'ground', c1: '#b85c38', c2: '#3d7a4e', c3: '#e86a7a', p: { bloom: true } },
    ] },
  { name: 'Night Market', roman: 'V', diffs: 9, time: 210, build: buildNightMarket,
    theme: { seed: 505, sky: ['#141c36', '#232c4e', '#3a3560'],
             far: { kind: 'skyline', y: 404, color: '#27335a', color2: '#1f2a4a', win: 'rgba(255,205,130,0.85)' },
             ground: { kind: 'cobble', y: 404, c1: '#3c3a4e', c2: '#262436' } },
    addPool: [
      { kind: 'star', zone: 'sky', c1: '#ffe9a8' },
      { kind: 'lantern', zone: 'mid', c1: '#3fa7a0', lit: true },
      { kind: 'cat', zone: 'ground', c1: '#e8862e', c2: '#f4ead2' },
      { kind: 'barrel', zone: 'ground', c1: '#8a6238', c2: '#3a3230' },
    ] },
  { name: 'Lighthouse Storm', roman: 'VI', diffs: 9, time: 220, build: buildStorm,
    theme: { seed: 606, sky: ['#46545f', '#5d6e78', '#7d8a90'],
             far: { kind: 'cliffs', y: 448, color: '#3c4852', color2: '#323e48' },
             ground: { kind: 'water', y: 448, c1: '#2e5264', c2: '#1e3a4a' } },
    addPool: [
      { kind: 'birds', zone: 'sky', c1: '#232c36', p: { n: 4 } },
      { kind: 'wave', zone: 'ground', c1: '#356276' },
      { kind: 'barrel', zone: 'ground', c1: '#7a5a3a', c2: '#333a40' },
      { kind: 'rock', zone: 'ground', c1: '#4c565e', c2: '#7d8a92' },
    ] },
  { name: 'Old Library', roman: 'VII', diffs: 10, time: 230, build: buildLibrary,
    theme: { seed: 707, sky: ['#3a2a1c', '#33251a', '#2a1e14'],
             far: { kind: 'wall', y: 430, color: '#4a3620', color2: '#3d2c1a', win: '#7d8fb0' },
             ground: { kind: 'wood', y: 430, c1: '#6e4a2c', c2: '#4a3018' } },
    addPool: [
      { kind: 'lantern', zone: 'mid', c1: '#e86a4e', lit: true },
      { kind: 'cat', zone: 'ground', c1: '#8a7a72', c2: '#f4ead2' },
      { kind: 'pot', zone: 'ground', c1: '#b85c38', c2: '#3d7a4e', c3: '#e86a7a', p: { bloom: true } },
      { kind: 'globe', zone: 'ground', c1: '#7d4a6e', c2: '#c9b078' },
    ] },
  { name: 'Observatory Hill', roman: 'VIII', diffs: 10, time: 240, build: buildObservatory,
    theme: { seed: 808, sky: ['#0e1630', '#1a2447', '#2c3560'],
             far: { kind: 'hills', y: 392, color: '#232f4e', color2: '#1a2440' },
             ground: { kind: 'hillgrass', y: 392, c1: '#2c4a3e', c2: '#1c332a', path: true } },
    addPool: [
      { kind: 'star', zone: 'sky', c1: '#ffe9a8' },
      { kind: 'cat', zone: 'ground', c1: '#e8862e', c2: '#f4ead2' },
      { kind: 'mushrooms', zone: 'ground', c1: '#d64541' },
      { kind: 'pine', zone: 'ground', c1: '#1e4034', c2: '#4a7d5e' },
    ] },
];

/* ---------------- difference engine ---------------- */

export function centreOf(el) {
  const meta = META[el.kind];
  return { x: el.x, y: el.y + (meta ? meta.cy * el.s : 0) };
}
export function radiusOf(el) {
  const meta = META[el.kind];
  return Math.max(26, (meta ? meta.r * el.s : 34));
}

function pickContrast(rng, current) {
  const pool = CONTRAST.filter((c) => c !== current);
  return rng.pick(pool);
}

function labelFor(kind, name, extra = '') {
  const phrases = {
    recolor: `the ${name} changed colour`,
    remove: `the ${name} vanished`,
    add: `a ${name} appeared from nowhere`,
    resize: `the ${name} ${extra}`,
    move: `the ${name} wandered sideways`,
    flip: `the ${name} turned around`,
    lit: `the ${name} ${extra}`,
    stripes: `the ${name}'s stripes ${extra}`,
  };
  return phrases[kind] || `the ${name} changed`;
}

// Build one room instance: original elements, twin elements, diff records.
export function buildRoom(index) {
  const room = ROOMS[index];
  const rng = makeRng(room.theme.seed * 7919 + 13);
  const original = room.build(makeRng(room.theme.seed * 104729 + 7));
  const twin = original.map((el) => ({ ...el, p: { ...el.p } }));
  const diffs = [];
  const used = new Set();

  const candidates = original.filter((el) => {
    if (!el.diffable) return false;
    const c = centreOf(el);
    return c.x > 34 && c.x < W - 34 && c.y > 30 && c.y < H - 18;
  });

  // A shuffled preference cycle keeps mutation kinds varied room to room.
  const cycle = rng.shuffle(['recolor', 'remove', 'lit', 'flip', 'resize',
                             'move', 'stripes', 'recolor', 'remove', 'flip']);
  cycle.splice(rng.int(2, 5), 0, 'add'); // exactly one newcomer per room

  const farEnough = (x, y, minDist) =>
    diffs.every((d) => (d.x - x) ** 2 + (d.y - y) ** 2 >= minDist * minDist);

  const applyMutation = (el, kind) => {
    const twinEl = twin.find((t) => t.uid === el.uid);
    const before = centreOf(el);
    let extra = '';
    if (kind === 'remove') {
      twin.splice(twin.indexOf(twinEl), 1);
    } else if (kind === 'recolor') {
      twinEl.c1 = pickContrast(rng, el.c1);
    } else if (kind === 'resize') {
      const grow = el.s < 1.12 && before.y > 90 && rng.chance(0.55);
      twinEl.s = el.s * (grow ? 1.44 : 0.64);
      extra = grow ? 'grew' : 'shrank';
    } else if (kind === 'move') {
      twinEl.x = clamp(el.x + (el.x < W / 2 ? 50 : -50), 44, W - 44);
      twinEl.y = clamp(el.y + rng.range(-8, 8), 60, H - 14);
    } else if (kind === 'flip') {
      twinEl.flip = !el.flip;
    } else if (kind === 'lit') {
      twinEl.lit = !el.lit;
      extra = twinEl.lit ? 'lit up' : 'went dark';
    } else if (kind === 'stripes') {
      const cur = el.p.stripes ?? 6;
      twinEl.p.stripes = cur <= 6 ? cur + 4 : cur - 3;
      extra = twinEl.p.stripes > cur ? 'multiplied' : 'thinned out';
    }
    const after = kind === 'remove' ? before : centreOf(twinEl);
    diffs.push({
      id: diffs.length,
      x: (before.x + after.x) / 2,
      y: (before.y + after.y) / 2,
      r: Math.max(radiusOf(el), kind === 'move' ? radiusOf(el) + 26 : 0),
      kind, elKind: el.kind,
      label: labelFor(kind, el.name, extra),
    });
    used.add(el);
  };

  const applyAdd = (minDist, relaxCrowd = false) => {
    const spec = rng.pick(room.addPool);
    for (let attempt = 0; attempt < 60; attempt++) {
      const x = rng.range(56, W - 56);
      let y;
      if (spec.zone === 'sky') y = rng.range(56, 196);
      else if (spec.zone === 'mid') y = rng.range(210, 330);
      else y = rng.range(room.theme.ground.y + 34, H - 18);
      const probe = { kind: spec.kind, x, y, s: rng.range(0.88, 1.02) };
      const c = centreOf(probe);
      if (c.y < 34 || c.y > H - 16) continue;
      if (!farEnough(c.x, c.y, minDist)) continue;
      const crowded = original.some((el) => {
        if (['starfield', 'banner', 'lanternString'].includes(el.kind)) return false;
        const ec = centreOf(el);
        return (ec.x - c.x) ** 2 + (ec.y - c.y) ** 2 < 66 * 66;
      });
      if (crowded && !relaxCrowd) continue;
      const el = {
        kind: spec.kind, x, y, s: probe.s,
        c1: spec.c1, c2: spec.c2, c3: spec.c3,
        flip: rng.chance(0.4), lit: !!spec.lit,
        seed: rng.int(1, 0x7fffffff), layer: 3, p: { ...(spec.p || {}) },
        diffable: false, name: META[spec.kind].name,
      };
      twin.push(el);
      diffs.push({
        id: diffs.length, x: c.x, y: c.y, r: radiusOf(el),
        kind: 'add', elKind: el.kind, label: labelFor('add', el.name),
      });
      return true;
    }
    return false;
  };

  for (let slot = 0; slot < room.diffs; slot++) {
    const want = cycle[slot % cycle.length];
    let placed = false;
    for (const minDist of [98, 86, 74, 62]) {
      if (want === 'add') {
        placed = applyAdd(minDist);
        if (placed) break;
        continue;
      }
      const seenCombo = new Set(diffs.map((d) => `${d.elKind}:${d.kind}`));
      const shuffled = rng.shuffle(candidates.filter((el) => !used.has(el)))
        .sort((a, b) => (seenCombo.has(`${a.kind}:${want}`) ? 1 : 0) -
                        (seenCombo.has(`${b.kind}:${want}`) ? 1 : 0));
      const pick = shuffled.find((el) => {
        if (!META[el.kind].muts.includes(want)) return false;
        const c = centreOf(el);
        return farEnough(c.x, c.y, minDist);
      }) || shuffled.find((el) => {
        const c = centreOf(el);
        return farEnough(c.x, c.y, minDist);
      });
      if (pick) {
        const kind = META[pick.kind].muts.includes(want)
          ? want : rng.pick(META[pick.kind].muts);
        applyMutation(pick, kind);
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Last resorts so every room always hides its full count.
      const rest = rng.shuffle(candidates.filter((el) => !used.has(el)));
      const any = rest.find((el) => farEnough(centreOf(el).x, centreOf(el).y, 52));
      if (any) applyMutation(any, rng.pick(META[any.kind].muts));
      else applyAdd(44, true);
    }
  }

  return {
    index, name: room.name, roman: room.roman, theme: room.theme,
    timeLimit: room.time, original, twin, diffs,
  };
}
