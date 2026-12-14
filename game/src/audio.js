// Tiny WebAudio synth: cast whoosh, splash, bite blip, reel clicks, coin
// chime, snap. No audio files, everything is oscillators and noise.
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
  if (muted) return; const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur);
}
function noise(dur, vol = 0.1, freq = 900) {
  if (muted) return; const c = ac(); if (!c) return;
  const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination); src.start();
}
export const sfx = {
  cast() { noise(0.35, 0.08, 1400); },
  splash(big = false) { noise(big ? 0.5 : 0.3, big ? 0.2 : 0.12, 700); tone(big ? 180 : 260, 0.18, 'sine', 0.08, -120); },
  bite() { tone(880, 0.09, 'square', 0.07); setTimeout(() => tone(1174, 0.12, 'square', 0.07), 90); },
  hook() { tone(520, 0.15, 'triangle', 0.14, 380); },
  reel() { tone(1500 + Math.random() * 500, 0.03, 'square', 0.025); },
  coin() { tone(1318, 0.1, 'triangle', 0.12); setTimeout(() => tone(1760, 0.16, 'triangle', 0.12), 80); },
  snap() { noise(0.15, 0.22, 2600); tone(220, 0.3, 'sawtooth', 0.1, -160); },
  caught() { [659, 880, 1108].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.12), i * 95)); },
  tick(up) { tone(up ? 990 : 660, 0.06, 'sine', 0.035); },
};
