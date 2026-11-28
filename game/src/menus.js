// menus.js — Menus ONLY (canvas-drawn): title, pause, end screens, how-to.
// Buttons are hit-tested on the canvas so menus appear in screenshots.
import { CONFIG } from './config.js';
import { formatTime } from './utils.js';
import { drawFloorPlanMap } from './art.js';

function button(ctx, b, hover) {
  ctx.save();
  ctx.fillStyle = hover ? CONFIG.PALETTE.gold : CONFIG.PALETTE.cranberry;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = '#FFF3D6';
  ctx.lineWidth = 3;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = hover ? '#2B1A12' : '#FFF3D6';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  const tw = ctx.measureText ? ctx.measureText(b.label).width : b.label.length * 14;
  ctx.fillText(b.label, b.x + (b.w - tw) / 2, b.y + 40);
  ctx.restore();
}

function text(ctx, str, x, y, size, color = '#FFF3D6') {
  ctx.save();
  ctx.font = `bold ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2B1A12';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function menuButtons(state) {
  if (state === 'TITLE') {
    return [
      { id: 'start', x: 490, y: 490, w: 300, h: 64, label: 'START' },
      { id: 'howto', x: 490, y: 566, w: 300, h: 56, label: 'HOW TO SNEAK' },
    ];
  }
  if (state === 'PAUSED') {
    return [
      { id: 'resume', x: 490, y: 300, w: 300, h: 60, label: 'RESUME' },
      { id: 'restart', x: 490, y: 372, w: 300, h: 60, label: 'RESTART' },
      { id: 'howto', x: 490, y: 444, w: 300, h: 60, label: 'HOW TO SNEAK' },
      { id: 'quit', x: 490, y: 516, w: 300, h: 60, label: 'QUIT TO TITLE' },
    ];
  }
  if (state === 'CAUGHT' || state === 'ESCAPED') {
    return [
      { id: 'restart', x: 490, y: 520, w: 300, h: 64, label: 'RESTART' },
      { id: 'quit', x: 490, y: 596, w: 300, h: 56, label: 'QUIT TO TITLE' },
    ];
  }
  if (state === 'HOWTO') {
    return [{ id: 'back', x: 490, y: 600, w: 300, h: 56, label: 'BACK' }];
  }
  return [];
}

export function menuHitTest(state, x, y) {
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  for (const b of menuButtons(state)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

export function drawTitleScreen(ctx, game) {
  // Background IS the floor-plan map: all 3 rooms visible on the cover.
  ctx.fillStyle = '#E88A4A';
  ctx.fillRect(0, 0, 1280, 720);
  drawFloorPlanMap(ctx, 90, 190, 1100, 240);
  text(ctx, "GIBLET'S GREAT ESCAPE", 180, 80, 64, CONFIG.PALETTE.gold);
  text(ctx, 'Top-Down Turkey Stealth', 430, 125, 30);
  text(ctx, 'Thanksgiving Eve. The menu has your name on it.', 330, 165, 24);
  text(ctx, "Don't run. SNEAK, Giblet, SNEAK.", 430, 465, 24, CONFIG.PALETTE.gold);
  const best = game.best.score > 0 || game.best.time !== null
    ? `BEST SCORE ${game.best.score} · FASTEST ESCAPE ${game.best.time !== null ? formatTime(game.best.time) : '—'}`
    : 'NO ESCAPE YET — BE THE FIRST';
  text(ctx, best, 380, 690, 22);
  text(ctx, 'WASD move · Shift sneak · Space dash · Click to walk · E interact', 330, 652, 20);
  for (const b of menuButtons('TITLE')) button(ctx, b, false);
}

export function drawPauseMenu(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(43,26,18,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'PAUSED', 560, 200, 56, CONFIG.PALETTE.gold);
  text(ctx, 'Bramwell waits for no turkey. Except now.', 380, 250, 24);
  for (const b of menuButtons('PAUSED')) button(ctx, b, false);
  ctx.restore();
}

export function drawEndScreen(ctx, game) {
  const escaped = game.state === 'ESCAPED';
  ctx.save();
  ctx.fillStyle = escaped ? '#4A7C3A' : '#8E2A3C';
  ctx.fillRect(0, 0, 1280, 720);
  if (escaped) {
    // Freedom Woods: sun + trees + leaping turkey silhouette.
    ctx.fillStyle = '#F2B705';
    ctx.beginPath();
    ctx.arc(1060, 140, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2B5A2B';
    for (let i = 0; i < 6; i += 1) {
      const tx = 120 + i * 200;
      ctx.beginPath();
      ctx.moveTo(tx, 700);
      ctx.lineTo(tx + 60, 420);
      ctx.lineTo(tx + 120, 700);
      ctx.closePath();
      ctx.fill();
    }
    text(ctx, 'GIBLET LIVES!', 420, 150, 64, CONFIG.PALETTE.gold);
    text(ctx, 'Thanksgiving is cancelled — for one turkey.', 330, 210, 28);
    if (game.time < CONFIG.PAR_SECONDS) text(ctx, '★ CLEAN GETAWAY ★', 440, 280, 32, CONFIG.PALETTE.gold);
  } else {
    text(ctx, 'CAUGHT!', 500, 150, 64, '#FFF3D6');
    text(ctx, 'Bramwell is preheating the oven… Sneak again?', 330, 210, 28);
  }
  const stats = `TIME ${formatTime(game.time)} · SCORE ${game.turkey.score} · CORN ${game.turkey.corn}/12 · KEYS ${game.turkey.keys.length}/2 · BEST TIME ${game.best.time !== null ? formatTime(game.best.time) : '—'}`;
  text(ctx, stats, 220, 330, 24);
  text(ctx, 'Press R to sneak again', 480, 470, 24);
  for (const b of menuButtons(game.state)) button(ctx, b, false);
  ctx.restore();
}

export function drawHowToSneak(ctx, game) {
  ctx.save();
  ctx.fillStyle = '#FFF3D6';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#2B1A12';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('HOW TO SNEAK', 460, 90);
  const lines = [
    'WASD / arrows — move freely. No auto-run: every step is yours.',
    'Hold Shift — SNEAK: half speed, silent, no noise ring.',
    'Space — DASH: a loud burst. The farmer hears it from far away.',
    'Click the floor — walk there. Click a door, key or corn to use it.',
    'Yellow cone = the farmer sees you. Red cone = RUN. Hide in hay,',
    'sacks and crates: stay still and he loses your trail.',
    'Find 2 brass keys, unlock 2 doors, dodge the oven and the carving',
    'knife, and slip out the kitchen window to Freedom Woods.',
  ];
  ctx.font = '24px "Trebuchet MS", Verdana, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 140, 170 + i * 44));
  for (const b of menuButtons('HOWTO')) button(ctx, b, false);
  ctx.restore();
}
