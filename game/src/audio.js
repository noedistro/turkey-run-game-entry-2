// audio.js — WebAudio synth, no audio files. Every call is guarded:
// without an AudioContext (or before the first gesture) everything is a safe no-op.
import { CONFIG } from './config.js';

function lazyContext() {
  try {
    const Ctor = typeof window !== 'undefined' && window.AudioContext
      ? window.AudioContext
      : typeof globalThis !== 'undefined' && globalThis.AudioContext
        ? globalThis.AudioContext
        : null;
    if (!Ctor) return null;
    return new Ctor();
  } catch (err) {
    return null;
  }
}

export function createAudio() {
  const audio = {
    muted: false,
    ctx: null,
    ensure() {
      if (audio.muted) return null;
      if (!audio.ctx) audio.ctx = lazyContext();
      if (audio.ctx && audio.ctx.state === 'suspended') {
        try {
          const p = audio.ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (err) { /* ignore */ }
      }
      return audio.ctx;
    },
    setMuted(m) {
      audio.muted = Boolean(m);
    },
    toggleMuted() {
      audio.muted = !audio.muted;
      return audio.muted;
    },
    // Music tempo (beats per minute) by farmer state: patrol < search < chase.
    musicTempo(state) {
      if (state === 'CHASE' || state === 'CORNER') return 168;
      if (state === 'SEARCH') return 120;
      return 92;
    },
    heartbeatForState(state) {
      return state === 'CHASE' || state === 'CORNER';
    },
    tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
      const ctx = audio.ensure();
      if (!ctx) return;
      try {
        const t0 = ctx.currentTime + when;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(gain, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (err) { /* never crash the game for sound */ }
    },
    noise(dur, gain = 0.1, filterFreq = 1200) {
      const ctx = audio.ensure();
      if (!ctx) return;
      try {
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = filterFreq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(gain, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        src.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        src.start();
      } catch (err) { /* never crash the game for sound */ }
    },
    playFootstep(mode) {
      if (mode === 'sneak') return; // sneaking is silent
      audio.noise(0.05, 0.05, 500);
    },
    playDash() { audio.noise(0.25, 0.14, 2400); },
    playCorn() { audio.tone(660, 0.09, 'sine', 0.12); audio.tone(880, 0.12, 'sine', 0.12, 0.08); },
    playKeyChime() { audio.tone(523, 0.1, 'triangle', 0.14); audio.tone(784, 0.14, 'triangle', 0.14, 0.09); },
    playDoorUnlock() { audio.noise(0.12, 0.12, 800); audio.tone(392, 0.16, 'triangle', 0.12, 0.1); },
    playSpottedSting() { audio.tone(220, 0.25, 'sawtooth', 0.1); audio.tone(233, 0.25, 'sawtooth', 0.1, 0.02); },
    playOvenRumble() { audio.tone(70, 0.5, 'sine', 0.1); audio.noise(0.4, 0.05, 300); },
    playKnifeSwish() { audio.noise(0.3, 0.12, 4000); },
    playEscapeFanfare() {
      [523, 659, 784, 1047].forEach((f, i) => audio.tone(f, 0.22, 'triangle', 0.14, i * 0.12));
    },
    playCaughtTune() {
      [392, 330, 262, 196].forEach((f, i) => audio.tone(f, 0.25, 'sawtooth', 0.08, i * 0.16));
    },
    playHeartbeat() { audio.tone(55, 0.12, 'sine', 0.16); audio.tone(50, 0.1, 'sine', 0.12, 0.18); },
    playHit() { audio.tone(160, 0.2, 'square', 0.12); audio.noise(0.15, 0.1, 700); },
    playCreak() { audio.tone(180, 0.3, 'sawtooth', 0.06); },
    playClick() { audio.tone(880, 0.05, 'sine', 0.08); },
    playNearMiss() { audio.noise(0.2, 0.1, 3000); },
    playHideRustle() { audio.noise(0.2, 0.08, 900); },
  };
  return audio;
}
