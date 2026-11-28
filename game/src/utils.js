// utils.js — pure helpers. No DOM, no game state, importable in Node.
import { CONFIG } from './config.js';

// Seeded RNG (mulberry32). Deterministic layouts + screenshots depend on it.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// createRng coerces bad seeds instead of throwing (wrong-type edge case).
export function createRng(seed) {
  const n = typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(seed) : 1;
  return mulberry32(n);
}

export function clamp(value, min, max) {
  if (typeof value !== 'number' || Number.isNaN(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Score addition that can never overflow to Infinity or NaN.
export function addScoreCapped(current, add) {
  const c = typeof current === 'number' && Number.isFinite(current) ? current : 0;
  const a = typeof add === 'number' && Number.isFinite(add) ? add : 0;
  const sum = c + a;
  if (!Number.isFinite(sum) || sum > Number.MAX_SAFE_INTEGER) return Number.MAX_SAFE_INTEGER;
  if (sum < 0) return 0;
  return sum;
}

export function escapeTimeBonus(seconds, parSeconds = CONFIG.PAR_SECONDS) {
  const s = typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : parSeconds;
  return Math.max(0, parSeconds - s) * CONFIG.TIME_BONUS_PER_SECOND;
}

// Full run score from its parts. Missing / wrong-typed fields default to 0.
export function computeRunScore(parts) {
  const p = parts && typeof parts === 'object' ? parts : {};
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
  let total = 0;
  total = addScoreCapped(total, num(p.corn) * CONFIG.CORN_SCORE);
  total = addScoreCapped(total, num(p.feather) * CONFIG.FEATHER_SCORE);
  total = addScoreCapped(total, num(p.nearMiss) * CONFIG.NEAR_MISS_SCORE);
  total = addScoreCapped(total, num(p.narrowEscape) * CONFIG.NARROW_ESCAPE_SCORE);
  total = addScoreCapped(total, num(p.doorsUnlocked) * CONFIG.DOOR_SCORE);
  // Time bonus only counts on a real escape (escapeSeconds > 0).
  if (num(p.escapeSeconds) > 0) total = addScoreCapped(total, escapeTimeBonus(num(p.escapeSeconds)));
  return total;
}

export function formatTime(seconds) {
  const s = typeof seconds === 'number' && Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${String(rest).padStart(2, '0')}`;
}

// Distance walked in whole metres (1 m = 100 px), rounded down.
export function metresWalked(px) {
  if (typeof px !== 'number' || !Number.isFinite(px) || px <= 0) return 0;
  return Math.floor(px / 100);
}
