// WRECKSMITH — audio.js
// All sounds are synthesized with WebAudio: no audio files, no network.
// Thuds, cracks, clangs and booms, each a short burst of filtered noise or
// a falling tone. Silent until the player first clicks (browsers demand it).

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(duration) {
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function burst({ freq = 800, type = 'lowpass', dur = 0.12, gain = 0.25, slideTo = null }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start(t);
  src.stop(t + dur);
}

function tone({ freq = 440, slideTo = null, dur = 0.15, gain = 0.15, type = 'triangle' }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export const sounds = {
  thud(strength = 1) {
    burst({ freq: 220, dur: 0.09, gain: 0.12 * strength });
  },
  crack() {
    burst({ freq: 2400, type: 'bandpass', dur: 0.08, gain: 0.3 });
    tone({ freq: 320, slideTo: 90, dur: 0.12, gain: 0.12, type: 'sawtooth' });
  },
  clang() {
    tone({ freq: 1240, slideTo: 620, dur: 0.18, gain: 0.12, type: 'square' });
    tone({ freq: 1860, slideTo: 930, dur: 0.1, gain: 0.06, type: 'square' });
  },
  snap() {
    burst({ freq: 3200, type: 'highpass', dur: 0.05, gain: 0.25 });
  },
  crumble() {
    burst({ freq: 900, dur: 0.2, gain: 0.3 });
    burst({ freq: 300, dur: 0.25, gain: 0.2 });
  },
  boom() {
    burst({ freq: 400, slideTo: 60, dur: 0.5, gain: 0.5 });
    tone({ freq: 90, slideTo: 30, dur: 0.45, gain: 0.3, type: 'sine' });
  },
  place() {
    tone({ freq: 520, slideTo: 660, dur: 0.07, gain: 0.1 });
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => tone({ freq: f, dur: 0.22, gain: 0.14 }), i * 110);
    });
  },
  click() {
    tone({ freq: 700, dur: 0.04, gain: 0.06 });
  },
};
