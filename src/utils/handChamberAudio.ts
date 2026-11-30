/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
// Procedural Web Audio engine for Hand Chamber I ("The Boiler-Line Thruster Rig")
// and Part B ("The Service Alley Loading Dock" Detour Labyrinth).
// 100% Web Audio synthesis — zero external files or CDN dependencies.

export type HandSoundscapeMode = 'shop' | 'detour';

interface HandAudioState {
  ctx: AudioContext | null;
  masterGain: GainNode | null;
  muted: boolean;
  running: boolean;
  mode: HandSoundscapeMode;
  melodyTimer: number | null;
  pipeTimer: number | null;
  steamNode: AudioBufferSourceNode | null;
  steamGain: GainNode | null;
  steamPanner: StereoPannerNode | null;
  steamPanTimer: number | null;
  stepIndex: number;
  panPhase: number;
}

const audioState: HandAudioState = {
  ctx: null,
  masterGain: null,
  muted: false,
  running: false,
  mode: 'shop',
  melodyTimer: null,
  pipeTimer: null,
  steamNode: null,
  steamGain: null,
  steamPanner: null,
  steamPanTimer: null,
  stepIndex: 0,
  panPhase: 0,
};

// Scott Joplin — "Maple Leaf Rag" (1899, Public Domain) — lively detuned tack-piano A-strain motif (Ab major)
// Format: [melodyHz, bassHz]
const MAPLE_LEAF_RAG_SCORE: Array<[number, number]> = [
  // Iconic syncopated rising arpeggio: Ab4 - C5 - Eb5 - Ab5 ...
  [415.3, 103.83],
  [523.25, 0],
  [622.25, 207.65],
  [830.61, 0],
  [523.25, 103.83],
  [622.25, 0],
  [830.61, 207.65],
  [0, 0],
  // Eb7 bounce
  [392.0, 155.56],
  [466.16, 0],
  [554.37, 233.08],
  [783.99, 0],
  [466.16, 155.56],
  [554.37, 0],
  [783.99, 233.08],
  [0, 0],
  // Syncopated Ab6 -> Fb7 stride turn
  [415.3, 103.83],
  [523.25, 0],
  [622.25, 207.65],
  [698.46, 0],
  [622.25, 103.83],
  [523.25, 0],
  [415.3, 207.65],
  [0, 0],
  // Crisp ragtime cadence walkdown
  [622.25, 138.59],
  [698.46, 0],
  [739.99, 207.65],
  [698.46, 0],
  [622.25, 155.56],
  [523.25, 0],
  [466.16, 233.08],
  [415.3, 103.83],
];

// Nocturnal Service Alley muted pipe-and-organ ostinato (D minor loading dock groove)
const ALLEY_DOCK_SCORE: Array<[number, number]> = [
  [293.66, 146.83],
  [0, 0],
  [349.23, 0],
  [329.63, 110.0],
  [293.66, 0],
  [0, 146.83],
  [261.63, 0],
  [293.66, 0],
  [311.13, 116.54],
  [293.66, 0],
  [220.0, 110.0],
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

function stopSteamLayer(): void {
  if (audioState.steamPanTimer !== null) {
    window.clearInterval(audioState.steamPanTimer);
    audioState.steamPanTimer = null;
  }
  if (audioState.steamNode) {
    try {
      audioState.steamNode.stop();
      audioState.steamNode.disconnect();
    } catch {
      // Ignore
    }
    audioState.steamNode = null;
  }
  if (audioState.steamGain) {
    try {
      audioState.steamGain.disconnect();
    } catch {
      // Ignore
    }
    audioState.steamGain = null;
  }
  if (audioState.steamPanner) {
    try {
      audioState.steamPanner.disconnect();
    } catch {
      // Ignore
    }
    audioState.steamPanner = null;
  }
}

function startSteamLayer(ctx: AudioContext, mode: HandSoundscapeMode): void {
  stopSteamLayer();
  if (!audioState.masterGain) return;

  const src = ctx.createBufferSource();
  src.buffer = createPinkNoiseBuffer(ctx, 3);
  src.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = mode === 'detour' ? 920 : 540;
  bp.Q.value = mode === 'detour' ? 2.8 : 1.9;

  const gain = ctx.createGain();
  gain.gain.value = mode === 'detour' ? 0.1 : 0.04;

  src.connect(bp);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = 0;
    bp.connect(panner);
    panner.connect(gain);
    audioState.steamPanner = panner;

    if (mode === 'detour') {
      audioState.steamPanTimer = window.setInterval(() => {
        if (!audioState.running || !audioState.steamPanner || !audioState.ctx) return;
        audioState.panPhase += 0.16;
        const pan = Math.sin(audioState.panPhase) * 0.78;
        audioState.steamPanner.pan.setTargetAtTime(pan, audioState.ctx.currentTime, 0.12);
      }, 135);
    }
  } else {
    bp.connect(gain);
  }

  gain.connect(audioState.masterGain);
  src.start();
  audioState.steamNode = src;
  audioState.steamGain = gain;
}

function playTackPianoNote(ctx: AudioContext, freq: number, vol: number, dur: number): void {
  if (!audioState.masterGain || audioState.muted || freq <= 0) return;
  const now = ctx.currentTime;

  // Bright, slightly detuned honky-tonk tack-piano pair
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2450, now);
  filter.frequency.exponentialRampToValueAtTime(780, now + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  oscA.type = 'triangle';
  oscB.type = 'sawtooth';
  oscA.frequency.setValueAtTime(freq, now);
  oscB.frequency.setValueAtTime(freq * 1.0052, now); // lively tack-piano detune

  const oscBGain = ctx.createGain();
  oscBGain.gain.value = 0.28;

  oscA.connect(filter);
  oscB.connect(oscBGain);
  oscBGain.connect(filter);
  filter.connect(env);
  env.connect(audioState.masterGain);

  oscA.start(now);
  oscB.start(now);
  oscA.stop(now + dur + 0.02);
  oscB.stop(now + dur + 0.02);
}

function playPipeHammerThud(ctx: AudioContext): void {
  if (!audioState.masterGain || audioState.muted) return;
  const now = ctx.currentTime;
  // Rhythmic 54 Hz subterranean pipe-hammer thud
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(54, now);
  osc.frequency.exponentialRampToValueAtTime(41, now + 0.22);

  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.17, now + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0006, now + 0.25);

  osc.connect(g);
  g.connect(audioState.masterGain);
  osc.start(now);
  osc.stop(now + 0.27);
}

function playAlleyNote(ctx: AudioContext, freq: number, vol: number, dur: number): void {
  if (!audioState.masterGain || audioState.muted || freq <= 0) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filt = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  filt.type = 'lowpass';
  filt.frequency.value = 760;

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + 0.03);
  env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  osc.connect(filt);
  filt.connect(env);
  env.connect(audioState.masterGain);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

function clearTimers(): void {
  if (audioState.melodyTimer !== null) {
    window.clearInterval(audioState.melodyTimer);
    audioState.melodyTimer = null;
  }
  if (audioState.pipeTimer !== null) {
    window.clearInterval(audioState.pipeTimer);
    audioState.pipeTimer = null;
  }
}

export function startHandChamberAudio(mode: HandSoundscapeMode, muted: boolean): void {
  audioState.muted = muted;
  audioState.mode = mode;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.04);

  clearTimers();
  audioState.running = true;
  audioState.stepIndex = 0;

  startSteamLayer(ctx, mode);

  if (mode === 'shop') {
    // Lively Maple Leaf Rag tack-piano tempo (~195ms per sixteenth/eighth stride step)
    audioState.melodyTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      const [mel, bass] = MAPLE_LEAF_RAG_SCORE[audioState.stepIndex % MAPLE_LEAF_RAG_SCORE.length];
      if (mel > 0) playTackPianoNote(audioState.ctx, mel, 0.075, 0.28);
      if (bass > 0) playTackPianoNote(audioState.ctx, bass, 0.065, 0.34);
      audioState.stepIndex = (audioState.stepIndex + 1) % MAPLE_LEAF_RAG_SCORE.length;
    }, 195);

    // Rhythmic 54 Hz subterranean pipe-hammer thuds every ~1.17s
    audioState.pipeTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      playPipeHammerThud(audioState.ctx);
    }, 1170);
  } else {
    // Moody Service Alley nocturnal ostinato
    audioState.melodyTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      const [mel, bass] = ALLEY_DOCK_SCORE[audioState.stepIndex % ALLEY_DOCK_SCORE.length];
      if (mel > 0) playAlleyNote(audioState.ctx, mel, 0.065, 0.45);
      if (bass > 0) playAlleyNote(audioState.ctx, bass, 0.055, 0.55);
      audioState.stepIndex = (audioState.stepIndex + 1) % ALLEY_DOCK_SCORE.length;
    }, 380);
  }
}

export function setHandChamberMuted(muted: boolean): void {
  audioState.muted = muted;
  if (audioState.ctx && audioState.masterGain) {
    audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, audioState.ctx.currentTime, 0.03);
  }
}

export function stopHandChamberAudio(): void {
  audioState.running = false;
  clearTimers();
  stopSteamLayer();
}

export function sfxCorkToss(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.1);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  } catch {
    // Ignore
  }
}

export function sfxMugRimBounce(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.08);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore
  }
}

export function sfxMugSink(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(audioState.masterGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  } catch {
    // Ignore
  }
}

export function sfxValveClick(psi: number): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    const pitch = 240 + psi * 4.5;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, now + 0.05);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // Ignore
  }
}

export function sfxSteamHiss(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = createPinkNoiseBuffer(ctx, 0.35);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(hp);
    hp.connect(g);
    g.connect(audioState.masterGain);
    src.start(now);
    src.stop(now + 0.3);
  } catch {
    // Ignore
  }
}

export function sfxHatchTransition(harmonic: boolean): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const notes = harmonic ? [261.63, 329.63, 392.0, 523.25] : [196.0, 185.0, 146.83];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = harmonic ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(harmonic ? 0.15 : 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(audioState.masterGain!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  } catch {
    // Ignore
  }
}

export function sfxHandShardMint(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    [329.63, 415.3, 493.88, 659.25, 830.61, 987.77].forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(g);
      g.connect(audioState.masterGain!);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  } catch {
    // Ignore
  }
}

export function sfxMechanicDuck(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(590, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.14);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1120, now);
    bp.Q.value = 4.0;
    g.gain.setValueAtTime(0.17, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(bp);
    bp.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  } catch {
    // Ignore
  }
}
