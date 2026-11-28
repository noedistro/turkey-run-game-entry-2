// main.js — game loop + state machine (TITLE/PLAYING/PAUSED/CAUGHT/ESCAPED).
// Owns requestAnimationFrame, delta-time clamp, state transitions, start/restart/quit.
// Imports everything else; nothing else imports it.
import { CONFIG } from './config.js';
import { addScoreCapped, clamp, computeRunScore, dist } from './utils.js';
import { createInputState, attachInput } from './input.js';
import { buildRoomLayout, doorUnlocked, kitchenWindowReached } from './rooms.js';
import { createTurkey, updateTurkey, turkeyNoiseRing, enterHideSpot } from './turkey.js';
import { createFarmer, updateFarmer, farmerHearsNoise } from './farmer.js';
import { createTrap, updateHazards, checkTrapHit, checkTrapSlow, ovenHeatDrain } from './hazards.js';
import { collectPickupAt } from './pickups.js';
import {
  drawRoomFloor, drawWalls, drawVisionCone, drawNoiseRing, drawTurkeyTopDown,
  drawFarmerTopDown, drawTrap, drawHideSpot, drawCorn, drawBrassKey, drawFeather,
  drawDoor, drawWindow,
} from './art.js';
import { createAudio } from './audio.js';
import { drawHud, hudHitTest } from './hud.js';
import { drawTitleScreen, drawPauseMenu, drawEndScreen, drawHowToSneak, menuHitTest } from './menus.js';
import { stageShot } from './screenshot-states.js';

function stubContext() {
  const methods = ['fillRect', 'strokeRect', 'clearRect', 'beginPath', 'arc', 'ellipse', 'fill', 'stroke', 'moveTo', 'lineTo', 'closePath', 'fillText', 'strokeText', 'save', 'restore', 'translate', 'rotate', 'scale', 'setLineDash', 'clip'];
  const ctx = {};
  for (const m of methods) ctx[m] = () => {};
  ctx.measureText = () => ({ width: 0 });
  return ctx;
}

export function createGame(canvas) {
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : stubContext();
  const game = {
    canvas: canvas || null,
    ctx,
    state: 'TITLE',
    prevState: 'TITLE',
    layout: null,
    roomIndex: 0,
    turkey: null,
    farmer: null,
    traps: [],
    time: 0,
    best: { score: 0, time: null },
    muted: false,
    cam: { x: 0, y: 0 },
    pops: [],
    noiseNow: 0,
    shake: 0,
    frozen: false,
    dashQueued: false,
    prevLunge: false,
    wasSeenHigh: false,
    lastBeat: 0,
    input: createInputState(),
    audio: createAudio(),
    rafId: 0,
    lastTs: 0,

    startRun(seed) {
      const seedN = typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(seed) : (Date.now() % 100000) | 0;
      game.layout = buildRoomLayout(seedN);
      game.roomIndex = 0;
      game.enterRoom(0, true);
      game.time = 0;
      game.state = 'PLAYING';
      game.pops = [];
      game.noiseNow = 0;
      game.shake = 0;
      game.prevLunge = false;
      game.wasSeenHigh = false;
    },

    enterRoom(index, fresh) {
      const room = game.layout.rooms[index];
      game.roomIndex = index;
      game.turkey = fresh ? createTurkey(room.spawn.x, room.spawn.y) : game.turkey;
      if (!fresh) {
        game.turkey.x = room.spawn.x;
        game.turkey.y = room.spawn.y;
        game.turkey.clickTarget = null;
        game.turkey.hidden = false;
      }
      game.turkey.keys = game.turkey.keys || [];
      game.farmer = createFarmer(index, room.waypoints, room.waypoints[0].x, room.waypoints[0].y);
      game.traps = room.traps.map((t) => createTrap(t));
      game.cam.x = clamp(game.turkey.x - 640, 0, room.w - CONFIG.CANVAS_W);
      game.cam.y = clamp(game.turkey.y - 360, 0, room.h - CONFIG.CANVAS_H);
    },

    endRun(result) {
      game.state = result;
      const parts = {
        corn: game.turkey.corn,
        feather: game.turkey.feather ? 1 : 0,
        nearMiss: game.turkey.nearMiss,
        narrowEscape: game.turkey.narrowEscape,
        doorsUnlocked: game.turkey.doorsUnlocked,
        escapeSeconds: result === 'ESCAPED' ? Math.floor(game.time) : 0,
      };
      game.turkey.score = computeRunScore(parts);
      if (game.turkey.score > game.best.score) game.best.score = game.turkey.score;
      if (result === 'ESCAPED') {
        const secs = Math.floor(game.time);
        if (game.best.time === null || secs < game.best.time) game.best.time = secs;
        game.audio.playEscapeFanfare();
      } else {
        game.audio.playCaughtTune();
      }
    },

    quitToTitle() {
      game.state = 'TITLE';
      game.layout = null;
      game.turkey = null;
      game.farmer = null;
      game.traps = [];
    },

    toggleMute() {
      game.muted = !game.muted;
      game.audio.setMuted(game.muted);
    },

    interact() {
      if (game.state !== 'PLAYING' || !game.layout) return;
      const room = game.layout.rooms[game.roomIndex];
      if (room.door) {
        const dx = room.door.x + room.door.w / 2;
        const dy = room.door.y + room.door.h / 2;
        if (dist(game.turkey.x, game.turkey.y, dx, dy) < 70 && doorUnlocked(room.door, game.turkey.keys)) {
          game.turkey.doorsUnlocked += 1;
          game.turkey.score = addScoreCapped(game.turkey.score, CONFIG.DOOR_SCORE);
          game.audio.playDoorUnlock();
          game.enterRoom(room.door.to, false);
          game.pops.push({ text: room.name, x: game.turkey.x, y: game.turkey.y - 60, ttl: 1.6 });
        }
      }
    },

    handleKey(code, down) {
      if (!down) {
        game.input.release(code);
        return;
      }
      if (game.frozen) {
        game.frozen = false;
        game.quitToTitle();
        return;
      }
      const action = game.input.press(code);
      if (!action) return;
      game.audio.ensure();
      if (game.state === 'TITLE') {
        if (action === 'confirm' || action === 'dash') game.startRun();
        else if (action === 'mute') game.toggleMute();
        return;
      }
      if (game.state === 'HOWTO') {
        if (action === 'confirm' || action === 'pause') game.state = game.prevState;
        return;
      }
      if (game.state === 'PLAYING') {
        if (action === 'pause') game.state = 'PAUSED';
        else if (action === 'mute') game.toggleMute();
        else if (action === 'restart') game.startRun();
        else if (action === 'dash') game.dashQueued = true;
        else if (action === 'interact') game.interact();
        return;
      }
      if (game.state === 'PAUSED') {
        if (action === 'pause' || action === 'confirm') game.state = 'PLAYING';
        else if (action === 'restart') game.startRun();
        else if (action === 'mute') game.toggleMute();
        return;
      }
      if (game.state === 'CAUGHT' || game.state === 'ESCAPED') {
        if (action === 'restart' || action === 'confirm') game.startRun();
        else if (action === 'mute') game.toggleMute();
      }
    },

    handleClick(x, y) {
      if (typeof x !== 'number' || typeof y !== 'number') return;
      if (game.frozen) {
        game.frozen = false;
        game.quitToTitle();
        return;
      }
      game.audio.ensure();
      if (game.state === 'TITLE') {
        const hit = menuHitTest('TITLE', x, y);
        if (hit === 'start') game.startRun();
        else if (hit === 'howto') { game.prevState = 'TITLE'; game.state = 'HOWTO'; }
        return;
      }
      if (game.state === 'HOWTO') {
        if (menuHitTest('HOWTO', x, y) === 'back') game.state = game.prevState;
        return;
      }
      if (game.state === 'PLAYING') {
        const hud = hudHitTest(x, y);
        if (hud === 'mute') { game.toggleMute(); return; }
        if (hud === 'pause') { game.state = 'PAUSED'; return; }
        const room = game.layout.rooms[game.roomIndex];
        // Clicking an interactable wins over click-to-move.
        if (room.door) {
          const dx = room.door.x + room.door.w / 2;
          const dy = room.door.y + room.door.h / 2;
          if (dist(x + game.cam.x, y + game.cam.y, dx, dy) < 70) {
            game.interact();
            return;
          }
        }
        game.input.setClickTarget(x + game.cam.x, y + game.cam.y);
        return;
      }
      if (game.state === 'PAUSED') {
        const hit = menuHitTest('PAUSED', x, y);
        if (hit === 'resume') game.state = 'PLAYING';
        else if (hit === 'restart') game.startRun();
        else if (hit === 'howto') { game.prevState = 'PAUSED'; game.state = 'HOWTO'; }
        else if (hit === 'quit') game.quitToTitle();
        return;
      }
      if (game.state === 'CAUGHT' || game.state === 'ESCAPED') {
        const hit = menuHitTest(game.state, x, y);
        if (hit === 'restart') game.startRun();
        else if (hit === 'quit') game.quitToTitle();
      }
    },

    update(dt) {
      if (game.state !== 'PLAYING' || game.frozen || !game.layout) return;
      const step = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.05) : 1 / 60;
      game.time += step;
      const room = game.layout.rooms[game.roomIndex];
      const t = game.turkey;

      // Movement.
      const vec = game.input.moveVector();
      const slowMult = checkTrapSlow(t, game.traps);
      const dash = game.dashQueued;
      game.dashQueued = false;
      const moved = updateTurkey(t, { mx: vec.x, my: vec.y, sneaking: game.input.sneaking(), dash }, room, step, game.time, slowMult);
      if (moved.dashed) game.audio.playDash();
      if (moved.moved && game.time - (game.lastStep || 0) > (t.sneaking ? 0.45 : 0.28)) {
        game.lastStep = game.time;
        game.audio.playFootstep(t.sneaking ? 'sneak' : 'walk');
      }

      // Noise: the farmer hears rings whose edge touches him.
      const ring = turkeyNoiseRing(t, game.time);
      game.noiseNow = ring;
      if (ring > 0) farmerHearsNoise(game.farmer, t.x, t.y, ring);

      // Hiding (rustle only on the moment of hiding, not every frame).
      const wasHidden = t.hidden;
      const nowHidden = enterHideSpot(t, room.hides);
      if (nowHidden && !wasHidden) game.audio.playHideRustle();

      // Pickups (auto-collect on touch).
      const got = collectPickupAt(t, room.pickups);
      if (got) {
        if (got.kind === 'corn') {
          t.corn += 1;
          t.score = addScoreCapped(t.score, CONFIG.CORN_SCORE);
          game.audio.playCorn();
        } else if (got.kind === 'key') {
          t.keys.push(got.keyId);
          game.audio.playKeyChime();
          game.pops.push({ text: 'BRASS KEY!', x: t.x, y: t.y - 50, ttl: 1.4 });
        } else if (got.kind === 'feather') {
          t.feather = true;
          t.score = addScoreCapped(t.score, CONFIG.FEATHER_SCORE);
          t.lives = Math.min(CONFIG.LIVES, t.lives + 1);
          game.audio.playKeyChime();
        }
      }

      // Window = escape (both doors already unlocked behind you).
      if (kitchenWindowReached(game.layout, game.roomIndex, t.x, t.y, t.keys)) {
        game.endRun('ESCAPED');
        return;
      }

      // Traps.
      updateHazards(game.traps, step);
      const hit = checkTrapHit(t, game.traps, room);
      if (hit) {
        game.audio.playHit();
        game.shake = 8;
        game.pops.push({ text: 'OUCH!', x: t.x, y: t.y - 50, ttl: 1 });
        if (hit.result === 'dead') {
          game.endRun('CAUGHT');
          return;
        }
      }
      const oven = game.traps.find((tr) => tr.type === 'oven');
      if (oven && t.invuln <= 0 && ovenHeatDrain(t, oven, step)) {
        t.lives -= 1;
        t.invuln = CONFIG.INVULN_SECONDS;
        game.audio.playOvenRumble();
        game.shake = 8;
        if (t.lives <= 0) {
          game.endRun('CAUGHT');
          return;
        }
      }
      // Creaky boards are loud: stepping on one calls the farmer over.
      for (const tr of game.traps) {
        if (tr.type !== 'creak') continue;
        if (dist(t.x, t.y, tr.x, tr.y) < tr.r + 10) {
          if (!tr.stepped) {
            tr.stepped = true;
            farmerHearsNoise(game.farmer, tr.x, tr.y, CONFIG.NOISE_CREAK);
            game.audio.playCreak();
          }
        } else if (dist(t.x, t.y, tr.x, tr.y) > tr.r + 40) {
          tr.stepped = false;
        }
      }

      // Farmer.
      updateFarmer(game.farmer, t, room, step);
      if (game.farmer.caughtTurkey) {
        game.endRun('CAUGHT');
        return;
      }
      // Escaping a corner lunge = a narrow escape.
      if (game.prevLunge && !game.farmer.lunge) {
        t.narrowEscape += 1;
        t.score = addScoreCapped(t.score, CONFIG.NARROW_ESCAPE_SCORE);
        game.pops.push({ text: 'NARROW ESCAPE! +10', x: t.x, y: t.y - 50, ttl: 1.4 });
        game.audio.playNearMiss();
      }
      game.prevLunge = Boolean(game.farmer.lunge);
      // Near-miss: suspicion was high, then the turkey slips away.
      if (game.farmer.suspicion >= 0.8) game.wasSeenHigh = true;
      if (game.wasSeenHigh && game.farmer.suspicion < 0.3) {
        game.wasSeenHigh = false;
        t.nearMiss += 1;
        t.score = addScoreCapped(t.score, CONFIG.NEAR_MISS_SCORE);
        game.pops.push({ text: 'CLOSE! +5', x: t.x, y: t.y - 50, ttl: 1.2 });
      }
      // Heartbeat in a chase.
      if ((game.farmer.state === 'CHASE' || game.farmer.state === 'CORNER') && game.time - game.lastBeat > 0.55) {
        game.lastBeat = game.time;
        game.audio.playHeartbeat();
      }

      // Pops + shake + camera.
      for (const pop of game.pops) pop.ttl -= step;
      game.pops = game.pops.filter((p) => p.ttl > 0);
      if (game.shake > 0) game.shake = Math.max(0, game.shake - step * 20);
      game.cam.x = clamp(t.x - 640, 0, room.w - CONFIG.CANVAS_W);
      game.cam.y = clamp(t.y - 360, 0, room.h - CONFIG.CANVAS_H);
    },

    drawPlay() {
      const room = game.layout.rooms[game.roomIndex];
      const ctx = game.ctx;
      const shakeX = game.shake > 0 ? Math.sin(game.time * 40) * game.shake : 0;
      const shakeY = game.shake > 0 ? Math.cos(game.time * 34) * game.shake : 0;
      const cam = { x: game.cam.x + shakeX, y: game.cam.y + shakeY };
      drawRoomFloor(ctx, room, cam);
      for (const hide of room.hides) drawHideSpot(ctx, hide, cam);
      for (const p of room.pickups) {
        if (p.taken) continue;
        if (p.kind === 'corn') drawCorn(ctx, p.x, p.y, cam);
        else if (p.kind === 'key') drawBrassKey(ctx, p.x, p.y, cam);
        else if (p.kind === 'feather') drawFeather(ctx, p.x, p.y, cam, game.time);
      }
      drawDoor(ctx, room.door, cam, room.door ? doorUnlocked(room.door, game.turkey.keys) : false);
      drawWindow(ctx, room.window, cam, game.time);
      for (const trap of game.traps) drawTrap(ctx, trap, cam, game.time);
      drawVisionCone(ctx, game.farmer, cam);
      drawFarmerTopDown(ctx, game.farmer, cam);
      drawTurkeyTopDown(ctx, game.turkey, cam, game.time);
      drawNoiseRing(ctx, game.turkey.x, game.turkey.y, game.noiseNow, cam);
      drawHud(ctx, game);
    },

    draw() {
      if (game.state === 'TITLE') drawTitleScreen(game.ctx, game);
      else if (game.state === 'HOWTO') drawHowToSneak(game.ctx, game);
      else if (game.state === 'PAUSED') { game.drawPlay(); drawPauseMenu(game.ctx, game); }
      else if (game.state === 'CAUGHT' || game.state === 'ESCAPED') drawEndScreen(game.ctx, game);
      else game.drawPlay();
    },

    start() {
      const loop = (ts) => {
        const dt = game.lastTs ? (ts - game.lastTs) / 1000 : 1 / 60;
        game.lastTs = ts;
        game.update(dt);
        game.draw();
        game.rafId = typeof requestAnimationFrame !== 'undefined'
          ? requestAnimationFrame(loop)
          : setTimeout(() => loop(performance.now()), 16);
      };
      if (typeof requestAnimationFrame !== 'undefined') game.rafId = requestAnimationFrame(loop);
      else game.rafId = setTimeout(() => loop(typeof performance !== 'undefined' ? performance.now() : 0), 16);
    },
  };
  return game;
}

// Browser boot: only when a real document exists (never at import time).
if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  if (canvas) {
    const game = createGame(canvas);
    attachInput(canvas, game.input, {
      onAction(action, e) {
        if (action === 'dash' && e && e.repeat) return;
        game.handleKey(e.code, true);
      },
      onClick(x, y) {
        game.handleClick(x, y);
      },
    });
    // Keyboard events land on window (canvas focus is unreliable); route them too.
    if (typeof window !== 'undefined') {
      window.__game = game;
      const params = new URLSearchParams(window.location.search || '');
      const shot = params.get('shot');
      const seed = params.get('seed');
      if (shot) {
        stageShot(game, shot, seed ? Number(seed) : 7);
        game.frozen = true;
      }
    }
    game.start();
  }
}
