// farmer.test.js — farmer AI state machine (PLAN §6.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFarmer, updateFarmer, farmerHearsNoise, farmerStateWord } from '../game/src/farmer.js';
import { createTurkey } from '../game/src/turkey.js';
import { buildRoomLayout } from '../game/src/rooms.js';

const layout = () => buildRoomLayout(42);
const room0 = (l) => l.rooms[0];

function turkeyAt(x, y, extra = {}) {
  const t = createTurkey(x, y);
  return Object.assign(t, extra);
}

test('createFarmer starts in PATROL with zero suspicion', () => {
  const l = layout();
  const f = createFarmer(0, l.rooms[0].waypoints, l.rooms[0].spawn.x + 300, 450);
  assert.equal(f.state, 'PATROL');
  assert.equal(f.suspicion, 0);
});

test('patrol -> chase on full suspicion (turkey dead ahead in cone)', () => {
  const l = layout();
  // Single-point patrol: the farmer stands his post, cone fixed on the turkey.
  const f = createFarmer(0, [{ x: 400, y: 450 }], 400, 450);
  f.facing = 0; // looking right (+x)
  const t = turkeyAt(500, 450);
  for (let i = 0; i < 300; i += 1) updateFarmer(f, t, room0(l), 1 / 60);
  assert.equal(f.state, 'CHASE');
});

test('no chase when the turkey is behind a wall (line of sight blocked)', () => {
  const l = layout();
  const room = room0(l);
  const f = createFarmer(0, [{ x: 400, y: 450 }], 400, 450);
  f.facing = 0;
  // Put a wall between farmer and turkey by hand for this unit test.
  const walled = { ...room, walls: [...room.walls, { x: 440, y: 400, w: 20, h: 100 }] };
  const t = turkeyAt(500, 450);
  for (let i = 0; i < 300; i += 1) updateFarmer(f, t, walled, 1 / 60);
  assert.equal(f.state, 'PATROL');
  assert.ok(f.suspicion < 1);
});

test('chase -> search after 3 s out of sight', () => {
  const l = layout();
  const f = createFarmer(0, [{ x: 400, y: 450 }], 400, 450);
  f.facing = 0;
  const t = turkeyAt(500, 450);
  for (let i = 0; i < 300; i += 1) updateFarmer(f, t, room0(l), 1 / 60);
  assert.equal(f.state, 'CHASE');
  // Turkey vanishes far away (out of sight).
  t.x = 1500; t.y = 850;
  for (let i = 0; i < 200; i += 1) updateFarmer(f, t, room0(l), 1 / 60);
  assert.equal(f.state, 'SEARCH');
});

test('hidden turkey makes the farmer SEARCH at the last seen spot', () => {
  const l = layout();
  const f = createFarmer(0, [{ x: 400, y: 450 }], 400, 450);
  f.facing = 0;
  const t = turkeyAt(500, 450);
  for (let i = 0; i < 300; i += 1) updateFarmer(f, t, room0(l), 1 / 60);
  assert.equal(f.state, 'CHASE');
  t.hidden = true;
  t.x = 1500; t.y = 850;
  for (let i = 0; i < 200; i += 1) updateFarmer(f, t, room0(l), 1 / 60);
  assert.notEqual(f.state, 'CHASE');
  assert.equal(f.suspicion, 0);
});

test('search -> patrol once suspicion empties', () => {
  const l = layout();
  const f = createFarmer(0, room0(l).waypoints, 400, 450);
  f.state = 'SEARCH';
  f.suspicion = 0.4;
  f.searchTarget = { x: 600, y: 450 };
  const t = turkeyAt(1500, 850);
  for (let i = 0; i < 600; i += 1) updateFarmer(f, t, room0(l), 1 / 60);
  assert.equal(f.state, 'PATROL');
});

test('search -> chase if the turkey is seen again nearby', () => {
  const l = layout();
  const f = createFarmer(0, room0(l).waypoints, 400, 450);
  f.state = 'SEARCH';
  f.suspicion = 0.5;
  f.searchTarget = { x: 600, y: 450 };
  f.facing = 0;
  // Turkey ahead of the search path (not on it): the farmer watches it
  // for a full second while closing in, so suspicion fills to CHASE.
  // 240 px away: inside the 260 px cone range.
  const t = turkeyAt(640, 450);
  for (let i = 0; i < 200; i += 1) updateFarmer(f, t, room0(l), 1 / 60);
  assert.equal(f.state, 'CHASE');
});

test('corner lunge only in CHASE + within 120 px + turkey in a dead-end', () => {
  const l = layout();
  const room = room0(l);
  const de = room.deadEnds[0];
  const cx = de.x + de.w / 2;
  const cy = de.y + de.h / 2;
  const f = createFarmer(0, room.waypoints, cx + 80, cy);
  f.state = 'CHASE';
  f.suspicion = 1;
  const t = turkeyAt(cx, cy);
  updateFarmer(f, t, room, 1 / 60);
  assert.ok(f.lunge, 'lunge starts in a dead-end chase');
  assert.equal(f.lunge.phase, 'telegraph');
});

test('no lunge when the turkey is NOT in a dead-end', () => {
  const l = layout();
  const room = room0(l);
  const f = createFarmer(0, room.waypoints, 800, 450);
  f.state = 'CHASE';
  f.suspicion = 1;
  const t = turkeyAt(880, 450);
  for (let i = 0; i < 120; i += 1) updateFarmer(f, t, room, 1 / 60);
  assert.equal(f.lunge, null);
});

test('NO lunge while the turkey is hidden', () => {
  const l = layout();
  const room = room0(l);
  const de = room.deadEnds[0];
  const cx = de.x + de.w / 2;
  const cy = de.y + de.h / 2;
  const f = createFarmer(0, room.waypoints, cx + 80, cy);
  f.state = 'CHASE';
  f.suspicion = 1;
  const t = turkeyAt(cx, cy, { hidden: true });
  for (let i = 0; i < 120; i += 1) updateFarmer(f, t, room, 1 / 60);
  assert.equal(f.lunge, null);
});

test('lunge telegraphs 0.5 s before connecting; walking out escapes it', () => {
  const l = layout();
  const room = room0(l);
  const de = room.deadEnds[0];
  const cx = de.x + de.w / 2;
  const cy = de.y + de.h / 2;
  const f = createFarmer(0, room.waypoints, cx + 80, cy);
  f.state = 'CHASE';
  f.suspicion = 1;
  const t = turkeyAt(cx, cy);
  updateFarmer(f, t, room, 1 / 60);
  assert.ok(f.lunge && f.lunge.timer >= 0.4, 'telegraph lasts ~0.5 s');
  // Turkey walks out of the grab radius before the strike.
  t.x = cx + 300; t.y = cy + 300;
  let caught = false;
  for (let i = 0; i < 60; i += 1) {
    updateFarmer(f, t, room, 1 / 60);
    if (f.caughtTurkey) caught = true;
  }
  assert.equal(caught, false);
});

test('lunge connects when the turkey stays in the grab spot', () => {
  const l = layout();
  const room = room0(l);
  const de = room.deadEnds[0];
  const cx = de.x + de.w / 2;
  const cy = de.y + de.h / 2;
  const f = createFarmer(0, room.waypoints, cx + 80, cy);
  f.state = 'CHASE';
  f.suspicion = 1;
  const t = turkeyAt(cx, cy);
  for (let i = 0; i < 120; i += 1) updateFarmer(f, t, room, 1 / 60);
  assert.equal(f.caughtTurkey, true);
});

test('farmer hears a noise ring and goes to SEARCH at the noise point', () => {
  const l = layout();
  const f = createFarmer(0, room0(l).waypoints, 400, 450);
  // Noise 200 px away, ring radius 260: the ring's edge touches the farmer.
  farmerHearsNoise(f, 600, 450, 260);
  assert.equal(f.state, 'SEARCH');
  assert.equal(f.searchTarget.x, 600);
  assert.equal(f.searchTarget.y, 450);
  // Noise 300 px away with a 260 ring does NOT reach him.
  const g = createFarmer(0, room0(l).waypoints, 400, 450);
  farmerHearsNoise(g, 700, 450, 260);
  assert.equal(g.state, 'PATROL');
});

test('farmer never teleports: position delta per step is bounded by speed x dt', () => {
  const l = layout();
  const room = room0(l);
  const f = createFarmer(0, room.waypoints, 400, 450);
  const t = turkeyAt(1500, 850);
  let px = f.x;
  let py = f.y;
  for (let i = 0; i < 600; i += 1) {
    updateFarmer(f, t, room, 1 / 60);
    const d = Math.hypot(f.x - px, f.y - py);
    assert.ok(d <= 260 / 60 + 1, `teleport step ${d}`);
    px = f.x; py = f.y;
  }
});

test('farmer never clips through walls over 200 random steps', () => {
  const l = layout();
  const room = room0(l);
  const f = createFarmer(0, room.waypoints, 400, 450);
  const t = turkeyAt(1500, 850);
  const insideWall = (x, y) => room.walls.some((w) => x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h);
  for (let i = 0; i < 200; i += 1) {
    updateFarmer(f, t, room, 1 / 60);
    assert.equal(insideWall(f.x, f.y), false, `farmer inside wall at step ${i}`);
  }
});

test('touching the turkey in CHASE catches it', () => {
  const l = layout();
  const f = createFarmer(0, room0(l).waypoints, 400, 450);
  f.state = 'CHASE';
  f.suspicion = 1;
  const t = turkeyAt(405, 450);
  updateFarmer(f, t, room0(l), 1 / 60);
  assert.equal(f.caughtTurkey, true);
});

test('state words are readable', () => {
  assert.equal(farmerStateWord({ state: 'PATROL' }), '…');
  assert.equal(farmerStateWord({ state: 'SEARCH' }), '?');
  assert.equal(farmerStateWord({ state: 'CHASE' }), '!');
  assert.equal(farmerStateWord({ state: 'CORNER' }), 'GOTCHA!');
  assert.equal(farmerStateWord({ state: 'BOGUS' }), '…');
});
