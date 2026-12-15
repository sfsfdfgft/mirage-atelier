// Mirage Atelier — make.fun entry packager.
// Copies the static game and its screenshots into the output directory
// (deterministically, sorted) and writes the dossier manifest.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTreeSorted(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  const entries = readdirSync(src).sort();
  for (const entry of entries) {
    const from = join(src, entry);
    const to = join(dest, entry);
    if (statSync(from).isDirectory()) copyTreeSorted(from, to);
    else cpSync(from, to);
  }
}

for (const required of ['game', 'screenshots']) {
  if (!existsSync(join(repoDir, required))) {
    throw new Error(`mirage-atelier: missing ${required}/ in repo — cannot package`);
  }
}

// Clean slate so the dossier is byte-identical between runs.
if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

copyTreeSorted(join(repoDir, 'game'), join(outDir, 'game'));
copyTreeSorted(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`mirage-atelier: packaged game + screenshots -> ${outDir}`);
console.log(`dossier.json: ${Buffer.byteLength(dossier)} bytes`);
