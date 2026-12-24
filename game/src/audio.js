// Synthesized WebAudio: no audio files, no network.
let ctx = null, master = null, musicTimer = 0, step = 0;
const SCALE = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, -1];

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur, type = "sine", vol = 0.16, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  pickup: () => { tone(880, 0.12, "sine", 0.14); tone(1318, 0.18, "sine", 0.1); },
  swing: () => tone(520, 0.1, "triangle", 0.07, -320),
  hit: () => tone(180, 0.14, "square", 0.09, -80),
  hurt: () => tone(220, 0.22, "sawtooth", 0.1, -120),
  beacon: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, "sine", 0.15), i * 110)),
  sail: () => tone(392, 0.3, "triangle", 0.1, 130),
  buy: () => { tone(784, 0.1, "sine", 0.12); tone(1046, 0.16, "sine", 0.12); },
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.7, "triangle", 0.15), i * 140)),
};
export function updateMusic(dt, sailing) {
  if (!ctx) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = sailing ? 0.42 : 0.55;
  const n = MELODY[step++ % MELODY.length];
  if (n >= 0) tone(SCALE[n] / 2, 0.5, "triangle", 0.045);
  if (step % 8 === 0) tone(130.8, 1.1, "sine", 0.05);
}
