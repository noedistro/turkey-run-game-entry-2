// input.test.js — key mapping, dash cooldown, click-to-move, restart (PLAN §6.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { keyAction, createInputState } from '../game/src/input.js';

test('keyAction maps arrows, WASD, Shift, Space, E, P, M, R, Enter, Esc', () => {
  assert.equal(keyAction('ArrowUp'), 'up');
  assert.equal(keyAction('ArrowDown'), 'down');
  assert.equal(keyAction('ArrowLeft'), 'left');
  assert.equal(keyAction('ArrowRight'), 'right');
  assert.equal(keyAction('KeyW'), 'up');
  assert.equal(keyAction('KeyA'), 'left');
  assert.equal(keyAction('KeyS'), 'down');
  assert.equal(keyAction('KeyD'), 'right');
  assert.equal(keyAction('ShiftLeft'), 'sneak');
  assert.equal(keyAction('ShiftRight'), 'sneak');
  assert.equal(keyAction('Space'), 'dash');
  assert.equal(keyAction('KeyE'), 'interact');
  assert.equal(keyAction('KeyP'), 'pause');
  assert.equal(keyAction('Escape'), 'pause');
  assert.equal(keyAction('KeyM'), 'mute');
  assert.equal(keyAction('KeyR'), 'restart');
  assert.equal(keyAction('Enter'), 'confirm');
  assert.equal(keyAction('KeyQ'), null);
  assert.equal(keyAction(''), null);
  assert.equal(keyAction(null), null);
  assert.equal(keyAction(undefined), null);
});

test('move vector: single keys and diagonals', () => {
  const s = createInputState();
  s.press('ArrowRight');
  assert.deepEqual(s.moveVector(), { x: 1, y: 0 });
  s.press('ArrowUp');
  assert.deepEqual(s.moveVector(), { x: 1, y: -1 });
  s.release('ArrowRight');
  assert.deepEqual(s.moveVector(), { x: 0, y: -1 });
  s.release('ArrowUp');
  assert.deepEqual(s.moveVector(), { x: 0, y: 0 });
});

test('WASD and arrows mix into one vector', () => {
  const s = createInputState();
  s.press('KeyW');
  s.press('KeyD');
  assert.deepEqual(s.moveVector(), { x: 1, y: -1 });
});

test('sneak is true only while Shift is held', () => {
  const s = createInputState();
  assert.equal(s.sneaking(), false);
  s.press('ShiftLeft');
  assert.equal(s.sneaking(), true);
  s.release('ShiftLeft');
  assert.equal(s.sneaking(), false);
});

test('dash: second dash inside the 2 s cooldown is ignored, not queued', () => {
  const s = createInputState();
  assert.equal(s.tryDash(0), true);
  assert.equal(s.tryDash(0.5), false);
  assert.equal(s.tryDash(1.9), false);
  assert.equal(s.tryDash(2.0), true);
  assert.equal(s.tryDash(2.1), false);
});

test('dash: a dash into the cooldown from time 0 works again only after 2 s', () => {
  const s = createInputState();
  s.tryDash(10);
  assert.equal(s.tryDash(11.99), false);
  assert.equal(s.tryDash(12.0), true);
});

test('click-to-move: sets a target; any key press cancels it', () => {
  const s = createInputState();
  s.setClickTarget(500, 300);
  assert.deepEqual(s.clickTarget, { x: 500, y: 300 });
  s.press('ArrowLeft');
  assert.equal(s.clickTarget, null);
});

test('click-to-move: releasing keys does not cancel the target', () => {
  const s = createInputState();
  s.setClickTarget(500, 300);
  s.release('ArrowLeft');
  assert.deepEqual(s.clickTarget, { x: 500, y: 300 });
});

test('double keydown is idempotent (no duplicate state)', () => {
  const s = createInputState();
  s.press('ArrowRight');
  s.press('ArrowRight');
  assert.deepEqual(s.moveVector(), { x: 1, y: 0 });
  s.release('ArrowRight');
  assert.deepEqual(s.moveVector(), { x: 0, y: 0 });
});

test('input state resets cleanly (rapid restart x20 leaves no stale keys)', () => {
  const s = createInputState();
  for (let i = 0; i < 20; i += 1) {
    s.press('ArrowRight');
    s.press('Space');
    s.setClickTarget(100, 100);
    s.reset();
    assert.deepEqual(s.moveVector(), { x: 0, y: 0 });
    assert.equal(s.clickTarget, null);
    assert.equal(s.sneaking(), false);
  }
});
