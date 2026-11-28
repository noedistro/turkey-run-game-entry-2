// hud.js — HUD ONLY (canvas-drawn): score/time/DIST/corn/keys/lives/room/suspicion/minimap.
import { CONFIG } from './config.js';
import { formatTime, metresWalked } from './utils.js';
import { drawMinimap } from './art.js';

export const HUD_BUTTONS = {
  mute: { x: 1228, y: 6, w: 44, h: 34 },
  pause: { x: 1180, y: 6, w: 44, h: 34 },
};

export function hudHitTest(x, y) {
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  for (const [id, b] of Object.entries(HUD_BUTTONS)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return id;
  }
  return null;
}

// Pure text view of the HUD (used by the game and by tests).
export function formatHudLine(game) {
  return {
    score: `SCORE ${game.turkey.score}`,
    time: `TIME ${formatTime(game.time)}`,
    dist: `DIST ${metresWalked(game.turkey.distPx)}m`,
    room: `ROOM ${game.roomIndex + 1}/3 · ${CONFIG.ROOM_NAMES[game.roomIndex]}`,
    corn: `CORN ${game.turkey.corn}/12`,
    keys: `KEYS ${game.turkey.keys.length}/2`,
    lives: game.turkey.lives,
  };
}

function hudText(ctx, text, x, y, size = 22, color = '#FFF3D6') {
  ctx.save();
  ctx.font = `bold ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#2B1A12';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawDrumstick(ctx, x, y, filled) {
  ctx.save();
  ctx.fillStyle = filled ? '#8A5A30' : 'rgba(255,243,214,0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = filled ? '#FFF3D6' : 'rgba(255,243,214,0.25)';
  ctx.fillRect(x + 8, y - 3, 12, 6);
  ctx.beginPath();
  ctx.arc(x + 22, y - 4, 3, 0, Math.PI * 2);
  ctx.arc(x + 22, y + 4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, game) {
  const line = formatHudLine(game);
  // Top bar.
  ctx.save();
  ctx.fillStyle = 'rgba(43,26,18,0.72)';
  ctx.fillRect(0, 0, 1280, 46);
  hudText(ctx, line.score, 16, 30);
  hudText(ctx, line.time, 200, 30);
  hudText(ctx, line.dist, 340, 30);
  hudText(ctx, line.corn, 500, 30);
  hudText(ctx, line.keys, 640, 30);
  hudText(ctx, line.room, 770, 30, 20, CONFIG.PALETTE.gold);
  // Lives (drumsticks).
  for (let i = 0; i < CONFIG.LIVES; i += 1) {
    drawDrumstick(ctx, 1060 + i * 34, 22, i < game.turkey.lives);
  }
  // Mute + pause buttons.
  for (const [id, b] of Object.entries(HUD_BUTTONS)) {
    ctx.fillStyle = 'rgba(255,243,214,0.2)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#FFF3D6';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#FFF3D6';
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(id === 'mute' ? (game.muted ? 'UNMUTE' : 'MUTE').slice(0, 1) === 'U' ? '♪̸' : '♪' : 'II', b.x + 14, b.y + 25);
  }
  ctx.restore();
  // Suspicion eye (bottom-left) + noise indicator.
  ctx.save();
  ctx.fillStyle = 'rgba(43,26,18,0.72)';
  ctx.fillRect(16, 668, 300, 40);
  hudText(ctx, 'SPOTTED?', 26, 695, 20);
  ctx.fillStyle = '#2B1A12';
  ctx.fillRect(150, 678, 140, 18);
  ctx.fillStyle = game.farmer.suspicion > 0.66 ? '#D92B2B' : game.farmer.suspicion > 0.33 ? CONFIG.PALETTE.gold : '#4A7C3A';
  ctx.fillRect(150, 678, 140 * Math.max(0, Math.min(1, game.farmer.suspicion)), 18);
  if (game.noiseNow > 0) hudText(ctx, 'LOUD!', 320, 695, 20, '#FF7A1A');
  ctx.restore();
  // Minimap top-right, below the bar.
  drawMinimap(ctx, game, 1030, 54, 234, 132);
  // Transient pops (DASH! / CLOSE! / NARROW ESCAPE!).
  for (const pop of game.pops) {
    hudText(ctx, pop.text, pop.x - game.cam.x - 30, pop.y - game.cam.y - 40, 26, CONFIG.PALETTE.gold);
  }
  // CHASE banner.
  if (game.farmer.state === 'CHASE' || game.farmer.state === 'CORNER') {
    ctx.save();
    ctx.strokeStyle = 'rgba(217,43,43,0.9)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 1270, 710);
    hudText(ctx, 'SPOTTED!', 540, 120, 44, '#D92B2B');
    ctx.restore();
  }
}
