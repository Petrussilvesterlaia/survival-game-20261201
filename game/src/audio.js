// Sound, made from nothing: short WebAudio tones, no files, no network.
//
// Every effect is a few oscillators through one gain node, so the game stays
// silent until the player first interacts (browsers demand that) and stays
// quiet when muted. A tiny tune plays at dawn; a low growl answers the wolves.

let ctx = null;
let muted = false;
let master = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.16;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', slide = 0, delay = 0) {
  if (muted) return;
  const c = ensure();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

function noiseBurst(dur, low = 400, delay = 0) {
  if (muted) return;
  const c = ensure();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.7, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  chop() { noiseBurst(0.09, 900); tone(180, 0.08, 'triangle', -60); },
  mine() { tone(320, 0.07, 'square', -140); noiseBurst(0.06, 1600); },
  pick() { tone(660, 0.12, 'sine', 220); },
  gather() { tone(520, 0.1, 'sine', 160); tone(780, 0.12, 'sine', 120, 0.06); },
  craft() { tone(392, 0.12, 'triangle'); tone(523, 0.14, 'triangle', 0, 0.09); tone(659, 0.18, 'triangle', 0, 0.18); },
  eat() { tone(300, 0.09, 'sine', 120); tone(360, 0.09, 'sine', 120, 0.1); },
  hurt() { tone(140, 0.22, 'sawtooth', -70); },
  wolfDie() { tone(220, 0.3, 'sawtooth', -160); noiseBurst(0.2, 500, 0.05); },
  howl() { tone(420, 0.9, 'sine', 260); tone(630, 0.9, 'sine', 180, 0.15); },
  dawn() { tone(523, 0.25, 'sine'); tone(659, 0.25, 'sine', 0, 0.2); tone(784, 0.4, 'sine', 0, 0.4); },
  dusk() { tone(392, 0.3, 'sine', -60); tone(311, 0.4, 'sine', -40, 0.25); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0, i * 0.16)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'sine', -30, i * 0.2)); },
};
