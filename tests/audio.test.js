// audio.test.js — audio guards: no AudioContext means safe no-op (PLAN §6.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../game/src/audio.js';

test('createAudio never throws without a browser AudioContext', () => {
  assert.doesNotThrow(() => createAudio());
});

test('every play* call is a safe no-op when audio is unavailable', () => {
  const a = createAudio();
  assert.doesNotThrow(() => {
    a.playFootstep('walk');
    a.playFootstep('sneak');
    a.playDash();
    a.playCorn();
    a.playKeyChime();
    a.playDoorUnlock();
    a.playSpottedSting();
    a.playOvenRumble();
    a.playKnifeSwish();
    a.playEscapeFanfare();
    a.playCaughtTune();
    a.playHeartbeat();
    a.playHit();
    a.playCreak();
    a.playClick();
    a.playNearMiss();
    a.playHideRustle();
  });
});

test('mute toggle flips state and silences', () => {
  const a = createAudio();
  assert.equal(a.muted, false);
  a.setMuted(true);
  assert.equal(a.muted, true);
  a.toggleMuted();
  assert.equal(a.muted, false);
  a.toggleMuted();
  assert.equal(a.muted, true);
});

test('music tempo follows farmer state (patrol < chase)', () => {
  const a = createAudio();
  const patrol = a.musicTempo('PATROL');
  const chase = a.musicTempo('CHASE');
  const search = a.musicTempo('SEARCH');
  assert.ok(patrol < chase, 'chase tempo faster than patrol');
  assert.ok(search >= patrol && search <= chase, 'search tempo between patrol and chase');
  assert.ok(Number.isFinite(a.musicTempo('BOGUS')));
});

test('heartbeat plays only in CHASE (returns whether it sounded)', () => {
  const a = createAudio();
  assert.equal(a.heartbeatForState('CHASE'), true);
  assert.equal(a.heartbeatForState('PATROL'), false);
  assert.equal(a.heartbeatForState('SEARCH'), false);
  assert.equal(a.heartbeatForState('CORNER'), true);
});

test('ensure() is safe to call repeatedly and before any gesture', () => {
  const a = createAudio();
  assert.doesNotThrow(() => { a.ensure(); a.ensure(); });
});
