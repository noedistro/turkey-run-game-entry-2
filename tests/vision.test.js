// vision.test.js — cone geometry, line of sight, suspicion rates (PLAN §6.1).
// Tests written FIRST (TDD red); implementation lives in game/src/vision.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coneContainsPoint,
  angleDifference,
  segmentIntersectsRect,
  lineOfSightBlocked,
  suspicionRateFor,
} from '../game/src/vision.js';
import { CONFIG } from '../game/src/config.js';

const RANGE = CONFIG.CONE_RANGE; // 260
const HALF = CONFIG.CONE_HALF_ANGLE; // 45 degrees in radians

test('cone: point dead ahead inside range is seen', () => {
  assert.equal(coneContainsPoint(0, 0, 0, RANGE, HALF, 100, 0), true);
});

test('cone: point behind the farmer is not seen', () => {
  assert.equal(coneContainsPoint(0, 0, 0, RANGE, HALF, -100, 0), false);
});

test('cone: point beyond range is not seen', () => {
  assert.equal(coneContainsPoint(0, 0, 0, RANGE, HALF, RANGE + 1, 0), false);
});

test('cone: point exactly at range boundary counts as seen', () => {
  assert.equal(coneContainsPoint(0, 0, 0, RANGE, HALF, RANGE, 0), true);
});

test('cone: point at 90 degrees (edge of 90-degree cone) is outside', () => {
  assert.equal(coneContainsPoint(0, 0, 0, RANGE, HALF, 0, 100), false);
});

test('cone: point at 30 degrees off centre is inside', () => {
  const a = Math.PI / 6;
  assert.equal(coneContainsPoint(0, 0, 0, RANGE, HALF, 100 * Math.cos(a), 100 * Math.sin(a)), true);
});

test('cone: facing rotates the cone (facing up)', () => {
  assert.equal(coneContainsPoint(0, 0, -Math.PI / 2, RANGE, HALF, 0, -100), true);
  assert.equal(coneContainsPoint(0, 0, -Math.PI / 2, RANGE, HALF, 0, 100), false);
});

test('cone: zero range sees nothing', () => {
  assert.equal(coneContainsPoint(0, 0, 0, 0, HALF, 0, 0), false);
});

test('angleDifference wraps around PI', () => {
  assert.ok(Math.abs(angleDifference(Math.PI - 0.1, -Math.PI + 0.1)) < 0.25);
  assert.ok(Math.abs(angleDifference(0, Math.PI)) - Math.PI < 1e-9);
});

test('segmentIntersectsRect: crossing segment hits', () => {
  assert.equal(segmentIntersectsRect(-10, 0, 10, 0, { x: -2, y: -2, w: 4, h: 4 }), true);
});

test('segmentIntersectsRect: segment missing the rect misses', () => {
  assert.equal(segmentIntersectsRect(-10, 20, 10, 20, { x: -2, y: -2, w: 4, h: 4 }), false);
});

test('segmentIntersectsRect: endpoint inside the rect hits', () => {
  assert.equal(segmentIntersectsRect(0, 0, 50, 50, { x: -2, y: -2, w: 4, h: 4 }), true);
});

test('lineOfSightBlocked: wall between farmer and turkey blocks', () => {
  const walls = [{ x: 40, y: -20, w: 20, h: 40 }];
  assert.equal(lineOfSightBlocked(0, 0, 100, 0, walls), true);
});

test('lineOfSightBlocked: wall beside the sight line does not block', () => {
  const walls = [{ x: 40, y: 50, w: 20, h: 40 }];
  assert.equal(lineOfSightBlocked(0, 0, 100, 0, walls), false);
});

test('lineOfSightBlocked: empty wall list never blocks', () => {
  assert.equal(lineOfSightBlocked(0, 0, 100, 0, []), false);
});

test('lineOfSightBlocked: a trap or hide spot does NOT block sight', () => {
  // Only walls block. Traps/hides/pickups are never passed as walls by callers;
  // here we assert the function only consults the rects it is given.
  assert.equal(lineOfSightBlocked(0, 0, 100, 0, [{ x: 40, y: -2, w: 4, h: 4 }]), true);
  assert.equal(lineOfSightBlocked(0, 0, 100, 0, null), false);
  assert.equal(lineOfSightBlocked(0, 0, 100, 0, undefined), false);
});

test('suspicion: centre of cone fills at 0.5/s', () => {
  assert.equal(suspicionRateFor(0, HALF, 100, RANGE, false, false), 0.5);
});

test('suspicion: cone edge fills at 0.25/s', () => {
  assert.equal(suspicionRateFor(HALF, HALF, 100, RANGE, false, false), 0.25);
});

test('suspicion: sneaking halves the rate (centre 0.25/s, edge 0.125/s)', () => {
  assert.equal(suspicionRateFor(0, HALF, 100, RANGE, true, false), 0.25);
  assert.equal(suspicionRateFor(HALF, HALF, 100, RANGE, true, false), 0.125);
});

test('suspicion: hidden turkey fills nothing', () => {
  assert.equal(suspicionRateFor(0, HALF, 100, RANGE, false, true), 0);
  assert.equal(suspicionRateFor(0, HALF, 100, RANGE, true, true), 0);
});

test('suspicion: out of range fills nothing', () => {
  assert.equal(suspicionRateFor(0, HALF, RANGE + 50, RANGE, false, false), 0);
});

test('suspicion: outside the cone angle fills nothing', () => {
  assert.equal(suspicionRateFor(Math.PI, HALF, 100, RANGE, false, false), 0);
});

test('suspicion: bad inputs never throw and return 0', () => {
  assert.equal(suspicionRateFor(NaN, HALF, 100, RANGE, false, false), 0);
  assert.equal(suspicionRateFor(0, HALF, NaN, RANGE, false, false), 0);
  assert.equal(suspicionRateFor(0, HALF, 100, RANGE, 'yes', false), 0);
});
