/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
// Procedural Web Audio engine for Brain Chamber I ("The Wave-9 Telemetry Observatory")
// and Part B ("The Observatory Darkroom Alley" Detour Labyrinth).
// 100% Web Audio synthesis — zero external files or CDN dependencies.

export type BrainSoundscapeMode = 'observatory' | 'detour';

interface BrainAudioState {
  ctx: AudioContext | null;
  masterGain: GainNode | null;
  muted: boolean;
  running: boolean;
  mode: BrainSoundscapeMode;
  melodyTimer: number | null;
  domeHumOsc: OscillatorNode | null;
  domeHumGain: GainNode | null;
  windNode: AudioBufferSourceNode | null;
  windGain: GainNode | null;
  windPanner: StereoPannerNode | null;
  windPanTimer: number | null;
  stepIndex: number;
  panPhase: number;
}

const audioState: BrainAudioState = {
  ctx: null,
  masterGain: null,
  muted: false,
  running: false,
  mode: 'observatory',
  melodyTimer: null,
  domeHumOsc: null,
  domeHumGain: null,
  windNode: null,
  windGain: null,
  windPanner: null,
  windPanTimer: null,
  stepIndex: 0,
  panPhase: 0,
};

// J.S. Bach — Toccata and Fugue in D Minor, BWV 565 (1704, Public Domain) — crystalline celesta/glass-organ motif
// Format: [melodyHz, pedalHz]
const BACH_TOCCATA_SCORE: Array<[number, number]> = [
  // Iconic opening mordent (A5 - G5 - A5) & descending baroque cascade
  [880.0, 146.83],
  [783.99, 0],
  [880.0, 0],
  [0, 0],
  [783.99, 0],
  [698.46, 0],
  [659.25, 0],
  [587.33, 146.83],
  [554.37, 0],
  [587.33, 0],
  [0, 0],
  [0, 0],
  // Second octave echo (A4 - G4 - A4 ... D4 - C#4 - D4)
  [440.0, 146.83],
  [392.0, 0],
  [440.0, 0],
  [0, 0],
  [349.23, 0],
  [329.63, 0],
  [293.66, 146.83],
  [277.18, 0],
  [293.66, 0],
  [0, 0],
  // Shimmering D-minor / C#dim7 observatory glass-organ arpeggio
  [277.18, 146.83],
  [329.63, 0],
  [392.0, 0],
  [466.16, 0],
  [554.37, 0],
  [659.25, 0],
  [587.33, 146.83],
  [440.0, 0],
  [587.33, 0],
  [0, 0],
];

// Observatory Darkroom Alley pendulum chime ostinato
const DARKROOM_CHIME_SCORE: Array<[number, number]> = [
  [329.63, 110.0],
  [0, 0],
  [392.0, 0],
  [0, 0],
  [369.99, 123.47],
  [0, 0],
  [293.66, 0],
  [0, 0],
  [311.13, 110.0],
  [0, 0],
  [261.63, 0],
  [0, 0],
];

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioState.ctx) {
    audioState.ctx = new AudioCtx();
    audioState.masterGain = audioState.ctx.createGain();
    audioState.masterGain.gain.value = audioState.muted ? 0 : 0.72;
    audioState.masterGain.connect(audioState.ctx.destination);
  }
  if (audioState.ctx.state === 'suspended') {
    audioState.ctx.resume().catch(() => {});
  }
  return audioState.ctx;
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.153852;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
    b6 = white * 0.115926;
  }
  return buffer;
}

function stopAmbientLayers(): void {
  if (audioState.windPanTimer !== null) {
    window.clearInterval(audioState.windPanTimer);
    audioState.windPanTimer = null;
  }
  if (audioState.domeHumOsc) {
    try {
      audioState.domeHumOsc.stop();
      audioState.domeHumOsc.disconnect();
    } catch {
      // Ignore
    }
    audioState.domeHumOsc = null;
  }
  if (audioState.domeHumGain) {
    try {
      audioState.domeHumGain.disconnect();
    } catch {
      // Ignore
    }
    audioState.domeHumGain = null;
  }
  if (audioState.windNode) {
    try {
      audioState.windNode.stop();
      audioState.windNode.disconnect();
    } catch {
      // Ignore
    }
    audioState.windNode = null;
  }
  if (audioState.windGain) {
    try {
      audioState.windGain.disconnect();
    } catch {
      // Ignore
    }
    audioState.windGain = null;
  }
  if (audioState.windPanner) {
    try {
      audioState.windPanner.disconnect();
    } catch {
      // Ignore
    }
    audioState.windPanner = null;
  }
}

function startAmbientLayers(ctx: AudioContext, mode: BrainSoundscapeMode): void {
  stopAmbientLayers();
  if (!audioState.masterGain) return;

  // Soft 56 Hz observatory dome hum
  if (mode === 'observatory') {
    const hum = ctx.createOscillator();
    const humGain = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.value = 56;
    humGain.gain.value = 0.065;
    hum.connect(humGain);
    humGain.connect(audioState.masterGain);
    hum.start();
    audioState.domeHumOsc = hum;
    audioState.domeHumGain = humGain;
  }

  // Gentle night-wind / darkroom stereo vent whispers
  const src = ctx.createBufferSource();
  src.buffer = createPinkNoiseBuffer(ctx, 3);
  src.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = mode === 'detour' ? 740 : 410;
  bp.Q.value = mode === 'detour' ? 3.0 : 2.2;

  const gain = ctx.createGain();
  gain.gain.value = mode === 'detour' ? 0.095 : 0.05;

  src.connect(bp);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = 0;
    bp.connect(panner);
    panner.connect(gain);
    audioState.windPanner = panner;

    if (mode === 'detour') {
      audioState.windPanTimer = window.setInterval(() => {
        if (!audioState.running || !audioState.windPanner || !audioState.ctx) return;
        audioState.panPhase += 0.15;
        const pan = Math.sin(audioState.panPhase) * 0.76;
        audioState.windPanner.pan.setTargetAtTime(pan, audioState.ctx.currentTime, 0.12);
      }, 140);
    }
  } else {
    bp.connect(gain);
  }

  gain.connect(audioState.masterGain);
  src.start();
  audioState.windNode = src;
  audioState.windGain = gain;
}

function playCelestaGlassNote(ctx: AudioContext, freq: number, vol: number, dur: number): void {
  if (!audioState.masterGain || audioState.muted || freq <= 0) return;
  const now = ctx.currentTime;

  // Crystalline celesta / glass-organ pair (fundamental sine + soft 3rd harmonic sparkle)
  const oscFund = ctx.createOscillator();
  const oscHarm = ctx.createOscillator();
  const harmGain = ctx.createGain();
  const env = ctx.createGain();

  oscFund.type = 'sine';
  oscFund.frequency.setValueAtTime(freq, now);

  oscHarm.type = 'triangle';
  oscHarm.frequency.setValueAtTime(freq * 3.0, now);
  harmGain.gain.setValueAtTime(0.14, now);
  harmGain.gain.exponentialRampToValueAtTime(0.008, now + Math.min(0.24, dur * 0.45));

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0007, now + dur);

  oscFund.connect(env);
  oscHarm.connect(harmGain);
  harmGain.connect(env);
  env.connect(audioState.masterGain);

  oscFund.start(now);
  oscHarm.start(now);
  oscFund.stop(now + dur + 0.03);
  oscHarm.stop(now + dur + 0.03);
}

function clearTimers(): void {
  if (audioState.melodyTimer !== null) {
    window.clearInterval(audioState.melodyTimer);
    audioState.melodyTimer = null;
  }
}

export function startBrainChamberAudio(mode: BrainSoundscapeMode, muted: boolean): void {
  audioState.muted = muted;
  audioState.mode = mode;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.04);

  clearTimers();
  audioState.running = true;
  audioState.stepIndex = 0;

  startAmbientLayers(ctx, mode);

  if (mode === 'observatory') {
    audioState.melodyTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      const [mel, ped] = BACH_TOCCATA_SCORE[audioState.stepIndex % BACH_TOCCATA_SCORE.length];
      if (mel > 0) playCelestaGlassNote(audioState.ctx, mel, 0.078, 0.85);
      if (ped > 0) playCelestaGlassNote(audioState.ctx, ped, 0.055, 1.35);
      audioState.stepIndex = (audioState.stepIndex + 1) % BACH_TOCCATA_SCORE.length;
    }, 310);
  } else {
    audioState.melodyTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      const [mel, ped] = DARKROOM_CHIME_SCORE[audioState.stepIndex % DARKROOM_CHIME_SCORE.length];
      if (mel > 0) playCelestaGlassNote(audioState.ctx, mel, 0.06, 0.7);
      if (ped > 0) playCelestaGlassNote(audioState.ctx, ped, 0.045, 0.9);
      audioState.stepIndex = (audioState.stepIndex + 1) % DARKROOM_CHIME_SCORE.length;
    }, 420);
  }
}

export function setBrainChamberMuted(muted: boolean): void {
  audioState.muted = muted;
  if (audioState.ctx && audioState.masterGain) {
    audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, audioState.ctx.currentTime, 0.03);
  }
}

export function stopBrainChamberAudio(): void {
  audioState.running = false;
  clearTimers();
  stopAmbientLayers();
}

export function sfxMirrorRotate(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  } catch {
    // Ignore
  }
}

export function sfxPhotonFire(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.22);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  } catch {
    // Ignore
  }
}

export function sfxPrismSolved(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(audioState.masterGain!);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  } catch {
    // Ignore
  }
}

export function sfxDialSelect(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.06);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  } catch {
    // Ignore
  }
}

export function sfxBrainDoorTransition(harmonic: boolean): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const notes = harmonic ? [329.63, 440.0, 523.25, 659.25] : [246.94, 233.08, 185.0];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = harmonic ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(harmonic ? 0.14 : 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(audioState.masterGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  } catch {
    // Ignore
  }
}

export function sfxBrainShardMint(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    [440.0, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(g);
      g.connect(audioState.masterGain!);
      osc.start(t);
      osc.stop(t + 0.92);
    });
  } catch {
    // Ignore
  }
}

export function sfxEinsteinDuck(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(450, now + 0.13);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1220, now);
    bp.Q.value = 4.0;
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(bp);
    bp.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  } catch {
    // Ignore
  }
}
