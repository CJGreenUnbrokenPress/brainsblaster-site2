/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EngineSphereId,
  EVOCRUSH_URL,
  GymQuestProgress,
  mintBrainShardToken,
  mintHandShardToken,
  mintHeartShardToken,
  SANCTUM_URL,
  saveGymQuestProgress,
} from '../data/gymQuest';
import { SanctumDecoyIcon, SanctumDoorwaySvg, SanctumEngineIcon } from './SanctumEmblems';
import {
  BarnyardAnimalId,
  setBarnyardMuted,
  sfxBarnDoorTransition,
  sfxBarnyardAnimal,
  sfxBarnyardDuck,
  sfxBarnyardMiss,
  sfxBarnyardRoundClear,
  sfxHayloftDoorsOpen,
  sfxRatchetClick,
  startBarnyardAudio,
  stopBarnyardAudio,
} from '../utils/barnyardAudio';

export interface BarnyardLayer2Props {
  activeEngine: EngineSphereId;
  questProgress: GymQuestProgress;
  calmLights: boolean;
  muted: boolean;
  heartMintParams?: { solvedPods: number[]; dialBpm: number };
  handMintParams?: { portPsi: number; centerPsi: number; starboardPsi: number };
  onToggleCalmLights: () => void;
  onToggleMuted: () => void;
  onProgressChange: (next: GymQuestProgress) => void;
  onReturnToHallway: () => void;
}

type BarnyardView = 'wheel' | 'detour' | 'hayloft' | 'reliquary';
type WheelPhase = 'ready' | 'winding' | 'playing' | 'input' | 'round_clear' | 'opening_doors';

interface AnimalWedgeMeta {
  id: BarnyardAnimalId;
  name: string;
  shortName: string;
  soundWord: string;
  caption: string;
  wedgeBg: string;
  wedgeLit: string;
  accent: string;
  index: number;
}

const ANIMAL_WEDGES: readonly AnimalWedgeMeta[] = [
  {
    id: 'cow',
    name: 'Spotted Dairy Cow',
    shortName: 'Cow',
    soundWord: 'MOO!',
    caption: 'THE COW SAYS... MOO!',
    wedgeBg: '#e7f2d9',
    wedgeLit: '#fef08a',
    accent: '#15803d',
    index: 0,
  },
  {
    id: 'rooster',
    name: 'Red Barn Rooster',
    shortName: 'Rooster',
    soundWord: 'COCK-A-DOODLE-DOO!',
    caption: 'THE ROOSTER SAYS... COCK-A-DOODLE-DOO!',
    wedgeBg: '#fdebc8',
    wedgeLit: '#fde047',
    accent: '#b91c1c',
    index: 1,
  },
  {
    id: 'sheep',
    name: 'Woolly Pasture Sheep',
    shortName: 'Sheep',
    soundWord: 'BAA!',
    caption: 'THE SHEEP SAYS... BAA!',
    wedgeBg: '#dff2fb',
    wedgeLit: '#bae6fd',
    accent: '#0369a1',
    index: 2,
  },
  {
    id: 'pig',
    name: 'Pink Mud-Pen Pig',
    shortName: 'Pig',
    soundWord: 'OINK-OINK!',
    caption: 'THE PIG SAYS... OINK-OINK!',
    wedgeBg: '#fce3e8',
    wedgeLit: '#fbcfe8',
    accent: '#be185d',
    index: 3,
  },
  {
    id: 'horse',
    name: 'Dapple Work Horse',
    shortName: 'Horse',
    soundWord: 'NEIGH!',
    caption: 'THE HORSE SAYS... NEIGH!',
    wedgeBg: '#f4e3cc',
    wedgeLit: '#fed7aa',
    accent: '#9a3412',
    index: 4,
  },
  {
    id: 'owl',
    name: 'Midnight Barn Owl',
    shortName: 'Owl',
    soundWord: 'HOO-HOO!',
    caption: 'THE OWL SAYS... HOO-HOO!',
    wedgeBg: '#dde2f8',
    wedgeLit: '#c7d2fe',
    accent: '#3730a3',
    index: 5,
  },
];

const ROUND_LENGTHS = [3, 4, 5] as const;

const ENGINE_THEME: Record<
  EngineSphereId,
  {
    doorNumber: string;
    engineTag: string;
    engineClass: string;
    glowHex: string;
    glowRgb: string;
    trimHex: string;
    warmDoorTitle: string;
    warmDoorKicker: string;
    lanternDesc: string;
    reliquaryTitle: string;
    reliquaryClearedLabel: string;
    shardLabel: string;
    bridgeEyebrow: string;
    bridgeClueHtml: React.ReactNode;
    reliquarySummary: string;
  }
> = {
  heart: {
    doorNumber: 'DOOR 1 • ENGINE I',
    engineTag: 'ENGINE I • HEART BARNYARD PARLOUR',
    engineClass: 'engine-heart',
    glowHex: '#FB7185',
    glowRgb: '251, 113, 133',
    trimHex: '#E11D48',
    warmDoorTitle: 'Warm Crimson Barn Door',
    warmDoorKicker: 'WARM CRIMSON LANTERN • ENGINE I',
    lanternDesc: 'Warm crimson barn-lantern glow & cozy music-box lullaby hum',
    reliquaryTitle: 'Heart Shard I Minted',
    reliquaryClearedLabel: 'Heart Door: CLEARED',
    shardLabel: 'CRYPTOGRAPHIC HEART SHARD I TOKEN',
    bridgeEyebrow: 'CROSS-DOMAIN BRIDGE CLUE #1',
    bridgeClueHtml: (
      <>
        📡 SIGNAL TO THE STARLIGHT DRIVE-IN (<code>evocrush.com</code> — Heart Door): When weaving
        the Symbiosis Loom, set the Mutualism Pulse Ratio to{' '}
        <strong>3 Crimson Beats : 2 Amber Beats</strong>.
      </>
    ),
    reliquarySummary:
      'Layer 1 Triage Parlor and Layer 2 Pull-String Barnyard Parlour cleared! Mara, Tomás, and Lin hold steady at 64 BPM and the Red Hayloft Doors stand wide open.',
  },
  hand: {
    doorNumber: 'DOOR 2 • ENGINE II',
    engineTag: 'ENGINE II • HAND BARNYARD PARLOUR',
    engineClass: 'engine-hands',
    glowHex: '#FBBF24',
    glowRgb: '251, 191, 36',
    trimHex: '#D97706',
    warmDoorTitle: 'Warm Forged-Amber Barn Door',
    warmDoorKicker: 'WARM AMBER LANTERN • ENGINE II',
    lanternDesc: 'Forged amber lantern glow & steady brass work-bell rhythm',
    reliquaryTitle: 'Hand Shard I Minted',
    reliquaryClearedLabel: 'Hand Door: CLEARED',
    shardLabel: 'CRYPTOGRAPHIC HAND SHARD I TOKEN',
    bridgeEyebrow: 'CROSS-DOMAIN BRIDGE CLUE #1',
    bridgeClueHtml: (
      <>
        📡 DISPATCH TO STARLIGHT CONCESSION (<code>evocrush.com</code> — Hand Door): On the Winter
        Granary Scale, balance{' '}
        <strong>4 Winter Survival Measures : 4 Spring Seed Measures</strong> — and leave greedy
        hoard bullion off the beam.
      </>
    ),
    reliquarySummary:
      'Layer 1 Boiler-Line Thruster Rig (45 / 30 / 45 PSI) and Layer 2 Pull-String Barnyard Parlour cleared! The Red Hayloft Doors slid open cleanly.',
  },
  brain: {
    doorNumber: 'DOOR 3 • ENGINE III',
    engineTag: 'ENGINE III • BRAIN BARNYARD PARLOUR',
    engineClass: 'engine-brain',
    glowHex: '#22D3EE',
    glowRgb: '34, 211, 238',
    trimHex: '#0284C7',
    warmDoorTitle: 'Warm Electric-Cobalt Barn Door',
    warmDoorKicker: 'ELECTRIC COBALT SKYLIGHT • ENGINE III',
    lanternDesc: 'Electric cobalt starlight skylight & crisp telemetry chimes',
    reliquaryTitle: 'Brain Shard I Minted',
    reliquaryClearedLabel: 'Brain Door: CLEARED',
    shardLabel: 'SEALED BRAIN SHARD I TOKEN (SHA-256 VERIFIED)',
    bridgeEyebrow: 'CROSS-DOMAIN BRIDGE CLUE #1 • ROOFTOP TELEMETRY',
    bridgeClueHtml: (
      <>
        📡 TELEMETRY TO EVO CRUSH ROOFTOP (<code>evocrush.com</code> — Brain Door): Calibrate the
        Selection Splicer to <strong>10 Vocabulary Mastery Stars</strong> and{' '}
        <strong>4-in-a-Row Blaster Surge (2×)</strong>.
      </>
    ),
    reliquarySummary:
      'Layer 1 Wave-9 Observatory (Pp × Pp • 3:1 • 12 Cards) and Layer 2 Pull-String Barnyard Parlour cleared! Your Brain Shard I is cryptographically sealed.',
  },
};

function createRoundSequence(length: number): AnimalWedgeMeta[] {
  const seq: AnimalWedgeMeta[] = [];
  let prevIdx = -1;
  for (let i = 0; i < length; i++) {
    let idx = Math.floor(Math.random() * ANIMAL_WEDGES.length);
    // Avoid immediate triple repeats while keeping sequences lively and distinct
    if (idx === prevIdx && Math.random() < 0.72) {
      idx = (idx + 1 + Math.floor(Math.random() * (ANIMAL_WEDGES.length - 1))) % ANIMAL_WEDGES.length;
    }
    prevIdx = idx;
    seq.push(ANIMAL_WEDGES[idx]);
  }
  return seq;
}

// ============================================================================
// CANVAS GEOMETRY CONSTANTS (LOGICAL 940 × 540, SCALED BY devicePixelRatio)
// ============================================================================
const CW = 940;
const CH = 540;
const WHEEL_CX = 450;
const WHEEL_CY = 274;
const WHEEL_OUTER_R = 224;
const WHEEL_DIAL_R = 198;
const HUB_R = 46;
const GROMMET_X = WHEEL_CX + WHEEL_OUTER_R - 4;
const GROMMET_Y = WHEEL_CY - 8;
const RING_REST_X = GROMMET_X + 78;
const RING_REST_Y = GROMMET_Y + 64;
const RING_MAX_PULL = 148;
const CRATE_RECT = { x: 20, y: 410, w: 196, h: 112 };

function wedgeCenterAngle(index: number): number {
  return -Math.PI / 2 + index * (Math.PI / 3);
}

// Draw each of the 6 nostalgic 1960s storybook farm animal illustrations crisply on canvas
function drawIllustratedAnimal(
  ctx: CanvasRenderingContext2D,
  id: BarnyardAnimalId,
  x: number,
  y: number,
  isLit: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const scale = isLit ? 1.12 : 1.0;
  ctx.scale(scale, scale);

  if (id === 'cow') {
    // Ears & little horns
    ctx.fillStyle = '#fefce8';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-26, -12, 11, 6, -0.35, 0, Math.PI * 2);
    ctx.ellipse(26, -12, 11, 6, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d6b37c';
    ctx.beginPath();
    ctx.moveTo(-16, -22);
    ctx.quadraticCurveTo(-22, -34, -10, -29);
    ctx.closePath();
    ctx.moveTo(16, -22);
    ctx.quadraticCurveTo(22, -34, 10, -29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.ellipse(0, -4, 23, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Holstein black spots
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-11, -13, 9, 7, 0.3, 0, Math.PI * 2);
    ctx.ellipse(12, -8, 7, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Pink muzzle
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(0, 12, 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nostrils & smile
    ctx.fillStyle = '#9d174d';
    ctx.beginPath();
    ctx.ellipse(-7, 10, 2.8, 2, -0.2, 0, Math.PI * 2);
    ctx.ellipse(7, 10, 2.8, 2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 15, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-8, -5, 2.7, 0, Math.PI * 2);
    ctx.arc(8, -5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-7.2, -5.8, 0.9, 0, Math.PI * 2);
    ctx.arc(8.8, -5.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'rooster') {
    // Red scalloped comb
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(-8, -22, 6, 0, Math.PI * 2);
    ctx.arc(0, -26, 7, 0, Math.PI * 2);
    ctx.arc(9, -22, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neck ruff & head
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, 4, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, -4, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wattle
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(0, 14, 6, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden beak
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.lineTo(7, 2);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-6.5, -6, 2.6, 0, Math.PI * 2);
    ctx.arc(6.5, -6, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'sheep') {
    // Fluffy wool cloud
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.8;
    const puffs = [
      [-18, -10, 11],
      [18, -10, 11],
      [-16, 10, 11],
      [16, 10, 11],
      [0, -20, 12],
      [-10, -18, 10],
      [10, -18, 10],
      [0, 16, 11],
    ];
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(0, -2, 19, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(-20, -2, 8, 4.5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(20, -2, 8, 4.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Charcoal face
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(0, 2, 14, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top fleece poof
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(-5, -13, 6, 0, Math.PI * 2);
    ctx.arc(1, -15, 7, 0, Math.PI * 2);
    ctx.arc(7, -13, 6, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & gentle smile
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-5.5, -1, 2.7, 0, Math.PI * 2);
    ctx.arc(5.5, -1, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-5.5, -1, 1.4, 0, Math.PI * 2);
    ctx.arc(5.5, -1, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 7, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (id === 'pig') {
    // Perked pig ears
    ctx.fillStyle = '#f9a8d4';
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, -10);
    ctx.lineTo(-26, -26);
    ctx.lineTo(-8, -20);
    ctx.closePath();
    ctx.moveTo(20, -10);
    ctx.lineTo(26, -26);
    ctx.lineTo(8, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Round pink head
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Snout
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.ellipse(0, 6, 12, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#831843';
    ctx.beginPath();
    ctx.ellipse(-4.2, 6, 2.3, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4.2, 6, 2.3, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(-8.5, -6, 2.7, 0, Math.PI * 2);
    ctx.arc(8.5, -6, 2.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'horse') {
    // Mane tuft
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.moveTo(-6, -28);
    ctx.quadraticCurveTo(3, -34, 8, -22);
    ctx.lineTo(-4, -18);
    ctx.closePath();
    ctx.fill();

    // Ears
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -15);
    ctx.lineTo(-19, -29);
    ctx.lineTo(-7, -20);
    ctx.closePath();
    ctx.moveTo(16, -15);
    ctx.lineTo(19, -29);
    ctx.lineTo(7, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Long chestnut face
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, -4, 19, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White blaze stripe
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(-4, -20);
    ctx.lineTo(4, -20);
    ctx.lineTo(6, 5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();

    // Cream dapple muzzle
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(0, 14, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nostrils & eyes
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(-5.5, 12, 2.1, 0, Math.PI * 2);
    ctx.arc(5.5, 12, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-9.5, -7, 2.6, 0, Math.PI * 2);
    ctx.arc(9.5, -7, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Midnight Barn Owl
    ctx.fillStyle = '#312e81';
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 2;

    // Ear tufts
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(-24, -28);
    ctx.lineTo(-8, -21);
    ctx.closePath();
    ctx.moveTo(18, -14);
    ctx.lineTo(24, -28);
    ctx.lineTo(8, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Round feathered head
    ctx.fillStyle = '#4338ca';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Facial disc
    ctx.fillStyle = '#e0e7ff';
    ctx.beginPath();
    ctx.arc(-8.5, -2, 9.5, 0, Math.PI * 2);
    ctx.arc(8.5, -2, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Big golden owl eyes
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-8.5, -2, 6.2, 0, Math.PI * 2);
    ctx.arc(8.5, -2, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-8.5, -2, 3.2, 0, Math.PI * 2);
    ctx.arc(8.5, -2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-4.5, 4);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// RETINA-SHARP INTERACTIVE PULL-STRING BARNYARD WHEEL CANVAS
// Mounted ONLY when view === 'wheel' so inactive rAF loops never run!
// ============================================================================
interface BarnyardWheelCanvasProps {
  activeEngine: EngineSphereId;
  calmLights: boolean;
  phase: WheelPhase;
  litAnimalId: BarnyardAnimalId | null;
  speechText: string;
  speechOrigin: 'animal' | 'duck' | 'crate' | null;
  pointerTargetAngle: number;
  hayloftOpenTarget: number;
  onPullString: () => void;
  onSelectAnimal: (animal: AnimalWedgeMeta) => void;
  onClickDuckHub: () => void;
  onClickCrate: () => void;
}

function BarnyardWheelCanvas({
  activeEngine,
  calmLights,
  phase,
  litAnimalId,
  speechText,
  speechOrigin,
  pointerTargetAngle,
  hayloftOpenTarget,
  onPullString,
  onSelectAnimal,
  onClickDuckHub,
  onClickCrate,
}: BarnyardWheelCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    activeEngine,
    calmLights,
    phase,
    litAnimalId,
    speechText,
    speechOrigin,
    pointerTargetAngle,
    hayloftOpenTarget,
  });
  propsRef.current = {
    activeEngine,
    calmLights,
    phase,
    litAnimalId,
    speechText,
    speechOrigin,
    pointerTargetAngle,
    hayloftOpenTarget,
  };

  const animRef = useRef({
    pointerAngle: -Math.PI / 2,
    pullOffset: 0,
    pullDragging: false,
    pullDragStartY: 0,
    lastRatchetBucket: 0,
    autoPullVelocity: 0,
    hoveredWedge: -1,
    hoveredRing: false,
    hoveredDuck: false,
    hoveredCrate: false,
    hayloftOpen: 0,
    duckBounce: 0,
  });

  const getLogicalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CW,
      y: ((e.clientY - rect.top) / rect.height) * CH,
    };
  };

  const hitTestRing = (x: number, y: number): boolean => {
    const ry = RING_REST_Y + animRef.current.pullOffset;
    return Math.hypot(x - RING_REST_X, y - ry) <= 44;
  };

  const hitTestDuck = (x: number, y: number): boolean => {
    return Math.hypot(x - WHEEL_CX, y - WHEEL_CY) <= HUB_R + 4;
  };

  const hitTestCrate = (x: number, y: number): boolean => {
    return (
      x >= CRATE_RECT.x &&
      x <= CRATE_RECT.x + CRATE_RECT.w &&
      y >= CRATE_RECT.y &&
      y <= CRATE_RECT.y + CRATE_RECT.h
    );
  };

  const hitTestWedge = (x: number, y: number): number => {
    const dx = x - WHEEL_CX;
    const dy = y - WHEEL_CY;
    const dist = Math.hypot(dx, dy);
    if (dist <= HUB_R + 4 || dist > WHEEL_DIAL_R + 6) return -1;
    // Wedge 0 is centered at -PI/2 (-90 deg), spanning [-120 deg, -60 deg]
    let ang = Math.atan2(dy, dx) + Math.PI / 2 + Math.PI / 6;
    while (ang < 0) ang += Math.PI * 2;
    while (ang >= Math.PI * 2) ang -= Math.PI * 2;
    return Math.floor(ang / (Math.PI / 3)) % 6;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLogicalPoint(e);
    const a = animRef.current;

    if (hitTestRing(x, y)) {
      if (propsRef.current.phase === 'opening_doors') return;
      a.pullDragging = true;
      a.pullDragStartY = y - a.pullOffset;
      a.lastRatchetBucket = Math.floor(a.pullOffset / 24);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
      sfxRatchetClick(1.0);
      return;
    }

    if (hitTestDuck(x, y)) {
      a.duckBounce = 1.0;
      onClickDuckHub();
      return;
    }

    if (hitTestCrate(x, y)) {
      onClickCrate();
      return;
    }

    const wedgeIdx = hitTestWedge(x, y);
    if (wedgeIdx >= 0) {
      onSelectAnimal(ANIMAL_WEDGES[wedgeIdx]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLogicalPoint(e);
    const a = animRef.current;

    if (a.pullDragging) {
      const nextPull = Math.max(0, Math.min(RING_MAX_PULL, y - a.pullDragStartY));
      a.pullOffset = nextPull;
      const bucket = Math.floor(nextPull / 24);
      if (bucket > a.lastRatchetBucket) {
        a.lastRatchetBucket = bucket;
        sfxRatchetClick(0.92 + bucket * 0.08);
      }
      // Wind the pointer gently while dragging downward
      a.pointerAngle += 0.09;
      return;
    }

    a.hoveredRing = hitTestRing(x, y);
    a.hoveredDuck = !a.hoveredRing && hitTestDuck(x, y);
    a.hoveredCrate = !a.hoveredRing && !a.hoveredDuck && hitTestCrate(x, y);
    a.hoveredWedge = !a.hoveredRing && !a.hoveredDuck && !a.hoveredCrate ? hitTestWedge(x, y) : -1;
  };

  const handlePointerUp = () => {
    const a = animRef.current;
    if (!a.pullDragging) return;
    a.pullDragging = false;
    // Clicking/tapping OR dragging down triggers the nostalgic pull-string sequence!
    if (a.pullOffset < 36) {
      a.pullOffset = 104;
      sfxRatchetClick(1.15);
    }
    onPullString();
  };

  // Single Retina-sharp rAF loop — strictly cancelled when unmounted or leaving wheel view!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let last = performance.now();

    const syncDpr = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const targetW = Math.round(CW * dpr);
      const targetH = Math.round(CH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const p = propsRef.current;
      const a = animRef.current;
      const theme = ENGINE_THEME[p.activeEngine];
      const calm = p.calmLights || reducedMotion;

      syncDpr();

      // Smooth spring retraction of the pull-string cord
      if (!a.pullDragging && a.pullOffset > 0.2) {
        const retractSpeed = p.phase === 'winding' ? 160 : 280;
        const prevBucket = Math.floor(a.pullOffset / 28);
        a.pullOffset = Math.max(0, a.pullOffset - retractSpeed * dt);
        const nextBucket = Math.floor(a.pullOffset / 28);
        if (nextBucket < prevBucket && p.phase === 'winding') {
          sfxRatchetClick(1.22 - nextBucket * 0.06);
        }
      }

      // Smooth pointer rotation toward target animal (or gentle winding spin)
      if (p.phase === 'winding') {
        a.pointerAngle += dt * (calm ? 5.5 : 11.5);
      } else if (!a.pullDragging) {
        let diff = p.pointerTargetAngle - a.pointerAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.pointerAngle += diff * Math.min(1, dt * (calm ? 8 : 13));
      }

      // Duck hubcap spring bounce decay
      if (a.duckBounce > 0) {
        a.duckBounce = Math.max(0, a.duckBounce - dt * 3.4);
      }

      // Red Hayloft Doors opening animation on Round 3 victory
      if (p.hayloftOpenTarget > a.hayloftOpen) {
        a.hayloftOpen = Math.min(1, a.hayloftOpen + dt * 0.92);
      } else if (p.hayloftOpenTarget === 0) {
        a.hayloftOpen = 0;
      }

      // 1. WEATHERED RED BARN WALL BACKGROUND
      const barnGrad = ctx.createLinearGradient(0, 0, 0, CH);
      barnGrad.addColorStop(0, '#4a1714');
      barnGrad.addColorStop(0.5, '#68211c');
      barnGrad.addColorStop(1, '#39110e');
      ctx.fillStyle = barnGrad;
      ctx.fillRect(0, 0, CW, CH);

      // Vertical weathered barn planks & nail heads
      const plankW = 58;
      for (let px = 0; px < CW; px += plankW) {
        ctx.fillStyle = px % (plankW * 2) === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,220,190,0.03)';
        ctx.fillRect(px, 0, plankW - 2, CH);
        ctx.strokeStyle = 'rgba(20, 6, 5, 0.58)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, CH);
        ctx.stroke();

        // Subtle iron barn nails along top & bottom cross-beams
        ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.beginPath();
        ctx.arc(px + 14, 24, 2.2, 0, Math.PI * 2);
        ctx.arc(px + plankW - 14, 24, 2.2, 0, Math.PI * 2);
        ctx.arc(px + 14, CH - 22, 2.2, 0, Math.PI * 2);
        ctx.arc(px + plankW - 14, CH - 22, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Horizontal timber rafters at top & floor beam at bottom
      ctx.fillStyle = 'rgba(42, 18, 12, 0.72)';
      ctx.fillRect(0, 0, CW, 36);
      ctx.fillRect(0, CH - 34, CW, 34);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 36);
      ctx.lineTo(CW, 36);
      ctx.moveTo(0, CH - 34);
      ctx.lineTo(CW, CH - 34);
      ctx.stroke();

      // 2. ENGINE-TUNED BARN LANTERN / SKYLIGHT GLOW (< 0.8 Hz SINUSOIDAL, WCAG 2.3.1 SAFE)
      const tSec = now * 0.001;
      const slowWave = calm ? 0.55 : 0.5 + 0.5 * Math.sin(tSec * Math.PI * 2 * 0.45); // 0.45 Hz (< 0.8 Hz)
      const lanternGlow = ctx.createRadialGradient(
        WHEEL_CX,
        42,
        14,
        WHEEL_CX,
        WHEEL_CY,
        420
      );
      lanternGlow.addColorStop(0, `rgba(${theme.glowRgb}, ${0.22 + slowWave * 0.14})`);
      lanternGlow.addColorStop(0.55, `rgba(${theme.glowRgb}, ${0.06 + slowWave * 0.05})`);
      lanternGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lanternGlow;
      ctx.fillRect(0, 0, CW, CH);

      // Engine fixture sconce mounted at top center above the wheel
      ctx.save();
      ctx.fillStyle = '#1e1b18';
      ctx.strokeStyle = theme.glowHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WHEEL_CX - 66, 8, 132, 24, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme.glowHex;
      ctx.font = '800 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        p.activeEngine === 'heart'
          ? 'CRIMSON LANTERN'
          : p.activeEngine === 'hand'
            ? 'AMBER FORGE LAMP'
            : 'COBALT SKYLIGHT',
        WHEEL_CX,
        24
      );
      ctx.restore();

      // 3. CLICKABLE WOODEN CRATE (LOWER-LEFT): "HEY CLANKER: Tin Scarecrows Don't Milk Cows."
      ctx.save();
      const cr = CRATE_RECT;
      ctx.fillStyle = '#5c3a21';
      ctx.strokeStyle = a.hoveredCrate ? '#fde047' : '#92400e';
      ctx.lineWidth = a.hoveredCrate ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(cr.x, cr.y, cr.w, cr.h, 7);
      ctx.fill();
      ctx.stroke();

      // Crate slat seams
      ctx.strokeStyle = 'rgba(30, 14, 6, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cr.x + 8, cr.y + 8, cr.w - 16, cr.h - 16);
      ctx.beginPath();
      ctx.moveTo(cr.x + 8, cr.y + 42);
      ctx.lineTo(cr.x + cr.w - 8, cr.y + 42);
      ctx.moveTo(cr.x + 8, cr.y + 76);
      ctx.lineTo(cr.x + cr.w - 8, cr.y + 76);
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.textAlign = 'center';
      ctx.font = '900 11px ui-monospace, monospace';
      ctx.fillText('HEY CLANKER:', cr.x + cr.w / 2, cr.y + 32);
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.fillText('Tin Scarecrows', cr.x + cr.w / 2, cr.y + 62);
      ctx.fillText("Don't Milk Cows.", cr.x + cr.w / 2, cr.y + 92);
      ctx.restore();

      // 4. VINTAGE 1960s ROUND TIN-AND-WOOD PULL-STRING FARM WHEEL
      // Drop shadow on barn wall
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#29170f';
      ctx.beginPath();
      ctx.arc(WHEEL_CX, WHEEL_CY, WHEEL_OUTER_R + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Turned mahogany/walnut outer wood rim
      const woodGrad = ctx.createRadialGradient(
        WHEEL_CX - 65,
        WHEEL_CY - 65,
        140,
        WHEEL_CX,
        WHEEL_CY,
        WHEEL_OUTER_R + 6
      );
      woodGrad.addColorStop(0, '#b45309');
      woodGrad.addColorStop(0.5, '#7c2d12');
      woodGrad.addColorStop(1, '#3b1509');
      ctx.fillStyle = woodGrad;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(WHEEL_CX, WHEEL_CY, WHEEL_OUTER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 12 brass rivets around the tin bezel
      for (let i = 0; i < 12; i++) {
        const ra = (i * Math.PI * 2) / 12;
        const rx = WHEEL_CX + Math.cos(ra) * (WHEEL_OUTER_R - 12);
        const ry = WHEEL_CY + Math.sin(ra) * (WHEEL_OUTER_R - 12);
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Pressed cream-tin inner rim
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(WHEEL_CX, WHEEL_CY, WHEEL_DIAL_R + 4, 0, Math.PI * 2);
      ctx.fill();

      // 6 ILLUSTRATED ANIMAL WEDGES
      ANIMAL_WEDGES.forEach((wedge, idx) => {
        const centerAng = wedgeCenterAngle(idx);
        const startAng = centerAng - Math.PI / 6;
        const endAng = centerAng + Math.PI / 6;
        const isLit = p.litAnimalId === wedge.id;
        const isHover = a.hoveredWedge === idx && p.phase === 'input';

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(WHEEL_CX, WHEEL_CY);
        ctx.arc(WHEEL_CX, WHEEL_CY, WHEEL_DIAL_R, startAng, endAng);
        ctx.closePath();

        ctx.fillStyle = isLit ? wedge.wedgeLit : wedge.wedgeBg;
        ctx.fill();

        if (isLit || isHover) {
          ctx.fillStyle = isLit
            ? `rgba(${theme.glowRgb}, 0.28)`
            : 'rgba(250, 204, 21, 0.16)';
          ctx.fill();
        }

        // Crisp painted tin divider lines
        ctx.strokeStyle = isLit ? theme.trimHex : '#78350f';
        ctx.lineWidth = isLit ? 4 : 2.4;
        ctx.stroke();

        // Outer color arc rim when active
        if (isLit) {
          ctx.strokeStyle = theme.glowHex;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(WHEEL_CX, WHEEL_CY, WHEEL_DIAL_R - 3, startAng + 0.03, endAng - 0.03);
          ctx.stroke();
        }
        ctx.restore();

        // Illustrated animal centered in wedge
        const animalR = 122;
        const ax = WHEEL_CX + Math.cos(centerAng) * animalR;
        const ay = WHEEL_CY + Math.sin(centerAng) * animalR;
        drawIllustratedAnimal(ctx, wedge.id, ax, ay, isLit);

        // Vintage tin label near outer edge of wedge
        const labelR = 175;
        const lx = WHEEL_CX + Math.cos(centerAng) * labelR;
        const ly = WHEEL_CY + Math.sin(centerAng) * labelR;
        ctx.save();
        ctx.fillStyle = isLit ? '#111827' : '#334155';
        ctx.font = '800 12px "Chakra Petch", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wedge.shortName.toUpperCase(), lx, ly);
        ctx.restore();
      });

      // 5. ROTATING CENTRAL BRASS POINTER
      ctx.save();
      ctx.translate(WHEEL_CX, WHEEL_CY);
      ctx.rotate(a.pointerAngle);
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(86, 0);
      ctx.lineTo(36, -12);
      ctx.lineTo(-26, -7);
      ctx.lineTo(-34, 0);
      ctx.lineTo(-26, 7);
      ctx.lineTo(36, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pointer highlight ridge
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(74, 0);
      ctx.lineTo(-22, 0);
      ctx.stroke();
      ctx.restore();

      // 6. CLICKABLE ROOM C105 YELLOW RUBBER DUCK CENTER HUBCAP
      ctx.save();
      const bounceScale = 1 + Math.sin(a.duckBounce * Math.PI) * 0.14;
      ctx.translate(WHEEL_CX, WHEEL_CY);
      ctx.scale(bounceScale, bounceScale);

      const hubGrad = ctx.createRadialGradient(-10, -12, 6, 0, 0, HUB_R);
      hubGrad.addColorStop(0, '#fde68a');
      hubGrad.addColorStop(0.65, '#d97706');
      hubGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = hubGrad;
      ctx.strokeStyle = a.hoveredDuck ? '#ffffff' : '#fef3c7';
      ctx.lineWidth = a.hoveredDuck ? 3.5 : 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, HUB_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner enamel disc
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, HUB_R - 8, 0, Math.PI * 2);
      ctx.fill();

      // Cute yellow Room C105 Rubber Duck inside hubcap
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-2, 8, 17, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, -6, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Orange bill
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(17, -5, 6, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eye
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(9.5, -8.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      // Tiny "C105" stamped on wing
      ctx.fillStyle = '#854d0e';
      ctx.font = '900 7.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('C105', -3, 11);
      ctx.restore();

      // 7. RIGHT-SIDE CHUNKY RED WOODEN PULL-RING ON BRAIDED CORD
      ctx.save();
      const ringX = RING_REST_X;
      const ringY = RING_REST_Y + a.pullOffset;

      // Brass cord grommet & side bracket on right side of toy housing
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(GROMMET_X - 8, GROMMET_Y - 12, 24, 24, 6);
      ctx.fill();
      ctx.stroke();

      // Braided cream cotton pull cord
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(GROMMET_X + 12, GROMMET_Y);
      ctx.quadraticCurveTo(ringX, GROMMET_Y + 4, ringX, ringY - 22);
      ctx.stroke();

      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(GROMMET_X + 12, GROMMET_Y);
      ctx.quadraticCurveTo(ringX, GROMMET_Y + 4, ringX, ringY - 22);
      ctx.stroke();
      ctx.setLineDash([]);

      // Chunky red painted wooden pull-ring
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = a.hoveredRing || a.pullDragging ? '#f87171' : '#dc2626';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(ringX, ringY, 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ringX, ringY, 27, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();

      // Clear pull-ring instruction placard on right wall
      const tagY = Math.min(CH - 62, ringY + 50);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = a.hoveredRing ? '#fde047' : '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(ringX - 66, tagY - 16, 132, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.font = '800 11px "Chakra Petch", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        a.pullDragging ? 'RELEASE TO PLAY!' : 'PULL OR CLICK RING',
        ringX,
        tagY + 4
      );
      ctx.restore();

      // 8. COMIC SPEECH BUBBLE FOR SPEAKING ANIMAL / DUCK / CRATE
      if (p.speechText && p.speechOrigin) {
        ctx.save();
        let bx = 760;
        let by = 104;
        if (p.speechOrigin === 'duck') {
          bx = 166;
          by = 98;
        } else if (p.speechOrigin === 'crate') {
          bx = 172;
          by = 356;
        } else if (p.litAnimalId) {
          const w = ANIMAL_WEDGES.find((item) => item.id === p.litAnimalId);
          if (w) {
            const ang = wedgeCenterAngle(w.index);
            bx = Math.cos(ang) >= 0 ? 770 : 164;
            by = Math.sin(ang) >= 0 ? 156 : 100;
          }
        }

        ctx.font = '900 14px "Chakra Petch", system-ui, sans-serif';
        const lines = p.speechText.length > 26 ? splitBubbleLines(p.speechText, 24) : [p.speechText];
        const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
        const bw = Math.min(280, Math.max(142, maxLineW + 30));
        const bh = 28 + lines.length * 19;
        const left = Math.max(14, Math.min(CW - bw - 14, bx - bw / 2));
        const top = Math.max(44, Math.min(CH - bh - 44, by - bh / 2));

        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#fffdf7';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(left, top, bw, bh, 14);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#111827';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        lines.forEach((line, idx) => {
          ctx.fillText(line, left + bw / 2, top + 20 + idx * 19);
        });
        ctx.restore();
      }

      // 9. SLIDING RED HAYLOFT DOORS VICTORY OVERLAY (ON ROUND 3 COMPLETE)
      if (a.hayloftOpen > 0.01) {
        ctx.save();
        const slideOffset = a.hayloftOpen * (CW * 0.52);

        // Golden hayloft glow spilling through the parting doors
        const loftGlow = ctx.createRadialGradient(CW / 2, CH / 2, 10, CW / 2, CH / 2, 340);
        loftGlow.addColorStop(0, `rgba(253, 224, 71, ${0.42 * a.hayloftOpen})`);
        loftGlow.addColorStop(0.55, `rgba(${theme.glowRgb}, ${0.28 * a.hayloftOpen})`);
        loftGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = loftGlow;
        ctx.fillRect(0, 0, CW, CH);

        // Left & right sliding Red Hayloft barn doors with X-bracing
        const drawDoorLeaf = (x: number, w: number) => {
          ctx.fillStyle = '#7f1d1d';
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 5;
          ctx.fillRect(x, 0, w, CH);
          ctx.strokeRect(x, 0, w, CH);

          // Classic white/cream barn X-brace
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 10;
          ctx.strokeRect(x + 22, 24, w - 44, CH - 48);
          ctx.beginPath();
          ctx.moveTo(x + 26, 28);
          ctx.lineTo(x + w - 26, CH - 28);
          ctx.moveTo(x + w - 26, 28);
          ctx.lineTo(x + 26, CH - 28);
          ctx.stroke();
        };

        drawDoorLeaf(-slideOffset, CW / 2);
        drawDoorLeaf(CW / 2 + slideOffset, CW / 2);

        ctx.fillStyle = '#fef08a';
        ctx.font = '900 26px "Chakra Petch", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 12;
        ctx.fillText('RED HAYLOFT DOORS OPENING — SHARD UNSEALED!', CW / 2, CH / 2);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="barnyard-wheel-canvas"
      className="barnyard-wheel-canvas"
      style={{
        cursor:
          animRef.current.hoveredRing || animRef.current.hoveredDuck || animRef.current.hoveredCrate
            ? 'pointer'
            : phase === 'input'
              ? 'pointer'
              : 'default',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      aria-label="The Pull-String Barnyard Wheel talking farm toy with 6 animals, center Room C105 Rubber Duck hubcap, and right-side red wooden pull ring"
    />
  );
}

function splitBubbleLines(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ============================================================================
// MAIN LAYER 2 MODAL: "THE PULL-STRING BARNYARD PARLOUR"
// ============================================================================
export default function BarnyardParlourModal({
  activeEngine,
  questProgress,
  calmLights,
  muted,
  heartMintParams,
  handMintParams,
  onToggleCalmLights,
  onToggleMuted,
  onProgressChange,
  onReturnToHallway,
}: BarnyardLayer2Props) {
  const theme = ENGINE_THEME[activeEngine];

  const [view, setView] = useState<BarnyardView>('wheel');
  const [roundIdx, setRoundIdx] = useState<number>(0); // 0 -> 3 calls, 1 -> 4 calls, 2 -> 5 calls
  const [sequence, setSequence] = useState<AnimalWedgeMeta[]>(() =>
    createRoundSequence(ROUND_LENGTHS[0])
  );
  const [playerStep, setPlayerStep] = useState<number>(0);
  const [phase, setPhase] = useState<WheelPhase>('ready');
  const [litAnimalId, setLitAnimalId] = useState<BarnyardAnimalId | null>(null);
  const [pointerAngle, setPointerAngle] = useState<number>(wedgeCenterAngle(0));
  const [captionBanner, setCaptionBanner] = useState<string>(
    'Pull the chunky red wooden ring on the right (or press Space) to wind the Barnyard Wheel!'
  );
  const [speechText, setSpeechText] = useState<string>('');
  const [speechOrigin, setSpeechOrigin] = useState<'animal' | 'duck' | 'crate' | null>(null);
  const [consecutiveMisses, setConsecutiveMisses] = useState<number>(0);
  const [hayloftOpenTarget, setHayloftOpenTarget] = useState<number>(0);
  const [loftLanternChecked, setLoftLanternChecked] = useState<boolean>(false);
  const [mintingShard, setMintingShard] = useState<boolean>(false);
  const [copiedShard, setCopiedShard] = useState<boolean>(false);

  const timersRef = useRef<number[]>([]);
  const progressRef = useRef(questProgress);
  progressRef.current = questProgress;

  const clearPlaybackTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  // Audio soundscape lifecycle: strictly stops & disconnects all oscillators on unmount or mode switch!
  useEffect(() => {
    const mode = view === 'detour' || view === 'hayloft' ? 'detour' : activeEngine;
    startBarnyardAudio(mode, muted);
  }, [view, activeEngine]);

  useEffect(() => {
    setBarnyardMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      clearPlaybackTimers();
      stopBarnyardAudio();
    };
  }, [clearPlaybackTimers]);

  // Escape key returns cleanly to the 3-Door Hallway
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onReturnToHallway();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onReturnToHallway]);

  // Plays the current round sequence with mechanical winding + lit wedges + accessible captions
  const playSequence = useCallback(
    (seqToPlay: AnimalWedgeMeta[], currentRoundIdx: number) => {
      clearPlaybackTimers();
      setPlayerStep(0);
      setPhase('winding');
      setLitAnimalId(null);
      setSpeechText('');
      setSpeechOrigin(null);
      setCaptionBanner(
        `Round ${currentRoundIdx + 1} of 3 (${seqToPlay.length} Calls) — Winding the brass pull-string...`
      );

      // Nostalgic 3-click wind-up before stepping through the animals
      sfxRatchetClick(0.95);
      scheduleTimer(() => sfxRatchetClick(1.08), 110);
      scheduleTimer(() => sfxRatchetClick(1.22), 220);

      const stepGapMs = 1040;
      const startDelayMs = 430;

      scheduleTimer(() => {
        setPhase('playing');
      }, startDelayMs - 40);

      seqToPlay.forEach((animal, idx) => {
        const atMs = startDelayMs + idx * stepGapMs;
        scheduleTimer(() => {
          setPointerAngle(wedgeCenterAngle(animal.index));
          setLitAnimalId(animal.id);
          setSpeechText(animal.soundWord);
          setSpeechOrigin('animal');
          setCaptionBanner(
            `Call ${idx + 1}/${seqToPlay.length}: ${animal.caption}`
          );
          sfxBarnyardAnimal(animal.id);
        }, atMs);

        scheduleTimer(() => {
          setLitAnimalId((curr) => (curr === animal.id ? null : curr));
        }, atMs + 740);
      });

      const endMs = startDelayMs + seqToPlay.length * stepGapMs + 140;
      scheduleTimer(() => {
        setLitAnimalId(null);
        setSpeechText('');
        setSpeechOrigin(null);
        setPhase('input');
        setCaptionBanner(
          `Your turn! Tap the ${seqToPlay.length} matching animals in order (0 / ${seqToPlay.length}).`
        );
      }, endMs);
    },
    [clearPlaybackTimers, scheduleTimer]
  );

  // Preserve any existing HRT1/HND1/BRN1 shard in unbroken_bb_quest_v1, or mint via unbrokenSha256!
  const finalizeEngineShard = useCallback(async () => {
    if (mintingShard) return;
    setMintingShard(true);
    try {
      const latest = progressRef.current;
      let nextProgress: GymQuestProgress = {
        ...latest,
        clearedChambers: {
          ...latest.clearedChambers,
          [activeEngine]: true,
        },
      };

      if (activeEngine === 'heart') {
        const token =
          latest.heartShard ??
          (await mintHeartShardToken(
            heartMintParams?.solvedPods ?? [2, 4, 5],
            heartMintParams?.dialBpm ?? 64
          ));
        nextProgress = { ...nextProgress, heartShard: token };
      } else if (activeEngine === 'hand') {
        const token =
          latest.handShard ??
          (await mintHandShardToken(
            handMintParams?.portPsi ?? 45,
            handMintParams?.centerPsi ?? 30,
            handMintParams?.starboardPsi ?? 45
          ));
        nextProgress = { ...nextProgress, handShard: token };
      } else {
        const token = latest.brainShard ?? (await mintBrainShardToken(31, 12));
        nextProgress = { ...nextProgress, brainShard: token };
      }

      saveGymQuestProgress(nextProgress);
      onProgressChange(nextProgress);
      setView('reliquary');
    } finally {
      setMintingShard(false);
    }
  }, [activeEngine, handMintParams, heartMintParams, mintingShard, onProgressChange]);

  const handlePullString = useCallback(() => {
    if (phase === 'opening_doors' || phase === 'round_clear') return;
    playSequence(sequence, roundIdx);
  }, [phase, playSequence, roundIdx, sequence]);

  const handleSelectAnimal = useCallback(
    (animal: AnimalWedgeMeta) => {
      if (phase === 'ready') {
        // Playful preview sound if tapped before pulling string
        setPointerAngle(wedgeCenterAngle(animal.index));
        setLitAnimalId(animal.id);
        setSpeechText(animal.soundWord);
        setSpeechOrigin('animal');
        setCaptionBanner(`${animal.caption} — Pull the red wooden ring to begin Round 1!`);
        sfxBarnyardAnimal(animal.id);
        scheduleTimer(() => setLitAnimalId(null), 650);
        return;
      }

      if (phase !== 'input') return;

      const expected = sequence[playerStep];
      setPointerAngle(wedgeCenterAngle(animal.index));
      setLitAnimalId(animal.id);
      setSpeechText(animal.soundWord);
      setSpeechOrigin('animal');
      sfxBarnyardAnimal(animal.id);

      if (animal.id === expected.id) {
        const nextStep = playerStep + 1;
        setConsecutiveMisses(0);

        if (nextStep >= sequence.length) {
          // Completed this round!
          setPlayerStep(nextStep);
          if (roundIdx + 1 >= ROUND_LENGTHS.length) {
            // Round 3 cleared! Slide open the Red Hayloft Doors and open Shard Reliquary!
            setPhase('opening_doors');
            setHayloftOpenTarget(1);
            setCaptionBanner(
              'ALL 3 ROUNDS CLEARED! The Red Hayloft Doors slide wide open...'
            );
            sfxHayloftDoorsOpen();
            scheduleTimer(() => {
              void finalizeEngineShard();
            }, 1350);
          } else {
            const nextRound = roundIdx + 1;
            const nextSeq = createRoundSequence(ROUND_LENGTHS[nextRound]);
            setPhase('round_clear');
            setCaptionBanner(
              `Round ${roundIdx + 1} Complete! Winding up Round ${nextRound + 1} (${nextSeq.length} calls)...`
            );
            sfxBarnyardRoundClear(roundIdx + 1);
            scheduleTimer(() => {
              setRoundIdx(nextRound);
              setSequence(nextSeq);
              playSequence(nextSeq, nextRound);
            }, 1050);
          }
        } else {
          setPlayerStep(nextStep);
          setCaptionBanner(
            `${animal.caption} ✓ (${nextStep} / ${sequence.length} matched)`
          );
          scheduleTimer(() => {
            setLitAnimalId((curr) => (curr === animal.id ? null : curr));
          }, 520);
        }
        return;
      }

      // Forgiving miss handling — never penalizes re-pulling, routes to Two-Door Detour on 3 misses in a row
      const nextMisses = consecutiveMisses + 1;
      setConsecutiveMisses(nextMisses);
      setPlayerStep(0);
      sfxBarnyardMiss();

      if (nextMisses >= 3) {
        clearPlaybackTimers();
        setLitAnimalId(null);
        setSpeechText('');
        setSpeechOrigin(null);
        sfxBarnDoorTransition(false);
        setLoftLanternChecked(false);
        setView('detour');
        return;
      }

      setCaptionBanner(
        `Oops — you tapped ${animal.shortName} (${animal.soundWord}). Hit “Re-Pull String (Replay Sequence)” anytime to hear all ${sequence.length} calls again! (Miss ${nextMisses}/3)`
      );
      scheduleTimer(() => {
        setLitAnimalId(null);
      }, 650);
    },
    [
      clearPlaybackTimers,
      consecutiveMisses,
      finalizeEngineShard,
      phase,
      playSequence,
      playerStep,
      roundIdx,
      scheduleTimer,
      sequence,
    ]
  );

  // Keyboard shortcuts while on the Barnyard Wheel (Space = pull string, 1–6 = animals)
  useEffect(() => {
    if (view !== 'wheel') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handlePullString();
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        if (ANIMAL_WEDGES[idx]) {
          e.preventDefault();
          handleSelectAnimal(ANIMAL_WEDGES[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handlePullString, handleSelectAnimal, view]);

  const handleClickDuckHub = useCallback(() => {
    sfxBarnyardDuck();
    setSpeechText('QUACK! Enough hay for winter!');
    setSpeechOrigin('duck');
    setCaptionBanner('THE LAB DUCK SAYS... QUACK! Enough hay for winter!');
    if (!progressRef.current.duckFound) {
      const next = { ...progressRef.current, duckFound: true };
      saveGymQuestProgress(next);
      onProgressChange(next);
    }
  }, [onProgressChange]);

  const handleClickCrate = useCallback(() => {
    sfxRatchetClick(0.8);
    setSpeechText("Tin Scarecrows Don't Milk Cows!");
    setSpeechOrigin('crate');
    setCaptionBanner("STENCILED CRATE — “HEY CLANKER: Tin Scarecrows Don't Milk Cows.”");
  }, []);

  const handleDetourDoor = (kind: 'warm_return' | 'cold_slate') => {
    if (kind === 'warm_return') {
      sfxBarnDoorTransition(true);
      setConsecutiveMisses(0);
      setView('wheel');
      scheduleTimer(() => {
        playSequence(sequence, roundIdx);
      }, 260);
      return;
    }

    sfxBarnDoorTransition(false);
    setLoftLanternChecked(false);
    setView((prev) => (prev === 'detour' ? 'hayloft' : 'detour'));
  };

  const handleReplayBarnyard = () => {
    clearPlaybackTimers();
    const freshSeq = createRoundSequence(ROUND_LENGTHS[0]);
    setRoundIdx(0);
    setSequence(freshSeq);
    setPlayerStep(0);
    setConsecutiveMisses(0);
    setHayloftOpenTarget(0);
    setLitAnimalId(null);
    setSpeechText('');
    setSpeechOrigin(null);
    setPhase('ready');
    setCaptionBanner(
      'Pull the chunky red wooden ring on the right (or press Space) to wind the Barnyard Wheel!'
    );
    setView('wheel');
  };

  const activeShardToken = useMemo(() => {
    if (activeEngine === 'heart') return questProgress.heartShard ?? '';
    if (activeEngine === 'hand') return questProgress.handShard ?? '';
    return questProgress.brainShard ?? '';
  }, [activeEngine, questProgress.brainShard, questProgress.handShard, questProgress.heartShard]);

  const allThreeDoorsCleared = Boolean(
    questProgress.clearedChambers.heart &&
      questProgress.clearedChambers.hand &&
      questProgress.clearedChambers.brain
  );

  const handleCopyShard = async () => {
    if (!activeShardToken) return;
    try {
      await navigator.clipboard.writeText(activeShardToken);
      setCopiedShard(true);
      window.setTimeout(() => setCopiedShard(false), 2400);
    } catch {
      const el = document.createElement('textarea');
      el.value = activeShardToken;
      el.setAttribute('readonly', 'true');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand('copy');
        setCopiedShard(true);
        window.setTimeout(() => setCopiedShard(false), 2400);
      } catch {
        // Ignore
      }
      document.body.removeChild(el);
    }
  };

  const sequenceHintPreview = useMemo(() => {
    const firstTwo = sequence.slice(0, 2).map((a) => `${a.shortName} (${a.soundWord})`);
    return firstTwo.join(' → ');
  }, [sequence]);

  return (
    <div
      id="barnyard-parlour-modal"
      className={`barnyard-overlay barnyard-theme-${activeEngine}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="barnyard-parlour-title"
    >
      <div className="barnyard-shell">
        {/* TOP CONTROL BAR — PRESERVING CALM LIGHTS & MUTE AUDIO */}
        <header className="barnyard-topbar">
          <div className="barnyard-topbar-left">
            <span className={`barnyard-engine-badge barnyard-badge-${activeEngine} ui-inline-row`}>
              <SanctumEngineIcon engine={activeEngine} className="sanctum-badge-svg" />
              <span>LAYER 2 • {theme.doorNumber}</span>
            </span>
            <h2 id="barnyard-parlour-title" className="barnyard-heading">
              {view === 'wheel' && 'THE PULL-STRING BARNYARD PARLOUR'}
              {view === 'detour' && 'HAYLOFT TACK-ROOM DETOUR — TWO BARN DOORS'}
              {view === 'hayloft' && 'HAY-BALE LOFT CROSSROAD — TWO BARN DOORS'}
              {view === 'reliquary' && `${theme.reliquaryTitle.toUpperCase()} — LAYER 2 CLEARED`}
            </h2>
          </div>

          <div className="barnyard-topbar-actions">
            {activeShardToken && view !== 'reliquary' && (
              <button
                type="button"
                className="gym-tool-btn ui-inline-btn"
                onClick={() => {
                  clearPlaybackTimers();
                  setView('reliquary');
                }}
              >
                <SanctumEngineIcon engine={activeEngine} className="sanctum-hud-svg" />
                <span>View Minted Shard</span>
              </button>
            )}
            <button
              type="button"
              className={`gym-tool-btn ${calmLights ? 'gym-tool-active' : ''}`}
              onClick={onToggleCalmLights}
              aria-pressed={calmLights}
            >
              🌙 Calm Lights
            </button>
            <button
              type="button"
              className={`gym-tool-btn ${muted ? 'gym-tool-active' : ''}`}
              onClick={onToggleMuted}
              aria-pressed={muted}
            >
              {muted ? '🔇 Muted' : '🔇 Mute Audio'}
            </button>
            <button type="button" className="gym-exit-btn" onClick={onReturnToHallway}>
              ↩ Return to 3-Door Hallway
            </button>
          </div>
        </header>

        <div className="barnyard-body">
          {/* ================================================================
              VIEW 1: GAME 1 — "THE PULL-STRING BARNYARD WHEEL"
              ================================================================ */}
          {view === 'wheel' && (
            <div className="barnyard-wheel-view">
              {/* Round Progress + Accessible Sound Caption Banner */}
              <div className="barnyard-status-strip">
                <div className="barnyard-round-meta">
                  <span className="barnyard-round-label">
                    Round {roundIdx + 1} / 3 ({sequence.length} Calls)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="barnyard-matched-count">
                    Matched: {playerStep} / {sequence.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="barnyard-flavor-note">{theme.lanternDesc}</span>
                </div>

                <div className="barnyard-control-row">
                  <button
                    type="button"
                    className="barnyard-repull-btn"
                    onClick={handlePullString}
                    disabled={phase === 'opening_doors' || phase === 'round_clear'}
                  >
                    Re-Pull String (Replay Sequence)
                  </button>
                </div>
              </div>

              {/* High-Contrast Accessible Sound Caption Banner (Works Muted or Unmuted) */}
              <div
                className={`barnyard-caption-banner ${litAnimalId ? 'barnyard-caption-lit' : ''}`}
                role="status"
                aria-live="polite"
              >
                {captionBanner}
              </div>

              {/* Retina-Sharp Vintage 1960s Pull-String Toy Canvas */}
              <div className="barnyard-canvas-frame">
                <BarnyardWheelCanvas
                  activeEngine={activeEngine}
                  calmLights={calmLights}
                  phase={phase}
                  litAnimalId={litAnimalId}
                  speechText={speechText}
                  speechOrigin={speechOrigin}
                  pointerTargetAngle={pointerAngle}
                  hayloftOpenTarget={hayloftOpenTarget}
                  onPullString={handlePullString}
                  onSelectAnimal={handleSelectAnimal}
                  onClickDuckHub={handleClickDuckHub}
                  onClickCrate={handleClickCrate}
                />
              </div>

              {/* Tactile Keyboard & Touch Animal Selector Row (Chromebook & Accessibility Friendly) */}
              <div className="barnyard-animal-pad" role="group" aria-label="Select Farm Animal">
                {ANIMAL_WEDGES.map((animal, idx) => (
                  <button
                    key={animal.id}
                    type="button"
                    className={`barnyard-animal-btn ${litAnimalId === animal.id ? 'barnyard-animal-lit' : ''}`}
                    onClick={() => handleSelectAnimal(animal)}
                    disabled={phase === 'winding' || phase === 'playing' || phase === 'opening_doors'}
                  >
                    <span className="barnyard-animal-key">{idx + 1}</span>
                    <span className="barnyard-animal-name">{animal.shortName}</span>
                    <span className="barnyard-animal-sound">{animal.soundWord}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 2: TWO-DOOR HAYLOFT TACK-ROOM DETOUR & HAY-BALE LOFT CROSSROAD
              ================================================================ */}
          {(view === 'detour' || view === 'hayloft') && (
            <div className="barnyard-detour-view">
              <div className="detour-narrative-box barnyard-detour-box">
                <div className="detour-eyebrow">
                  {view === 'detour'
                    ? 'LAYER 2 DETOUR • HAYLOFT TACK-ROOM'
                    : 'SLATE LOOP • HAY-BALE LOFT CROSSROAD'}
                </div>
                <h3 className="detour-title">
                  {view === 'detour' ? 'The Hayloft Tack-Room' : 'The Hay-Bale Loft Crossroad'}
                </h3>
                <p className="detour-copy">
                  {view === 'detour'
                    ? 'Three slippery misses rattled the tack-room latch behind the barn wall. No harm done—only two doors stand ahead. Step through the warm engine-colored barn door to head straight back to the Pull-String Wheel with a fresh hint!'
                    : 'The cold slate chute looped you onto a dusty hay-bale crossroad under the barn rafters. Follow the warm engine-colored barn door instead of the cold discordant slate latch to return straight to the Barnyard Wheel.'}
                </p>

                {view === 'hayloft' && (
                  <div className="locker-duck-row">
                    <button
                      type="button"
                      className="locker-duck-btn"
                      onClick={() => {
                        sfxBarnyardDuck();
                        setLoftLanternChecked(true);
                      }}
                    >
                      Inspect Dusty Hay-Bale Chalk Tag
                    </button>
                    {loftLanternChecked && (
                      <span className="locker-duck-note" role="status">
                        Chalk note from Room C105: “Round {roundIdx + 1} starts with{' '}
                        <strong>{sequenceHintPreview}</strong> — pull the string anytime for free!”
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* STRICTLY 2 DOORS: WARM ENGINE BARN DOOR + COLD DISCORDANT SLATE DOOR */}
              <div className="detour-two-doors" aria-label="Two Hayloft Barn Doors">
                {view === 'detour' ? (
                  <>
                    <button
                      type="button"
                      className={`sanctum-engine-door ${theme.engineClass} detour-door-card barnyard-warm-door-${activeEngine}`}
                      onClick={() => handleDetourDoor('warm_return')}
                    >
                      <SanctumEngineIcon engine={activeEngine} />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">{theme.warmDoorKicker}</span>
                        <span className="detour-door-title">{theme.warmDoorTitle}</span>
                        <span className="detour-door-desc">
                          Sequence Hint for Round {roundIdx + 1}: starts with{' '}
                          <strong>{sequenceHintPreview}</strong>. Step through to return right to
                          the Pull-String Barnyard Wheel!
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="sanctum-decoy-door sanctum-decoy-rift detour-door-card detour-door-static"
                      onClick={() => handleDetourDoor('cold_slate')}
                    >
                      <SanctumDecoyIcon variant="rift" />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">COLD SLATE • DISCORDANT LATCH</span>
                        <span className="detour-door-title">Cold Discordant Slate Door</span>
                        <span className="detour-door-desc">
                          A drafty slate chute leading briefly into the Hay-Bale Loft crossroad.
                        </span>
                      </div>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="sanctum-decoy-door sanctum-decoy-shaft detour-door-card detour-door-static"
                      onClick={() => handleDetourDoor('cold_slate')}
                    >
                      <SanctumDecoyIcon variant="shaft" />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">COLD SLATE • DISCORDANT LATCH</span>
                        <span className="detour-door-title">Cold Discordant Slate Door</span>
                        <span className="detour-door-desc">
                          A crooked loft ladder looping back into the Hayloft Tack-Room.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className={`sanctum-engine-door ${theme.engineClass} detour-door-card barnyard-warm-door-${activeEngine}`}
                      onClick={() => handleDetourDoor('warm_return')}
                    >
                      <SanctumEngineIcon engine={activeEngine} />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">{theme.warmDoorKicker}</span>
                        <span className="detour-door-title">{theme.warmDoorTitle}</span>
                        <span className="detour-door-desc">
                          Sequence Hint for Round {roundIdx + 1}: starts with{' '}
                          <strong>{sequenceHintPreview}</strong>. Leads straight back to the
                          Pull-String Barnyard Wheel!
                        </span>
                      </div>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 3: FINAL SHARD RELIQUARY (HRT1 / HND1 / BRN1) + BRIDGE CLUE
              ================================================================ */}
          {view === 'reliquary' && (
            <div className="reliquary-view">
              <div
                className={`reliquary-card ${
                  activeEngine === 'hand'
                    ? 'hand-reliquary-card'
                    : activeEngine === 'brain'
                      ? 'brain-reliquary-card'
                      : ''
                }`}
              >
                <div className="reliquary-hero-row">
                  <SanctumDoorwaySvg
                    engine={activeEngine}
                    cleared={true}
                    className="reliquary-sanctum-portal"
                  />
                  <div className="reliquary-hero-copy">
                    <div className="reliquary-badge-row">
                      <span
                        className={`${
                          activeEngine === 'hand'
                            ? 'hand-reliquary-cleared-badge'
                            : activeEngine === 'brain'
                              ? 'brain-reliquary-cleared-badge'
                              : 'reliquary-cleared-badge'
                        } ui-inline-row`}
                      >
                        <SanctumEngineIcon engine={activeEngine} className="sanctum-hud-svg" />
                        <span>{theme.reliquaryClearedLabel}</span>
                      </span>
                      <span className="reliquary-engine-tag">{theme.engineTag}</span>
                    </div>
                    <h3 className="reliquary-heading">{theme.reliquaryTitle}</h3>
                  </div>
                </div>

                <p className="reliquary-subcopy">{theme.reliquarySummary}</p>

                <div className="shard-token-box">
                  <div className="shard-token-label">{theme.shardLabel}</div>
                  <div className="shard-token-row">
                    <code className="shard-token-code">
                      {activeShardToken || 'MINTING...'}
                    </code>
                    <button type="button" className="shard-copy-btn" onClick={handleCopyShard}>
                      {copiedShard ? '✓ Copied Shard!' : 'Copy Shard Token'}
                    </button>
                  </div>
                </div>

                {allThreeDoorsCleared && (
                  <div className="all-doors-celebration-card" role="status">
                    <div className="all-doors-eyebrow">ALL 3 BRAIN BLASTER ENGINE DOORS CLEARED</div>
                    <h4 className="all-doors-heading">
                      Heart, Hand &amp; Brain — Room C105 Complete!
                    </h4>
                    <p className="all-doors-copy">
                      Every After-Hours Gymnasium chamber and Layer 2 Barnyard Parlour on{' '}
                      <strong>brainsblaster.com</strong> has been mastered! Bring all three sealed
                      shards forward to <strong>evocrush.com</strong> and the{' '}
                      <strong>Unbroken Press Grand Vault</strong>:
                    </p>
                    <div className="all-doors-shards-row">
                      {questProgress.heartShard && (
                        <span className="all-doors-shard-pill shard-pill-heart">
                          <SanctumEngineIcon engine="heart" className="sanctum-hud-svg" />
                          <span>{questProgress.heartShard}</span>
                        </span>
                      )}
                      {questProgress.handShard && (
                        <span className="all-doors-shard-pill shard-pill-hand">
                          <SanctumEngineIcon engine="hand" className="sanctum-hud-svg" />
                          <span>{questProgress.handShard}</span>
                        </span>
                      )}
                      {questProgress.brainShard && (
                        <span className="all-doors-shard-pill shard-pill-brain">
                          <SanctumEngineIcon engine="brain" className="sanctum-hud-svg" />
                          <span>{questProgress.brainShard}</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="bridge-clue-frame">
                  <div className="bridge-clue-eyebrow">{theme.bridgeEyebrow}</div>
                  <p className="bridge-clue-text">{theme.bridgeClueHtml}</p>
                </div>

                <div className="reliquary-actions">
                  <button
                    type="button"
                    className={`reliquary-btn-primary ${
                      activeEngine === 'hand'
                        ? 'hand-reliquary-primary'
                        : activeEngine === 'brain'
                          ? 'brain-reliquary-primary'
                          : ''
                    }`}
                    onClick={onReturnToHallway}
                  >
                    ↩ Return to 3-Door Hallway
                  </button>
                  <button
                    type="button"
                    className="reliquary-btn-secondary"
                    onClick={handleReplayBarnyard}
                  >
                    Replay Barnyard Layer
                  </button>
                  <a
                    href={EVOCRUSH_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="reliquary-btn-secondary"
                  >
                    Visit evocrush.com →
                  </a>
                  <a
                    href={SANCTUM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="reliquary-btn-secondary"
                  >
                    Carry Shard to unbrokenpress.com/#sanctum →
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
