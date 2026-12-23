// Everything is synthesised: V-twin engine, fireworks and a music-box "Silent Night" (public domain).
let ctx, out, music, noise, engine, timer;

export function start(rideSeconds) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || ctx) return;
  try {
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.9; out.connect(comp);
    // small hall reverb
    const len = ctx.sampleRate * 2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const conv = ctx.createConvolver(), wet = ctx.createGain();
    conv.buffer = ir; wet.gain.value = 0.35;
    music = ctx.createGain(); music.gain.value = 0.75;
    music.connect(out); music.connect(conv); conv.connect(wet); wet.connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    ride(rideSeconds);
    nextTime = ctx.currentTime + 0.6;
    timer = setInterval(schedule, 100);
  } catch { ctx = null; }
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

function burst(t, dur, type, f0, f1, vol, attack = 0.02) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = type;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

// The V-twin "potato-potato": two uneven firing pulses per engine cycle, looped and pitched by playbackRate.
function ride(dur, vol = 0.2) {
  const t = ctx.currentTime, sr = ctx.sampleRate, L = Math.floor(sr / 9), b = ctx.createBuffer(1, L, sr), d = b.getChannelData(0);
  for (const [at, amp] of [[0, 1], [0.42, 0.85]]) {
    const o = Math.floor(at * L);
    for (let i = 0; i < L; i++) { const s = i / sr; d[(o + i) % L] += amp * Math.exp(-s * 45) * (Math.sin(s * 2 * Math.PI * 72) + 0.5 * Math.sin(s * 2 * Math.PI * 151) + 0.25 * (Math.random() * 2 - 1)); }
  }
  engine = ctx.createBufferSource(); engine.buffer = b; engine.loop = true;
  const lp = ctx.createBiquadFilter(), g = ctx.createGain(), r = engine.playbackRate;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1500, t + dur * 0.7);
  r.setValueAtTime(0.9, t);
  const gears = 4;
  for (let i = 0; i < gears; i++) {
    const a = t + 0.25 + (i * (dur - 0.7)) / gears, e = t + 0.25 + ((i + 1) * (dur - 0.7)) / gears;
    r.linearRampToValueAtTime(1.5 + i * 0.12, a + 0.09);
    r.linearRampToValueAtTime(2.7 + i * 0.22, e - 0.05);
  }
  r.linearRampToValueAtTime(1, t + dur + 0.6);
  g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.12);
  g.gain.setValueAtTime(vol, t + dur); g.gain.exponentialRampToValueAtTime(vol * 0.3, t + dur + 0.8); g.gain.exponentialRampToValueAtTime(1e-4, t + dur + 2.4);
  engine.connect(lp); lp.connect(g); g.connect(out); engine.start(t); engine.stop(t + dur + 2.5);
}

const N = m => 440 * 2 ** ((m - 69) / 12);
function bell(m, t, vol, ring = 1) {
  for (const [k, a, d] of [[1, 1, 0.9], [2, 0.3, 0.5], [5.4, 0.08, 0.12]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = N(m) * k;
    g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.006); g.gain.exponentialRampToValueAtTime(1e-4, t + d * ring + 0.2);
    o.connect(g); g.connect(music); o.start(t); o.stop(t + d * ring + 0.3);
  }
}
const chords = { C: [48, 55, 60, 64], G: [43, 50, 55, 59], F: [41, 48, 53, 57] };
const bars = 'CCCCGGCCFFCCFFCCGGCCCGCC';
// one string per bar, six eighth-notes: note name = hit, "." = hold
const tune = 'g..ag. e..... g..ag. e..... D...D. b..... C...C. g..... a...a. C..ba. g..ag. e..... a...a. C..ba. g..ag. e..... D...D. F..Db. C..... E..... C..ge. g..fd. c..... ......'
  .split(' ').join('');
const pitch = { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72, D: 74, E: 76, F: 77 };
let pos = 0, nextTime = 0;
const step = 0.36;
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.5) {
    const c = chords[bars[Math.floor(pos / 6)]], k = tune[pos];
    bell(c[[0, 1, 2, 3, 2, 1][pos % 6]], nextTime, 0.045);
    if (pitch[k]) bell(pitch[k] + 12, nextTime, 0.1, 2);
    pos = (pos + 1) % tune.length; nextTime += step;
  }
}

export function arrive() { if (ctx) { const t = ctx.currentTime; [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => bell(m, t + i * 0.07, 0.05, 3)); } }
export function open() {
  if (!ctx) return;
  const t = ctx.currentTime;
  burst(t, 1.5, 'bandpass', 400, 2400, 0.05, 0.3);
  [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => bell(m + 12, t + i * 0.08, 0.05, 3));
  ride(3.2, 0.1);
}
export function boom(v = 1) {
  if (!ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.4);
  g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(0.14 * v, t + 0.02); g.gain.exponentialRampToValueAtTime(1e-4, t + 0.8);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.9);
  burst(t, 1, 'lowpass', 600, 140, 0.05 * v);
  for (let i = 0; i < 8; i++) burst(t + 0.25 + Math.random() * 0.8, 0.05, 'highpass', 3200, 5200, 0.012 * v, 0.004);
}
