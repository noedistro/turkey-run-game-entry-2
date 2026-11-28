// play-test.mjs — scripted end-to-end play in headless Chromium (PLAN §6.3).
// Nobody smoke test + full loop: title -> sneak -> hide -> dash -> key -> door
// -> kitchen -> caught -> restart -> escaped. Exits non-zero on any failure.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const GAME_DIR = '/home/hatch/workspace/makefun/turkey-run-game-01-entry-2/game';
const CHROME = path.join(os.homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`);
  if (!ok) failures += 1;
}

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
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
const externalRequests = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));
page.on('request', (req) => { if (!req.url().startsWith(`http://127.0.0.1:${port}`)) externalRequests.push(req.url()); });
page.on('requestfailed', (req) => errors.push(`failed request: ${req.url()}`));

const state = () => page.evaluate(() => window.__game.state);
const g = (expr) => page.evaluate(expr);

await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 10000 });
await page.waitForTimeout(500);

// 1. Nobody smoke test: loads with no input, no errors, no external requests.
check('loads with zero console errors', errors.length === 0, errors.join(' | '));
check('zero external network requests', externalRequests.length === 0, externalRequests.join(', '));
check('starts on TITLE', (await state()) === 'TITLE');
check('canvas painted (non-blank pixels)', await page.evaluate(() => {
  const c = document.getElementById('game');
  const x = c.getContext('2d').getImageData(0, 0, 1280, 720).data;
  let distinct = new Set();
  for (let i = 0; i < x.length; i += 4013) distinct.add(x[i] + ',' + x[i + 1] + ',' + x[i + 2]);
  return distinct.size > 10;
}));

// 2. Enter starts the run; idling moves nothing (no auto-run).
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
check('Enter starts PLAYING', (await state()) === 'PLAYING');
const dist0 = await g(() => window.__game.turkey.distPx);
await page.waitForTimeout(2000);
const distIdle = await g(() => window.__game.turkey.distPx);
check('idle turkey does not move (no auto-run)', distIdle === dist0, `dist ${dist0} -> ${distIdle}`);

// 3. ArrowRight moves right.
const x0 = await g(() => window.__game.turkey.x);
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowRight');
const x1 = await g(() => window.__game.turkey.x);
check('ArrowRight moves the turkey right', x1 > x0 + 50, `x ${x0.toFixed(0)} -> ${x1.toFixed(0)}`);

// 4. Sneak is slower and silent.
await page.keyboard.down('Shift');
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(400);
const noiseSneak = await g(() => window.__game.noiseNow);
const x2 = await g(() => window.__game.turkey.x);
await page.keyboard.up('ArrowRight');
await page.keyboard.up('Shift');
check('sneaking emits no noise ring', noiseSneak === 0, `noise=${noiseSneak}`);
check('sneak is slower than walk', x2 - x1 < 110, `moved ${(x2 - x1).toFixed(0)}px in 400ms`);

// 5. Space dashes (loud).
await page.keyboard.down('ArrowRight');
await page.keyboard.press('Space');
await page.waitForTimeout(120);
const noiseDash = await g(() => window.__game.noiseNow);
await page.keyboard.up('ArrowRight');
check('dash emits the loud 260px ring', noiseDash === 260, `noise=${noiseDash}`);

// 6. Click-to-move walks to the clicked floor point.
const tx = await g(() => window.__game.turkey.x);
await page.mouse.click(700, 400);
await page.waitForTimeout(1200);
const tx2 = await g(() => window.__game.turkey.x);
check('click-to-move walks toward the click', Math.abs(tx2 - tx) > 20, `x ${tx.toFixed(0)} -> ${tx2.toFixed(0)}`);

// 7. Hide: teleport into a haystack, stay still -> hidden, farmer SEARCHes.
await page.evaluate(() => {
  const game = window.__game;
  const hide = game.layout.rooms[game.roomIndex].hides[0];
  game.turkey.x = hide.x;
  game.turkey.y = hide.y;
  game.turkey.stillTime = 1;
  game.farmer.suspicion = 1;
  game.farmer.state = 'CHASE';
});
await page.waitForTimeout(800);
check('standing still in a hide spot hides the turkey', await g(() => window.__game.turkey.hidden) === true);
await page.waitForTimeout(3500);
check('hidden turkey makes the farmer leave CHASE', (await g(() => window.__game.farmer.state)) !== 'CHASE', await g(() => window.__game.farmer.state));

// 8. Trap hit costs a life; pause/mute work.
await page.evaluate(() => {
  const game = window.__game;
  const snare = game.layout.rooms[game.roomIndex].traps.find((t) => t.type === 'snare');
  game.turkey.x = snare.x;
  game.turkey.y = snare.y;
  game.turkey.invuln = 0;
});
await page.waitForTimeout(400);
check('snare hit costs 1 life (3 -> 2)', (await g(() => window.__game.turkey.lives)) === 2);
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
check('P pauses', (await state()) === 'PAUSED');
await page.keyboard.press('KeyM');
check('M mutes', await g(() => window.__game.muted) === true);
await page.keyboard.press('KeyM');
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
check('P resumes', (await state()) === 'PLAYING');

// 9. Caught: farmer touches the turkey -> CAUGHT screen; R restarts.
await page.evaluate(() => {
  const game = window.__game;
  game.farmer.state = 'CHASE';
  game.farmer.suspicion = 1;
  game.farmer.x = game.turkey.x + 5;
  game.farmer.y = game.turkey.y;
});
await page.waitForTimeout(400);
check('farmer touch catches the turkey', (await state()) === 'CAUGHT');
await page.keyboard.press('KeyR');
await page.waitForTimeout(300);
check('R restarts from CAUGHT', (await state()) === 'PLAYING');
check('restart resets lives to 3', (await g(() => window.__game.turkey.lives)) === 3);

// 10. Keys + doors: pick up key 1, unlock the barn door -> room 2.
await page.evaluate(() => {
  const game = window.__game;
  const room = game.layout.rooms[0];
  const key = room.pickups.find((p) => p.kind === 'key');
  game.turkey.x = key.x;
  game.turkey.y = key.y;
});
await page.waitForTimeout(300);
check('key 1 picked up', await g(() => window.__game.turkey.keys.includes(0)));
await page.evaluate(() => {
  const game = window.__game;
  const door = game.layout.rooms[0].door;
  game.turkey.x = door.x + door.w / 2 - 30;
  game.turkey.y = door.y + door.h / 2;
});
await page.keyboard.press('KeyE');
await page.waitForTimeout(300);
check('E unlocks the barn door -> THE BARN', (await g(() => window.__game.roomIndex)) === 1);

// 11. Key 2 + kitchen door -> room 3; window with both keys -> ESCAPED.
await page.evaluate(() => {
  const game = window.__game;
  const room = game.layout.rooms[1];
  const key = room.pickups.find((p) => p.kind === 'key');
  game.turkey.x = key.x;
  game.turkey.y = key.y;
});
await page.waitForTimeout(300);
check('key 2 picked up', await g(() => window.__game.turkey.keys.includes(1)));
await page.evaluate(() => {
  const game = window.__game;
  const door = game.layout.rooms[1].door;
  game.turkey.x = door.x + door.w / 2 - 30;
  game.turkey.y = door.y + door.h / 2;
});
await page.keyboard.press('KeyE');
await page.waitForTimeout(300);
check('E unlocks the kitchen door -> THE KITCHEN', (await g(() => window.__game.roomIndex)) === 2);
await page.evaluate(() => {
  const game = window.__game;
  const win = game.layout.rooms[2].window;
  game.turkey.x = win.x + win.w / 2;
  game.turkey.y = win.y + win.h / 2;
});
await page.waitForTimeout(400);
check('kitchen window with both keys escapes', (await state()) === 'ESCAPED');

// 12. End screen: RESTART button clickable; QUIT TO TITLE works.
await page.mouse.click(640, 552);
await page.waitForTimeout(300);
check('RESTART button restarts from ESCAPED', (await state()) === 'PLAYING');
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
await page.mouse.click(640, 546);
await page.waitForTimeout(300);
check('QUIT TO TITLE from pause works', (await state()) === 'TITLE');

// 13. HOW TO SNEAK opens and closes.
await page.mouse.click(640, 594);
await page.waitForTimeout(300);
check('HOW TO SNEAK opens', (await state()) === 'HOWTO');
await page.mouse.click(640, 628);
await page.waitForTimeout(300);
check('BACK returns to TITLE', (await state()) === 'TITLE');

check('still zero console errors at the end', errors.length === 0, errors.join(' | '));

await browser.close();
server.close();
console.log(failures === 0 ? 'PLAY-TEST ALL PASS' : `PLAY-TEST ${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
