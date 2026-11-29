/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
// Synthesized Web Audio sound effects (zero external files or API calls)
let actx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!actx) {
    actx = new AudioCtx();
  }
  if (actx.state === 'suspended') {
    actx.resume().catch(() => {});
  }
  return actx;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    ensureAudio();
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.4);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

export function sfxLaserGood(): void {
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    [520, 780, 1040].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, ctx.currentTime + i * 0.05);
      g.gain.setValueAtTime(0.16, ctx.currentTime + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.05 + 0.22);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.05);
      o.stop(ctx.currentTime + i * 0.05 + 0.23);
    });
  } catch {
    // Ignore Web Audio restriction errors before user gesture
  }
}

export function sfxClusterBonus(crushedCount: number): void {
  try {
    const ctx = ensureAudio();
    if (!ctx || crushedCount <= 0) return;
    const notes = [660, 880, 1174.66, 1567.98];
    const steps = Math.min(crushedCount, notes.length);
    for (let i = 0; i < steps; i++) {
      const start = ctx.currentTime + 0.12 + i * 0.085;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(notes[i], start);
      o.frequency.exponentialRampToValueAtTime(notes[i] * 1.06, start + 0.16);
      g.gain.setValueAtTime(0.18, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(start);
      o.stop(start + 0.25);
    }
  } catch {
    // Ignore Web Audio restriction errors before user gesture
  }
}

export function sfxWrongBuzz(): void {
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(155, ctx.currentTime);
    o.frequency.linearRampToValueAtTime(68, ctx.currentTime + 0.45);
    g.gain.setValueAtTime(0.22, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.48);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.49);
  } catch {
    // Ignore Web Audio restriction errors before user gesture
  }
}

export function sfxCoreGrind(): void {
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Gritty rock-on-ring filtered noise scrape (0.00s -> 0.24s)
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(520, now);
    bandpass.frequency.linearRampToValueAtTime(210, now + 0.24);
    bandpass.Q.setValueAtTime(3.8, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.24, now);
    noiseGain.gain.linearRampToValueAtTime(0.18, now + 0.2);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.27);

    // 2. Frequency-modulated sawtooth metallic grind rattle (0.00s -> 0.24s)
    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const carrierGain = ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(96, now);
    carrier.frequency.linearRampToValueAtTime(62, now + 0.24);

    lfo.type = 'square';
    lfo.frequency.setValueAtTime(42, now);
    lfoGain.gain.setValueAtTime(34, now);

    carrierGain.gain.setValueAtTime(0.16, now);
    carrierGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);
    carrier.connect(carrierGain);
    carrierGain.connect(ctx.destination);

    lfo.start(now);
    carrier.start(now);
    lfo.stop(now + 0.25);
    carrier.stop(now + 0.26);

    // 3. Bounce-off thump right as the asteroid rebounds (0.23s -> 0.36s)
    const bounce = ctx.createOscillator();
    const bounceGain = ctx.createGain();
    bounce.type = 'triangle';
    bounce.frequency.setValueAtTime(165, now + 0.23);
    bounce.frequency.exponentialRampToValueAtTime(58, now + 0.35);
    bounceGain.gain.setValueAtTime(0.001, now);
    bounceGain.gain.setValueAtTime(0.2, now + 0.23);
    bounceGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    bounce.connect(bounceGain);
    bounceGain.connect(ctx.destination);
    bounce.start(now + 0.23);
    bounce.stop(now + 0.37);
  } catch {
    // Ignore Web Audio restriction errors before user gesture
  }
}

export function sfxCountdownTick(finalFive: boolean): void {
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(finalFive ? 980 : 740, now);
    o.frequency.exponentialRampToValueAtTime(finalFive ? 660 : 520, now + 0.09);
    g.gain.setValueAtTime(finalFive ? 0.16 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.11);
  } catch {
    // Ignore Web Audio restriction errors before user gesture
  }
}

export function sfxTimeUp(): void {
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const start = ctx.currentTime + idx * 0.11;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.2, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(start);
      o.stop(start + 0.4);
    });
  } catch {
    // Ignore Web Audio restriction errors before user gesture
  }
}

export function sfxHullReset(): void {
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const freqs = [320, 240, 180, 110];
    freqs.forEach((f, idx) => {
      const start = ctx.currentTime + idx * 0.11;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, start);
      o.frequency.linearRampToValueAtTime(f * 0.72, start + 0.12);
      g.gain.setValueAtTime(0.24, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(start);
      o.stop(start + 0.17);
    });
  } catch {
    // Ignore Web Audio restriction errors before user gesture
  }
}


