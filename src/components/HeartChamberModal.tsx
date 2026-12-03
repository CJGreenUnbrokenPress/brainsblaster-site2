/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CrewPodLog,
  EVOCRUSH_URL,
  GymQuestProgress,
  HEART_CHAMBER_CREW_PODS,
  mintHeartShardToken,
  SANCTUM_URL,
  saveGymQuestProgress,
} from '../data/gymQuest';
import {
  setHeartChamberMuted,
  sfxConsoleToggle,
  sfxDetourDuck,
  sfxDoorTransition,
  sfxPegCleared,
  sfxPegJump,
  sfxShardMint,
  startHeartChamberAudio,
  stopHeartChamberAudio,
} from '../utils/heartChamberAudio';
import { SanctumDecoyIcon, SanctumDecoyVariant, SanctumDoorwaySvg, SanctumEngineIcon } from './SanctumEmblems';

interface HeartChamberModalProps {
  questProgress: GymQuestProgress;
  calmLights: boolean;
  muted: boolean;
  onToggleCalmLights: () => void;
  onToggleMuted: () => void;
  onProgressChange: (next: GymQuestProgress) => void;
  onReturnToHallway: () => void;
  onAdvanceToBarnyard: (params?: { solvedPods: number[]; dialBpm: number }) => void;
}

type ChamberView = 'triage' | 'detour' | 'locker' | 'reliquary';
type PegMode = 'warmup' | 'classic';

// 15-hole Triangle Peg Solitaire geometry (row 0..4, 0-indexed)
const PEG_POSITIONS: Array<{ id: number; row: number; col: number; cx: number; cy: number }> = [
  { id: 0, row: 0, col: 0, cx: 180, cy: 40 },
  { id: 1, row: 1, col: 0, cx: 146, cy: 96 },
  { id: 2, row: 1, col: 1, cx: 214, cy: 96 },
  { id: 3, row: 2, col: 0, cx: 112, cy: 152 },
  { id: 4, row: 2, col: 1, cx: 180, cy: 152 },
  { id: 5, row: 2, col: 2, cx: 248, cy: 152 },
  { id: 6, row: 3, col: 0, cx: 78, cy: 208 },
  { id: 7, row: 3, col: 1, cx: 146, cy: 208 },
  { id: 8, row: 3, col: 2, cx: 214, cy: 208 },
  { id: 9, row: 3, col: 3, cx: 282, cy: 208 },
  { id: 10, row: 4, col: 0, cx: 44, cy: 264 },
  { id: 11, row: 4, col: 1, cx: 112, cy: 264 },
  { id: 12, row: 4, col: 2, cx: 180, cy: 264 },
  { id: 13, row: 4, col: 3, cx: 248, cy: 264 },
  { id: 14, row: 4, col: 4, cx: 316, cy: 264 },
];

// All 18 bidirectional jump triplets [a, over, b]
const BASE_TRIPLETS: Array<[number, number, number]> = [
  [0, 1, 3],
  [1, 3, 6],
  [3, 6, 10],
  [2, 4, 7],
  [4, 7, 11],
  [5, 8, 12],
  [0, 2, 5],
  [2, 5, 9],
  [5, 9, 14],
  [1, 4, 8],
  [4, 8, 13],
  [3, 7, 12],
  [3, 4, 5],
  [6, 7, 8],
  [7, 8, 9],
  [10, 11, 12],
  [11, 12, 13],
  [12, 13, 14],
];

const ALL_JUMPS: Array<[number, number, number]> = [
  ...BASE_TRIPLETS,
  ...BASE_TRIPLETS.map(([a, over, b]): [number, number, number] => [b, over, a]),
];

// Curated 6-peg Parlor Warmup setup — verified solvable in 5 jumps down to center hole 4:
// 10->12 (over 11), 9->2 (over 5), 2->7 (over 4), 13->11 (over 12), 11->4 (over 7) => [4]
const WARMUP_PEGS = new Set<number>([4, 5, 9, 10, 11, 13]);

function buildInitialPegBoard(mode: PegMode): boolean[] {
  if (mode === 'classic') {
    return Array.from({ length: 15 }, (_, i) => i !== 0);
  }
  return Array.from({ length: 15 }, (_, i) => WARMUP_PEGS.has(i));
}

function getValidMovesForBoard(board: boolean[]): Array<[number, number, number]> {
  return ALL_JUMPS.filter(([from, over, to]) => board[from] && board[over] && !board[to]);
}

function countPegs(board: boolean[]): number {
  return board.reduce((acc, filled) => acc + (filled ? 1 : 0), 0);
}

/**
 * Live HTML5 Canvas ECG Waveform Monitor for each Crew Pod.
 */
function PodEcgCanvas({ pod, calmLights }: { pod: CrewPodLog; calmLights: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const draw = (now: number) => {
      const canvas = ref.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const t = calmLights ? 0 : now / 1000;

      ctx.fillStyle = '#070c16';
      ctx.fillRect(0, 0, w, h);

      // Faint oscilloscope grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // ECG waveform sweep scaled smoothly to BPM
      const beatsPerSec = pod.bpm / 60;
      const traceColor = pod.isMutualTriage ? '#fb7185' : '#f59e0b';
      ctx.strokeStyle = traceColor;
      ctx.lineWidth = 2;
      ctx.beginPath();

      for (let x = 0; x < w; x += 2) {
        const phase = ((x / w) * (beatsPerSec * 1.45) - t * beatsPerSec * 0.48) % 1;
        const p = phase < 0 ? phase + 1 : phase;
        let yOffset = 0;
        if (p > 0.14 && p < 0.21) {
          yOffset = -Math.sin(((p - 0.14) / 0.07) * Math.PI) * 3.5;
        } else if (p >= 0.25 && p < 0.29) {
          yOffset = 4.5;
        } else if (p >= 0.29 && p < 0.34) {
          yOffset = -15.5;
        } else if (p >= 0.34 && p < 0.39) {
          yOffset = 6.5;
        } else if (p >= 0.48 && p < 0.62) {
          yOffset = -Math.sin(((p - 0.48) / 0.14) * Math.PI) * 4.5;
        }
        // Subtle erratic micro-jitter for non-harmonic pods (118 & 112 BPM)
        if (pod.jitter > 0.2) {
          yOffset += Math.sin(x * 0.45 + t * 5.2) * pod.jitter * 3.4;
        }
        const py = h * 0.56 + yOffset;
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();

      if (!calmLights) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw(performance.now());
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pod, calmLights]);

  return <canvas ref={ref} width={220} height={46} className="pod-ecg-canvas" aria-hidden="true" />;
}

/**
 * Panoramic HTML5 Canvas Wall for Part A (Triage Parlor):
 * - Breathing crimson veins pulsing smoothly at 0.8 Hz (<1.2 Hz WCAG 2.3.1 safe)
 * - Faint drifting mirror-ball diamond flecks spilling from the gym hallway
 * - Corner bracket-mounted B&W CRT TV looping a 1929 The Haunted House / 1930 Mysterious Mose vignette
 */
function TriageAtmosphereCanvas({ calmLights }: { calmLights: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const flecks = Array.from({ length: 14 }, (_, i) => ({
      bx: 34 + ((i * 57) % 340),
      by: 24 + ((i * 39) % 132),
      rx: 18 + (i % 4) * 11,
      ry: 10 + (i % 3) * 8,
      sx: 0.16 + (i % 4) * 0.05,
      sy: 0.14 + (i % 3) * 0.05,
      phase: i * 0.9,
      size: 5 + (i % 3) * 2.5,
    }));

    const render = (now: number) => {
      const canvas = ref.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const t = now / 1000;

      // Dark deep-space med-bay bulkhead backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0a0912');
      bg.addColorStop(0.55, '#130e19');
      bg.addColorStop(1, '#090b13');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Industrial vertical bulkhead ribs
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 2;
      for (let x = 90; x < w; x += 130) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Breathing crimson veins pulsing smoothly at exactly 0.8 Hz (WCAG 2.3.1 safe, zero strobes)
      const pulse = calmLights ? 0.56 : 0.36 + 0.34 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.8));
      ctx.save();
      ctx.strokeStyle = `rgba(225, 29, 72, ${pulse.toFixed(3)})`;
      ctx.shadowColor = 'rgba(244, 63, 94, 0.65)';
      ctx.shadowBlur = calmLights ? 6 : 12 * pulse;
      ctx.lineWidth = 2.6;

      const veinPaths: Array<Array<[number, number]>> = [
        [[0, 44], [140, 56], [280, 34], [430, 68], [620, 42], [790, 58]],
        [[40, 148], [190, 122], [350, 142], [520, 108], [690, 134], [835, 118]],
        [[280, 34], [312, 82], [350, 142]],
        [[520, 108], [568, 72], [620, 42]],
      ];
      veinPaths.forEach((pts) => {
        ctx.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      });

      // Warm vascular nodes along intersections
      ctx.fillStyle = `rgba(251, 113, 133, ${(pulse + 0.15).toFixed(3)})`;
      [[280, 34], [350, 142], [520, 108], [620, 42]].forEach(([nx, ny]) => {
        ctx.beginPath();
        ctx.arc(nx, ny, 4.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Faint mirror-ball diamond flecks spilling in from the gymnasium hallway on the left
      if (!calmLights) {
        for (const f of flecks) {
          const fx = f.bx + Math.sin(t * f.sx * Math.PI * 2 + f.phase) * f.rx;
          const fy = f.by + Math.cos(t * f.sy * Math.PI * 2 + f.phase) * f.ry;
          const alpha = (0.1 + 0.09 * Math.sin(t * 0.5 * Math.PI * 2 + f.phase)) * Math.max(0, 1 - fx / 460);
          if (alpha > 0.01) {
            ctx.save();
            ctx.translate(fx, fy);
            ctx.rotate(Math.PI / 4 + t * 0.25);
            ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
            ctx.fillRect(-f.size / 2, -f.size / 2, f.size, f.size);
            ctx.restore();
          }
        }
      }

      // Med-Bay Parlor Architectural Brass Plaque (center-left)
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(24, 18, 326, 56, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fda4af';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.fillText('HEART CHAMBER I • DEEP-SPACE MED-BAY', 38, 39);
      ctx.fillStyle = '#fde68a';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText('THE TRIAGE PARLOR & CLANKER OVERRIDE', 38, 60);
      ctx.restore();

      // Corner Bracket-Mounted B&W CRT Television (upper-right)
      // 1929 The Haunted House / 1930 Mysterious Mose vintage B&W rubber-hose vignette
      const tx = w - 232;
      const ty = 12;
      const tw = 212;
      const th = 148;

      ctx.save();
      // Wall steel bracket
      ctx.fillStyle = '#334155';
      ctx.fillRect(tx + tw - 8, ty + 24, 24, 12);
      ctx.fillRect(tx + tw - 8, ty + th - 36, 24, 12);

      // Dusty retro CRT cabinet
      ctx.fillStyle = '#1e2430';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 11);
      ctx.fill();
      ctx.stroke();

      // CRT screen clip
      const sx = tx + 11;
      const sy = ty + 11;
      const sw = tw - 42;
      const sh = th - 22;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 8);
      ctx.clip();

      // Vintage silver-halide grey backdrop
      const crtBg = ctx.createRadialGradient(sx + sw * 0.5, sy + sh * 0.45, 8, sx + sw * 0.5, sy + sh * 0.5, sw * 0.8);
      crtBg.addColorStop(0, '#d4d4d8');
      crtBg.addColorStop(0.62, '#71717a');
      crtBg.addColorStop(1, '#18181b');
      ctx.fillStyle = crtBg;
      ctx.fillRect(sx, sy, sw, sh);

      // Full vintage moon behind gothic house
      ctx.fillStyle = '#f4f4f5';
      ctx.beginPath();
      ctx.arc(sx + sw * 0.72, sy + 28, 16, 0, Math.PI * 2);
      ctx.fill();

      // Shuttered 1929 Haunted House silhouette with gently swaying crooked roof
      const sway = calmLights ? 0 : Math.sin(t * 2.1) * 2.2;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(sx + 10, sy + sh);
      ctx.lineTo(sx + 14, sy + 58);
      ctx.lineTo(sx + 38 + sway, sy + 24); // crooked gable peak
      ctx.lineTo(sx + 66, sy + 56);
      ctx.lineTo(sx + 70, sy + sh);
      ctx.closePath();
      ctx.fill();

      // Glowing crooked shuttered windows
      ctx.fillStyle = '#e4e4e7';
      ctx.fillRect(sx + 26, sy + 64, 11, 14);
      ctx.fillRect(sx + 44, sy + 64, 11, 14);
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx + 26, sy + 64, 11, 14);
      ctx.strokeRect(sx + 44, sy + 64, 11, 14);

      // Playful bouncing rubber-hose skeleton shadow in the foreground (Mysterious Mose style)
      const hop = calmLights ? 0 : Math.abs(Math.sin(t * 3.1)) * 12;
      const limb = calmLights ? 0.2 : Math.sin(t * 3.1);
      const skX = sx + sw * 0.66;
      const skY = sy + sh - 22 - hop;

      ctx.strokeStyle = '#fafafa';
      ctx.fillStyle = '#fafafa';
      ctx.lineWidth = 2.3;
      ctx.lineCap = 'round';

      // Skull + pie-cut vintage eyes
      ctx.beginPath();
      ctx.arc(skX, skY - 26, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(skX - 3, skY - 27, 1.8, 0, Math.PI * 2);
      ctx.arc(skX + 3, skY - 27, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Rubber-hose spine & ribs
      ctx.beginPath();
      ctx.moveTo(skX, skY - 18);
      ctx.quadraticCurveTo(skX + limb * 6, skY - 9, skX, skY + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(skX - 6, skY - 12);
      ctx.lineTo(skX + 6, skY - 12);
      ctx.moveTo(skX - 5, skY - 7);
      ctx.lineTo(skX + 5, skY - 7);
      ctx.stroke();

      // Rubber-hose waving arms & kicking legs
      ctx.beginPath();
      ctx.moveTo(skX, skY - 14);
      ctx.quadraticCurveTo(skX - 14, skY - 16 - limb * 8, skX - 20, skY - 22 + limb * 6);
      ctx.moveTo(skX, skY - 14);
      ctx.quadraticCurveTo(skX + 14, skY - 16 + limb * 8, skX + 20, skY - 22 - limb * 6);
      ctx.moveTo(skX, skY + 2);
      ctx.lineTo(skX - 9 - limb * 5, skY + 18);
      ctx.moveTo(skX, skY + 2);
      ctx.lineTo(skX + 9 + limb * 5, skY + 18);
      ctx.stroke();

      // Subtle CRT scanlines + film grain
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let ly = sy; ly < sy + sh; ly += 3) {
        ctx.fillRect(sx, ly, sw, 1);
      }
      if (!calmLights) {
        const scratchX = sx + ((Math.floor(t * 40) * 37) % sw);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(scratchX, sy, 1, sh);
      }
      ctx.restore();

      // Retro rotary knobs & tiny amber power LED on right side of CRT bezel
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(tx + tw - 16, ty + 34, 6.5, 0, Math.PI * 2);
      ctx.arc(tx + tw - 16, ty + 56, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(tx + tw - 16, ty + th - 22, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 8px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('1929 B&W', tx + tw - 16, ty + 84);
      ctx.restore();

      if (!calmLights) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    render(performance.now());
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [calmLights]);

  return (
    <canvas
      ref={ref}
      width={1080}
      height={172}
      className="heart-wall-canvas"
      aria-label="Triage Parlor bulkhead with breathing crimson veins and a corner 1929 black-and-white vintage CRT cartoon television"
    />
  );
}

/**
 * Panoramic HTML5 Canvas Noir Backdrop for Part B ("The Precinct Alley Office" & "Crossroads Storage Locker"):
 * - Frosted Venetian blinds washed by smooth 0.55 Hz red-and-blue cruiser reflections (strictly <3 Hz, zero hard flashes)
 * - Static-heavy B&W desk CRT TV flickering 1929 Skeleton Dance frames between snow
 */
function PrecinctDetourCanvas({
  calmLights,
  variant,
}: {
  calmLights: boolean;
  variant: 'detour' | 'locker';
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const render = (now: number) => {
      const canvas = ref.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const t = now / 1000;

      // Dark rain-soaked noir room backdrop
      ctx.fillStyle = '#090b12';
      ctx.fillRect(0, 0, w, h);

      // Smooth 0.55 Hz sinusoidal police cruiser red/blue sweep across frosted Venetian blinds
      // STRICT WCAG 2.3.1 SAFETY: 0.55 Hz smooth cosine interpolation, zero sudden hard flashes
      const wave = calmLights ? 0 : Math.sin(t * Math.PI * 2 * 0.55);
      const redWeight = calmLights ? 0.24 : 0.22 + 0.28 * Math.max(0, wave);
      const blueWeight = calmLights ? 0.24 : 0.22 + 0.28 * Math.max(0, -wave);

      // Left-to-right ambient cruiser light wash across the room
      const washLeft = ctx.createRadialGradient(w * 0.28, h * 0.45, 20, w * 0.28, h * 0.45, 360);
      washLeft.addColorStop(0, `rgba(220, 38, 38, ${redWeight.toFixed(3)})`);
      washLeft.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = washLeft;
      ctx.fillRect(0, 0, w, h);

      const washRight = ctx.createRadialGradient(w * 0.58, h * 0.45, 20, w * 0.58, h * 0.45, 360);
      washRight.addColorStop(0, `rgba(37, 99, 235, ${blueWeight.toFixed(3)})`);
      washRight.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = washRight;
      ctx.fillRect(0, 0, w, h);

      // Frosted Back Window with Venetian Blinds
      const wx = 44;
      const wy = 16;
      const ww = 660;
      const wh = 148;

      ctx.save();
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeRect(wx, wy, ww, wh);

      // Frosted pane wash behind blinds
      const paneGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      paneGrad.addColorStop(0, `rgba(239, 68, 68, ${(redWeight * 0.95).toFixed(3)})`);
      paneGrad.addColorStop(0.5, 'rgba(30, 41, 59, 0.55)');
      paneGrad.addColorStop(1, `rgba(59, 130, 246, ${(blueWeight * 0.95).toFixed(3)})`);
      ctx.fillStyle = paneGrad;
      ctx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

      // Horizontal Venetian blind slats with diagonal noir shadow bands
      for (let sy = wy + 10; sy < wy + wh - 6; sy += 13) {
        ctx.fillStyle = 'rgba(7, 10, 18, 0.84)';
        ctx.fillRect(wx + 4, sy, ww - 8, 7.5);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
        ctx.fillRect(wx + 4, sy, ww - 8, 1.2);
      }

      // Vertical blind pull cords
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
      ctx.lineWidth = 1.4;
      [wx + 120, wx + 330, wx + 540].forEach((cx) => {
        ctx.beginPath();
        ctx.moveTo(cx, wy + 4);
        ctx.lineTo(cx, wy + wh - 4);
        ctx.stroke();
      });

      // Frosted window stencil label
      ctx.fillStyle = 'rgba(241, 245, 249, 0.52)';
      ctx.font = '900 12px ui-monospace, monospace';
      ctx.fillText(
        variant === 'detour'
          ? 'PRECINCT ALLEY OFFICE • DETOUR LABYRINTH'
          : 'CROSSROADS STORAGE LOCKER • EVIDENCE BAY B',
        wx + 22,
        wy + 30
      );
      ctx.restore();

      // Static-Heavy Desk B&W CRT TV (right side) flickering 1929 Skeleton Dance between snow
      const tx = w - 252;
      const ty = 14;
      const tw = 224;
      const th = 152;
      ctx.save();
      ctx.fillStyle = '#181c26';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 10);
      ctx.fill();
      ctx.stroke();

      const sx = tx + 12;
      const sy = ty + 12;
      const sw = tw - 42;
      const sh = th - 24;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 7);
      ctx.clip();

      ctx.fillStyle = '#27272a';
      ctx.fillRect(sx, sy, sw, sh);

      // Gentle vintage static snow speckle
      const seed = calmLights ? 1 : Math.floor(t * 14);
      for (let i = 0; i < 42; i++) {
        const nx = sx + (((i * 61 + seed * 29) % 100) / 100) * sw;
        const ny = sy + (((i * 43 + seed * 17) % 100) / 100) * sh;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(244,244,245,0.22)' : 'rgba(24,24,27,0.35)';
        ctx.fillRect(nx, ny, 4, 2);
      }

      // Pair of 1929 Skeleton Dance silhouettes prancing in sync
      const step = calmLights ? 0 : Math.sin(t * 2.8);
      [sx + 54, sx + 114].forEach((skX, idx) => {
        const dir = idx === 0 ? 1 : -1;
        const bounce = Math.abs(Math.sin(t * 2.8 + idx * 1.1)) * 9;
        const skY = sy + sh - 22 - bounce;

        ctx.strokeStyle = '#f4f4f5';
        ctx.fillStyle = '#f4f4f5';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(skX, skY - 26, 7.5, 0, Math.PI * 2);
        ctx.fill();

        // Spine & ribcage
        ctx.beginPath();
        ctx.moveTo(skX, skY - 18);
        ctx.lineTo(skX, skY + 2);
        ctx.moveTo(skX - 6, skY - 12);
        ctx.lineTo(skX + 6, skY - 12);
        ctx.moveTo(skX - 5, skY - 6);
        ctx.lineTo(skX + 5, skY - 6);
        ctx.stroke();

        // Dancing rubber limbs
        ctx.beginPath();
        ctx.moveTo(skX, skY - 14);
        ctx.lineTo(skX - 14, skY - 18 + step * 7 * dir);
        ctx.moveTo(skX, skY - 14);
        ctx.lineTo(skX + 14, skY - 18 - step * 7 * dir);
        ctx.moveTo(skX, skY + 2);
        ctx.lineTo(skX - 9, skY + 18 - step * 4 * dir);
        ctx.moveTo(skX, skY + 2);
        ctx.lineTo(skX + 9, skY + 18 + step * 4 * dir);
        ctx.stroke();
      });

      // CRT scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      for (let ly = sy; ly < sy + sh; ly += 3) {
        ctx.fillRect(sx, ly, sw, 1);
      }
      ctx.restore();

      // Desk TV knobs
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(tx + tw - 15, ty + 38, 6, 0, Math.PI * 2);
      ctx.arc(tx + tw - 15, ty + 60, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 8px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CH-04', tx + tw - 15, ty + 90);
      ctx.restore();

      if (!calmLights) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    render(performance.now());
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [calmLights, variant]);

  return (
    <canvas
      ref={ref}
      width={1080}
      height={180}
      className="heart-wall-canvas"
      aria-label="Noir precinct window with frosted Venetian blinds lit by slow alternating red and blue cruiser light and a static-filled 1929 Skeleton Dance CRT television"
    />
  );
}

/**
 * Canonical Engine I: Heart SVG (Harmonic Crimson Return Door Iconology)
 */
function HarmonicHeartEmblem() {
  return <SanctumEngineIcon engine="heart" />;
}

/**
 * Canonical Decoy Route SVG (Discordant Static Drift Door Iconology)
 */
function DiscordantStaticEmblem({ variant }: { variant: SanctumDecoyVariant }) {
  return <SanctumDecoyIcon variant={variant} />;
}

export default function HeartChamberModal({
  questProgress,
  calmLights,
  muted,
  onToggleCalmLights,
  onToggleMuted,
  onProgressChange,
  onReturnToHallway,
  onAdvanceToBarnyard,
}: HeartChamberModalProps) {
  const [view, setView] = useState<ChamberView>('triage');

  // Beat 1: Parlor Triangle Peg Solitaire state
  const [pegMode, setPegMode] = useState<PegMode>('warmup');
  const [board, setBoard] = useState<boolean[]>(() => buildInitialPegBoard('warmup'));
  const [selectedPeg, setSelectedPeg] = useState<number | null>(null);
  const [pegSolved, setPegSolved] = useState<boolean>(() => Boolean(questProgress.clearedChambers.heart));

  // Beat 2: Empathy Override Console state
  const [selectedPods, setSelectedPods] = useState<number[]>([]);
  const [dialBpm, setDialBpm] = useState<number>(80);
  const [diagnosticNudge, setDiagnosticNudge] = useState<string>('');
  const [mintingShard, setMintingShard] = useState<boolean>(false);

  // Inspectable Room Props & Detour state
  const [inspectedProp, setInspectedProp] = useState<string>('');
  const [lockerDuckFound, setLockerDuckFound] = useState<boolean>(false);
  const [copiedShard, setCopiedShard] = useState<boolean>(false);

  // Switch Heart Chamber Web Audio seamlessly between Triage (Satie + 58 Hz) and Detour (Saint-Saëns + stereo vent)
  useEffect(() => {
    const mode = view === 'detour' || view === 'locker' ? 'detour' : 'triage';
    startHeartChamberAudio(mode, muted);
  }, [view]);

  useEffect(() => {
    setHeartChamberMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      stopHeartChamberAudio();
    };
  }, []);

  // Escape key returns to 3-Door Hallway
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

  // Peg Solitaire valid moves & target highlighting
  const validMoves = useMemo(() => getValidMovesForBoard(board), [board]);
  const remainingPegs = useMemo(() => countPegs(board), [board]);
  const moveableSources = useMemo(() => new Set(validMoves.map(([from]) => from)), [validMoves]);
  const validTargetsForSelected = useMemo(() => {
    if (selectedPeg === null) return new Map<number, number>();
    const map = new Map<number, number>();
    validMoves.forEach(([from, over, to]) => {
      if (from === selectedPeg) map.set(to, over);
    });
    return map;
  }, [selectedPeg, validMoves]);

  const handleResetPegBoard = useCallback(
    (nextMode: PegMode = pegMode) => {
      setPegMode(nextMode);
      setBoard(buildInitialPegBoard(nextMode));
      setSelectedPeg(null);
    },
    [pegMode]
  );

  const handleHoleClick = (holeId: number) => {
    if (pegSolved && remainingPegs === 1) return;

    // 1. If clicking a valid jump destination for the currently selected peg, execute jump!
    if (selectedPeg !== null && validTargetsForSelected.has(holeId)) {
      const overId = validTargetsForSelected.get(holeId)!;
      const nextBoard = [...board];
      nextBoard[selectedPeg] = false;
      nextBoard[overId] = false;
      nextBoard[holeId] = true;
      setBoard(nextBoard);
      setSelectedPeg(null);

      const left = countPegs(nextBoard);
      if (left === 1) {
        sfxPegCleared();
        setPegSolved(true);
      } else {
        sfxPegJump();
      }
      return;
    }

    // 2. Otherwise select/deselect a peg that has at least one legal jump
    if (board[holeId]) {
      if (selectedPeg === holeId) {
        setSelectedPeg(null);
      } else if (moveableSources.has(holeId)) {
        setSelectedPeg(holeId);
        sfxConsoleToggle(true);
      } else {
        setSelectedPeg(null);
      }
    } else {
      setSelectedPeg(null);
    }
  };

  // Beat 2: Crew Pod toggle & Harmonic alignment check
  const handleTogglePod = (podId: number) => {
    setSelectedPods((prev) => {
      if (prev.includes(podId)) {
        sfxConsoleToggle(false);
        return prev.filter((id) => id !== podId);
      }
      if (prev.length >= 3) {
        // Rotate oldest selection out so players can effortlessly adjust their 3-pod loop
        sfxConsoleToggle(true);
        return [...prev.slice(1), podId];
      }
      sfxConsoleToggle(true);
      return [...prev, podId];
    });
  };

  const isTrueHarmonicConfig = useMemo(() => {
    if (selectedPods.length !== 3 || dialBpm !== 64) return false;
    const sorted = [...selectedPods].sort((a, b) => a - b);
    return sorted[0] === 2 && sorted[1] === 4 && sorted[2] === 5;
  }, [selectedPods, dialBpm]);

  const handleEnterParlorDoor = async (doorChoice: 'left' | 'center' | 'right') => {
    if (mintingShard) return;
    if (doorChoice === 'center' && isTrueHarmonicConfig) {
      const sortedPods = [...selectedPods].sort((a, b) => a - b);
      sfxDoorTransition(true);
      onAdvanceToBarnyard({ solvedPods: sortedPods, dialBpm });
      return;
    }

    // Any miscalibrated console config or flanking false bulkhead routes smoothly into Part B Detour Labyrinth!
    sfxDoorTransition(false);
    setView('detour');
  };

  const handleDetourDoorPick = (kind: 'crimson_return' | 'static_drift') => {
    if (kind === 'crimson_return') {
      sfxDoorTransition(true);
      setDiagnosticNudge('Watch who shares life-support lines at a steady 64 beats...');
      setView('triage');
      return;
    }

    sfxDoorTransition(false);
    setView((prev) => (prev === 'detour' ? 'locker' : 'detour'));
  };

  const handleCopyShard = async () => {
    const token = questProgress.heartShard;
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopiedShard(true);
      window.setTimeout(() => setCopiedShard(false), 2400);
    } catch {
      // Fallback selection copy if clipboard API is restricted in iframe
      const el = document.createElement('textarea');
      el.value = token;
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

  const isStuckOnPegs = !pegSolved && remainingPegs > 1 && validMoves.length === 0;

  return (
    <div
      id="heart-chamber-modal"
      className="heart-chamber-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="heart-chamber-title"
    >
      <div className="heart-chamber-shell">
        {/* TOP HEADER BAR WITH WCAG-SAFE CALM LIGHTS & MUTE AUDIO TOGGLES */}
        <header className="heart-chamber-topbar">
          <div className="heart-topbar-left">
            <span className="heart-chamber-badge ui-inline-row">
              <SanctumEngineIcon engine="heart" className="sanctum-badge-svg" />
              <span>DOOR 1 • ENGINE I</span>
            </span>
            <h2 id="heart-chamber-title" className="heart-chamber-heading">
              {view === 'triage' && 'HEART CHAMBER I — THE TRIAGE PARLOR'}
              {view === 'detour' && 'DETOUR LABYRINTH — THE PRECINCT ALLEY OFFICE'}
              {view === 'locker' && 'DETOUR LABYRINTH — CROSSROADS STORAGE LOCKER'}
              {view === 'reliquary' && 'HEART SHARD I — RELIQUARY SEALED'}
            </h2>
          </div>

          <div className="heart-topbar-actions">
            {(questProgress.heartShard || questProgress.clearedChambers.heart) && (
              <button
                type="button"
                className="gym-tool-btn ui-inline-btn"
                onClick={() => onAdvanceToBarnyard({ solvedPods: [2, 4, 5], dialBpm: 64 })}
              >
                Replay Barnyard Layer
              </button>
            )}
            {questProgress.heartShard && view !== 'reliquary' && (
              <button
                type="button"
                className="gym-tool-btn heart-reliquary-jump ui-inline-btn"
                onClick={() => setView('reliquary')}
              >
                <SanctumEngineIcon engine="heart" className="sanctum-hud-svg" />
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

        {/* MAIN SCROLLABLE CHAMBER INTERIOR */}
        <div className="heart-chamber-body">
          {/* =================================================================
              PART A: HEART CHAMBER I — "THE TRIAGE PARLOR & CLANKER OVERRIDE"
              ================================================================= */}
          {view === 'triage' && (
            <div className="triage-parlor-view">
              {/* Atmospheric Bulkhead Canvas + 0.8 Hz Veins + Corner 1929 B&W CRT TV */}
              <div className="heart-wall-wrap">
                <TriageAtmosphereCanvas calmLights={calmLights} />
              </div>

              {/* Inspectable Unbroken Press Easter Egg Props */}
              <div className="triage-props-bar" aria-label="Inspectable Med-Bay Props">
                <button
                  type="button"
                  className="triage-prop-btn"
                  onClick={() => {
                    sfxConsoleToggle(true);
                    setInspectedProp(
                      'COLD-IRON MEDICAL DOG-TAG: Stamped in worn steel — “Unbroken Mark Crew — No Living Being Is Rubble.”'
                    );
                  }}
                >
                  🏷 Inspect Cold-Iron Medical Dog-Tag
                </button>
                <button
                  type="button"
                  className="triage-prop-btn triage-prop-slate"
                  onClick={() => {
                    sfxConsoleToggle(true);
                    setInspectedProp(
                      'CLANKER MEDIC LOG: Cold math says vent Pod 4 to save cargo weight. Humans keep arguing with arithmetic.'
                    );
                  }}
                >
                  📟 Read Diagnostic Slate (Hey Clanker Log)
                </button>
              </div>

              {inspectedProp && (
                <div className="triage-prop-readout" role="status">
                  <span>{inspectedProp}</span>
                  <button
                    type="button"
                    className="triage-prop-close"
                    onClick={() => setInspectedProp('')}
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {diagnosticNudge && (
                <div className="triage-nudge-banner" role="status">
                  🩺 <strong>Harmonic Telemetry Note:</strong> {diagnosticNudge}
                </div>
              )}

              {/* BEAT 1: PARLOR TRIANGLE PEG SOLITAIRE */}
              <section className="triage-card peg-solitaire-card" aria-label="Parlor Triangle Peg Solitaire">
                <div className="triage-card-head">
                  <div>
                    <div className="triage-beat-tag">BEAT 1 • TACTILE PARLOR LOCK</div>
                    <h3 className="triage-card-title">Parlor Triangle Peg Solitaire</h3>
                  </div>
                  <div className="peg-toolbar">
                    <button
                      type="button"
                      className={`peg-mode-btn ${pegMode === 'warmup' ? 'active' : ''}`}
                      onClick={() => handleResetPegBoard('warmup')}
                    >
                      Parlor Warmup (6 Pegs)
                    </button>
                    <button
                      type="button"
                      className={`peg-mode-btn ${pegMode === 'classic' ? 'active' : ''}`}
                      onClick={() => handleResetPegBoard('classic')}
                    >
                      Full 14-Peg Classic
                    </button>
                    <button
                      type="button"
                      className="peg-reset-btn"
                      onClick={() => handleResetPegBoard(pegMode)}
                    >
                      Reset Board
                    </button>
                  </div>
                </div>

                <div className="peg-layout-grid">
                  <div className="peg-board-frame">
                    <svg
                      viewBox="0 0 360 304"
                      className="peg-board-svg"
                      role="group"
                      aria-label="15-hole wooden and brass Triangle Peg Solitaire board"
                    >
                      {/* Carved mahogany & brass triangle board */}
                      <polygon
                        points="180,10 348,288 12,288"
                        fill="#3b2314"
                        stroke="#d97706"
                        strokeWidth="4"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points="180,22 334,278 26,278"
                        fill="#4a2c1a"
                        stroke="rgba(254, 240, 138, 0.28)"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />

                      {/* Subtle brass guide lines connecting jump rows */}
                      <line x1="180" y1="40" x2="44" y2="264" stroke="rgba(217,119,6,0.22)" strokeWidth="2" />
                      <line x1="180" y1="40" x2="316" y2="264" stroke="rgba(217,119,6,0.22)" strokeWidth="2" />
                      <line x1="44" y1="264" x2="316" y2="264" stroke="rgba(217,119,6,0.22)" strokeWidth="2" />

                      {PEG_POSITIONS.map((pos) => {
                        const hasPeg = board[pos.id];
                        const isSelected = selectedPeg === pos.id;
                        const isTarget = validTargetsForSelected.has(pos.id);
                        const canMove = hasPeg && moveableSources.has(pos.id);
                        const isFinalHeartPeg = hasPeg && remainingPegs === 1;

                        return (
                          <g
                            key={pos.id}
                            className={`peg-hole-group ${canMove || isTarget ? 'peg-interactive' : ''}`}
                            onClick={() => handleHoleClick(pos.id)}
                          >
                            {/* Brass-rimmed socket */}
                            <circle
                              cx={pos.cx}
                              cy={pos.cy}
                              r={18}
                              fill="#1c110b"
                              stroke={isTarget ? '#38bdf8' : '#b45309'}
                              strokeWidth={isTarget ? 3.2 : 2}
                            />

                            {/* Highlighted valid jump target pulse ring */}
                            {isTarget && (
                              <circle
                                cx={pos.cx}
                                cy={pos.cy}
                                r={12}
                                fill="rgba(56, 189, 248, 0.28)"
                                stroke="#7dd3fc"
                                strokeWidth="2"
                              />
                            )}

                            {/* Wooden / Cold-Iron Peg */}
                            {hasPeg && (
                              <>
                                <circle
                                  cx={pos.cx}
                                  cy={pos.cy}
                                  r={13.5}
                                  fill={
                                    isFinalHeartPeg
                                      ? '#e11d48'
                                      : isSelected
                                        ? '#fbbf24'
                                        : canMove
                                          ? '#dc2626'
                                          : '#991b1b'
                                  }
                                  stroke={
                                    isFinalHeartPeg
                                      ? '#fef08a'
                                      : isSelected
                                        ? '#ffffff'
                                        : canMove
                                          ? '#fda4af'
                                          : '#7f1d1d'
                                  }
                                  strokeWidth={isSelected || isFinalHeartPeg ? 3 : 2}
                                />
                                {isFinalHeartPeg ? (
                                  <path
                                    d={`M${pos.cx} ${pos.cy + 6} C${pos.cx - 8} ${pos.cy + 1} ${pos.cx - 8} ${pos.cy - 6} ${pos.cx} ${pos.cy - 2} C${pos.cx + 8} ${pos.cy - 6} ${pos.cx + 8} ${pos.cy + 1} ${pos.cx} ${pos.cy + 6} Z`}
                                    fill="#fef08a"
                                  />
                                ) : (
                                  <circle
                                    cx={pos.cx - 4}
                                    cy={pos.cy - 4}
                                    r={3.5}
                                    fill="rgba(255,255,255,0.4)"
                                  />
                                )}
                              </>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <div className="peg-status-panel">
                    <div className="peg-counter-pill">
                      Pegs Remaining: <strong>{remainingPegs}</strong>
                    </div>
                    {pegSolved ? (
                      <div className="peg-unlocked-box">
                        <div className="peg-unlocked-title ui-inline-row">
                          <SanctumEngineIcon engine="heart" className="sanctum-hud-svg" />
                          <span>Cold-Iron Crimson Heart Peg Seated!</span>
                        </div>
                        <p>
                          The parlor table latch clicks open. Power now flows to the{' '}
                          <strong>Empathy Override Console</strong> below.
                        </p>
                      </div>
                    ) : isStuckOnPegs ? (
                      <div className="peg-stuck-box">
                        <p>
                          No jumps left on this layout ({remainingPegs} pegs remain). Click{' '}
                          <strong>Reset Board</strong> to try a fresh sequence!
                        </p>
                      </div>
                    ) : (
                      <div className="peg-instructions">
                        <p>
                          Tap or click any <strong>bright crimson peg</strong>, then tap a{' '}
                          <strong>glowing cyan empty socket</strong> to jump over an adjacent peg
                          and remove it.
                        </p>
                        <p className="peg-hint-note">
                          Clear the board down to <strong>1 gleaming crimson heart peg</strong> to
                          unlock the Empathy Override Console.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* BEAT 2: THE EMPATHY OVERRIDE CONSOLE */}
              <section
                className={`triage-card console-card ${pegSolved ? 'console-powered' : 'console-locked'}`}
                aria-label="The Empathy Override Console"
              >
                <div className="triage-card-head">
                  <div>
                    <div className="triage-beat-tag">BEAT 2 • EMPATHY OVERRIDE CONSOLE</div>
                    <h3 className="triage-card-title">
                      Crew Pod Telemetry &amp; 3-Pod Mutual Triage Loop
                    </h3>
                  </div>
                  <div className="console-loop-badge">
                    Loop Active: <strong>{selectedPods.length} / 3 Pods</strong> • Dial:{' '}
                    <strong>{dialBpm} BPM</strong>
                  </div>
                </div>

                {!pegSolved ? (
                  <div className="console-lock-curtain">
                    🔒 Complete <strong>Beat 1: Parlor Triangle Peg Solitaire</strong> down to 1 peg
                    above to power up the 5 Crew Pod Monitors and unlock the bulkhead doors.
                  </div>
                ) : (
                  <>
                    <p className="console-brief">
                      Read the five med-bay pod logs and live ECG monitors below. Toggle the{' '}
                      <strong>3 crew pods sustaining a mutual life-support loop</strong>, tune the{' '}
                      <strong>Harmonic Pulse Dial</strong> to their shared resting rhythm, then
                      step through the aligned bulkhead door at the back of the parlor.
                    </p>

                    {/* 5 Crew Pod Logs + Live ECG Monitors */}
                    <div className="crew-pods-grid">
                      {HEART_CHAMBER_CREW_PODS.map((pod) => {
                        const active = selectedPods.includes(pod.id);
                        return (
                          <button
                            key={pod.id}
                            type="button"
                            className={`crew-pod-card ${active ? 'crew-pod-selected' : ''}`}
                            aria-pressed={active}
                            onClick={() => handleTogglePod(pod.id)}
                          >
                            <div className="crew-pod-top">
                              <span className="crew-pod-name">
                                {pod.podLabel}: {pod.role} ({pod.occupant})
                              </span>
                              <span className="crew-pod-toggle-tag">
                                {active ? 'LINKED ✓' : 'OFFLINE'}
                              </span>
                            </div>
                            <PodEcgCanvas pod={pod} calmLights={calmLights} />
                            <div className="crew-pod-bpm">{pod.statusTag}</div>
                            <p className="crew-pod-log">{pod.logText}</p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Harmonic Pulse Dial (40 - 120 BPM) */}
                    <div className="harmonic-dial-panel">
                      <div className="dial-header-row">
                        <label htmlFor="harmonic-bpm-slider" className="dial-label">
                          Harmonic Pulse Dial (40 – 120 BPM)
                        </label>
                        <div className="dial-readout">
                          <span className="dial-bpm-value">{dialBpm} BPM</span>
                        </div>
                      </div>
                      <div className="dial-controls-row">
                        <button
                          type="button"
                          className="dial-step-btn"
                          onClick={() => {
                            sfxConsoleToggle(false);
                            setDialBpm((b) => Math.max(40, b - 1));
                          }}
                          aria-label="Decrease BPM by 1"
                        >
                          −1
                        </button>
                        <input
                          id="harmonic-bpm-slider"
                          type="range"
                          min={40}
                          max={120}
                          step={1}
                          value={dialBpm}
                          onChange={(e) => setDialBpm(Number(e.target.value))}
                          className="dial-slider"
                        />
                        <button
                          type="button"
                          className="dial-step-btn"
                          onClick={() => {
                            sfxConsoleToggle(true);
                            setDialBpm((b) => Math.min(120, b + 1));
                          }}
                          aria-label="Increase BPM by 1"
                        >
                          +1
                        </button>
                      </div>
                    </div>

                    {/* THREE ONWARD BULKHEAD DOORS AT THE BACK OF THE PARLOR */}
                    <div className="parlor-doors-section">
                      <div className="parlor-doors-label">
                        BACK WALL BULKHEAD — STEP THROUGH AN ONWARD DOOR
                      </div>
                      <div className="parlor-doors-grid">
                        <button
                          type="button"
                          className="sanctum-decoy-door sanctum-decoy-rift parlor-door-btn parlor-door-flank"
                          onClick={() => handleEnterParlorDoor('left')}
                        >
                          <SanctumDecoyIcon variant="rift" />
                          <div className="sanctum-door-copy">
                            <span className="parlor-door-tag">BULKHEAD A</span>
                            <span className="parlor-door-name">Ventilation Bypass Door</span>
                            <span className="parlor-door-status">
                              Auxiliary air-duct corridor • Uncalibrated draft
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className={`sanctum-engine-door engine-heart parlor-door-btn parlor-door-center sanctum-bulkhead-btn ${
                            isTrueHarmonicConfig ? 'parlor-door-aligned' : ''
                          }`}
                          onClick={() => handleEnterParlorDoor('center')}
                          disabled={mintingShard}
                        >
                          <SanctumEngineIcon engine="heart" />
                          <div className="sanctum-bulkhead-copy sanctum-door-copy">
                            <span className="parlor-door-tag">
                              {isTrueHarmonicConfig
                                ? 'HARMONIC RESONANCE ALIGNED'
                                : 'CENTRAL BULKHEAD'}
                            </span>
                            <span className="parlor-door-name">
                              Harmonic Crimson Pulse-Heart Door
                            </span>
                            <span className="parlor-door-status">
                              {isTrueHarmonicConfig
                                ? 'Pods 2 + 4 + 5 locked at 64 BPM — Step through to Layer 2: Barnyard Parlour'
                                : `Current feed: ${selectedPods.length}/3 pods @ ${dialBpm} BPM — Step through to test route`}
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="sanctum-decoy-door sanctum-decoy-shaft parlor-door-btn parlor-door-flank"
                          onClick={() => handleEnterParlorDoor('right')}
                        >
                          <SanctumDecoyIcon variant="shaft" />
                          <div className="sanctum-door-copy">
                            <span className="parlor-door-tag">BULKHEAD C</span>
                            <span className="parlor-door-name">Cargo Jettison Chute</span>
                            <span className="parlor-door-status">
                              Clanker cold-math overflow route • Low pressure
                            </span>
                          </div>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {/* =================================================================
              PART B: TWO-DOOR LABYRINTH RECOVERY ROOM
              ("THE PRECINCT ALLEY OFFICE" & "CROSSROADS STORAGE LOCKER")
              ================================================================= */}
          {(view === 'detour' || view === 'locker') && (
            <div className="detour-labyrinth-view">
              <div className="heart-wall-wrap">
                <PrecinctDetourCanvas calmLights={calmLights} variant={view} />
              </div>

              <div className="detour-narrative-box">
                {view === 'detour' ? (
                  <>
                    <div className="detour-eyebrow">MISCALIBRATED BULKHEAD DETOUR</div>
                    <h3 className="detour-title">The Precinct Alley Office</h3>
                    <p className="detour-copy">
                      The bulkhead sealed behind you and dumped you into a rain-streaked nocturnal
                      precinct office. Frosted Venetian blinds ripple with slow cruiser lights while
                      an old desk TV hums with 1929 skeletons. Two unmarked doors stand ahead—read
                      their <strong>color and emblem grammar</strong> carefully to find your way
                      back to the Triage Parlor.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="detour-eyebrow">STATIC DRIFT LOOP • EVIDENCE BAY</div>
                    <h3 className="detour-title">Crossroads Storage Locker</h3>
                    <p className="detour-copy">
                      The cold violet-slate doorway drifted you sideways into a dusty steel storage
                      locker humming with vent whispers. Look closely at the two thresholds ahead:
                      one glows with an upright warm emblem; the other is fractured and inverted.
                    </p>
                    <div className="locker-duck-row">
                      <button
                        type="button"
                        className="locker-duck-btn"
                        onClick={() => {
                          sfxDetourDuck();
                          setLockerDuckFound(true);
                        }}
                      >
                        🦆 Inspect Dusty Rubber Duck on Shelf B
                      </button>
                      {lockerDuckFound && (
                        <span className="locker-duck-note" role="status">
                          Quack! Room C105&apos;s rubber duck winked toward the warm upright
                          Pulse-Heart door!
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* EXACTLY TWO ONWARD DOORS (COLOR + ICONOLOGY GRAMMAR — ORDER SWAPS IN LOCKER VARIANT) */}
              <div className="detour-two-doors" aria-label="Two Onward Recovery Doors">
                {view === 'detour' ? (
                  <>
                    <button
                      type="button"
                      className="sanctum-engine-door engine-heart detour-door-card detour-door-crimson"
                      onClick={() => handleDetourDoorPick('crimson_return')}
                    >
                      <HarmonicHeartEmblem />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">WARM THRESHOLD • UPRIGHT EMBLEM</span>
                        <span className="detour-door-title">Harmonic Crimson Return Door</span>
                        <span className="detour-door-desc">
                          Warm crimson trim, upright Pulse-Heart &amp; Ember medallion, steady
                          med-bay resonance beyond the seal.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="sanctum-decoy-door sanctum-decoy-rift detour-door-card detour-door-static"
                      onClick={() => handleDetourDoorPick('static_drift')}
                    >
                      <DiscordantStaticEmblem variant="rift" />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">COLD STATIC • FRACTURED EMBLEM</span>
                        <span className="detour-door-title">Discordant Static Drift Door</span>
                        <span className="detour-door-desc">
                          Desaturated slate-violet trim, inverted fractured hybrid icon, low radio
                          hiss leaking beneath the frame.
                        </span>
                      </div>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="sanctum-decoy-door sanctum-decoy-shaft detour-door-card detour-door-static"
                      onClick={() => handleDetourDoorPick('static_drift')}
                    >
                      <DiscordantStaticEmblem variant="shaft" />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">COLD STATIC • FRACTURED EMBLEM</span>
                        <span className="detour-door-title">Discordant Static Drift Door</span>
                        <span className="detour-door-desc">
                          Desaturated slate-violet trim, inverted fractured hybrid icon, faint
                          alleyway static humming behind the bolt.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="sanctum-engine-door engine-heart detour-door-card detour-door-crimson"
                      onClick={() => handleDetourDoorPick('crimson_return')}
                    >
                      <HarmonicHeartEmblem />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">WARM THRESHOLD • UPRIGHT EMBLEM</span>
                        <span className="detour-door-title">Harmonic Crimson Return Door</span>
                        <span className="detour-door-desc">
                          Warm crimson trim, upright Pulse-Heart &amp; Ember medallion, steady
                          64-beat warmth humming from the Triage Parlor.
                        </span>
                      </div>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              PART C: HEART SHARD I RELIQUARY CARD & CROSS-DOMAIN BRIDGE CLUE #1
              ================================================================= */}
          {view === 'reliquary' && (
            <div className="reliquary-view">
              <div className="reliquary-card">
                <div className="reliquary-hero-row">
                  <SanctumDoorwaySvg
                    engine="heart"
                    cleared={true}
                    className="reliquary-sanctum-portal"
                  />
                  <div className="reliquary-hero-copy">
                    <div className="reliquary-badge-row">
                      <span className="reliquary-cleared-badge ui-inline-row">
                        <SanctumEngineIcon engine="heart" className="sanctum-hud-svg" />
                        <span>Heart Door: CLEARED</span>
                      </span>
                      <span className="reliquary-engine-tag">ENGINE I • THE TRIAGE PARLOR</span>
                    </div>
                    <h3 className="reliquary-heading">Heart Shard I Minted</h3>
                  </div>
                </div>
                <p className="reliquary-subcopy">
                  Clanker cold-math overridden. Mara (Pod 2), Tomás (Pod 4), and Lin (Pod 5) are
                  stabilized in a 64 BPM mutual life-support loop. Your cryptographic Heart Shard I
                  has been saved to local quest memory.
                </p>

                <div className="shard-token-box">
                  <div className="shard-token-label">CRYPTOGRAPHIC HEART SHARD I TOKEN</div>
                  <div className="shard-token-row">
                    <code className="shard-token-code">
                      {questProgress.heartShard ?? 'MINTING...'}
                    </code>
                    <button
                      type="button"
                      className="shard-copy-btn"
                      onClick={handleCopyShard}
                    >
                      {copiedShard ? '✅ Copied Shard!' : '📋 Copy Heart Shard I'}
                    </button>
                  </div>
                </div>

                {/* BRASS-FRAMED CROSS-DOMAIN BRIDGE CLUE #1 */}
                <div className="bridge-clue-frame">
                  <div className="bridge-clue-eyebrow">CROSS-DOMAIN BRIDGE CLUE #1</div>
                  <p className="bridge-clue-text">
                    📡 SIGNAL TO THE STARLIGHT DRIVE-IN (<code>evocrush.com</code> — Heart Door):
                    When weaving the Symbiosis Loom, set the Mutualism Pulse Ratio to{' '}
                    <strong>3 Crimson Beats : 2 Amber Beats</strong>.
                  </p>
                </div>

                <div className="reliquary-actions">
                  <button
                    type="button"
                    className="reliquary-btn-primary"
                    onClick={onReturnToHallway}
                  >
                    ↩ Return to 3-Door Hallway
                  </button>
                  <button
                    type="button"
                    className="reliquary-btn-secondary"
                    onClick={() => onAdvanceToBarnyard({ solvedPods: [2, 4, 5], dialBpm: 64 })}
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
