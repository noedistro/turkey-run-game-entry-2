// main.ts — entrypoint: hands the game in.
// Copies game/ and screenshots/ from beside this file into the output directory,
// then writes /output/dossier.json with buildDossier from the kit's library.
// Node 22 standard library only; no install, no network.
//
// The grader mounts the output directory as a volume, so this program NEVER
// removes the output directory itself — it only clears the directory's
// CONTENTS, then copies fresh files in. Removing the directory would fail
// with EBUSY ("Device or resource busy") on the grader's mount.
//
// The output is deterministic: no timestamps, no randomness, no
// dictionary-order dependence — two runs into two directories write
// byte-identical files, which the gate checks before any submit.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function clearContents(dir) {
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

mkdirSync(outDir, { recursive: true });
clearContents(outDir);
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
