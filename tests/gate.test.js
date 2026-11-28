// gate.test.js — static gate checks mirroring RULES.txt rows (PLAN §6.1).
// Pure file checks; the dossier check runs main.ts twice and compares bytes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'game');
const SHOTS = path.join(ROOT, 'screenshots');

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

function sha256(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function jpegSize(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf[0], 0xff, 'not a JPEG (SOI)');
  assert.equal(buf[1], 0xd8, 'not a JPEG (SOI)');
  let off = 2;
  while (off < buf.length - 9) {
    if (buf[off] !== 0xff) { off += 1; continue; }
    const marker = buf[off + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const h = buf.readUInt16BE(off + 5);
      const w = buf.readUInt16BE(off + 7);
      return { w, h };
    }
    const len = buf.readUInt16BE(off + 2);
    off += 2 + len;
  }
  throw new Error(`no SOF marker in ${file}`);
}

test('game_files: index.html exists, is a regular file, <= 1 MiB', () => {
  const f = path.join(GAME, 'index.html');
  assert.ok(fs.statSync(f).isFile());
  assert.ok(fs.statSync(f).size <= 1024 * 1024);
});

test('game_files: <= 993 files+dirs, <= 48 MiB total, no symlinks', () => {
  let count = 0;
  let bytes = 0;
  const scan = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      count += 1;
      const p = path.join(dir, e.name);
      assert.ok(!e.isSymbolicLink(), `symlink found: ${p}`);
      if (e.isDirectory()) scan(p);
      else bytes += fs.statSync(p).size;
    }
  };
  scan(GAME);
  assert.ok(count <= 993, `too many entries: ${count}`);
  assert.ok(bytes <= 48 * 1024 * 1024, `game/ too big: ${bytes}`);
});

test('references: index.html has no http/https/protocol-relative URL and no import map', () => {
  const html = fs.readFileSync(path.join(GAME, 'index.html'), 'utf8');
  assert.ok(!html.includes('http:'), 'index.html contains http:');
  assert.ok(!html.includes('https:'), 'index.html contains https:');
  assert.ok(!html.includes('src="//'), 'index.html contains protocol-relative src');
  assert.ok(!html.includes('href="//'), 'index.html contains protocol-relative href');
  assert.ok(!html.includes('type="importmap"'), 'import map present (none needed)');
  assert.ok(html.includes('./src/main.js'), 'main.js module load missing');
});

test('references: every relative import in game/ resolves to a file inside game/', () => {
  const files = walk(GAME).filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
  const importRe = /from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(importRe)) {
      const spec = m[1] || m[2];
      assert.ok(spec.startsWith('./') || spec.startsWith('../'), `bare/non-relative import ${spec} in ${f}`);
      const target = path.resolve(path.dirname(f), spec);
      assert.ok(target.startsWith(GAME), `import escapes game/: ${spec} in ${f}`);
      assert.ok(fs.existsSync(target), `import target missing: ${spec} in ${f}`);
    }
  }
});

test('forbidden runtime calls: no fetch/Worker/eval/Function/dynamic import/storage/cookies in game/', () => {
  const banned = ['fetch(', 'new Worker', 'eval(', 'new Function', 'import(', 'localStorage', 'sessionStorage', 'document.cookie'];
  for (const f of walk(GAME)) {
    if (!f.endsWith('.js') && !f.endsWith('.html') && !f.endsWith('.css')) continue;
    const src = fs.readFileSync(f, 'utf8');
    for (const b of banned) assert.ok(!src.includes(b), `${b} found in ${f}`);
  }
});

test('seeded RNG only: no Math.random in layout/spawn paths', () => {
  const spawnFiles = ['rooms.js', 'turkey.js', 'farmer.js', 'hazards.js', 'pickups.js', 'main.js', 'vision.js', 'utils.js']
    .map((n) => path.join(GAME, 'src', n));
  for (const f of spawnFiles) {
    assert.ok(fs.existsSync(f), `missing ${f}`);
    assert.ok(!fs.readFileSync(f, 'utf8').includes('Math.random'), `Math.random in ${f}`);
  }
});

test('main.ts is erasable TypeScript only (no enum/namespace) and never rmSyncs the output dir itself', () => {
  const src = fs.readFileSync(path.join(ROOT, 'main.ts'), 'utf8');
  assert.ok(!/\benum\s+\w+/.test(src), 'enum in main.ts');
  assert.ok(!/\bnamespace\s+\w+/.test(src), 'namespace in main.ts');
  // rmSync may only ever touch CHILDREN of the output dir (clear-contents pattern).
  assert.ok(!src.includes('rmSync(outDir'), 'main.ts rmSyncs the output dir itself');
  assert.ok(!src.includes('rmSync(join(repoRoot'), 'main.ts rmSyncs the repo dir');
  assert.ok(src.includes('clearContents'), 'main.ts must clear the output dir contents first');
});

test('source total is under the 160 KiB dossier text cap (whole game in the dossier)', () => {
  const srcFiles = walk(GAME).filter((f) => /\.(html|js|mjs|css|json)$/.test(f));
  const total = srcFiles.reduce((n, f) => n + fs.statSync(f).size, 0);
  // Hard cap from RULES.txt: 163,840 bytes. The 70 KiB PLAN target was missed
  // (actual ~96 KiB, mostly hand-drawn art code) — recorded honestly, not a
  // gate failure: at ~96 KiB the WHOLE game still fits inside the dossier.
  assert.ok(total < 160 * 1024, `source total ${total} over 160 KiB cap`);
  assert.ok(total < 110 * 1024, `source total ${total} unexpectedly large`);
});

test('screenshots: exactly 4 JPEGs, 1280x720, each <= 256 KiB, valid names', () => {
  const files = fs.readdirSync(SHOTS).filter((n) => !n.startsWith('.')).sort();
  assert.equal(files.length, 4, `expected 4 screenshots, got ${files.length}: ${files.join(', ')}`);
  for (const name of files) {
    assert.match(name, /^[A-Za-z0-9._-]{1,128}$/, `bad screenshot name ${name}`);
    assert.ok(!name.startsWith('-'), `screenshot name starts with -: ${name}`);
    const f = path.join(SHOTS, name);
    assert.ok(fs.statSync(f).size <= 256 * 1024, `${name} over 256 KiB`);
    const { w, h } = jpegSize(f);
    assert.equal(w, 1280, `${name} width ${w}`);
    assert.equal(h, 720, `${name} height ${h}`);
  }
  assert.equal(files[0], '1-title.jpg', 'cover must be 1-title.jpg');
});

test('no v2 source file is byte-identical to a v1 file (fresh-code check, hashes only)', () => {
  const v1 = path.resolve(ROOT, '..', 'turkey-run-game-01-entry');
  if (!fs.existsSync(v1)) {
    test.skip('v1 tree not present — fresh writing relied on instead');
    return;
  }
  const v1Hashes = new Set(walk(v1).filter((f) => f.endsWith('.js')).map(sha256));
  for (const f of walk(GAME).filter((x) => x.endsWith('.js'))) {
    assert.ok(!v1Hashes.has(sha256(f)), `byte-identical to a v1 file: ${f}`);
  }
});

test('main.ts determinism: two runs write byte-identical output', { timeout: 60000 }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'turkey-gate-'));
  const out1 = path.join(tmp, 'out1');
  const out2 = path.join(tmp, 'out2');
  const env = { ...process.env, MAKEFUN_OUTPUT_DIR: out1 };
  execFileSync('node', ['main.ts'], { cwd: ROOT, env });
  execFileSync('node', ['main.ts'], { cwd: ROOT, env: { ...process.env, MAKEFUN_OUTPUT_DIR: out2 } });
  const d1 = fs.readFileSync(path.join(out1, 'dossier.json'));
  const d2 = fs.readFileSync(path.join(out2, 'dossier.json'));
  assert.ok(d1.equals(d2), 'dossier.json differs between runs');
  assert.ok(d1.length <= 1.5 * 1024 * 1024, 'dossier over 1.5 MiB');
  // Second run into the SAME dir must stay identical (contents cleared, no stale files).
  execFileSync('node', ['main.ts'], { cwd: ROOT, env });
  const d1b = fs.readFileSync(path.join(out1, 'dossier.json'));
  assert.ok(d1.equals(d1b), 're-run into same dir changed dossier.json');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('vendor/makefun-game.ts matches the kit sha (dc671875…)', () => {
  const f = path.join(ROOT, 'vendor', 'makefun-game.ts');
  assert.ok(fs.existsSync(f), 'vendor/makefun-game.ts missing');
  assert.ok(sha256(f).startsWith('dc671875'), `vendor sha mismatch: ${sha256(f)}`);
});
