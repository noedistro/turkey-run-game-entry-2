// art.js — ALL drawing. No game logic, only drawing from passed-in state.
// Every pixel in every screenshot comes from these functions.
import { CONFIG } from './config.js';

// Deterministic speckle hash from integer grid coords (no Math.random in draws).
function hash2(ix, iy) {
  let h = (ix * 73856093) ^ (iy * 19349663);
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function sx(x, cam) { return x - cam.x; }
function sy(y, cam) { return y - cam.y; }

function speckles(ctx, cam, w, h, color, step = 46, alpha = 0.25) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  const x0 = Math.max(0, Math.floor(cam.x / step));
  const y0 = Math.max(0, Math.floor(cam.y / step));
  const x1 = Math.floor((cam.x + 1280) / step);
  const y1 = Math.floor((cam.y + 720) / step);
  for (let ix = x0; ix <= x1; ix += 1) {
    for (let iy = y0; iy <= y1; iy += 1) {
      if (hash2(ix, iy) < 0.45) {
        ctx.fillRect(ix * step - cam.x + hash2(ix, iy + 9) * 20, iy * step - cam.y + hash2(ix + 5, iy) * 20, 5, 4);
      }
    }
  }
  ctx.restore();
}

export function drawFarmyardFloor(ctx, room, cam) {
  ctx.fillStyle = CONFIG.PALETTE.dirt;
  ctx.fillRect(0, 0, 1280, 720);
  speckles(ctx, cam, room.w, room.h, '#8A5A30', 46, 0.4);
  // Grass tufts so no stretch of floor is ever bare.
  ctx.strokeStyle = 'rgba(74,124,58,0.55)';
  ctx.lineWidth = 3;
  const x0 = Math.max(0, Math.floor(cam.x / 90));
  const y0 = Math.max(0, Math.floor(cam.y / 90));
  for (let ix = x0; ix * 90 < cam.x + 1280; ix += 1) {
    for (let iy = y0; iy * 90 < cam.y + 720; iy += 1) {
      if (hash2(ix + 40, iy + 40) < 0.5) {
        const gx = ix * 90 - cam.x + hash2(ix, iy) * 50;
        const gy = iy * 90 - cam.y + hash2(ix + 3, iy) * 50;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 5, gy - 12);
        ctx.moveTo(gx + 4, gy);
        ctx.lineTo(gx + 8, gy - 11);
        ctx.stroke();
      }
    }
  }
  // Dirt patches.
  ctx.fillStyle = 'rgba(122,74,43,0.35)';
  for (let i = 0; i < 8; i += 1) {
    const px = 120 + hash2(i, 3) * (room.w - 240) - cam.x;
    const py = 120 + hash2(7, i) * (room.h - 240) - cam.y;
    ctx.beginPath();
    ctx.ellipse(px, py, 70 + hash2(i, 1) * 60, 40 + hash2(2, i) * 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBarnFloor(ctx, room, cam) {
  ctx.fillStyle = CONFIG.PALETTE.barnWood;
  ctx.fillRect(0, 0, 1280, 720);
  // Wood planks.
  ctx.strokeStyle = 'rgba(60,35,15,0.5)';
  ctx.lineWidth = 3;
  for (let y = 0; y < room.h; y += 72) {
    ctx.beginPath();
    ctx.moveTo(0, y - cam.y);
    ctx.lineTo(1280, y - cam.y);
    ctx.stroke();
  }
  speckles(ctx, cam, room.w, room.h, '#5E3A1E', 60, 0.2);
}

export function drawKitchenFloor(ctx, room, cam) {
  // Checkered tile.
  const tile = 72;
  const x0 = Math.floor(cam.x / tile);
  const y0 = Math.floor(cam.y / tile);
  for (let ix = x0; ix * tile < cam.x + 1280; ix += 1) {
    for (let iy = y0; iy * tile < cam.y + 720; iy += 1) {
      ctx.fillStyle = (ix + iy) % 2 === 0 ? CONFIG.PALETTE.tileLight : CONFIG.PALETTE.tileDark;
      ctx.fillRect(ix * tile - cam.x, iy * tile - cam.y, tile, tile);
    }
  }
}

export function drawRoomFloor(ctx, room, cam) {
  if (room.index === 0) drawFarmyardFloor(ctx, room, cam);
  else if (room.index === 1) drawBarnFloor(ctx, room, cam);
  else drawKitchenFloor(ctx, room, cam);
}

export function drawWalls(ctx, room, cam) {
  for (const w of room.walls) {
    ctx.fillStyle = '#5E3A1E';
    ctx.fillRect(sx(w.x, cam), sy(w.y, cam), w.w, w.h);
    ctx.fillStyle = '#8A5A30';
    ctx.fillRect(sx(w.x, cam), sy(w.y, cam), w.w, 6);
  }
}

export function drawVisionCone(ctx, farmer, cam) {
  const range = CONFIG.CONE_RANGE;
  const half = CONFIG.CONE_HALF_ANGLE;
  const cx = sx(farmer.x, cam);
  const cy = sy(farmer.y, cam);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, range, farmer.facing - half, farmer.facing + half);
  ctx.closePath();
  const chasing = farmer.state === 'CHASE' || farmer.state === 'CORNER';
  ctx.fillStyle = chasing ? CONFIG.PALETTE.coneChase : CONFIG.PALETTE.conePatrol;
  ctx.fill();
  ctx.strokeStyle = chasing ? 'rgba(217,43,43,0.7)' : 'rgba(242,183,5,0.7)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

export function drawNoiseRing(ctx, x, y, r, cam) {
  if (!r || r <= 0) return;
  ctx.save();
  ctx.strokeStyle = CONFIG.PALETTE.noiseRing;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx(x, cam), sy(y, cam), r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawTurkeyTopDown(ctx, turkey, cam, time) {
  const x = sx(turkey.x, cam);
  const y = sy(turkey.y, cam);
  // Blinking while invulnerable.
  if (turkey.invuln > 0 && Math.floor(time * 10) % 2 === 0) return;
  ctx.save();
  ctx.translate(x, y);
  if (turkey.hidden) {
    // Only tail feathers poke out of the hide spot.
    ctx.fillStyle = '#8A5A30';
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.35);
      ctx.beginPath();
      ctx.ellipse(0, -16, 7, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  ctx.rotate(turkey.dir);
  // Fanned tail (7 feathers).
  for (let i = -3; i <= 3; i += 1) {
    ctx.save();
    ctx.rotate(Math.PI + i * 0.28);
    ctx.fillStyle = i % 2 === 0 ? '#8E2A3C' : '#C65D21';
    ctx.beginPath();
    ctx.ellipse(-26, 0, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CONFIG.PALETTE.gold;
    ctx.beginPath();
    ctx.arc(-42, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Round body.
  ctx.fillStyle = '#6B4423';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8A5A30';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  // Beak + wattle (direction of travel).
  ctx.fillStyle = CONFIG.PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(16, -5);
  ctx.lineTo(28, 0);
  ctx.lineTo(16, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#C0392B';
  ctx.beginPath();
  ctx.arc(12, 8, 4, 0, Math.PI * 2);
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(6, -6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1A1A1A';
  ctx.beginPath();
  ctx.arc(7, -6, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Dash cooldown ring.
  if (turkey.dashCooldown > 0 && turkey.dashCooldown < CONFIG.DASH_COOLDOWN) {
    ctx.save();
    ctx.strokeStyle = CONFIG.PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (1 - turkey.dashCooldown / CONFIG.DASH_COOLDOWN)));
    ctx.stroke();
    ctx.restore();
  }
}

export function drawFarmerTopDown(ctx, farmer, cam) {
  const x = sx(farmer.x, cam);
  const y = sy(farmer.y, cam);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(farmer.facing);
  // Boots + legs.
  ctx.fillStyle = '#3B2A1A';
  ctx.fillRect(-14, -12, 22, 7);
  ctx.fillRect(-14, 5, 22, 7);
  // Apron body.
  ctx.fillStyle = '#E8E0D0';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4A7C3A';
  ctx.fillRect(-6, -12, 12, 24);
  // Arms + pitchfork.
  ctx.strokeStyle = '#7A4A2B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(8, -14);
  ctx.lineTo(26, -20);
  ctx.moveTo(8, 14);
  ctx.lineTo(26, 20);
  ctx.stroke();
  ctx.strokeStyle = '#C0C0C0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, -24);
  ctx.lineTo(44, -30);
  ctx.moveTo(30, -16);
  ctx.lineTo(44, -18);
  ctx.stroke();
  // Flat cap.
  ctx.fillStyle = '#2B3A2B';
  ctx.beginPath();
  ctx.arc(4, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(12, -6, 10, 12);
  ctx.restore();
  // State word + suspicion eye above his head.
  const word = farmer.state === 'PATROL' ? '…' : farmer.state === 'SEARCH' ? '?' : farmer.state === 'CHASE' ? '!' : 'GOTCHA!';
  ctx.save();
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#2B1A12';
  ctx.strokeText(word, x + 24, y - 26);
  ctx.fillStyle = farmer.state === 'CHASE' || farmer.state === 'CORNER' ? '#D92B2B' : '#FFF3D6';
  ctx.fillText(word, x + 24, y - 26);
  // Suspicion eye: a ring that fills.
  ctx.strokeStyle = '#2B1A12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y - 34, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = farmer.suspicion > 0.66 ? '#D92B2B' : farmer.suspicion > 0.33 ? CONFIG.PALETTE.gold : '#FFF3D6';
  ctx.beginPath();
  ctx.arc(x, y - 34, 10 * Math.max(0.05, farmer.suspicion), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOven(ctx, trap, cam, time) {
  const x = sx(trap.x, cam);
  const y = sy(trap.y, cam);
  // Pulsing heat ring on the floor.
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.save();
  ctx.strokeStyle = `rgba(255,120,20,${0.35 + 0.3 * pulse})`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, trap.r + 6 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  // Big oven body (200 px wide).
  ctx.fillStyle = '#3B3B3B';
  ctx.fillRect(x - 110, y - 75, 220, 150);
  ctx.fillStyle = '#555555';
  ctx.fillRect(x - 110, y - 75, 220, 18);
  // Glowing door.
  ctx.fillStyle = '#FF7A1A';
  ctx.fillRect(x - 80, y - 45, 160, 90);
  ctx.fillStyle = '#FFD23F';
  ctx.fillRect(x - 60, y - 25, 120, 50);
  ctx.fillStyle = '#C65D21';
  ctx.fillRect(x - 80, y + 45, 160, 12);
  // Heat shimmer lines.
  ctx.strokeStyle = 'rgba(255,200,80,0.8)';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i += 1) {
    const wob = Math.sin(time * 5 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(x + i * 30 + wob, y - 80);
    ctx.lineTo(x + i * 30 - wob, y - 110);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCarvingKnife(ctx, trap, cam, time) {
  const x = sx(trap.x, cam);
  const y = sy(trap.y, cam);
  const base = trap.angle || 0;
  const arc = trap.arc || CONFIG.KNIFE_ARC;
  // Telegraph: the arc sector lights up during wind-up.
  if (trap.phase === 'windup') {
    ctx.save();
    ctx.fillStyle = 'rgba(255,210,63,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, trap.r, base - arc / 2, base + arc / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F2B705';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
  // Blade sweep: during the swing the blade crosses the arc.
  let sweep = 0;
  if (trap.phase === 'swing') sweep = 1 - (trap.timer || 0) / 0.4;
  else if (trap.phase === 'windup') sweep = 0;
  const ang = base - arc / 2 + sweep * arc;
  // Butcher block pivot.
  ctx.save();
  ctx.fillStyle = '#7A4A2B';
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // Blade: long, 180 px, bright steel.
  ctx.fillStyle = '#E8E8E8';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(170, -4);
  ctx.lineTo(185, 0);
  ctx.lineTo(170, 4);
  ctx.lineTo(0, 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2B1A12';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Handle.
  ctx.fillStyle = '#5E3A1E';
  ctx.fillRect(-34, -8, 34, 16);
  // Glint star.
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(150, 0, 6 + 3 * Math.sin(time * 6), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHideSpot(ctx, hide, cam) {
  const x = sx(hide.x, cam);
  const y = sy(hide.y, cam);
  ctx.save();
  if (hide.kind === 'hay') {
    ctx.fillStyle = '#E8B93C';
    ctx.beginPath();
    ctx.ellipse(x, y, 46, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B07A3E';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - 30, y + i * 10);
      ctx.lineTo(x + 30, y + i * 10);
      ctx.stroke();
    }
  } else if (hide.kind === 'sack') {
    ctx.fillStyle = '#C9A86A';
    ctx.beginPath();
    ctx.ellipse(x, y, 40, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7A4A2B';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 10);
    ctx.lineTo(x + 20, y + 10);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#8A5A30';
    ctx.fillRect(x - 40, y - 32, 80, 64);
    ctx.strokeStyle = '#5E3A1E';
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 40, y - 32, 80, 64);
    ctx.beginPath();
    ctx.moveTo(x - 40, y);
    ctx.lineTo(x + 40, y);
    ctx.moveTo(x, y - 32);
    ctx.lineTo(x, y + 32);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCorn(ctx, x, y, cam) {
  const px = sx(x, cam);
  const py = sy(y, cam);
  ctx.save();
  ctx.fillStyle = CONFIG.PALETTE.gold;
  ctx.beginPath();
  ctx.ellipse(px, py, 12, 8, 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CONFIG.PALETTE.green;
  ctx.beginPath();
  ctx.moveTo(px - 12, py + 4);
  ctx.lineTo(px - 20, py + 12);
  ctx.lineTo(px - 6, py + 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBrassKey(ctx, x, y, cam) {
  const px = sx(x, cam);
  const py = sy(y, cam);
  ctx.save();
  ctx.strokeStyle = CONFIG.PALETTE.gold;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(px - 8, py, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + 1, py);
  ctx.lineTo(px + 20, py);
  ctx.moveTo(px + 14, py);
  ctx.lineTo(px + 14, py + 8);
  ctx.moveTo(px + 20, py);
  ctx.lineTo(px + 20, py + 8);
  ctx.stroke();
  ctx.restore();
}

export function drawFeather(ctx, x, y, cam, time) {
  const px = sx(x, cam);
  const py = sy(y, cam) + Math.sin(time * 2) * 3;
  ctx.save();
  ctx.fillStyle = CONFIG.PALETTE.gold;
  ctx.beginPath();
  ctx.ellipse(px, py, 8, 20, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFF3D6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py - 18);
  ctx.lineTo(px, py + 18);
  ctx.stroke();
  ctx.restore();
}

export function drawTrap(ctx, trap, cam, time) {
  const x = sx(trap.x, cam);
  const y = sy(trap.y, cam);
  ctx.save();
  if (trap.type === 'snare') {
    ctx.strokeStyle = '#D9C27A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, trap.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x + trap.r * 0.7, y - trap.r * 0.7, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (trap.type === 'mud' || trap.type === 'grease') {
    ctx.fillStyle = trap.type === 'mud' ? 'rgba(74,48,20,0.8)' : 'rgba(40,40,40,0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, trap.r, trap.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x - 12, y - 8, 6, 0, Math.PI * 2);
    ctx.arc(x + 14, y + 6, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (trap.type === 'creak') {
    ctx.fillStyle = '#A8763E';
    ctx.fillRect(x - 30, y - 14, 60, 28);
    ctx.strokeStyle = '#5E3A1E';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 30, y - 14, 60, 28);
    ctx.fillStyle = '#2B1A12';
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('!', x - 4, y + 7);
  } else if (trap.type === 'swing') {
    // Hanging lantern or hay bale sweeping an arc.
    ctx.strokeStyle = 'rgba(242,183,5,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, trap.r, trap.angle - trap.arc / 2, trap.angle + trap.arc / 2);
    ctx.stroke();
    const swing = trap.phase === 'swing' ? (1 - (trap.timer || 0) / 0.4) : 0;
    const ang = (trap.angle || 0) - trap.arc / 2 + swing * trap.arc;
    const bx = x + Math.cos(ang) * 70;
    const by = y + Math.sin(ang) * 70;
    ctx.strokeStyle = '#7A4A2B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = trap.label === 'lantern' ? '#F2B705' : '#E8B93C';
    ctx.beginPath();
    ctx.arc(bx, by, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (trap.type === 'rollingpin') {
    ctx.strokeStyle = 'rgba(242,183,5,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, trap.r, trap.angle - trap.arc / 2, trap.angle + trap.arc / 2);
    ctx.stroke();
    const swing = trap.phase === 'swing' ? (1 - (trap.timer || 0) / 0.4) : 0;
    const ang = (trap.angle || 0) - trap.arc / 2 + swing * trap.arc;
    ctx.save();
    ctx.translate(x + Math.cos(ang) * 70, y + Math.sin(ang) * 70);
    ctx.rotate(ang);
    ctx.fillStyle = '#C9A86A';
    ctx.fillRect(-34, -9, 68, 18);
    ctx.restore();
  } else if (trap.type === 'oven') {
    drawOven(ctx, trap, cam, time);
  } else if (trap.type === 'knife') {
    drawCarvingKnife(ctx, trap, cam, time);
  }
  ctx.restore();
}

export function drawDoor(ctx, door, cam, unlocked) {
  if (!door) return;
  const x = sx(door.x, cam);
  const y = sy(door.y, cam);
  ctx.save();
  ctx.fillStyle = unlocked ? '#4A7C3A' : '#8E2A3C';
  ctx.fillRect(x, y, door.w, door.h);
  ctx.fillStyle = '#FFF3D6';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(unlocked ? 'OPEN' : 'LOCKED', x - 14, y + door.h / 2 + 7);
  ctx.restore();
}

export function drawWindow(ctx, win, cam, time) {
  if (!win) return;
  const x = sx(win.x, cam);
  const y = sy(win.y, cam);
  ctx.save();
  const glow = 0.7 + 0.3 * Math.sin(time * 2);
  ctx.fillStyle = `rgba(255,240,180,${glow})`;
  ctx.fillRect(x, y, win.w, win.h);
  ctx.fillStyle = '#4A7C3A';
  ctx.beginPath();
  ctx.moveTo(x + 4, y + win.h - 8);
  ctx.lineTo(x + 12, y + 30);
  ctx.lineTo(x + 20, y + win.h - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2B1A12';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FREEDOM', x - 66, y - 10);
  ctx.restore();
}

// Title-screen floor-plan map: all 3 rooms small, route marked in corn-gold.
export function drawFloorPlanMap(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(43,26,18,0.55)';
  ctx.fillRect(x, y, w, h);
  const roomW = (w - 40) / 3;
  const roomH = h - 60;
  const colors = [CONFIG.PALETTE.dirt, CONFIG.PALETTE.barnWood, CONFIG.PALETTE.tileLight];
  const names = ['1 FARMYARD', '2 BARN', '3 KITCHEN'];
  for (let i = 0; i < 3; i += 1) {
    const rx = x + 20 + i * roomW;
    const ry = y + 30;
    ctx.fillStyle = colors[i];
    ctx.fillRect(rx, ry, roomW - 10, roomH);
    ctx.strokeStyle = '#FFF3D6';
    ctx.lineWidth = 3;
    ctx.strokeRect(rx, ry, roomW - 10, roomH);
    // Dark outline so the label reads on every room colour (incl. pale kitchen tile).
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2B1A12';
    ctx.strokeText(names[i], rx + 12, ry + 30);
    ctx.fillStyle = '#FFF3D6';
    ctx.fillText(names[i], rx + 12, ry + 30);
  }
  // Corn-gold route: farmyard -> barn -> kitchen -> window star.
  ctx.strokeStyle = CONFIG.PALETTE.gold;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 30, y + roomH - 20);
  ctx.lineTo(x + w - 50, y + roomH - 20);
  ctx.stroke();
  ctx.fillStyle = CONFIG.PALETTE.gold;
  ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('★', x + w - 62, y + roomH + 6);
  ctx.fillStyle = '#FFF3D6';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FOLLOW THE GOLD — FARMYARD → BARN → KITCHEN → FREEDOM WOODS', x + 20, y + h - 8);
  ctx.restore();
}

// HUD minimap: whole floor plan small, rooms labelled 1/2/3.
export function drawMinimap(ctx, game, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(43,26,18,0.75)';
  ctx.fillRect(x, y, w, h);
  const roomW = (w - 16) / 3;
  const roomH = h - 30;
  game.layout.rooms.forEach((room, i) => {
    const rx = x + 8 + i * roomW;
    const ry = y + 22;
    ctx.fillStyle = i === 0 ? CONFIG.PALETTE.dirt : i === 1 ? CONFIG.PALETTE.barnWood : CONFIG.PALETTE.tileLight;
    ctx.fillRect(rx, ry, roomW - 6, roomH);
    ctx.strokeStyle = i === game.roomIndex ? CONFIG.PALETTE.gold : '#FFF3D6';
    ctx.lineWidth = i === game.roomIndex ? 3 : 1;
    ctx.strokeRect(rx, ry, roomW - 6, roomH);
    ctx.fillStyle = '#2B1A12';
    ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(String(i + 1), rx + 4, ry + 18);
    if (room.door) {
      ctx.fillStyle = game.turkey.keys.includes(room.door.keyId) ? '#4A7C3A' : '#D92B2B';
      ctx.fillRect(rx + roomW - 12, ry + roomH / 2 - 6, 6, 12);
    }
    if (room.window) {
      ctx.fillStyle = '#4A7C3A';
      ctx.fillText('★', rx + roomW - 22, ry + 18);
    }
  });
  // Dots: Giblet gold, Bramwell red.
  const dot = (roomIndex, px, py, color) => {
    const room = game.layout.rooms[roomIndex];
    const rx = x + 8 + roomIndex * roomW;
    const ry = y + 22;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(rx + (px / room.w) * (roomW - 6), ry + (py / room.h) * roomH, 4, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(game.roomIndex, game.turkey.x, game.turkey.y, CONFIG.PALETTE.gold);
  dot(game.farmer.roomIndex, game.farmer.x, game.farmer.y, '#D92B2B');
  ctx.restore();
}
