// capture-screenshots.mjs — Playwright capture of the 4 submit screenshots.
// Serves game/ statically, loads each ?shot= state, waits for window.__shotReady,
// screenshots 1280x720 JPEG. Real renders of the game's own code, never edited.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

// Playwright-core (no browser download) + the cached Chromium build.
const CHROME = path.join(os.homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = path.join(ROOT, 'game');
const OUT_DIR = path.join(ROOT, 'screenshots');

const SHOTS = [
  { shot: 'title', file: '1-title.jpg' },
  { shot: 'farm', file: '2-play-farmyard.jpg' },
  { shot: 'kitchen', file: '3-play-kitchen.jpg' },
  { shot: 'escaped', file: '4-end-escaped.jpg' },
];

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = path.join(GAME_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!file.startsWith(GAME_DIR) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await serve();
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    for (const { shot, file } of SHOTS) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      const errors = [];
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
      page.on('pageerror', (err) => errors.push(String(err)));
      await page.goto(`http://127.0.0.1:${port}/index.html?shot=${shot}&seed=7`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
      await page.waitForTimeout(150);
      const out = path.join(OUT_DIR, file);
      await page.screenshot({ path: out, type: 'jpeg', quality: 85 });
      let size = fs.statSync(out).size;
      let quality = 85;
      while (size > 256 * 1024 && quality > 55) {
        quality -= 10;
        await page.screenshot({ path: out, type: 'jpeg', quality });
        size = fs.statSync(out).size;
      }
      console.log(`${file}: ${(size / 1024).toFixed(1)} KiB (quality ${quality}) errors=${errors.length}`);
      if (errors.length > 0) {
        console.log(`  console errors in ${shot}:`, errors.join(' | '));
        process.exitCode = 1;
      }
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
