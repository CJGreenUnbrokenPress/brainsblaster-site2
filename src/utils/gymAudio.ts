/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
// Procedural Web Audio engine for the Room C105 After-Hours Gymnasium
// Zero external audio files or CDN dependencies.

interface GymAudioEngine {
  ctx: AudioContext | null;
  masterGain: GainNode | null;
  muted: boolean;
  running: boolean;
  ragtimeTimer: number | null;
  boilerTimer: number | null;
  stepIndex: number;
  lastBoingTime: number;
}

const state: GymAudioEngine = {
  ctx: null,
  masterGain: null,
  muted: false,
  running: false,
  ragtimeTimer: null,
  boilerTimer: null,
  stepIndex: 0,
  lastBoingTime: 0,
};

// Scott Joplin's "The Entertainer" (1902, Public Domain) — soft dusty parlor-piano opening motif & A-theme notes (Hz)
// Each entry: [melodyHz | 0, bassHz | 0, eighthStepDuration]
const ENTERTAINER_SCORE: Array<[number, number]> = [
  // Pickup & iconic octave drop intro
  [587.33, 0], [659.25, 0], [523.25, 0], [440.0, 0],
  [440.0, 0], [493.88, 0], [392.0, 0], [0, 0],
  [293.66, 0], [329.63, 0], [261.63, 0], [220.0, 0],
  [220.0, 0], [246.94, 0], [196.0, 0], [0, 0],
  // Main dusty parlor melody (C major ragtime cadence)
  [293.66, 130.81], [311.13, 0], [329.63, 196.0], [523.25, 0],
  [329.63, 130.81], [523.25, 0], [329.63, 196.0], [523.25, 0],
  [523.25, 130.81], [0, 196.0], [523.25, 130.81], [587.33, 0],
  [622.25, 146.83], [659.25, 0], [523.25, 196.0], [587.33, 0],
  [659.25, 130.81], [493.88, 0], [587.33, 196.0], [523.25, 0],
  [523.25, 130.81], [0, 196.0], [293.66, 130.81], [311.13, 0],
  [329.63, 130.81], [523.25, 0], [329.63, 196.0], [523.25, 0],
  [329.63, 130.81], [523.25, 0], [0, 196.0], [440.0, 174.61],
  [392.0, 130.81], [369.99, 0], [440.0, 146.83], [523.25, 0],
  [659.25, 196.0], [587.33, 0], [523.25, 196.0], [440.0, 0],
  [587.33, 196.0], [0, 146.83], [392.0, 196.0], [0, 0],
];

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!state.ctx) {
    state.ctx = new AudioCtx();
    state.masterGain = state.ctx.createGain();
    state.masterGain.gain.value = state.muted ? 0 : 0.72;
    state.masterGain.connect(state.ctx.destination);
  }
  if (state.ctx.state === 'suspended') {
    state.ctx.resume().catch(() => {});
  }
  return state.ctx;
}

function playParlorPianoNote(ctx: AudioContext, freq: number, vol: number, dur: number): void {
  if (!state.masterGain || state.muted || freq <= 0) return;
  const now = ctx.currentTime;

  // Slightly detuned dusty parlor upright pair through warm low-pass filter
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1650, now);
  filter.frequency.exponentialRampToValueAtTime(640, now + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  oscA.type = 'triangle';
  oscB.type = 'sine';
  oscA.frequency.setValueAtTime(freq, now);
  oscB.frequency.setValueAtTime(freq * 1.0038, now); // subtle aged-piano detune

  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(env);
  env.connect(state.masterGain);

  oscA.start(now);
  oscB.start(now);
  oscA.stop(now + dur + 0.02);
  oscB.stop(now + dur + 0.02);
}

function playBoilerHeartbeat(ctx: AudioContext): void {
  if (!state.masterGain || state.muted) return;
  const now = ctx.currentTime;

  // Distant 52 Hz boiler-room double thump ("lub-dub") beneath gym floorboards
  const pulseOffsets = [0, 0.24];
  const pulsePeaks = [0.16, 0.1];
  pulseOffsets.forEach((offset, idx) => {
    const start = now + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(52, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.2);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(pulsePeaks[idx], start + 0.028);
    gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.24);

    osc.connect(gain);
    gain.connect(state.masterGain!);
    osc.start(start);
    osc.stop(start + 0.26);
  });
}

export function startGymSoundscape(muted: boolean): void {
  state.muted = muted;
  const ctx = ensureContext();
  if (!ctx || !state.masterGain) return;
  state.masterGain.gain.setValueAtTime(muted ? 0 : 0.72, ctx.currentTime);

  if (state.running) return;
  state.running = true;
  state.stepIndex = 0;

  // Gentle dusty ragtime tempo (~215ms per eighth-note step)
  state.ragtimeTimer = window.setInterval(() => {
    if (!state.running || state.muted || !state.ctx) return;
    if (state.ctx.state === 'suspended') return;
    const [mel, bass] = ENTERTAINER_SCORE[state.stepIndex % ENTERTAINER_SCORE.length];
    if (mel > 0) playParlorPianoNote(state.ctx, mel, 0.075, 0.36);
    if (bass > 0) playParlorPianoNote(state.ctx, bass, 0.06, 0.42);
    state.stepIndex = (state.stepIndex + 1) % ENTERTAINER_SCORE.length;
  }, 215);

  // Subtle 52 Hz boiler-room heartbeat every ~1.25s (0.8 Hz)
  state.boilerTimer = window.setInterval(() => {
    if (!state.running || state.muted || !state.ctx) return;
    if (state.ctx.state === 'suspended') return;
    playBoilerHeartbeat(state.ctx);
  }, 1250);
}

export function setGymAudioMuted(muted: boolean): void {
  state.muted = muted;
  if (state.ctx && state.masterGain) {
    state.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, state.ctx.currentTime, 0.03);
  }
}

export function stopGymSoundscape(): void {
  state.running = false;
  if (state.ragtimeTimer !== null) {
    window.clearInterval(state.ragtimeTimer);
    state.ragtimeTimer = null;
  }
  if (state.boilerTimer !== null) {
    window.clearInterval(state.boilerTimer);
    state.boilerTimer = null;
  }
}

export function sfxBeachBallBoing(intensity = 0.6): void {
  if (state.muted) return;
  const nowMs = performance.now();
  if (nowMs - state.lastBoingTime < 85) return;
  state.lastBoingTime = nowMs;

  try {
    const ctx = ensureContext();
    if (!ctx || !state.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const base = 170 + Math.random() * 65;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.13);
    g.gain.setValueAtTime(Math.min(0.12, 0.04 + intensity * 0.07), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(state.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function sfxPickupBall(): void {
  if (state.muted) return;
  try {
    const ctx = ensureContext();
    if (!ctx || !state.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.09);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(state.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  } catch {
    // Ignore
  }
}

export function sfxLaunchShot(): void {
  if (state.muted) return;
  try {
    const ctx = ensureContext();
    if (!ctx || !state.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.15);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(state.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // Ignore
  }
}

export function sfxStripedSqueak(): void {
  if (state.muted) return;
  try {
    const ctx = ensureContext();
    if (!ctx || !state.masterGain) return;
    const now = ctx.currentTime;
    [760, 980].forEach((startFreq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 1.48, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 0.72, t + 0.11);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g);
      g.connect(state.masterGain!);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  } catch {
    // Ignore
  }
}

export function sfxSolidSphereChime(dunkedCount: number): void {
  if (state.muted) return;
  try {
    const ctx = ensureContext();
    if (!ctx || !state.masterGain) return;
    const now = ctx.currentTime;
    const chords = [
      [392.0, 493.88, 587.33, 783.99],
      [440.0, 554.37, 659.25, 880.0],
      [523.25, 659.25, 783.99, 1046.5],
    ];
    const notes = chords[Math.max(0, Math.min(2, dunkedCount - 1))];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.17, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(state.masterGain!);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  } catch {
    // Ignore
  }
}

export function sfxWallSlideOpen(): void {
  if (state.muted) return;
  try {
    const ctx = ensureContext();
    if (!ctx || !state.masterGain) return;
    const now = ctx.currentTime;

    // Low mechanical bulkhead slide rumble
    const rum = ctx.createOscillator();
    const rGain = ctx.createGain();
    rum.type = 'sawtooth';
    rum.frequency.setValueAtTime(68, now);
    rum.frequency.linearRampToValueAtTime(48, now + 1.15);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(190, now);
    rGain.gain.setValueAtTime(0.14, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    rum.connect(filt);
    filt.connect(rGain);
    rGain.connect(state.masterGain);
    rum.start(now);
    rum.stop(now + 1.3);

    // Ascending brass harmonic reveal chord
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      const t = now + 0.35 + idx * 0.1;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(g);
      g.connect(state.masterGain!);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  } catch {
    // Ignore
  }
}

export function sfxDuckQuack(): void {
  if (state.muted) return;
  try {
    const ctx = ensureContext();
    if (!ctx || !state.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.Q.setValueAtTime(4.2, now);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(bp);
    bp.connect(g);
    g.connect(state.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // Ignore
  }
}
