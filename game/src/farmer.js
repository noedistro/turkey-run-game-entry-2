// farmer.js — Farmer Bramwell Crumb AI: PATROL / SEARCH / CHASE / CORNER.
// Vision geometry lives in vision.js. Owns farmer state only.
import { CONFIG } from './config.js';
import { coneContainsPoint, lineOfSightBlocked, suspicionRateFor } from './vision.js';
import { angleDifference, clamp, dist } from './utils.js';
import { circleHitsWalls, moveWithSlide } from './turkey.js';
import { isDeadEnd } from './rooms.js';

export function createFarmer(roomIndex, waypoints, x, y) {
  return {
    roomIndex,
    x,
    y,
    r: 18,
    facing: 0,
    state: 'PATROL',
    suspicion: 0,
    waypointIndex: 0,
    waypoints: Array.isArray(waypoints) && waypoints.length > 0 ? waypoints : [{ x, y }],
    searchTarget: null,
    lastSeen: null,
    outOfSightTime: 0,
    lunge: null,
    caughtTurkey: false,
    stuckTime: 0,
  };
}

export function farmerStateWord(f) {
  if (!f || typeof f.state !== 'string') return '…';
  if (f.state === 'SEARCH') return '?';
  if (f.state === 'CHASE') return '!';
  if (f.state === 'CORNER') return 'GOTCHA!';
  return '…';
}

// The farmer investigates a noise ring whose edge touches him.
export function farmerHearsNoise(f, x, y, radius) {
  if (!f || typeof x !== 'number' || typeof y !== 'number') return;
  if (typeof radius !== 'number' || radius <= 0) return;
  if (dist(f.x, f.y, x, y) <= radius) {
    f.state = 'SEARCH';
    f.searchTarget = { x, y };
    f.outOfSightTime = 0;
  }
}

function moveToward(f, room, tx, ty, speed, dt) {
  const d = dist(f.x, f.y, tx, ty);
  if (d < 4) return true; // arrived
  const dx = ((tx - f.x) / d) * speed * dt;
  const dy = ((ty - f.y) / d) * speed * dt;
  const before = { x: f.x, y: f.y };
  moveWithSlide(f, dx, dy, room);
  f.facing = Math.atan2(dy, dx);
  const moved = dist(before.x, before.y, f.x, f.y);
  if (moved < 0.5) f.stuckTime += dt;
  else f.stuckTime = 0;
  return false;
}

export function updateFarmer(f, turkey, room, dt) {
  const step = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.05) : 1 / 60;
  if (!f || !turkey || !room) return;
  const range = CONFIG.CONE_RANGE;
  const half = CONFIG.CONE_HALF_ANGLE;

  // --- Vision: is the turkey seen right now? ---
  const toTurkey = Math.atan2(turkey.y - f.y, turkey.x - f.x);
  const angleOffset = angleDifference(toTurkey, f.facing);
  const turkeyDist = dist(f.x, f.y, turkey.x, turkey.y);
  const inCone = coneContainsPoint(f.x, f.y, f.facing, range, half, turkey.x, turkey.y);
  const blocked = lineOfSightBlocked(f.x, f.y, turkey.x, turkey.y, room.walls);
  const seen = inCone && !blocked && !turkey.hidden;

  if (seen) {
    const rate = suspicionRateFor(angleOffset, half, turkeyDist, range, turkey.sneaking, turkey.hidden);
    f.suspicion = clamp(f.suspicion + rate * step, 0, 1);
    f.lastSeen = { x: turkey.x, y: turkey.y };
    f.outOfSightTime = 0;
  } else {
    f.outOfSightTime += step;
    // He loses the trail fast when the turkey is hidden, slower otherwise.
    const decay = turkey.hidden ? 1.0 : 0.25;
    f.suspicion = clamp(f.suspicion - decay * step, 0, 1);
  }

  // --- Lunge (CORNER): telegraphed grab in a dead-end chase. ---
  if (f.lunge) {
    f.lunge.timer -= step;
    if (f.lunge.timer <= 0) {
      const caught = dist(turkey.x, turkey.y, f.lunge.tx, f.lunge.ty) <= CONFIG.LUNGE_RADIUS;
      f.lunge = null;
      f.state = 'CHASE';
      if (caught) f.caughtTurkey = true;
    }
    return; // frozen in the wind-up / strike
  }

  if (f.state === 'PATROL') {
    const target = f.waypoints[f.waypointIndex % f.waypoints.length];
    const arrived = moveToward(f, room, target.x, target.y, CONFIG.PATROL_SPEEDS[f.roomIndex] || 150, step);
    if (arrived || f.stuckTime > 1) {
      f.waypointIndex = (f.waypointIndex + 1) % f.waypoints.length;
      f.stuckTime = 0;
    }
    if (f.suspicion >= 1) {
      f.state = 'CHASE';
      f.outOfSightTime = 0;
    }
    return;
  }

  if (f.state === 'CHASE') {
    if (f.outOfSightTime >= CONFIG.CHASE_LOSE_SIGHT_SECONDS) {
      f.state = 'SEARCH';
      f.searchTarget = f.lastSeen ? { ...f.lastSeen } : { x: f.x, y: f.y };
      return;
    }
    // Touch = caught.
    if (turkeyDist <= f.r + turkey.r + 4) {
      f.caughtTurkey = true;
      return;
    }
    // Corner lunge: chase + close + turkey in a dead-end + turkey visible.
    if (
      !turkey.hidden
      && turkeyDist <= CONFIG.LUNGE_RADIUS
      && isDeadEnd({ rooms: [room] }, 0, turkey.x, turkey.y)
    ) {
      f.lunge = { phase: 'telegraph', timer: CONFIG.LUNGE_TELEGRAPH, tx: turkey.x, ty: turkey.y };
      f.state = 'CORNER';
      return;
    }
    moveToward(f, room, turkey.x, turkey.y, CONFIG.CHASE_SPEED, step);
    if (f.suspicion < 1 && f.suspicion <= 0) {
      f.state = 'SEARCH';
      f.searchTarget = f.lastSeen ? { ...f.lastSeen } : { x: f.x, y: f.y };
    }
    return;
  }

  if (f.state === 'SEARCH') {
    if (f.suspicion >= 1 && seen) {
      f.state = 'CHASE';
      f.outOfSightTime = 0;
      return;
    }
    if (f.suspicion <= 0) {
      f.state = 'PATROL';
      f.searchTarget = null;
      return;
    }
    if (f.searchTarget) {
      const arrived = moveToward(f, room, f.searchTarget.x, f.searchTarget.y, CONFIG.SEARCH_SPEED, step);
      if (arrived || f.stuckTime > 1) {
        // Look around: sweep the cone left and right while suspicion drains.
        f.facing += step * 1.2;
        f.stuckTime = 0;
      }
    }
    return;
  }

  // Unknown state: default to PATROL, never throw.
  f.state = 'PATROL';
}
