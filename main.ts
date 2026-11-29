// main.ts — Forge Clash entry program (Node 22, standard library only).
//
// It hands the game in: it copies game/ and screenshots/ from this repository
// into MAKEFUN_OUTPUT_DIR (default /output) and writes dossier.json with
// buildDossier from vendor/makefun-game.ts. It clears the output directory's
// CONTENTS only — never the directory itself, which the grader runs as
// uid 65534 and cannot recreate. It is deterministic: the same repository
// always writes the same bytes.
//
// Revision edit: after writing dossier.json it reads the file back and
// verifies the written bytes match buildDossier's bytes exactly, by length
// and by content, before reporting success.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearOutputContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('main.ts: game/ is missing from the repository');
  if (!existsSync(join(gameDir, 'index.html'))) throw new Error('main.ts: game/index.html is missing');
  if (!existsSync(shotsDir)) throw new Error('main.ts: screenshots/ is missing from the repository');

  clearOutputContents(outDir);
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);

  // Revision edit — verify what was written: read dossier.json back and
  // compare it byte for byte with what buildDossier just produced.
  const written = readFileSync(dossierPath);
  if (written.length !== dossier.length) {
    throw new Error(
      `main.ts: dossier.json verify failed: wrote ${written.length} bytes, buildDossier produced ${dossier.length}`,
    );
  }
  for (let i = 0; i < dossier.length; i++) {
    if (written[i] !== dossier[i]) {
      throw new Error(`main.ts: dossier.json verify failed: byte ${i} differs from buildDossier output`);
    }
  }
  console.log(`main.ts: wrote ${outDir} (game/, screenshots/, dossier.json ${dossier.length} bytes, verified)`);
}

main();
