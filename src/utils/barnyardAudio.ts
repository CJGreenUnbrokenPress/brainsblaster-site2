/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
// Procedural Web Audio engine for Layer 2: "The Pull-String Barnyard Parlour"
// 100% Web Audio synthesis — zero external audio files or CDN dependencies.
// Strictly cleans up and disconnects all oscillators and timers on stop/unmount.

import { EngineSphereId } from '../data/gymQuest';

export type BarnyardAnimalId = 'cow' | 'rooster' | 'sheep' | 'pig' | 'horse' | 'owl';
export type BarnyardAudioMode = EngineSphereId | 'detour';

interface BarnyardAudioState {
  ctx: AudioContext | null;
  masterGain: GainNode | null;
  muted: boolean;
  running: boolean;
  mode: BarnyardAudioMode;
  loopTimer: number | null;
  stepIndex: number;
  activeNodes: Set<AudioNode>;
  activeSources: Set<AudioScheduledSourceNode>;
  activeTimeouts: Set<number>;
}

const audioState: BarnyardAudioState = {
  ctx: null,
  masterGain: null,
  muted: false,
  running: false,
  mode: 'heart',
  loopTimer: null,
  stepIndex: 0,
  activeNodes: new Set(),
  activeSources: new Set(),
  activeTimeouts: new Set(),
};

// Engine-tuned soft ambient loops (gentle, classroom-safe volume)
// Heart: Cozy music-box lullaby hum (D major pentatonic cradle motif)
const HEART_LULLABY_NOTES = [293.66, 369.99, 440.0, 587.33, 440.0, 369.99, 329.63, 293.66];
// Hand: Steady brass work-bell rhythm (G major forge cadence)
const HAND_WORKBELL_NOTES = [196.0, 293.66, 246.94, 293.66, 220.0, 293.66, 246.94, 196.0];
// Brain: Crisp cobalt telemetry chimes (A minor / C major starlight arpeggio)
const BRAIN_TELEMETRY_NOTES = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880.0, 659.25];
// Detour: Soft hayloft hush (low sparse fifths)
const DETOUR_HAYLOFT_NOTES = [146.83, 0, 220.0, 0, 164.81, 0, 196.0, 0];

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
    audioState.ctx.resume().catch(() => {
      // Ignored until user interaction unlocks audio
    });
  }
  return audioState.ctx;
}

function trackSource(src: AudioScheduledSourceNode, extraNodes: AudioNode[] = []): void {
  audioState.activeSources.add(src);
  extraNodes.forEach((n) => audioState.activeNodes.add(n));
  src.onended = () => {
    audioState.activeSources.delete(src);
    try {
      src.disconnect();
    } catch {
      // Already disconnected
    }
    extraNodes.forEach((n) => {
      audioState.activeNodes.delete(n);
      try {
        n.disconnect();
      } catch {
        // Already disconnected
      }
    });
  };
}

function scheduleAudioTimeout(fn: () => void, delayMs: number): void {
  const id = window.setTimeout(() => {
    audioState.activeTimeouts.delete(id);
    fn();
  }, delayMs);
  audioState.activeTimeouts.add(id);
}

function clearScheduledTimers(): void {
  if (audioState.loopTimer !== null) {
    window.clearInterval(audioState.loopTimer);
    audioState.loopTimer = null;
  }
  audioState.activeTimeouts.forEach((id) => window.clearTimeout(id));
  audioState.activeTimeouts.clear();
}

function stopAndDisconnectActiveNodes(): void {
  audioState.activeSources.forEach((src) => {
    try {
      src.onended = null;
      src.stop();
      src.disconnect();
    } catch {
      // Ignore already stopped sources
    }
  });
  audioState.activeSources.clear();

  audioState.activeNodes.forEach((node) => {
    try {
      node.disconnect();
    } catch {
      // Ignore already disconnected nodes
    }
  });
  audioState.activeNodes.clear();
}

function playAmbientStep(): void {
  if (!audioState.running || audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const step = audioState.stepIndex;
  audioState.stepIndex = (audioState.stepIndex + 1) % 8;

  if (audioState.mode === 'heart') {
    // Warm cozy music-box lullaby hum
    const freq = HEART_LULLABY_NOTES[step];
    const osc = ctx.createOscillator();
    const hum = ctx.createOscillator();
    const g = ctx.createGain();
    const humGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(freq * 0.5, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.036, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);

    humGain.gain.setValueAtTime(0.0001, now);
    humGain.gain.linearRampToValueAtTime(0.016, now + 0.12);
    humGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    osc.connect(g);
    g.connect(audioState.masterGain);
    hum.connect(humGain);
    humGain.connect(audioState.masterGain);

    trackSource(osc, [g]);
    trackSource(hum, [humGain]);
    osc.start(now);
    osc.stop(now + 0.96);
    hum.start(now);
    hum.stop(now + 0.98);
  } else if (audioState.mode === 'hand') {
    // Steady brass work-bell rhythm
    const freq = HAND_WORKBELL_NOTES[step];
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.02, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, now);

    const accent = step % 2 === 0 ? 0.038 : 0.022;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(accent, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

    osc.connect(filter);
    overtone.connect(filter);
    filter.connect(g);
    g.connect(audioState.masterGain);

    trackSource(osc, [filter, g]);
    trackSource(overtone);
    osc.start(now);
    osc.stop(now + 0.62);
    overtone.start(now);
    overtone.stop(now + 0.52);
  } else if (audioState.mode === 'brain') {
    // Crisp cobalt telemetry chime
    const freq = BRAIN_TELEMETRY_NOTES[step];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    osc.connect(g);
    g.connect(audioState.masterGain);

    trackSource(osc, [g]);
    osc.start(now);
    osc.stop(now + 0.48);
  } else {
    // Quiet hayloft detour hush
    const freq = DETOUR_HAYLOFT_NOTES[step];
    if (!freq) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.02, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    osc.connect(g);
    g.connect(audioState.masterGain);
    trackSource(osc, [g]);
    osc.start(now);
    osc.stop(now + 0.94);
  }
}

export function startBarnyardAudio(mode: BarnyardAudioMode, muted: boolean): void {
  audioState.muted = muted;
  audioState.mode = mode;
  clearScheduledTimers();
  stopAndDisconnectActiveNodes();

  const ctx = ensureCtx();
  if (ctx && audioState.masterGain) {
    audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.03);
  }

  audioState.running = true;
  audioState.stepIndex = 0;

  const intervalMs = mode === 'heart' ? 920 : mode === 'hand' ? 680 : mode === 'brain' ? 580 : 1050;
  audioState.loopTimer = window.setInterval(playAmbientStep, intervalMs);
}

export function setBarnyardMuted(muted: boolean): void {
  audioState.muted = muted;
  if (audioState.ctx && audioState.masterGain) {
    audioState.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, audioState.ctx.currentTime, 0.03);
  }
}

export function stopBarnyardAudio(): void {
  audioState.running = false;
  clearScheduledTimers();
  stopAndDisconnectActiveNodes();
}

// ============================================================================
// MECHANICAL TOY & FARM ANIMAL WEB AUDIO SYNTHESIZERS
// ============================================================================

export function sfxRatchetClick(pitchFactor = 1): void {
  if (audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();

  osc.type = 'square';
  osc.frequency.setValueAtTime(980 * pitchFactor, now);
  osc.frequency.exponentialRampToValueAtTime(260 * pitchFactor, now + 0.028);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1650, now);
  filter.Q.setValueAtTime(2.4, now);

  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.14, now + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

  osc.connect(filter);
  filter.connect(g);
  g.connect(audioState.masterGain);

  trackSource(osc, [filter, g]);
  osc.start(now);
  osc.stop(now + 0.035);
}

export function sfxBarnyardAnimal(animal: BarnyardAnimalId): void {
  if (audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  const now = ctx.currentTime;

  if (animal === 'cow') {
    // Warm low horn/formant "Mooo!"
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(132, now);
    osc.frequency.linearRampToValueAtTime(162, now + 0.16);
    osc.frequency.linearRampToValueAtTime(144, now + 0.44);
    osc.frequency.exponentialRampToValueAtTime(106, now + 0.72);

    sub.type = 'triangle';
    sub.frequency.setValueAtTime(66, now);
    sub.frequency.linearRampToValueAtTime(81, now + 0.16);
    sub.frequency.exponentialRampToValueAtTime(53, now + 0.72);

    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(340, now);
    f1.frequency.linearRampToValueAtTime(520, now + 0.18);
    f1.frequency.linearRampToValueAtTime(310, now + 0.7);
    f1.Q.setValueAtTime(3.2, now);

    f2.type = 'lowpass';
    f2.frequency.setValueAtTime(920, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.08);
    g.gain.setValueAtTime(0.24, now + 0.48);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);

    osc.connect(f1);
    sub.connect(f2);
    f1.connect(g);
    f2.connect(g);
    g.connect(audioState.masterGain);

    trackSource(osc, [f1, f2, g]);
    trackSource(sub);
    osc.start(now);
    osc.stop(now + 0.78);
    sub.start(now);
    sub.stop(now + 0.78);
    return;
  }

  if (animal === 'rooster') {
    // Bright brass crow motif: "Cock-a-doodle-doo!"
    const notes: Array<{ t: number; f1: number; f2: number; d: number; vol: number }> = [
      { t: 0.0, f1: 590, f2: 740, d: 0.09, vol: 0.17 },
      { t: 0.11, f1: 740, f2: 880, d: 0.09, vol: 0.18 },
      { t: 0.22, f1: 680, f2: 790, d: 0.08, vol: 0.16 },
      { t: 0.32, f1: 980, f2: 640, d: 0.38, vol: 0.22 },
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f1, now + n.t);
      osc.frequency.exponentialRampToValueAtTime(n.f2, now + n.t + n.d);

      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1600, now + n.t);
      filt.Q.setValueAtTime(1.8, now + n.t);

      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(n.vol, now + n.t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);

      osc.connect(filt);
      filt.connect(g);
      g.connect(audioState.masterGain!);
      trackSource(osc, [filt, g]);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.02);
    });
    return;
  }

  if (animal === 'sheep') {
    // Soft vibrato reed "Baaa!"
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(285, now + 0.56);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(14.5, now);
    lfoGain.gain.setValueAtTime(22, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(980, now);
    filt.Q.setValueAtTime(3.0, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.21, now + 0.04);
    g.gain.setValueAtTime(0.18, now + 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    osc.connect(filt);
    filt.connect(g);
    g.connect(audioState.masterGain);

    trackSource(osc, [lfoGain, filt, g]);
    trackSource(lfo);
    osc.start(now);
    osc.stop(now + 0.64);
    lfo.start(now);
    lfo.stop(now + 0.64);
    return;
  }

  if (animal === 'pig') {
    // Playful double grunt "Oink-Oink!"
    [0, 0.23].forEach((offset) => {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now + offset);
      osc.frequency.exponentialRampToValueAtTime(295, now + offset + 0.08);
      osc.frequency.exponentialRampToValueAtTime(125, now + offset + 0.16);

      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(620, now + offset);
      filt.Q.setValueAtTime(3.6, now + offset);

      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.24, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);

      osc.connect(filt);
      filt.connect(g);
      g.connect(audioState.masterGain!);

      trackSource(osc, [filt, g]);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
    return;
  }

  if (animal === 'horse') {
    // Rising & cascading whinny trill "Neigh!"
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(390, now + 0.62);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(19, now);
    lfoGain.gain.setValueAtTime(38, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1320, now);
    filt.Q.setValueAtTime(2.2, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.05);
    g.gain.setValueAtTime(0.17, now + 0.36);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.66);

    osc.connect(filt);
    filt.connect(g);
    g.connect(audioState.masterGain);

    trackSource(osc, [lfoGain, filt, g]);
    trackSource(lfo);
    osc.start(now);
    osc.stop(now + 0.68);
    lfo.start(now);
    lfo.stop(now + 0.68);
    return;
  }

  // Owl: Hollow wooden flute "Hoo-hoo!"
  const hoots: Array<{ t: number; f1: number; f2: number; d: number }> = [
    { t: 0.0, f1: 452, f2: 432, d: 0.16 },
    { t: 0.23, f1: 410, f2: 348, d: 0.38 },
  ];
  hoots.forEach((h) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(h.f1, now + h.t);
    osc.frequency.exponentialRampToValueAtTime(h.f2, now + h.t + h.d);

    g.gain.setValueAtTime(0.001, now + h.t);
    g.gain.linearRampToValueAtTime(0.22, now + h.t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + h.t + h.d);

    osc.connect(g);
    g.connect(audioState.masterGain!);
    trackSource(osc, [g]);
    osc.start(now + h.t);
    osc.stop(now + h.t + h.d + 0.02);
  });
}

export function sfxBarnyardDuck(): void {
  if (audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  const now = ctx.currentTime;

  [0, 0.14].forEach((offset) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now + offset);
    osc.frequency.exponentialRampToValueAtTime(280, now + offset + 0.11);

    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1180, now + offset);
    filt.Q.setValueAtTime(3.4, now + offset);

    g.gain.setValueAtTime(0.001, now + offset);
    g.gain.linearRampToValueAtTime(0.2, now + offset + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);

    osc.connect(filt);
    filt.connect(g);
    g.connect(audioState.masterGain!);
    trackSource(osc, [filt, g]);
    osc.start(now + offset);
    osc.stop(now + offset + 0.14);
  });
}

export function sfxBarnyardMiss(): void {
  if (audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(215, now);
  osc.frequency.exponentialRampToValueAtTime(128, now + 0.22);

  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.18, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

  osc.connect(g);
  g.connect(audioState.masterGain);
  trackSource(osc, [g]);
  osc.start(now);
  osc.stop(now + 0.27);
}

export function sfxBarnyardRoundClear(roundNumber: number): void {
  if (audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  const now = ctx.currentTime;
  const base = roundNumber === 1 ? 440 : roundNumber === 2 ? 493.88 : 523.25;
  [1, 1.25, 1.5].forEach((mult, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base * mult, now + idx * 0.08);
    g.gain.setValueAtTime(0.001, now + idx * 0.08);
    g.gain.linearRampToValueAtTime(0.16, now + idx * 0.08 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.28);
    osc.connect(g);
    g.connect(audioState.masterGain!);
    trackSource(osc, [g]);
    osc.start(now + idx * 0.08);
    osc.stop(now + idx * 0.08 + 0.3);
  });
}

export function sfxHayloftDoorsOpen(): void {
  if (audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  const now = ctx.currentTime;

  // Low wooden track slide + triumphant farm bell arpeggio
  const rumble = ctx.createOscillator();
  const rg = ctx.createGain();
  rumble.type = 'triangle';
  rumble.frequency.setValueAtTime(92, now);
  rumble.frequency.linearRampToValueAtTime(64, now + 0.65);
  rg.gain.setValueAtTime(0.001, now);
  rg.gain.linearRampToValueAtTime(0.15, now + 0.08);
  rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
  rumble.connect(rg);
  rg.connect(audioState.masterGain);
  trackSource(rumble, [rg]);
  rumble.start(now);
  rumble.stop(now + 0.75);

  const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
  chord.forEach((freq, i) => {
    scheduleAudioTimeout(() => {
      if (audioState.muted || !audioState.ctx || !audioState.masterGain) return;
      const t = audioState.ctx.currentTime;
      const osc = audioState.ctx.createOscillator();
      const g = audioState.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.68);
      osc.connect(g);
      g.connect(audioState.masterGain);
      trackSource(osc, [g]);
      osc.start(t);
      osc.stop(t + 0.72);
    }, 140 + i * 95);
  });
}

export function sfxBarnDoorTransition(isWarm: boolean): void {
  if (audioState.muted) return;
  const ctx = ensureCtx();
  if (!ctx || !audioState.masterGain) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = isWarm ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(isWarm ? 330 : 210, now);
  osc.frequency.exponentialRampToValueAtTime(isWarm ? 523.25 : 145, now + 0.24);

  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.16, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

  osc.connect(g);
  g.connect(audioState.masterGain);
  trackSource(osc, [g]);
  osc.start(now);
  osc.stop(now + 0.3);
}
