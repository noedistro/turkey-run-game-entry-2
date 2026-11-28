// hazards.js — traps: swing cycles, hits, slow zones, oven heat. Owns the trap list only.
import { CONFIG } from './config.js';
import { angleDifference, clamp, dist } from './utils.js';
import { takeTurkeyHit } from './turkey.js';

const SWING_CYCLE = { rest: 1.2, windup: CONFIG.TELEGRAPH_SECONDS, swing: 0.4 };
const SWINGING = new Set(['swing', 'rollingpin', 'knife']);

export function createTrap(def) {
  const trap = { ...def };
  trap.phase = 'rest';
  trap.timer = SWING_CYCLE.rest;
  trap.heatAcc = 0;
  if (trap.type === 'creak') trap.noiseRadius = CONFIG.NOISE_CREAK;
  else trap.noiseRadius = def.noiseRadius || 0;
  return trap;
}

// Advance swing phases: rest -> windup (telegraph >= 0.5 s) -> swing -> rest.
export function updateHazards(traps, dt) {
  if (!Array.isArray(traps)) return;
  const step = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.05) : 1 / 60;
  for (const trap of traps) {
    if (!trap || !SWINGING.has(trap.type)) continue;
    if (typeof trap.timer !== 'number' || !Number.isFinite(trap.timer)) trap.timer = SWING_CYCLE.rest;
    if (typeof trap.phase !== 'string') trap.phase = 'rest';
    trap.timer -= step;
    if (trap.timer <= 0) {
      if (trap.phase === 'rest') {
        trap.phase = 'windup';
        trap.timer = SWING_CYCLE.windup;
      } else if (trap.phase === 'windup') {
        trap.phase = 'swing';
        trap.timer = SWING_CYCLE.swing;
      } else {
        trap.phase = 'rest';
        trap.timer = SWING_CYCLE.rest;
      }
    }
  }
}

// Is point (x, y) inside the knife/swing arc sector right now?
export function knifeInArc(knife, x, y) {
  if (!knife || typeof knife.x !== 'number') return false;
  const d = dist(knife.x, knife.y, x, y);
  if (d > knife.r) return false;
  const ang = Math.atan2(y - knife.y, x - knife.x);
  const base = typeof knife.angle === 'number' ? knife.angle : 0;
  const arc = typeof knife.arc === 'number' ? knife.arc : CONFIG.KNIFE_ARC;
  return Math.abs(angleDifference(ang, base)) <= arc / 2;
}

function trapTouches(trap, turkey) {
  const d = dist(trap.x, trap.y, turkey.x, turkey.y);
  if (trap.type === 'snare') return d < trap.r + turkey.r;
  if (trap.type === 'oven') return d < 70; // touching the glowing door
  if (trap.type === 'swing' || trap.type === 'rollingpin') {
    return trap.phase === 'swing' && knifeInArc(trap, turkey.x, turkey.y);
  }
  if (trap.type === 'knife') {
    return trap.phase === 'swing' && knifeInArc(trap, turkey.x, turkey.y);
  }
  return false;
}

// First damaging trap touching the turkey, hit applied. Null when none / invulnerable.
export function checkTrapHit(turkey, traps, room) {
  if (!turkey || !Array.isArray(traps)) return null;
  if (turkey.invuln > 0) return null;
  for (const trap of traps) {
    if (!trap || typeof trap.x !== 'number') continue;
    if (!trapTouches(trap, turkey)) continue;
    const result = takeTurkeyHit(turkey, trap.x, trap.y, trap.type, room);
    return { trap, kind: trap.type, ...result };
  }
  return null;
}

// Slow zones (mud/grease) cost speed but never damage.
export function checkTrapSlow(turkey, traps) {
  if (!turkey || !Array.isArray(traps)) return 1;
  for (const trap of traps) {
    if (!trap || (trap.type !== 'mud' && trap.type !== 'grease')) continue;
    if (dist(trap.x, trap.y, turkey.x, turkey.y) < trap.r) return CONFIG.SLOW_MULT;
  }
  return 1;
}

// Oven heat: standing within 90 px drains 1 life per 1.5 s. True when a life drains.
export function ovenHeatDrain(turkey, oven, dt) {
  if (!turkey || !oven) return false;
  const step = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.05) : 1 / 60;
  if (dist(turkey.x, turkey.y, oven.x, oven.y) >= oven.r) return false;
  if (typeof oven.heatAcc !== 'number') oven.heatAcc = 0;
  oven.heatAcc += step;
  if (oven.heatAcc >= CONFIG.OVEN_DRAIN_SECONDS) {
    oven.heatAcc = 0;
    return true;
  }
  return false;
}
