/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
// Procedural Web Audio engine for Heart Chamber I ("The Triage Parlor")
// and Part B ("The Precinct Alley Office" Detour Labyrinth).
// 100% Web Audio synthesis — zero external files or CDN dependencies.

export type HeartSoundscapeMode = 'triage' | 'detour';

interface HeartAudioState {
  ctx: AudioContext | null;
  masterGain: GainNode | null;
  muted: boolean;
  running: boolean;
  mode: HeartSoundscapeMode;
  melodyTimer: number | null;
  heartbeatTimer: number | null;
  ventNode: AudioBufferSourceNode | null;
  ventGain: GainNode | null;
  ventPanner: StereoPannerNode | null;
  ventPanTimer: number | null;
  stepIndex: number;
  panPhase: number;
}

const audioState: HeartAudioState = {
  ctx: null,
  masterGain: null,
  muted: false,
  running: false,
  mode: 'triage',
  melodyTimer: null,
  heartbeatTimer: null,
  ventNode: null,
  ventGain: null,
  ventPanner: null,
  ventPanTimer: null,
  stepIndex: 0,
  panPhase: 0,
};

// Erik Satie — Gymnopédie No. 1 (1888, Public Domain) — antique music-box D-major 3/4 excerpt
// Format: [melodyHz, chordBassHz, chordMidHz]
const GYMNOPEDIE_SCORE: Array<[number, number, number]> = [
  // Intro waltz ostinato: Gmaj7 -> Dmaj7
  [0, 196.0, 0],
  [0, 293.66, 369.99],
  [0, 0, 0],
  [0, 146.83, 0],
  [0, 277.18, 369.99],
  [0, 0, 0],
  [0, 196.0, 0],
  [0, 293.66, 369.99],
  [0, 0, 0],
  [0, 146.83, 0],
  [0, 277.18, 369.99],
  [0, 0, 0],
  // Iconic serene melody over Gmaj7 -> Dmaj7
  [0, 196.0, 0],
  [739.99, 293.66, 369.99], // F#5
  [880.0, 0, 0],            // A5
  [783.99, 146.83, 0],      // G5
  [739.99, 277.18, 369.99], // F#5
  [554.37, 0, 0],           // C#5
  [493.88, 196.0, 0],       // B4
  [554.37, 293.66, 369.99], // C#5
  [587.33, 0, 0],           // D5
  [440.0, 146.83, 0],       // A4 (held)
  [0, 277.18, 369.99],
  [0, 0, 0],
  [369.99, 196.0, 0],       // F#4 (held)
  [0, 293.66, 369.99],
  [0, 0, 0],
  [0, 146.83, 0],
  [739.99, 277.18, 369.99], // F#5
  [880.0, 0, 0],            // A5
  [783.99, 196.0, 0],       // G5
  [739.99, 293.66, 369.99], // F#5
  [554.37, 0, 0],           // C#5
  [493.88, 146.83, 0],      // B4
  [554.37, 277.18, 369.99], // C#5
  [587.33, 0, 0],           // D5
];

// Camille Saint-Saëns — Danse Macabre Op. 40 (1874, Public Domain) — muted reed-organ motif in G minor
// Format: [melodyHz, bassHz]
const DANSE_MACABRE_SCORE: Array<[number, number]> = [
  // Eerie tritone call (A4 - Eb5) & waltz lilt
  [440.0, 196.0],
  [622.25, 0],
  [440.0, 0],
  [622.25, 196.0],
  [587.33, 0],
  [466.16, 0],
  // Main Danse Macabre theme (D5-G4-G4-G4 / Bb4-G4-G4-G4 / C5-Bb4-A4-G4 / F#4-A4-D5)
  [587.33, 196.0],
  [392.0, 293.66],
  [392.0, 293.66],
  [466.16, 196.0],
  [392.0, 293.66],
  [392.0, 293.66],
  [523.25, 196.0],
  [466.16, 293.66],
  [440.0, 293.66],
  [392.0, 146.83],
  [369.99, 220.0],
  [440.0, 220.0],
  [587.33, 196.0],
  [523.25, 293.66],
  [466.16, 293.66],
  [440.0, 146.83],
  [392.0, 220.0],
  [369.99, 0],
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

function stopVentLayer(): void {
  if (audioState.ventPanTimer !== null) {
    window.clearInterval(audioState.ventPanTimer);
    audioState.ventPanTimer = null;
  }
  if (audioState.ventNode) {
    try {
      audioState.ventNode.stop();
      audioState.ventNode.disconnect();
    } catch {
      // Ignore already stopped source
    }
    audioState.ventNode = null;
  }
  if (audioState.ventGain) {
    try {
      audioState.ventGain.disconnect();
    } catch {
      // Ignore
    }
    audioState.ventGain = null;
  }
  if (audioState.ventPanner) {
    try {
      audioState.ventPanner.disconnect();
    } catch {
      // Ignore
    }
    audioState.ventPanner = null;
  }
}

function startVentLayer(ctx: AudioContext, mode: HeartSoundscapeMode): void {
  stopVentLayer();
  if (!audioState.masterGain) return;

  const src = ctx.createBufferSource();
  src.buffer = createPinkNoiseBuffer(ctx, 3);
  src.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = mode === 'detour' ? 680 : 460;
  bp.Q.value = mode === 'detour' ? 3.2 : 2.1;

  const gain = ctx.createGain();
  gain.gain.value = mode === 'detour' ? 0.095 : 0.055;

  src.connect(bp);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = 0;
    bp.connect(panner);
    panner.connect(gain);
    audioState.ventPanner = panner;

    if (mode === 'detour') {
      audioState.ventPanTimer = window.setInterval(() => {
        if (!audioState.running || !audioState.ventPanner || !audioState.ctx) return;
        audioState.panPhase += 0.14;
        const pan = Math.sin(audioState.panPhase) * 0.72;
        audioState.ventPanner.pan.setTargetAtTime(pan, audioState.ctx.currentTime, 0.12);
      }, 140);
    }
  } else {
    bp.connect(gain);
  }

  gain.connect(audioState.masterGain);
  src.start();
  audioState.ventNode = src;
  audioState.ventGain = gain;
}

function playMusicBoxTine(ctx: AudioContext, freq: number, vol: number, dur: number): void {
  if (!audioState.masterGain || audioState.muted || freq <= 0) return;
  const now = ctx.currentTime;

  const oscFund = ctx.createOscillator();
  const oscOver = ctx.createOscillator();
  const env = ctx.createGain();
  const overGain = ctx.createGain();

  oscFund.type = 'sine';
  oscFund.frequency.setValueAtTime(freq, now);

  // Delicate antique music-box metallic overtone
  oscOver.type = 'triangle';
  oscOver.frequency.setValueAtTime(freq * 2.002, now);
  overGain.gain.setValueAtTime(0.24, now);
  overGain.gain.exponentialRampToValueAtTime(0.01, now + Math.min(0.22, dur * 0.4));

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0006, now + dur);

  oscFund.connect(env);
  oscOver.connect(overGain);
  overGain.connect(env);
  env.connect(audioState.masterGain);

  oscFund.start(now);
  oscOver.start(now);
  oscFund.stop(now + dur + 0.03);
  oscOver.stop(now + dur + 0.03);
}

function playReedOrganNote(ctx: AudioContext, freq: number, vol: number, dur: number): void {
  if (!audioState.masterGain || audioState.muted || freq <= 0) return;
  const now = ctx.currentTime;

  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  oscA.type = 'sawtooth';
  oscB.type = 'triangle';
  oscA.frequency.setValueAtTime(freq, now);
  oscB.frequency.setValueAtTime(freq * 0.996, now);

  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(1080, now);
  filt.Q.value = 1.8;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + 0.025);
  env.gain.setValueAtTime(vol * 0.82, now + dur * 0.65);
  env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  oscA.connect(filt);
  oscB.connect(filt);
  filt.connect(env);
  env.connect(audioState.masterGain);

  oscA.start(now);
  oscB.start(now);
  oscA.stop(now + dur + 0.03);
  oscB.stop(now + dur + 0.03);
}

function playSubterraneanHeartbeat(ctx: AudioContext): void {
  if (!audioState.masterGain || audioState.muted) return;
  const now = ctx.currentTime;
  const offsets = [0, 0.22];
  const peaks = [0.16, 0.095];

  offsets.forEach((offset, idx) => {
    const start = now + offset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(58, start);
    osc.frequency.exponentialRampToValueAtTime(46, start + 0.19);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peaks[idx], start + 0.024);
    g.gain.exponentialRampToValueAtTime(0.0005, start + 0.22);
    osc.connect(g);
    g.connect(audioState.masterGain!);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

function clearTimers(): void {
  if (audioState.melodyTimer !== null) {
    window.clearInterval(audioState.melodyTimer);
    audioState.melodyTimer = null;
  }
  if (audioState.heartbeatTimer !== null) {
    window.clearInterval(audioState.heartbeatTimer);
    audioState.heartbeatTimer = null;
  }
}

export function startHeartChamberAudio(mode: HeartSoundscapeMode, muted: boolean): void {
  audioState.muted = muted;
  audioState.mode = mode;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.04);

  clearTimers();
  audioState.running = true;
  audioState.stepIndex = 0;

  startVentLayer(ctx, mode);

  if (mode === 'triage') {
    // Serene slow waltz beat for Satie's Gymnopédie No. 1 (~640ms per quarter beat)
    audioState.melodyTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      const [mel, bass, mid] = GYMNOPEDIE_SCORE[audioState.stepIndex % GYMNOPEDIE_SCORE.length];
      if (mel > 0) playMusicBoxTine(audioState.ctx, mel, 0.085, 1.35);
      if (bass > 0) playMusicBoxTine(audioState.ctx, bass, 0.055, 1.45);
      if (mid > 0) playMusicBoxTine(audioState.ctx, mid, 0.045, 1.25);
      audioState.stepIndex = (audioState.stepIndex + 1) % GYMNOPEDIE_SCORE.length;
    }, 640);

    // 58 Hz subterranean heartbeat thump (~64 BPM => 938ms period)
    audioState.heartbeatTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      playSubterraneanHeartbeat(audioState.ctx);
    }, 938);
  } else {
    // Muted reed-organ Danse Macabre waltz (~290ms per step)
    audioState.melodyTimer = window.setInterval(() => {
      if (!audioState.running || audioState.muted || !audioState.ctx) return;
      if (audioState.ctx.state === 'suspended') return;
      const [mel, bass] = DANSE_MACABRE_SCORE[audioState.stepIndex % DANSE_MACABRE_SCORE.length];
      if (mel > 0) playReedOrganNote(audioState.ctx, mel, 0.068, 0.34);
      if (bass > 0) playReedOrganNote(audioState.ctx, bass, 0.052, 0.42);
      audioState.stepIndex = (audioState.stepIndex + 1) % DANSE_MACABRE_SCORE.length;
    }, 290);
  }
}

export function setHeartChamberMuted(muted: boolean): void {
  audioState.muted = muted;
  if (audioState.ctx && audioState.masterGain) {
    audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, audioState.ctx.currentTime, 0.03);
  }
}

export function stopHeartChamberAudio(): void {
  audioState.running = false;
  clearTimers();
  stopVentLayer();
}

export function sfxPegJump(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore
  }
}

export function sfxPegCleared(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    [369.99, 440.0, 587.33, 739.99].forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
      osc.connect(g);
      g.connect(audioState.masterGain!);
      osc.start(t);
      osc.stop(t + 0.78);
    });
  } catch {
    // Ignore
  }
}

export function sfxConsoleToggle(active: boolean): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(active ? 540 : 380, now);
    osc.frequency.exponentialRampToValueAtTime(active ? 680 : 310, now + 0.07);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(audioState.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore
  }
}

export function sfxDoorTransition(harmonic: boolean): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const notes = harmonic ? [293.66, 369.99, 440.0, 587.33] : [233.08, 220.0, 185.0];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = harmonic ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(harmonic ? 0.15 : 0.08, t);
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

export function sfxShardMint(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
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

export function sfxDetourDuck(): void {
  if (audioState.muted) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || !audioState.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(430, now + 0.13);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1180, now);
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
