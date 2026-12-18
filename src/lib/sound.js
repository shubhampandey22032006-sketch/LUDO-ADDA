let ctx = null;
let muted = localStorage.ludo_mute === '1';

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.12, type = 'sine', vol = 0.1, when = 0) {
  if (muted) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + when;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur);
}

// Browsers block audio until the first tap, so the context is created on the first pointer event.
document.addEventListener('pointerdown', () => audio(), { once: true });

export const sfx = {
  roll: () => { for (let i = 0; i < 6; i++) tone(260 + Math.random() * 380, 0.05, 'triangle', 0.07, i * 0.05); },
  move: () => tone(540, 0.08, 'sine', 0.1),
  capture: () => { tone(220, 0.18, 'sawtooth', 0.06); tone(110, 0.3, 'square', 0.04, 0.06); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, i * 0.13)),
};

export function toggleMute() {
  muted = !muted;
  localStorage.ludo_mute = muted ? '1' : '0';
  return muted;
}

export const isMuted = () => muted;
