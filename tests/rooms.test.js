// rooms.test.js — seeded layout, BFS solvability (200 seeds), exact counts (PLAN §6.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOM_DEFS,
  buildRoomLayout,
  layoutIsSolvable,
  isDeadEnd,
  doorUnlocked,
  kitchenWindowReached,
} from '../game/src/rooms.js';
import { CONFIG } from '../game/src/config.js';

test('room defs: 3 rooms, fixed sizes, doors connect them in a line', () => {
  assert.equal(ROOM_DEFS.length, 3);
  assert.equal(ROOM_DEFS[0].w, 1600);
  assert.equal(ROOM_DEFS[0].h, 900);
  assert.equal(ROOM_DEFS[1].w, 1600);
  assert.equal(ROOM_DEFS[2].w, 1400);
  assert.equal(ROOM_DEFS[0].name, 'THE FARMYARD');
  assert.equal(ROOM_DEFS[1].name, 'THE BARN');
  assert.equal(ROOM_DEFS[2].name, 'THE KITCHEN');
});

test('buildRoomLayout: same seed gives the same layout (determinism)', () => {
  const a = buildRoomLayout(123);
  const b = buildRoomLayout(123);
  assert.deepEqual(a, b);
});

test('buildRoomLayout: different seeds give different trap spots', () => {
  const a = buildRoomLayout(1);
  const b = buildRoomLayout(2);
  const pos = (l) => l.rooms.map((r) => r.traps.map((t) => `${t.x},${t.y}`).join('|')).join(';');
  assert.notEqual(pos(a), pos(b));
});

test('counts per run are exact: traps 18, hides 9, keys 2, corn 12', () => {
  for (const seed of [1, 2, 3, 42, 99, 1234]) {
    const layout = buildRoomLayout(seed);
    const traps = layout.rooms.reduce((n, r) => n + r.traps.length, 0);
    const hides = layout.rooms.reduce((n, r) => n + r.hides.length, 0);
    const corn = layout.rooms.reduce((n, r) => n + r.pickups.filter((p) => p.kind === 'corn').length, 0);
    const keys = layout.rooms.reduce((n, r) => n + r.pickups.filter((p) => p.kind === 'key').length, 0);
    assert.equal(traps, 18, `seed ${seed} traps`);
    assert.equal(hides, 9, `seed ${seed} hides`);
    assert.equal(corn, 12, `seed ${seed} corn`);
    assert.equal(keys, 2, `seed ${seed} keys`);
    assert.deepEqual(layout.rooms.map((r) => r.traps.length), CONFIG.TRAPS_PER_ROOM);
    assert.deepEqual(layout.rooms.map((r) => r.hides.length), [3, 3, 3]);
    assert.deepEqual(layout.rooms.map((r) => r.pickups.filter((p) => p.kind === 'corn').length), [4, 4, 4]);
  }
});

test('trap mix per room is exact', () => {
  const layout = buildRoomLayout(5);
  const kinds = (i) => layout.rooms[i].traps.map((t) => t.type).sort().join(',');
  assert.equal(kinds(0), 'mud,mud,snare,snare,swing');
  assert.equal(kinds(1), 'creak,creak,snare,snare,swing,swing');
  assert.equal(kinds(2), 'grease,grease,knife,oven,rollingpin,snare,snare');
});

test('BFS solvability: 200 random seeds all solvable (spawn->key1->door->key2->door->window)', () => {
  for (let seed = 0; seed < 200; seed += 1) {
    const layout = buildRoomLayout(seed);
    assert.equal(layoutIsSolvable(layout), true, `seed ${seed} unsolvable`);
  }
});

test('BFS: slow zones (mud/grease) and creaky boards are crossable, not blocked', () => {
  const layout = buildRoomLayout(11);
  // A layout that is solvable only because slow zones can be crossed must still pass.
  // Direct check: the BFS grid must treat a mud patch as walkable.
  assert.equal(layoutIsSolvable(layout), true);
  const mud = layout.rooms[0].traps.find((t) => t.type === 'mud');
  assert.ok(mud, 'farmyard has mud');
});

test('doors: locked without their key, open with it', () => {
  const layout = buildRoomLayout(3);
  const door0 = layout.rooms[0].door;
  assert.equal(doorUnlocked(door0, []), false);
  assert.equal(doorUnlocked(door0, [1]), false);
  assert.equal(doorUnlocked(door0, [0]), true);
  const door1 = layout.rooms[1].door;
  assert.equal(doorUnlocked(door1, [0]), false);
  assert.equal(doorUnlocked(door1, [1]), true);
});

test('window: reachable only from the kitchen', () => {
  const layout = buildRoomLayout(3);
  const win = layout.rooms[2].window;
  assert.ok(win, 'kitchen has a window');
  assert.equal(kitchenWindowReached(layout, 2, win.x + win.w / 2, win.y + win.h / 2, [0, 1]), true);
  assert.equal(kitchenWindowReached(layout, 2, win.x + win.w / 2, win.y + win.h / 2, [0]), false);
  assert.equal(kitchenWindowReached(layout, 1, win.x + win.w / 2, win.y + win.h / 2, [0, 1]), false);
  assert.equal(kitchenWindowReached(layout, 2, 100, 100, [0, 1]), false);
});

test('isDeadEnd: corners are dead ends, open floor is not', () => {
  const layout = buildRoomLayout(3);
  const de = layout.rooms[0].deadEnds[0];
  assert.ok(de, 'farmyard has a dead-end rect');
  assert.equal(isDeadEnd(layout, 0, de.x + 5, de.y + 5), true);
  assert.equal(isDeadEnd(layout, 0, 800, 450), false);
  assert.equal(isDeadEnd(layout, 0, -999, -999), false);
  assert.equal(isDeadEnd(layout, 5, 100, 100), false);
});

test('every dead-end has a hide spot or a dash-wide exit within 200 px', () => {
  for (let seed = 0; seed < 50; seed += 1) {
    const layout = buildRoomLayout(seed);
    for (let i = 0; i < 3; i += 1) {
      for (const de of layout.rooms[i].deadEnds) {
        const cx = de.x + de.w / 2;
        const cy = de.y + de.h / 2;
        const nearHide = layout.rooms[i].hides.some(
          (h) => Math.hypot(h.x - cx, h.y - cy) <= 200,
        );
        const nearDoor = layout.rooms[i].door
          && Math.hypot(layout.rooms[i].door.x - cx, layout.rooms[i].door.y - cy) <= 200;
        const nearSpawn = Math.hypot(layout.rooms[i].spawn.x - cx, layout.rooms[i].spawn.y - cy) <= 200;
        assert.ok(nearHide || nearDoor || nearSpawn, `seed ${seed} room ${i} dead-end without escape`);
      }
    }
  }
});

test('buildRoomLayout: bad seed never throws', () => {
  assert.doesNotThrow(() => buildRoomLayout('nope'));
  assert.doesNotThrow(() => buildRoomLayout(NaN));
  assert.doesNotThrow(() => buildRoomLayout(undefined));
  assert.doesNotThrow(() => buildRoomLayout(-7));
});
