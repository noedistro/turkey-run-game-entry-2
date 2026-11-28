// screenshot-states.js — DETERMINISTIC screenshot states for capture only.
// ?shot=title|farm|kitchen|escaped|caught (&seed=) sets up an exact game state
// through the game's OWN state machine (startRun / endRun paths — no bespoke
// drawing), then freezes it so a headless render is pixel-stable. After the
// staged state is drawn once, window.__shotReady is set so the capture script
// can wait for it instead of guessing with a sleep. Any key/click exits the
// staged state back to TITLE. Unknown ?shot= values fall back to TITLE.
// Staged values are mutually consistent: a real run could produce them.
import { CONFIG } from './config.js';

export const SHOT_NAMES = ['title', 'farm', 'kitchen', 'escaped', 'caught'];

function setHudNumbers(game, values) {
  const t = game.turkey;
  game.time = values.time;
  t.distPx = values.distM * 100;
  t.corn = values.corn;
  t.keys = values.keys.slice();
  t.lives = values.lives;
  t.score = values.score;
}

export function stageShot(game, shot, seed = 7) {
  const seedN = typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(seed) : 7;
  if (shot === 'farm') {
    game.startRun(seedN);
    // Farmyard in play: Giblet sneaking past a sweeping vision cone,
    // haystack hide spot right beside him, corn and traps in frame.
    game.turkey.x = 1150;
    game.turkey.y = 700;
    game.turkey.dir = Math.PI;
    game.farmer.x = 950;
    game.farmer.y = 700;
    game.farmer.facing = 0;
    game.farmer.suspicion = 0.45;
    game.cam.x = 280;
    game.cam.y = 300;
    setHudNumbers(game, { time: 48, distM: 48, corn: 4, keys: [], lives: 3, score: 40 });
    game.farmer.state = 'PATROL';
  } else if (shot === 'kitchen') {
    game.startRun(seedN);
    // Kitchen in play: mid-dash past the glowing oven, knife mid-swing,
    // farmer in CHASE. Doors already unlocked behind you.
    game.enterRoom(2, false);
    game.turkey.x = 950;
    game.turkey.y = 450;
    game.turkey.dir = 0;
    game.turkey.dashTime = 0.12;
    game.turkey.noiseUntil = game.time + 0.3;
    game.turkey.dashCooldown = 1.2;
    game.farmer.x = 900;
    game.farmer.y = 510;
    game.farmer.facing = Math.atan2(450 - 510, 950 - 900);
    game.farmer.state = 'CHASE';
    game.farmer.suspicion = 1;
    game.noiseNow = CONFIG.NOISE_DASH;
    setHudNumbers(game, { time: 160, distM: 124, corn: 12, keys: [0, 1], lives: 2, score: 470 });
    game.turkey.doorsUnlocked = 2;
    // Score decomposes honestly: corn 120 + doors 200 + 10 near-miss (50) + 10 narrow escapes (100).
    game.turkey.nearMiss = 10;
    game.turkey.narrowEscape = 10;
    game.pops = [
      { text: 'DASH!', x: 950, y: 400, ttl: 99 },
      { text: 'CLOSE! +5', x: 800, y: 330, ttl: 99 },
    ];
    game.cam.x = 120;
    game.cam.y = 0;
  } else if (shot === 'escaped') {
    game.startRun(seedN);
    game.enterRoom(2, false);
    game.turkey.x = 1300;
    game.turkey.y = 175;
    game.turkey.corn = 12;
    game.turkey.keys = [0, 1];
    game.turkey.doorsUnlocked = 2;
    game.turkey.lives = 2;
    game.time = 165;
    game.endRun('ESCAPED');
  } else if (shot === 'caught') {
    game.startRun(seedN);
    game.turkey.x = 500;
    game.turkey.y = 450;
    game.turkey.corn = 6;
    game.turkey.keys = [0];
    game.turkey.lives = 1;
    game.time = 95;
    game.endRun('CAUGHT');
  } else {
    // title (and any unknown ?shot= value): fresh session, no run yet.
    game.quitToTitle();
    game.best = { score: 0, time: null };
  }
  game.draw();
  if (typeof window !== 'undefined') window.__shotReady = true;
  return true;
}
