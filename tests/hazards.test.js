// hazards.test.js — trap hits, oven heat, knife telegraph, fairness (PLAN §6.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTrap,
  updateHazards,
  checkTrapHit,
  checkTrapSlow,
  ovenHeatDrain,
  knifeInArc,
} from '../game/src/hazards.js';
import { createTurkey } from '../game/src/turkey.js';
import { buildRoomLayout } from '../game/src/rooms.js';

test('snare hit costs a life and roots the turkey for 1 s', () => {
  const t = createTurkey(100, 100);
  const traps = [createTrap({ type: 'snare', x: 100, y: 100, r: 34 })];
  const hit = checkTrapHit(t, traps);
  assert.ok(hit);
  assert.equal(hit.kind, 'snare');
  assert.equal(hit.lives, 2);
  assert.ok(t.rooted > 0.9, 'rooted about 1 s');
});

test('invulnerable turkey takes no trap hit', () => {
  const t = createTurkey(100, 100);
  t.invuln = 1.0;
  const traps = [createTrap({ type: 'snare', x: 100, y: 100, r: 34 })];
  assert.equal(checkTrapHit(t, traps), null);
});

test('mud/grease slow to 40% speed and deal no damage', () => {
  const t = createTurkey(100, 100);
  const traps = [createTrap({ type: 'mud', x: 100, y: 100, r: 60 })];
  assert.equal(checkTrapSlow(t, traps), 0.4);
  assert.equal(checkTrapHit(t, traps), null);
  const g = [createTrap({ type: 'grease', x: 100, y: 100, r: 60 })];
  assert.equal(checkTrapSlow(t, g), 0.4);
  assert.equal(checkTrapSlow(createTurkey(500, 500), traps), 1);
});

test('swinging hazard hits only during its swing phase, never during wind-up', () => {
  const trap = createTrap({ type: 'swing', x: 200, y: 200, r: 110, angle: 0, arc: Math.PI / 2 });
  const t = createTurkey(200 + 80, 200);
  // Force wind-up phase: no hit even inside the arc.
  trap.phase = 'windup';
  trap.timer = 0.4;
  assert.equal(checkTrapHit(t, [trap]), null);
  // Swing phase: hit.
  trap.phase = 'swing';
  trap.timer = 0.2;
  const hit = checkTrapHit(t, [trap]);
  assert.ok(hit && hit.kind === 'swing');
  // Rest phase: no hit.
  trap.phase = 'rest';
  assert.equal(checkTrapHit(t, [trap]), null);
});

test('knife telegraph precedes damage by at least 500 ms', () => {
  const knife = createTrap({ type: 'knife', x: 300, y: 300, r: 200, angle: 0, arc: Math.PI / 2 });
  const t = createTurkey(300 + 150, 300);
  updateHazards([knife], 0.016);
  // Run the cycle until a wind-up starts, then measure wind-up length.
  let sawWindup = false;
  let windupTime = 0;
  for (let i = 0; i < 600; i += 1) {
    const before = knife.phase;
    updateHazards([knife], 1 / 60);
    if (knife.phase === 'windup') {
      sawWindup = true;
      windupTime += 1 / 60;
      assert.equal(checkTrapHit(t, [knife]), null, 'no damage during wind-up');
    }
    if (before === 'windup' && knife.phase === 'swing') break;
  }
  assert.ok(sawWindup, 'knife cycles through wind-up');
  assert.ok(windupTime >= 0.5 - 1 / 60, `wind-up was ${windupTime}s`);
});

test('knifeInArc: point inside the sector counts, outside does not', () => {
  const knife = { type: 'knife', x: 300, y: 300, r: 200, angle: 0, arc: Math.PI / 2 };
  assert.equal(knifeInArc(knife, 300 + 150, 300), true);
  assert.equal(knifeInArc(knife, 300, 300 + 150), false);
  assert.equal(knifeInArc(knife, 300 + 250, 300), false);
});

test('oven heat drain: 1 life per 1.5 s inside 90 px, nothing outside', () => {
  const t = createTurkey(100, 100);
  const oven = createTrap({ type: 'oven', x: 100, y: 100, r: 90 });
  let drained = false;
  for (let i = 0; i < 100; i += 1) {
    if (ovenHeatDrain(t, oven, 1 / 60)) drained = true;
  }
  assert.equal(drained, true);
  const far = createTurkey(500, 500);
  const oven2 = createTrap({ type: 'oven', x: 100, y: 100, r: 90 });
  let drainedFar = false;
  for (let i = 0; i < 200; i += 1) {
    if (ovenHeatDrain(far, oven2, 1 / 60)) drainedFar = true;
  }
  assert.equal(drainedFar, false);
});

test('oven door touch is a normal hit (-1 life), not a run-ender by itself', () => {
  const t = createTurkey(100, 100);
  const traps = [createTrap({ type: 'oven', x: 100, y: 100, r: 90 })];
  const hit = checkTrapHit(t, traps);
  assert.ok(hit);
  assert.equal(hit.kind, 'oven');
  assert.equal(hit.lives, 2);
});

test('creaky board emits a 260 px noise ring and deals no damage', () => {
  const t = createTurkey(100, 100);
  const traps = [createTrap({ type: 'creak', x: 100, y: 100, r: 30 })];
  assert.equal(checkTrapHit(t, traps), null);
  assert.equal(traps[0].noiseRadius, 260);
});

test('trap counts per run are exact (5+6+7 = 18) from the built layout', () => {
  const layout = buildRoomLayout(77);
  const total = layout.rooms.reduce((n, r) => n + r.traps.length, 0);
  assert.equal(total, 18);
});

test('updateHazards with bad input never throws', () => {
  assert.doesNotThrow(() => updateHazards([], 1 / 60));
  assert.doesNotThrow(() => updateHazards(null, 1 / 60));
  assert.doesNotThrow(() => updateHazards([createTrap({ type: 'snare', x: 0, y: 0, r: 10 })], NaN));
  assert.doesNotThrow(() => updateHazards([createTrap({ type: 'mystery', x: 0, y: 0, r: 10 })], 1 / 60));
});
