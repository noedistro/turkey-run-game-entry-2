// pickups.js — corn / brass keys / golden feather. One job: spawn + collect.
import { CONFIG } from './config.js';
import { dist } from './utils.js';

export function createPickup(kind, x, y, extra = {}) {
  return { kind, x, y, taken: false, ...extra };
}

// Collect the first untaken pickup within reach of the turkey. Null when none.
export function collectPickupAt(turkey, pickups) {
  if (!turkey || !Array.isArray(pickups)) return null;
  for (const p of pickups) {
    if (!p || p.taken) continue;
    if (dist(turkey.x, turkey.y, p.x, p.y) < CONFIG.PICKUP_RADIUS + turkey.r) {
      p.taken = true;
      return p;
    }
  }
  return null;
}

// How many untaken pickups of this kind remain?
export function countPickups(pickups, kind) {
  if (!Array.isArray(pickups)) return 0;
  return pickups.filter((p) => p && p.kind === kind && !p.taken).length;
}
