// input.js — keyboard + mouse state. Pure mapping + state, DOM wiring kept separate.
import { CONFIG } from './config.js';

const KEY_MAP = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  ShiftLeft: 'sneak',
  ShiftRight: 'sneak',
  Space: 'dash',
  KeyE: 'interact',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
};

export function keyAction(code) {
  if (typeof code !== 'string') return null;
  return KEY_MAP[code] || null;
}

export function createInputState() {
  const held = new Set();
  const state = {
    clickTarget: null,
    lastDashAt: -99,
    press(code) {
      const action = keyAction(code);
      if (!action) return null;
      held.add(code);
      // Any key press cancels click-to-move.
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        state.clickTarget = null;
      }
      return action;
    },
    release(code) {
      held.delete(code);
    },
    isHeld(code) {
      return held.has(code);
    },
    moveVector() {
      let x = 0;
      let y = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
      if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
      if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
      return { x, y };
    },
    sneaking() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    // Dash with a 2 s cooldown. True only when the dash fires.
    tryDash(now) {
      const t = typeof now === 'number' && Number.isFinite(now) ? now : 0;
      if (t - state.lastDashAt >= CONFIG.DASH_COOLDOWN) {
        state.lastDashAt = t;
        return true;
      }
      return false;
    },
    setClickTarget(x, y) {
      if (typeof x === 'number' && typeof y === 'number') {
        state.clickTarget = { x, y };
      }
    },
    reset() {
      held.clear();
      state.clickTarget = null;
      state.lastDashAt = -99;
    },
  };
  return state;
}

// Wire DOM events to an input state. Safe to call only in a browser.
export function attachInput(canvas, state, handlers) {
  if (!canvas || typeof canvas.addEventListener !== 'function') return () => {};
  const onKeyDown = (e) => {
    const action = keyAction(e.code);
    if (!action) return;
    if (action === 'up' || action === 'down' || action === 'space' || action === 'dash') {
      e.preventDefault();
    }
    state.press(e.code);
    if (handlers && typeof handlers.onAction === 'function') handlers.onAction(action, e);
  };
  const onKeyUp = (e) => state.release(e.code);
  const onClick = (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CONFIG.CANVAS_W / rect.width;
    const scaleY = CONFIG.CANVAS_H / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    if (handlers && typeof handlers.onClick === 'function') handlers.onClick(x, y);
  };
  const onBlur = () => state.reset();
  // Keys on window only (canvas focus is unreliable); a key must fire exactly once.
  canvas.addEventListener('click', onClick);
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
  }
  return () => {
    canvas.removeEventListener('click', onClick);
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    }
  };
}
