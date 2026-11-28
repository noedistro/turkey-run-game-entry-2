// scoring.test.js + utils.test.js — score/time/keys/lives math, RNG, clamps (PLAN §6.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mulberry32,
  createRng,
  clamp,
  lerp,
  dist,
  addScoreCapped,
  escapeTimeBonus,
  computeRunScore,
  formatTime,
} from '../game/src/utils.js';
import { CONFIG } from '../game/src/config.js';

test('mulberry32: same seed gives same sequence', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 20; i += 1) assert.equal(a(), b());
});

test('mulberry32: different seeds give different first values', () => {
  assert.notEqual(mulberry32(1)(), mulberry32(2)());
});

test('mulberry32: values stay in [0, 1)', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 1000; i += 1) {
    const v = rng();
    assert.ok(v >= 0 && v < 1);
  }
});

test('createRng: non-numeric seed falls back instead of throwing', () => {
  assert.doesNotThrow(() => createRng('banana'));
  assert.doesNotThrow(() => createRng(NaN));
  assert.doesNotThrow(() => createRng(undefined));
  assert.doesNotThrow(() => createRng(null));
  const rng = createRng('banana');
  assert.ok(rng() >= 0 && rng() < 1);
});

test('clamp: clamps below, above and passes through', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(NaN, 0, 10), 0);
});

test('lerp: endpoints and midpoint', () => {
  assert.equal(lerp(0, 10, 0), 0);
  assert.equal(lerp(0, 10, 1), 10);
  assert.equal(lerp(0, 10, 0.5), 5);
});

test('dist: 3-4-5 triangle', () => {
  assert.equal(dist(0, 0, 3, 4), 5);
  assert.equal(dist(1, 1, 1, 1), 0);
});

test('score: corn x10 + feather +50 + near-miss x5 + narrow-escape x10 + doors x100', () => {
  const s = computeRunScore({ corn: 12, feather: 1, nearMiss: 2, narrowEscape: 1, doorsUnlocked: 2, escapeSeconds: 210 });
  assert.equal(s, 12 * 10 + 50 + 2 * 5 + 10 + 2 * 100);
});

test('score: escape time bonus is (par - seconds) x 5, floored at 0', () => {
  assert.equal(escapeTimeBonus(180, 210), 150);
  assert.equal(escapeTimeBonus(210, 210), 0);
  assert.equal(escapeTimeBonus(300, 210), 0);
  assert.equal(escapeTimeBonus(0, 210), 1050);
});

test('score: par time is exactly 210 seconds', () => {
  assert.equal(CONFIG.PAR_SECONDS, 210);
});

test('score: addition clamps at MAX_SAFE_INTEGER, never Infinity or NaN', () => {
  assert.equal(addScoreCapped(Number.MAX_SAFE_INTEGER, 100), Number.MAX_SAFE_INTEGER);
  assert.equal(addScoreCapped(Number.MAX_SAFE_INTEGER - 5, 100), Number.MAX_SAFE_INTEGER);
  assert.equal(addScoreCapped(10, 20), 30);
  assert.equal(addScoreCapped(NaN, 5), 5);
  assert.equal(addScoreCapped(10, NaN), 10);
  const big = computeRunScore({ corn: 1e15, feather: 1, nearMiss: 0, narrowEscape: 0, doorsUnlocked: 0, escapeSeconds: 0 });
  assert.ok(Number.isFinite(big) && big <= Number.MAX_SAFE_INTEGER);
});

test('score: missing fields default to zero, never throw', () => {
  assert.equal(computeRunScore({}), 0);
  assert.equal(computeRunScore(), 0);
  assert.equal(computeRunScore({ corn: 'twelve' }), 0);
});

test('formatTime: mm:ss with zero padding', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(210), '3:30');
  assert.equal(formatTime(-5), '0:00');
  assert.equal(formatTime(NaN), '0:00');
});

test('config counts are exact: traps 5+6+7=18, hides 3x3=9, keys 2, corn 4x3=12', () => {
  assert.deepEqual(CONFIG.TRAPS_PER_ROOM, [5, 6, 7]);
  assert.equal(CONFIG.TRAPS_PER_ROOM.reduce((a, b) => a + b, 0), 18);
  assert.equal(CONFIG.HIDES_PER_ROOM, 3);
  assert.equal(CONFIG.HIDES_PER_ROOM * 3, 9);
  assert.equal(CONFIG.KEYS_TOTAL, 2);
  assert.equal(CONFIG.CORN_PER_ROOM, 4);
  assert.equal(CONFIG.CORN_PER_ROOM * 3, 12);
  assert.equal(CONFIG.LIVES, 3);
  assert.equal(CONFIG.ROOMS, 3);
});
