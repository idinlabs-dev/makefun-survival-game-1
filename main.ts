// LUMENBARK — the hand-in program (Node 22, standard library only).
//
// It takes the game as it stands in this repository — the plain static
// files under game/ and the four screenshots under screenshots/ — copies
// them into the grader's /output and writes /output/dossier.json, the
// summary the judge reads, using the kit's own library. Nothing here is
// generated or fetched: the dossier is built from exactly the files
// that were committed, so the gate can rebuild it byte for byte.
//
// Run it locally the same way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and serve the game while developing with: node serve.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is the folder this file sits in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The output folder is a bind-mount in the grader: never remove the
// folder itself, only ever make sure it exists, then fill it.
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), {
    recursive: true,
  });
}

// The caps are the scorer's own: four screenshots at most, each under
// 256 KiB; game/ under 993 files and 48 MiB; no path over 1,000 bytes;
// the dossier text capped at 160 KiB.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
