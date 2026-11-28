// turkey.js — the player: Giblet. Movement, noise, hiding, hits. Owns player state only.
import { CONFIG } from './config.js';
import { clamp, dist } from './utils.js';

export function createTurkey(x, y) {
  return {
    x,
    y,
    r: CONFIG.TURKEY_RADIUS,
    dir: 0, // facing angle, radians (0 = +x)
    lives: CONFIG.LIVES,
    sneaking: false,
    moving: false,
    dashTime: 0,
    dashCooldown: 0,
    dashDir: { x: 1, y: 0 },
    noiseUntil: -1,
    hidden: false,
    invuln: 0,
    rooted: 0,
    stillTime: 0,
    keys: [],
    corn: 0,
    feather: false,
    score: 0,
    nearMiss: 0,
    narrowEscape: 0,
    doorsUnlocked: 0,
    distPx: 0,
    clickTarget: null,
  };
}

export function circleHitsWalls(x, y, r, walls) {
  if (!Array.isArray(walls)) return false;
  for (const w of walls) {
    const cx = clamp(x, w.x, w.x + w.w);
    const cy = clamp(y, w.y, w.y + w.h);
    if (dist(x, y, cx, cy) < r) return true;
  }
  return false;
}

// Move with wall sliding: try x, then y; never stick inside a wall.
export function moveWithSlide(t, dx, dy, room) {
  const walls = room ? room.walls : [];
  const r = t.r || CONFIG.TURKEY_RADIUS;
  let moved = 0;
  if (dx !== 0 && !circleHitsWalls(t.x + dx, t.y, r, walls)) {
    t.x += dx;
    moved += Math.abs(dx);
  }
  if (dy !== 0 && !circleHitsWalls(t.x, t.y + dy, r, walls)) {
    t.y += dy;
    moved += Math.abs(dy);
  }
  if (room) {
    t.x = clamp(t.x, r, room.w - r);
    t.y = clamp(t.y, r, room.h - r);
  }
  return moved;
}

// input: { mx, my, sneaking, dash } — mx/my in -1..1. now = run clock (seconds).
// Returns { dashed, moved }.
export function updateTurkey(t, input, room, dt, now, slowMult = 1) {
  const step = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.05) : 1 / 60;
  const nowSec = typeof now === 'number' && Number.isFinite(now) ? now : 0;
  if (t.invuln > 0) t.invuln -= step;
  if (t.rooted > 0) t.rooted -= step;
  if (t.dashCooldown > 0) t.dashCooldown -= step;
  if (t.dashTime > 0) t.dashTime -= step;

  let mx = 0;
  let my = 0;
  if (input && typeof input.mx === 'number' && typeof input.my === 'number') {
    mx = clamp(input.mx, -1, 1);
    my = clamp(input.my, -1, 1);
  }
  // Click-to-move: walk toward the target unless a key is steering.
  if (mx === 0 && my === 0 && t.clickTarget) {
    const d = dist(t.x, t.y, t.clickTarget.x, t.clickTarget.y);
    if (d < 10) {
      t.clickTarget = null;
    } else {
      mx = (t.clickTarget.x - t.x) / d;
      my = (t.clickTarget.y - t.y) / d;
    }
  } else if (mx !== 0 || my !== 0) {
    t.clickTarget = null;
  }

  const rooted = t.rooted > 0;
  let dashed = false;
  if (input && input.dash && t.dashCooldown <= 0 && !rooted) {
    const len = Math.hypot(mx, my);
    const dir = len > 0 ? { x: mx / len, y: my / len } : { x: Math.cos(t.dir), y: Math.sin(t.dir) };
    t.dashDir = dir;
    t.dashTime = CONFIG.DASH_TIME;
    t.dashCooldown = CONFIG.DASH_COOLDOWN;
    t.noiseUntil = nowSec + 0.35;
    dashed = true;
  }

  t.sneaking = Boolean(input && input.sneaking);
  let moved = 0;
  if (!rooted && (mx !== 0 || my !== 0 || t.dashTime > 0)) {
    let speed;
    let dx;
    let dy;
    if (t.dashTime > 0) {
      speed = CONFIG.DASH_SPEED * slowMult;
      dx = t.dashDir.x * speed * step;
      dy = t.dashDir.y * speed * step;
    } else {
      speed = (t.sneaking ? CONFIG.SNEAK_SPEED : CONFIG.WALK_SPEED) * slowMult;
      const len = Math.hypot(mx, my) || 1;
      dx = (mx / len) * speed * step;
      dy = (my / len) * speed * step;
    }
    moved = moveWithSlide(t, dx, dy, room);
    if (moved > 0) {
      t.dir = Math.atan2(dy, dx);
      t.distPx += moved;
    }
  }
  t.moving = moved > 0;
  if (t.moving) t.stillTime = 0;
  else t.stillTime += step;
  if (t.moving) t.hidden = false; // leaving a hide spot resumes play
  return { dashed, moved: t.moving };
}

// Noise ring radius being emitted right now (0 = silent).
export function turkeyNoiseRing(t, now) {
  const nowSec = typeof now === 'number' && Number.isFinite(now) ? now : 0;
  if (nowSec < t.noiseUntil) return CONFIG.NOISE_DASH;
  if (t.moving && !t.sneaking) return CONFIG.NOISE_WALK;
  return 0;
}

// Hide = walk into a hide spot and stay still. Returns whether hidden now.
export function enterHideSpot(t, hides) {
  if (!Array.isArray(hides)) return t.hidden;
  if (t.moving) {
    t.hidden = false;
    return false;
  }
  for (const h of hides) {
    if (dist(t.x, t.y, h.x, h.y) < h.r && t.stillTime >= CONFIG.HIDE_STILL_SECONDS) {
      t.hidden = true;
      return true;
    }
  }
  if (t.hidden) {
    const stillInside = hides.some((h) => dist(t.x, t.y, h.x, h.y) < h.r);
    if (!stillInside) t.hidden = false;
  }
  return t.hidden;
}

// A trap hit. kind 'snare' also roots. Returns { result, lives }.
export function takeTurkeyHit(t, sx, sy, kind, room) {
  if (t.invuln > 0) return { result: 'ignored', lives: t.lives };
  t.lives -= 1;
  t.invuln = CONFIG.INVULN_SECONDS;
  if (kind === 'snare') t.rooted = CONFIG.ROOT_SECONDS;
  // Knock-back away from the trap.
  const d = Math.max(1, dist(t.x, t.y, sx, sy));
  const kx = ((t.x - sx) / d) * 46;
  const ky = ((t.y - sy) / d) * 46;
  moveWithSlide(t, kx, ky, room);
  return { result: t.lives <= 0 ? 'dead' : 'hit', lives: Math.max(0, t.lives) };
}
