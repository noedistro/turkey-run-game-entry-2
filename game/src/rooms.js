// rooms.js — floor plan ONLY: fixed room shapes, seeded placement, BFS solvability.
// No drawing (backgrounds live in art.js). No DOM.
import { CONFIG } from './config.js';
import { createRng } from './utils.js';

const WALL = 24; // border wall thickness

function borderWalls(w, h, gaps) {
  // gaps: { left: [y0, y1] | null, right: [y0, y1] | null } — openings in the side walls.
  const walls = [
    { x: 0, y: 0, w, h: WALL },
    { x: 0, y: h - WALL, w, h: WALL },
  ];
  const leftGap = gaps && gaps.left;
  const rightGap = gaps && gaps.right;
  if (leftGap) {
    walls.push({ x: 0, y: 0, w: WALL, h: leftGap[0] });
    walls.push({ x: 0, y: leftGap[1], w: WALL, h: h - leftGap[1] });
  } else {
    walls.push({ x: 0, y: 0, w: WALL, h });
  }
  if (rightGap) {
    walls.push({ x: w - WALL, y: 0, w: WALL, h: rightGap[0] });
    walls.push({ x: w - WALL, y: rightGap[1], w: WALL, h: h - rightGap[1] });
  } else {
    walls.push({ x: w - WALL, y: 0, w: WALL, h });
  }
  return walls;
}

// Fixed hand-designed room shapes. Only placement of traps/hides/pickups is seeded.
export const ROOM_DEFS = [
  {
    name: 'THE FARMYARD',
    w: 1600,
    h: 900,
    walls: [
      ...borderWalls(1600, 900, { right: [400, 490] }),
      { x: 300, y: 120, w: 220, h: 24 },
      { x: 1080, y: 120, w: 220, h: 24 },
      { x: 150, y: 780, w: 220, h: 24 },
      { x: 1050, y: 790, w: 150, h: 24 },
      { x: 700, y: 420, w: 24, h: 180 },
    ],
    door: { x: 1576, y: 400, w: 24, h: 90, to: 1, keyId: 0 },
    window: null,
    spawn: { x: 120, y: 450 },
    waypoints: [
      { x: 350, y: 350 },
      { x: 1250, y: 300 },
      { x: 1250, y: 600 },
      { x: 500, y: 650 },
    ],
    deadEnds: [
      { x: 24, y: 24, w: 150, h: 120 },
      { x: 1400, y: 750, w: 176, h: 126 },
    ],
  },
  {
    name: 'THE BARN',
    w: 1600,
    h: 900,
    walls: [
      ...borderWalls(1600, 900, { left: [400, 490], right: [400, 490] }),
      { x: 300, y: 120, w: 220, h: 24 },
      { x: 1080, y: 120, w: 220, h: 24 },
      { x: 150, y: 780, w: 220, h: 24 },
      { x: 1050, y: 790, w: 150, h: 24 },
      { x: 700, y: 420, w: 24, h: 180 },
      { x: 950, y: 560, w: 180, h: 24 },
    ],
    door: { x: 1576, y: 400, w: 24, h: 90, to: 2, keyId: 1 },
    window: null,
    spawn: { x: 120, y: 450 },
    waypoints: [
      { x: 350, y: 350 },
      { x: 1250, y: 300 },
      { x: 1250, y: 600 },
      { x: 500, y: 650 },
    ],
    deadEnds: [
      { x: 24, y: 24, w: 150, h: 120 },
      { x: 1400, y: 750, w: 176, h: 126 },
    ],
  },
  {
    name: 'THE KITCHEN',
    w: 1400,
    h: 900,
    walls: [
      ...borderWalls(1400, 900, { left: [400, 490], right: [120, 230] }),
      { x: 300, y: 120, w: 260, h: 60 },
      { x: 300, y: 720, w: 260, h: 60 },
      { x: 760, y: 400, w: 120, h: 120 },
      { x: 1050, y: 600, w: 200, h: 60 },
    ],
    door: null,
    window: { x: 1376, y: 120, w: 24, h: 110 },
    spawn: { x: 120, y: 450 },
    waypoints: [
      { x: 350, y: 350 },
      { x: 1100, y: 350 },
      { x: 1100, y: 500 },
      { x: 500, y: 650 },
    ],
    deadEnds: [
      { x: 24, y: 24, w: 150, h: 120 },
      { x: 1150, y: 750, w: 226, h: 126 },
    ],
  },
];

// Candidate placement slots (open floor, never inside a wall).
const SLOTS = [
  {
    snare: [[350, 300], [600, 200], [900, 700], [1150, 350], [1350, 600]],
    mud: [[500, 650], [800, 300], [1100, 750], [1400, 250]],
    swing: [[700, 450], [1000, 550]],
    hide: [[220, 140], [1350, 780], [600, 750], [950, 180], [1250, 450]],
    corn: [[250, 600], [450, 180], [750, 800], [950, 350], [1200, 200], [1450, 500]],
    key: [[850, 150], [1300, 300], [500, 800]],
  },
  {
    snare: [[300, 450], [700, 300], [1100, 700], [1300, 200], [600, 750]],
    creak: [[500, 450], [850, 450], [1150, 350], [1250, 650]],
    swing: [[650, 200], [1000, 450], [750, 650]],
    hide: [[220, 140], [1350, 780], [800, 200], [500, 700], [1200, 500]],
    corn: [[250, 250], [550, 800], [800, 500], [1050, 200], [1350, 450], [1450, 750]],
    key: [[700, 150], [1250, 300], [950, 800]],
    feather: [[800, 450], [1200, 250]],
  },
  {
    snare: [[250, 300], [450, 550], [700, 150], [950, 700], [1150, 400]],
    grease: [[350, 450], [650, 750], [900, 250], [1250, 650]],
    swing: [[500, 300], [600, 600]],
    hide: [[220, 140], [1150, 780], [500, 180], [850, 650], [1100, 300]],
    corn: [[200, 500], [400, 250], [700, 800], [950, 150], [1150, 500], [1300, 300]],
  },
];

const HIDE_KINDS = ['hay', 'sack', 'crate'];

function pickN(rng, arr, n) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function toTrap(type, x, y, extra = {}) {
  const radii = {
    snare: CONFIG.SNARE_RADIUS,
    mud: CONFIG.SLOW_RADIUS,
    grease: CONFIG.SLOW_RADIUS,
    creak: 30,
    swing: CONFIG.SWING_RADIUS,
    rollingpin: CONFIG.SWING_RADIUS,
    oven: CONFIG.OVEN_RADIUS,
    knife: CONFIG.KNIFE_RADIUS,
  };
  return { type, x, y, r: radii[type] || 30, ...extra };
}

function buildOnce(seed) {
  const rng = createRng(seed);
  const rooms = ROOM_DEFS.map((def, index) => {
    const slots = SLOTS[index];
    const traps = [];
    const hides = [];
    const pickups = [];
    if (index === 0) {
      for (const [x, y] of pickN(rng, slots.snare, 2)) traps.push(toTrap('snare', x, y));
      for (const [x, y] of pickN(rng, slots.mud, 2)) traps.push(toTrap('mud', x, y));
      const [sx, sy] = pickN(rng, slots.swing, 1)[0];
      traps.push(toTrap('swing', sx, sy, { angle: 0, arc: Math.PI / 2, label: 'hay bale' }));
    } else if (index === 1) {
      for (const [x, y] of pickN(rng, slots.snare, 2)) traps.push(toTrap('snare', x, y));
      for (const [x, y] of pickN(rng, slots.creak, 2)) traps.push(toTrap('creak', x, y, { noiseRadius: CONFIG.NOISE_CREAK }));
      for (const [x, y] of pickN(rng, slots.swing, 2)) traps.push(toTrap('swing', x, y, { angle: 0, arc: Math.PI / 2, label: 'lantern' }));
    } else {
      traps.push(toTrap('oven', 1150, 300));
      traps.push(toTrap('knife', 820, 460, { angle: 0, arc: CONFIG.KNIFE_ARC }));
      for (const [x, y] of pickN(rng, slots.snare, 2)) traps.push(toTrap('snare', x, y));
      for (const [x, y] of pickN(rng, slots.grease, 2)) traps.push(toTrap('grease', x, y));
      const [sx, sy] = pickN(rng, slots.swing, 1)[0];
      traps.push(toTrap('rollingpin', sx, sy, { angle: 0, arc: Math.PI / 2, label: 'rolling pin' }));
    }
    // Hides: guarantee one within 200 px of every dead-end, then fill to 3.
    const chosenHideSlots = [];
    for (const de of def.deadEnds) {
      const cx = de.x + de.w / 2;
      const cy = de.y + de.h / 2;
      const near = slots.hide.filter(([hx, hy]) => Math.hypot(hx - cx, hy - cy) <= 200);
      const pick = near[Math.floor(rng() * near.length)];
      if (pick && !chosenHideSlots.includes(pick)) chosenHideSlots.push(pick);
    }
    for (const s of pickN(rng, slots.hide, CONFIG.HIDES_PER_ROOM)) {
      if (chosenHideSlots.length >= CONFIG.HIDES_PER_ROOM) break;
      if (!chosenHideSlots.includes(s)) chosenHideSlots.push(s);
    }
    for (const [x, y] of chosenHideSlots.slice(0, CONFIG.HIDES_PER_ROOM)) {
      hides.push({ x, y, r: 42, kind: HIDE_KINDS[index] });
    }
    for (const [x, y] of pickN(rng, slots.corn, CONFIG.CORN_PER_ROOM)) {
      pickups.push({ kind: 'corn', x, y, taken: false });
    }
    if (index === 0 || index === 1) {
      const [kx, ky] = pickN(rng, slots.key, 1)[0];
      pickups.push({ kind: 'key', x: kx, y: ky, keyId: index, taken: false });
    }
    if (index === 1) {
      const [fx, fy] = pickN(rng, slots.feather, 1)[0];
      pickups.push({ kind: 'feather', x: fx, y: fy, taken: false });
    }
    return {
      index,
      name: def.name,
      w: def.w,
      h: def.h,
      walls: def.walls,
      door: def.door,
      window: def.window,
      spawn: def.spawn,
      waypoints: def.waypoints,
      deadEnds: def.deadEnds,
      traps,
      hides,
      pickups,
    };
  });
  const counts = {
    traps: rooms.reduce((n, r) => n + r.traps.length, 0),
    hides: rooms.reduce((n, r) => n + r.hides.length, 0),
    keys: rooms.reduce((n, r) => n + r.pickups.filter((p) => p.kind === 'key').length, 0),
    corn: rooms.reduce((n, r) => n + r.pickups.filter((p) => p.kind === 'corn').length, 0),
  };
  return { seed, rooms, counts };
}

// --- BFS solvability (PLAN §3.6, Sesi B fix: blocked = walls + DAMAGE zones only) ---

const CELL = 40;
const DAMAGE_TYPES = new Set(['snare', 'oven', 'knife', 'swing', 'rollingpin']);

function damageZones(room) {
  return room.traps
    .filter((t) => DAMAGE_TYPES.has(t.type))
    .map((t) => ({ x: t.x, y: t.y, r: t.r + 14 }));
}

function cellWalkable(room, zones, cx, cy) {
  const px = cx * CELL + CELL / 2;
  const py = cy * CELL + CELL / 2;
  if (px < 0 || px > room.w || py < 0 || py > room.h) return false;
  for (const w of room.walls) {
    if (px > w.x - 14 && px < w.x + w.w + 14 && py > w.y - 14 && py < w.y + w.h + 14) return false;
  }
  for (const z of zones) {
    if (Math.hypot(px - z.x, py - z.y) < z.r) return false;
  }
  return true;
}

function nearestWalkable(room, zones, x, y) {
  const cols = Math.ceil(room.w / CELL);
  const rows = Math.ceil(room.h / CELL);
  for (let radius = 0; radius <= 3; radius += 1) {
    const cx0 = Math.floor(x / CELL);
    const cy0 = Math.floor(y / CELL);
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const cx = cx0 + dx;
        const cy = cy0 + dy;
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
        if (cellWalkable(room, zones, cx, cy)) return { cx, cy };
      }
    }
  }
  return null;
}

function bfsExists(room, from, to) {
  const zones = damageZones(room);
  const start = nearestWalkable(room, zones, from.x, from.y);
  const goal = nearestWalkable(room, zones, to.x, to.y);
  if (!start || !goal) return false;
  const cols = Math.ceil(room.w / CELL);
  const rows = Math.ceil(room.h / CELL);
  const seen = new Set([`${start.cx},${start.cy}`]);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.cx === goal.cx && cur.cy === goal.cy) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.cx + dx;
      const ny = cur.cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      if (!cellWalkable(room, zones, nx, ny)) continue;
      seen.add(key);
      queue.push({ cx: nx, cy: ny });
    }
  }
  return false;
}

export function layoutIsSolvable(layout) {
  if (!layout || !Array.isArray(layout.rooms) || layout.rooms.length !== 3) return false;
  const [r0, r1, r2] = layout.rooms;
  const key0 = r0.pickups.find((p) => p.kind === 'key');
  const key1 = r1.pickups.find((p) => p.kind === 'key');
  if (!key0 || !key1 || !r0.door || !r1.door || !r2.window) return false;
  const door0 = { x: r0.door.x + r0.door.w / 2, y: r0.door.y + r0.door.h / 2 };
  const door1 = { x: r1.door.x + r1.door.w / 2, y: r1.door.y + r1.door.h / 2 };
  const win = { x: r2.window.x + r2.window.w / 2, y: r2.window.y + r2.window.h / 2 };
  return (
    bfsExists(r0, r0.spawn, key0)
    && bfsExists(r0, key0, door0)
    && bfsExists(r1, r1.spawn, key1)
    && bfsExists(r1, key1, door1)
    && bfsExists(r2, r2.spawn, win)
  );
}

// Build a layout for a seed; re-seed internally (cap 50) until solvable, else fail loudly.
export function buildRoomLayout(seed) {
  const base = typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(seed) : 1;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const layout = buildOnce(base + attempt * 7919);
    if (layoutIsSolvable(layout)) return layout;
  }
  throw new Error(`layout unsolvable after 50 re-seeds (seed ${base})`);
}

export function isDeadEnd(layout, roomIndex, x, y) {
  if (!layout || !Array.isArray(layout.rooms)) return false;
  const room = layout.rooms[roomIndex];
  if (!room) return false;
  return room.deadEnds.some((de) => x >= de.x && x <= de.x + de.w && y >= de.y && y <= de.y + de.h);
}

export function doorUnlocked(door, keysHeld) {
  if (!door || !Array.isArray(keysHeld)) return false;
  return keysHeld.includes(door.keyId);
}

export function kitchenWindowReached(layout, roomIndex, x, y, keysHeld) {
  if (roomIndex !== 2 || !layout || !layout.rooms[2] || !layout.rooms[2].window) return false;
  if (!Array.isArray(keysHeld) || !keysHeld.includes(0) || !keysHeld.includes(1)) return false;
  const win = layout.rooms[2].window;
  return x >= win.x && x <= win.x + win.w && y >= win.y && y <= win.y + win.h;
}

// Is a point inside this room's open floor (in bounds, not inside a wall)?
export function roomForPosition(room, x, y) {
  if (!room || typeof x !== 'number' || typeof y !== 'number') return false;
  if (x < 0 || x > room.w || y < 0 || y > room.h) return false;
  return !room.walls.some((w) => x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h);
}
