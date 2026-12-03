/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EVOCRUSH_URL,
  GymQuestProgress,
  mintBrainShardToken,
  SANCTUM_URL,
  saveGymQuestProgress,
} from '../data/gymQuest';
import {
  setBrainChamberMuted,
  sfxBrainDoorTransition,
  sfxBrainShardMint,
  sfxDialSelect,
  sfxEinsteinDuck,
  sfxMirrorRotate,
  sfxPhotonFire,
  sfxPrismSolved,
  startBrainChamberAudio,
  stopBrainChamberAudio,
} from '../utils/brainChamberAudio';
import { SanctumDecoyIcon, SanctumDecoyVariant, SanctumDoorwaySvg, SanctumEngineIcon } from './SanctumEmblems';

interface BrainChamberModalProps {
  questProgress: GymQuestProgress;
  calmLights: boolean;
  muted: boolean;
  onToggleCalmLights: () => void;
  onToggleMuted: () => void;
  onProgressChange: (next: GymQuestProgress) => void;
  onReturnToHallway: () => void;
  onAdvanceToBarnyard: () => void;
}

type BrainView = 'observatory' | 'detour' | 'closet' | 'reliquary';
type RatioOption = '1:1' | '2:2' | '3:1' | '4:0';
type DeckCountOption = 8 | 10 | 12 | 16;

interface PrismMirrorSpec {
  id: number;
  label: string;
  x: number;
  y: number;
}

interface RayPoint {
  x: number;
  y: number;
}

interface OpticalTraceResult {
  points: RayPoint[];
  visitedMirrors: number[];
  hitReceiver: boolean;
  totalLength: number;
}

const PRISM_W = 560;
const PRISM_H = 270;
const EMITTER_POS = { x: 54, y: 72 };
const RECEIVER_POS = { x: 416, y: 72 };
const PRISM_MIRRORS: PrismMirrorSpec[] = [
  { id: 1, label: 'M1', x: 220, y: 72 },
  { id: 2, label: 'M2', x: 220, y: 206 },
  { id: 3, label: 'M3', x: 416, y: 206 },
];
const INITIAL_MIRROR_ANGLES: [number, number, number] = [0, 3, 2]; // Target solution: [1, 1, 3]
const ANGLE_LABELS = ['0° —', '45° \\', '90° |', '135° /'];

const RATIO_OPTIONS: Array<{ value: RatioOption; label: string; code: number }> = [
  { value: '1:1', label: '1 : 1', code: 11 },
  { value: '2:2', label: '2 : 2', code: 22 },
  { value: '3:1', label: '3 : 1', code: 31 },
  { value: '4:0', label: '4 : 0', code: 40 },
];

const DECK_OPTIONS: DeckCountOption[] = [8, 10, 12, 16];

const PUNNETT_CELLS = [
  {
    id: 'PP',
    genotype: 'PP',
    phenotype: 'Dominant',
    detail: 'Homozygous Dominant (Purple Asteroid)',
    isDominant: true,
  },
  {
    id: 'Pp',
    genotype: 'Pp',
    phenotype: 'Dominant',
    detail: 'Heterozygous Dominant (Purple Asteroid)',
    isDominant: true,
  },
  {
    id: 'pP',
    genotype: 'pP',
    phenotype: 'Dominant',
    detail: 'Heterozygous Dominant (Purple Asteroid)',
    isDominant: true,
  },
  {
    id: 'pp',
    genotype: 'pp',
    phenotype: 'Recessive',
    detail: 'Homozygous Recessive (Gold Asteroid)',
    isDominant: false,
  },
];

/**
 * Exact discrete orthogonal optical ray tracer for the 3-Mirror Brass Prism Bounce Box.
 * angleIdx:
 *   0 = 0° (—): reflects vertical beams back, lets horizontal beams pass straight
 *   1 = 45° (\): (vx, vy) -> (vy, vx)
 *   2 = 90° (|): reflects horizontal beams back, lets vertical beams pass straight
 *   3 = 135° (/): (vx, vy) -> (-vy, -vx)
 */
function traceOrbitalPrismRay(angles: [number, number, number]): OpticalTraceResult {
  const points: RayPoint[] = [{ x: EMITTER_POS.x, y: EMITTER_POS.y }];
  const visitedMirrors: number[] = [];
  let cx = EMITTER_POS.x;
  let cy = EMITTER_POS.y;
  let vx = 1;
  let vy = 0;
  let hitReceiver = false;

  for (let step = 0; step < 8; step++) {
    let bestDist = Infinity;
    let bestHit: { type: 'mirror' | 'receiver' | 'wall'; x: number; y: number; mirrorIdx?: number } | null = null;

    // 1. Check Observatory Receiver Lens intersection along current ray
    const rdx = RECEIVER_POS.x - cx;
    const rdy = RECEIVER_POS.y - cy;
    const rDot = rdx * vx + rdy * vy;
    const rPerp = Math.abs(rdx * -vy + rdy * vx);
    if (rDot > 8 && rPerp < 14 && rDot < bestDist) {
      bestDist = rDot;
      bestHit = { type: 'receiver', x: RECEIVER_POS.x, y: RECEIVER_POS.y };
    }

    // 2. Check all 3 brass prism mirrors along current ray
    PRISM_MIRRORS.forEach((m, idx) => {
      const mdx = m.x - cx;
      const mdy = m.y - cy;
      const mDot = mdx * vx + mdy * vy;
      const mPerp = Math.abs(mdx * -vy + mdy * vx);
      if (mDot > 8 && mPerp < 14 && mDot < bestDist) {
        bestDist = mDot;
        bestHit = { type: 'mirror', x: m.x, y: m.y, mirrorIdx: idx };
      }
    });

    // 3. Check optical bench wall boundaries
    let wallDist = Infinity;
    if (vx > 0) wallDist = Math.min(wallDist, PRISM_W - 18 - cx);
    if (vx < 0) wallDist = Math.min(wallDist, cx - 18);
    if (vy > 0) wallDist = Math.min(wallDist, PRISM_H - 18 - cy);
    if (vy < 0) wallDist = Math.min(wallDist, cy - 18);

    if (!bestHit || wallDist < bestDist) {
      const wx = cx + vx * wallDist;
      const wy = cy + vy * wallDist;
      points.push({ x: wx, y: wy });
      break;
    }

    points.push({ x: bestHit.x, y: bestHit.y });

    if (bestHit.type === 'receiver') {
      if (visitedMirrors.length === 3) {
        hitReceiver = true;
      }
      break;
    }

    if (bestHit.type === 'mirror' && bestHit.mirrorIdx !== undefined) {
      const mIdx = bestHit.mirrorIdx;
      const angleIdx = angles[mIdx] % 4;
      cx = bestHit.x;
      cy = bestHit.y;

      let nvx = vx;
      let nvy = vy;
      let reflected = false;

      if (angleIdx === 1) {
        // 45° '\' mirror
        nvx = vy;
        nvy = vx;
        reflected = true;
      } else if (angleIdx === 3) {
        // 135° '/' mirror
        nvx = -vy;
        nvy = -vx;
        reflected = true;
      } else if (angleIdx === 0) {
        // 0° '—' mirror: bounces vertical, passes horizontal
        if (vy !== 0) {
          nvy = -vy;
          reflected = true;
        }
      } else if (angleIdx === 2) {
        // 90° '|' mirror: bounces horizontal, passes vertical
        if (vx !== 0) {
          nvx = -vx;
          reflected = true;
        }
      }

      if (reflected && !visitedMirrors.includes(mIdx + 1)) {
        visitedMirrors.push(mIdx + 1);
      }

      // Prevent infinite back-and-forth bouncing if beam reverses into emitter
      if (nvx === -vx && nvy === -vy) {
        const backDist = 52;
        points.push({
          x: Math.max(18, Math.min(PRISM_W - 18, cx + nvx * backDist)),
          y: Math.max(18, Math.min(PRISM_H - 18, cy + nvy * backDist)),
        });
        break;
      }

      vx = nvx;
      vy = nvy;
    }
  }

  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    totalLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }

  return { points, visitedMirrors, hitReceiver, totalLength };
}

/**
 * Panoramic HTML5 Canvas Observatory Dome Wall for Part A ("The Wave-9 Telemetry Observatory"):
 * - Dark dome ribbed with breathing electric cobalt-teal star-lattice circuits (0.7 Hz smooth sine wave, WCAG 2.3.1 safe)
 * - Periodic smooth shooting stars across the rooftop skylight (paused in Calm Lights)
 * - Desk-mounted B&W CRT TV looping a procedural 1902 "A Trip to the Moon" / 1928 "Plane Crazy"-inspired
 *   B&W brass-telescope & biplane-cloud vignette with scanlines & subtle film grain
 */
function ObservatoryAtmosphereCanvas({ calmLights }: { calmLights: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    // Deterministic static starfield across rooftop dome
    const stars = Array.from({ length: 48 }, (_, i) => ({
      x: 24 + ((i * 197 + 41) % 810),
      y: 14 + ((i * 73 + 17) % 138),
      r: (i % 3) * 0.55 + 0.9,
      phase: i * 0.77,
    }));

    const render = (now: number) => {
      const canvas = ref.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const t = now / 1000;

      // Deep midnight rooftop dome backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#040914');
      bg.addColorStop(0.58, '#081529');
      bg.addColorStop(1, '#060c1a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Smooth 0.7 Hz electric cobalt-teal breathing circuit glow (WCAG 2.3.1 safe, <1.2 Hz)
      const breath = calmLights ? 0.52 : 0.34 + 0.36 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.7));

      // Skylight dome radial aurora
      const domeGlow = ctx.createRadialGradient(440, 26, 18, 440, 74, 390);
      domeGlow.addColorStop(0, `rgba(56, 189, 248, ${(breath * 0.28).toFixed(3)})`);
      domeGlow.addColorStop(0.55, `rgba(2, 132, 199, ${(breath * 0.14).toFixed(3)})`);
      domeGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = domeGlow;
      ctx.fillRect(0, 0, w - 230, h);

      // Rooftop starfield (soft twinkle < 0.7 Hz, static in Calm Lights)
      for (const s of stars) {
        const a = calmLights ? 0.58 : 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.1 + s.phase));
        ctx.fillStyle = `rgba(224, 242, 254, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Periodic smooth shooting star across the dome skylight (paused in Calm Lights)
      if (!calmLights) {
        const cycle = t % 5.5;
        if (cycle < 1.35) {
          const p = cycle / 1.35;
          const sx = 120 + p * 540;
          const sy = 22 + p * 64;
          const tailLen = 78;
          const grad = ctx.createLinearGradient(sx, sy, sx - tailLen, sy - tailLen * 0.12);
          grad.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
          grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.52)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - tailLen, sy - tailLen * 0.12);
          ctx.stroke();

          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Observatory Dome Ribs & Star-Lattice Circuit Lines
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.18 + breath * 0.28).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const rx = 110 + i * 136;
        ctx.beginPath();
        ctx.moveTo(rx - 30, h);
        ctx.quadraticCurveTo(rx + (420 - rx) * 0.25, 42, 420, -18);
        ctx.stroke();
      }
      // Horizontal constellation-lattice circuit bands
      [56, 108, 152].forEach((ly, idx) => {
        ctx.strokeStyle = `rgba(14, 165, 233, ${(0.16 + breath * 0.24).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(16, ly);
        ctx.lineTo(w - 245, ly);
        ctx.stroke();

        // Circuit node pins along lattice
        for (let nx = 80 + idx * 35; nx < w - 265; nx += 118) {
          ctx.fillStyle = `rgba(125, 211, 252, ${(0.35 + breath * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(nx, ly, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();

      // Brass Observatory Bay Plaque (top-left)
      ctx.save();
      ctx.fillStyle = 'rgba(7, 15, 29, 0.9)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(22, 18, 344, 58, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.fillText('BRAIN CHAMBER I • ROOM C105 ROOFTOP DOME', 36, 39);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.fillText('WAVE-9 TELEMETRY OBSERVATORY', 36, 61);
      ctx.restore();

      // Silhouette Brass Refractor Telescope Tube aiming at skylight (mid-left bench)
      ctx.save();
      ctx.translate(462, 138);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-24, 34);
      ctx.lineTo(0, 0);
      ctx.lineTo(24, 34);
      ctx.stroke();
      ctx.rotate(-0.46 + (calmLights ? 0 : Math.sin(t * 0.65) * 0.04));
      ctx.fillStyle = '#ca8a04';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-34, -8, 96, 15, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(58, -10, 8, 19);
      ctx.restore();

      // Desk-Mounted B&W CRT TV (right corner): 1902 "A Trip to the Moon" & 1928 "Plane Crazy" vignette
      const tx = w - 216;
      const ty = 14;
      const tw = 194;
      const th = 148;
      ctx.save();
      // Vintage metallic-slate observatory monitor casing
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 11);
      ctx.fill();
      ctx.stroke();

      // Right-hand rotary knobs & speaker louvres
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(tx + tw - 16, ty + 34, 6.5, 0, Math.PI * 2);
      ctx.arc(tx + tw - 16, ty + 56, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(tx + tw - 24, ty + 76 + i * 7, 16, 3);
      }

      // B&W CRT Glass Viewport
      const sx = tx + 11;
      const sy = ty + 11;
      const sw = 146;
      const sh = 114;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 8);
      ctx.clip();

      const crtBg = ctx.createRadialGradient(
        sx + sw * 0.5,
        sy + sh * 0.5,
        10,
        sx + sw * 0.5,
        sy + sh * 0.5,
        sw * 0.72
      );
      crtBg.addColorStop(0, '#f3f4f6');
      crtBg.addColorStop(0.7, '#9ca3af');
      crtBg.addColorStop(1, '#1f2937');
      ctx.fillStyle = crtBg;
      ctx.fillRect(sx, sy, sw, sh);

      // 1902 "A Trip to the Moon" stylized cratered Man-in-the-Moon (upper right of CRT)
      const moonX = sx + 108;
      const moonY = sy + 36;
      ctx.fillStyle = '#e5e7eb';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Craters & silent-film face expression
      ctx.fillStyle = '#9ca3af';
      ctx.beginPath();
      ctx.arc(moonX - 10, moonY - 9, 4.5, 0, Math.PI * 2);
      ctx.arc(moonX + 11, moonY + 10, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(moonX - 6, moonY - 3, 2.3, 0, Math.PI * 2);
      ctx.arc(moonX + 5, moonY - 3, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(moonX - 1, moonY + 5, 6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // Tiny silent-film brass telescope silhouette on lower-left hill aiming toward the Moon
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(sx, sy + sh);
      ctx.quadraticCurveTo(sx + 44, sy + sh - 28, sx + 92, sy + sh);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx + 26, sy + sh - 12);
      ctx.lineTo(sx + 54, sy + sh - 32);
      ctx.stroke();

      // 1928 "Plane Crazy"-inspired vintage biplane gliding smoothly across clouds
      const planeX = calmLights ? sx + 58 : sx + ((t * 28) % (sw + 46)) - 22;
      const planeY = sy + 64 + (calmLights ? 0 : Math.sin(t * 2.2) * 6);
      // Puff clouds
      ctx.fillStyle = 'rgba(249, 250, 251, 0.85)';
      [
        { cx: sx + 34, cy: sy + 30, r: 9 },
        { cx: sx + 44, cy: sy + 28, r: 11 },
        { cx: sx + 55, cy: sy + 31, r: 8 },
      ].forEach((cl) => {
        ctx.beginPath();
        ctx.arc(cl.cx, cl.cy, cl.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Biplane silhouette
      ctx.save();
      ctx.translate(planeX, planeY);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-14, -3, 26, 6); // Fuselage
      ctx.fillRect(-16, -9, 6, 9); // Tail fin
      ctx.fillRect(-4, -12, 16, 3); // Upper wing
      ctx.fillRect(-4, 4, 16, 3); // Lower wing
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(2, 5);
      ctx.moveTo(8, -10);
      ctx.lineTo(8, 5);
      ctx.stroke();
      // Spinning propeller line (gentle vertical bar)
      ctx.beginPath();
      ctx.moveTo(14, -7);
      ctx.lineTo(14, 7);
      ctx.stroke();
      ctx.restore();

      // CRT Scanlines & soft film grain dots
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let y = sy; y < sy + sh; y += 3) {
        ctx.fillRect(sx, y, sw, 1);
      }
      if (!calmLights) {
        ctx.fillStyle = 'rgba(17, 24, 39, 0.16)';
        for (let g = 0; g < 16; g++) {
          const gx = sx + ((Math.floor(t * 17) * 37 + g * 53) % sw);
          const gy = sy + ((Math.floor(t * 11) * 29 + g * 41) % sh);
          ctx.fillRect(gx, gy, 2, 2);
        }
      }
      ctx.restore();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 8.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1902 MOON • 1928 BIPLANE CRT', tx + 84, ty + th - 6);
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [calmLights]);

  return (
    <canvas
      ref={ref}
      width={1080}
      height={176}
      className="chamber-atmosphere-canvas"
      aria-label="Wave-9 Telemetry Observatory dome with electric cobalt star-lattice circuits and vintage B&W telescope and biplane CRT"
    />
  );
}

/**
 * Panoramic HTML5 Canvas for Part B ("The Observatory Darkroom Alley" & "Telescope Lens Closet"):
 * - Frosted darkroom blinds washed by smooth alternating red-and-blue patrol cruiser reflections (0.55 Hz, <1.2 Hz WCAG safe)
 * - Snowy B&W security CRT displaying gently swinging vintage star-chart pendulums
 */
function DarkroomDetourCanvas({ calmLights, isCloset }: { calmLights: boolean; isCloset: boolean }) {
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

      // Darkroom concrete & frosted-glass backdrop
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);

      // Smooth 0.55 Hz alternating red-and-blue patrol cruiser wash through frosted darkroom blinds (WCAG 2.3.1 safe)
      const wave = calmLights ? 0.5 : 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.55);
      const redAlpha = calmLights ? 0.14 : 0.08 + wave * 0.24;
      const blueAlpha = calmLights ? 0.16 : 0.08 + (1 - wave) * 0.26;

      // Left frosted blind window (red wash) + center frosted blind window (blue wash)
      const windows = [
        { x: 42, y: 18, w: 320, h: 142, col: `rgba(225, 29, 72, ${redAlpha.toFixed(3)})` },
        { x: 400, y: 18, w: 340, h: 142, col: `rgba(37, 99, 235, ${blueAlpha.toFixed(3)})` },
      ];

      windows.forEach((win) => {
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(win.x, win.y, win.w, win.h, 6);
        ctx.fill();
        ctx.stroke();

        // Frosted patrol glow
        const g = ctx.createRadialGradient(
          win.x + win.w * 0.5,
          win.y + win.h * 0.5,
          14,
          win.x + win.w * 0.5,
          win.y + win.h * 0.5,
          win.w * 0.65
        );
        g.addColorStop(0, win.col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(win.x + 2, win.y + 2, win.w - 4, win.h - 4);

        // Horizontal Venetian darkroom blind slats
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        for (let sy = win.y + 10; sy < win.y + win.h - 6; sy += 13) {
          ctx.fillRect(win.x + 6, sy, win.w - 12, 5);
        }
        ctx.restore();
      });

      // Corridor location stencil
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(56, 30, 304, 48, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#93c5fd';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.fillText('OBSERVATORY DETOUR CORRIDOR', 70, 48);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.fillText(isCloset ? 'TELESCOPE LENS CLOSET' : 'THE OBSERVATORY DARKROOM ALLEY', 70, 67);
      ctx.restore();

      // Snowy B&W Security CRT Monitor (right side) displaying gently swinging vintage star-chart pendulums
      const tx = w - 252;
      const ty = 14;
      const tw = 228;
      const th = 152;
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 10);
      ctx.fill();
      ctx.stroke();

      const sx = tx + 12;
      const sy = ty + 12;
      const sw = tw - 24;
      const sh = th - 36;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 7);
      ctx.clip();

      // Monochrome snowy security monitor base
      ctx.fillStyle = '#18181b';
      ctx.fillRect(sx, sy, sw, sh);

      // Subtle star-chart rings
      ctx.strokeStyle = 'rgba(228, 228, 231, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx + sw * 0.5, sy + sh * 0.54, 44, 0, Math.PI * 2);
      ctx.arc(sx + sw * 0.5, sy + sh * 0.54, 24, 0, Math.PI * 2);
      ctx.stroke();

      // Gently swinging vintage star-chart pendulum (< 0.55 Hz)
      const pendAngle = calmLights ? 0.25 : Math.sin(t * Math.PI * 2 * 0.42) * 0.55;
      const px = sx + sw * 0.5;
      const py = sy + 12;
      const bobX = px + Math.sin(pendAngle) * 76;
      const bobY = py + Math.cos(pendAngle) * 76;

      ctx.strokeStyle = '#e4e4e7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      ctx.fillStyle = '#f4f4f5';
      ctx.beginPath();
      ctx.arc(bobX, bobY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bobX - 6, bobY);
      ctx.lineTo(bobX + 6, bobY);
      ctx.moveTo(bobX, bobY - 6);
      ctx.lineTo(bobX, bobY + 6);
      ctx.stroke();

      // Light monochrome CRT snow + scanlines (non-strobing)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      for (let i = 0; i < 36; i++) {
        const nx = sx + ((i * 67 + (calmLights ? 0 : Math.floor(t * 20) * 19)) % sw);
        const ny = sy + ((i * 43 + (calmLights ? 0 : Math.floor(t * 14) * 13)) % sh);
        ctx.fillRect(nx, ny, 2, 2);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      for (let y = sy; y < sy + sh; y += 3) {
        ctx.fillRect(sx, y, sw, 1);
      }
      ctx.restore();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 8.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SECURITY CRT • STAR-CHART PENDULUM', tx + tw / 2, ty + th - 8);
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [calmLights, isCloset]);

  return (
    <canvas
      ref={ref}
      width={1080}
      height={180}
      className="chamber-atmosphere-canvas"
      aria-label="Observatory Darkroom Alley with frosted blinds washed by smooth red and blue patrol lights and star-chart pendulum CRT"
    />
  );
}

/**
 * Custom SVG icon: Yellow Room C105 Rubber Duck wearing tiny round Einstein spectacles.
 */
function EinsteinDuckSvg() {
  return (
    <svg viewBox="0 0 42 36" className="einstein-duck-svg" aria-hidden="true" focusable="false">
      {/* Body */}
      <ellipse cx="19" cy="25" rx="13" ry="8" fill="#facc15" stroke="#854d0e" strokeWidth="1.8" />
      {/* Tail flick */}
      <path d="M6 23 L2 18 L9 20 Z" fill="#facc15" stroke="#854d0e" strokeWidth="1.4" />
      {/* Head */}
      <circle cx="26" cy="14" r="7.5" fill="#fde047" stroke="#854d0e" strokeWidth="1.8" />
      {/* Fluffy white Einstein tufts */}
      <path
        d="M19 10 C17 6 22 4 25 6 C27 4 32 5 32 9"
        fill="none"
        stroke="#f8fafc"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Orange duck bill */}
      <path d="M33 14 L40 15.5 L33 18 Z" fill="#f97316" stroke="#9a3412" strokeWidth="1.2" />
      {/* Tiny round Einstein spectacles */}
      <circle cx="25" cy="14" r="2.7" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.2" />
      <circle cx="30.5" cy="14" r="2.5" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.2" />
      <line x1="27.7" y1="14" x2="28" y2="14" stroke="#1e293b" strokeWidth="1.2" />
      <circle cx="25.2" cy="14" r="1" fill="#0f172a" />
      <circle cx="30.5" cy="14" r="1" fill="#0f172a" />
      {/* Wing */}
      <path d="M13 24 Q19 29 25 24" fill="none" stroke="#a16207" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Custom SVG doodle: Echo the Lab-Coat Bat inside the 8th Grade Science Flip-Book.
 */
function EchoBatDoodleSvg() {
  return (
    <svg viewBox="0 0 88 64" className="echo-doodle-svg" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="84" height="60" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
      {/* Bat wings */}
      <path
        d="M44 26 Q26 10 10 24 Q20 27 16 36 Q28 31 36 36 Z"
        fill="#334155"
        stroke="#94a3b8"
        strokeWidth="1.4"
      />
      <path
        d="M44 26 Q62 10 78 24 Q68 27 72 36 Q60 31 52 36 Z"
        fill="#334155"
        stroke="#94a3b8"
        strokeWidth="1.4"
      />
      {/* White science lab coat */}
      <path d="M35 30 L53 30 L56 54 L32 54 Z" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1.6" />
      <line x1="44" y1="30" x2="44" y2="54" stroke="#94a3b8" strokeWidth="1.2" />
      {/* Bat head & pointy ears */}
      <polygon points="36,18 39,8 43,16" fill="#475569" stroke="#cbd5e1" strokeWidth="1.2" />
      <polygon points="52,18 49,8 45,16" fill="#475569" stroke="#cbd5e1" strokeWidth="1.2" />
      <circle cx="44" cy="23" r="8.5" fill="#475569" stroke="#cbd5e1" strokeWidth="1.4" />
      {/* Safety goggles */}
      <circle cx="40.5" cy="22.5" r="3" fill="#38bdf8" stroke="#f8fafc" strokeWidth="1.2" />
      <circle cx="47.5" cy="22.5" r="3" fill="#38bdf8" stroke="#f8fafc" strokeWidth="1.2" />
      <circle cx="40.5" cy="22.5" r="1.1" fill="#0f172a" />
      <circle cx="47.5" cy="22.5" r="1.1" fill="#0f172a" />
    </svg>
  );
}

/**
 * Color + Iconology Door Medallions for Part B ("The Observatory Darkroom Alley")
 */
function DetourBrainDoorEmblem({
  variant,
  decoyVariant = 'rift',
}: {
  variant: 'harmonic' | 'discordant';
  decoyVariant?: SanctumDecoyVariant;
}) {
  if (variant === 'harmonic') {
    // Canonical Engine III: Brain SVG
    return <SanctumEngineIcon engine="brain" />;
  }
  // Canonical Decoy Route SVG (Route A: Drift Passage / Route B: Service Shaft)
  return <SanctumDecoyIcon variant={decoyVariant} />;
}

/**
 * Beat 1 Interactive Optical Tabletop Mini-Game:
 * "Orbital Prism Bank-Shot" — 3-Mirror Brass Prism Bounce Box.
 * Rotate 3 brass mirrors in 45° increments and fire a glowing cyan starlight photon pulse
 * off all 3 prisms into the Observatory Receiver Lens to unlock Beat 2.
 */
function OrbitalPrismBankShot({
  solved,
  calmLights,
  onSolved,
}: {
  solved: boolean;
  calmLights: boolean;
  onSolved: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mirrorAngles, setMirrorAngles] = useState<[number, number, number]>(
    solved ? [1, 1, 3] : [...INITIAL_MIRROR_ANGLES]
  );
  const [statusMsg, setStatusMsg] = useState<string>(
    solved
      ? 'Observatory Receiver Lens charged! All 3 brass prisms are locked in harmonic starlight alignment.'
      : 'Click any brass mirror (or use the buttons below) to rotate in 45° steps, then Fire Photon Pulse off all 3 mirrors into the Receiver Lens.'
  );
  const [pulseState, setPulseState] = useState<{
    active: boolean;
    startedAt: number;
    trace: OpticalTraceResult | null;
    completed: boolean;
  }>({
    active: false,
    startedAt: 0,
    trace: solved ? traceOrbitalPrismRay([1, 1, 3]) : null,
    completed: solved,
  });

  const anglesRef = useRef(mirrorAngles);
  anglesRef.current = mirrorAngles;
  const pulseRef = useRef(pulseState);
  pulseRef.current = pulseState;
  const solvedRef = useRef(solved);
  solvedRef.current = solved;

  const rotateMirror = useCallback((idx: 0 | 1 | 2) => {
    sfxMirrorRotate();
    setMirrorAngles((prev) => {
      const next: [number, number, number] = [prev[0], prev[1], prev[2]];
      next[idx] = (next[idx] + 1) % 4;
      return next;
    });
    setPulseState((prev) => ({
      ...prev,
      active: false,
      completed: false,
      trace: null,
    }));
  }, []);

  const handleResetMirrors = useCallback(() => {
    sfxMirrorRotate();
    setMirrorAngles([...INITIAL_MIRROR_ANGLES]);
    setPulseState({ active: false, startedAt: 0, trace: null, completed: false });
    setStatusMsg(
      'Mirrors reset. Bounce the cyan starlight pulse off M1 → M2 → M3 and straight up into the Observatory Receiver Lens.'
    );
  }, []);

  const handleFirePhoton = useCallback(() => {
    const trace = traceOrbitalPrismRay(anglesRef.current);
    sfxPhotonFire();
    setPulseState({
      active: true,
      startedAt: performance.now(),
      trace,
      completed: false,
    });
    setStatusMsg('Photon pulse travelling through the brass prism array...');
  }, []);

  // Complete photon pulse animation & evaluate hit
  useEffect(() => {
    if (!pulseState.active || !pulseState.trace) return;
    const durationMs = calmLights ? 220 : Math.max(550, Math.min(1350, pulseState.trace.totalLength * 1.45));
    const timer = window.setTimeout(() => {
      const tr = pulseState.trace!;
      setPulseState((prev) => ({ ...prev, active: false, completed: true }));
      if (tr.hitReceiver && tr.visitedMirrors.length === 3) {
        sfxPrismSolved();
        setStatusMsg(
          '✨ STARLIGHT LOCK! The photon pulse bounced across all 3 brass prisms into the Receiver Lens — Beat 2 Telemetry Lock is now powered!'
        );
        if (!solvedRef.current) {
          onSolved();
        }
      } else if (tr.visitedMirrors.length === 0) {
        setStatusMsg(
          'Beam missed the brass prisms. Rotate M1 (45° \\) to deflect the rightward photon beam straight down toward M2.'
        );
      } else if (tr.visitedMirrors.length === 1) {
        setStatusMsg(
          'Bounced off 1 mirror! Align M2 (45° \\) to send the downward beam across the bench to M3.'
        );
      } else if (tr.visitedMirrors.length === 2) {
        setStatusMsg(
          'Bounced off 2 mirrors! Rotate M3 (135° /) to reflect the beam straight up into the Observatory Receiver Lens.'
        );
      } else {
        setStatusMsg('Almost! Check each mirror’s 45° angle so the beam lands dead-center on the Receiver Lens.');
      }
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [pulseState.active, pulseState.trace, calmLights, onSolved]);

  // Canvas pointer click/tap directly on any mirror
  const handleCanvasClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * PRISM_W;
    const py = ((e.clientY - rect.top) / rect.height) * PRISM_H;

    for (let i = 0; i < PRISM_MIRRORS.length; i++) {
      const m = PRISM_MIRRORS[i];
      if (Math.hypot(px - m.x, py - m.y) <= 34) {
        rotateMirror(i as 0 | 1 | 2);
        return;
      }
    }
    // Clicking the emitter fires the pulse too!
    if (Math.hypot(px - EMITTER_POS.x, py - EMITTER_POS.y) <= 32) {
      handleFirePhoton();
    }
  };

  // Render tabletop 3-Mirror Brass Prism Bounce Box
  useEffect(() => {
    let rafId = 0;

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const t = now / 1000;
      const angles = anglesRef.current;
      const pState = pulseRef.current;

      // Optical bench slate background
      const bg = ctx.createLinearGradient(0, 0, 0, PRISM_H);
      bg.addColorStop(0, '#07111f');
      bg.addColorStop(1, '#0c1b30');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, PRISM_W, PRISM_H);

      // Precision brass optical bench grid lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = 20; gx < PRISM_W; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 14);
        ctx.lineTo(gx, PRISM_H - 14);
        ctx.stroke();
      }
      for (let gy = 20; gy < PRISM_H; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(14, gy);
        ctx.lineTo(PRISM_W - 14, gy);
        ctx.stroke();
      }

      // Outer brass bounce-box frame
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, PRISM_W - 24, PRISM_H - 24);

      // Subtle dashed optical alignment guide rails between stations
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(EMITTER_POS.x, EMITTER_POS.y);
      ctx.lineTo(PRISM_MIRRORS[0].x, PRISM_MIRRORS[0].y);
      ctx.lineTo(PRISM_MIRRORS[1].x, PRISM_MIRRORS[1].y);
      ctx.lineTo(PRISM_MIRRORS[2].x, PRISM_MIRRORS[2].y);
      ctx.lineTo(RECEIVER_POS.x, RECEIVER_POS.y);
      ctx.stroke();
      ctx.restore();

      // Photon Starlight Emitter (top-left)
      ctx.save();
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(EMITTER_POS.x - 24, EMITTER_POS.y - 16, 42, 32, 7);
      ctx.fill();
      ctx.stroke();
      // Emitter brass nozzle pointing right
      ctx.fillStyle = '#eab308';
      ctx.fillRect(EMITTER_POS.x + 16, EMITTER_POS.y - 6, 10, 12);
      ctx.fillStyle = '#00e5ff';
      ctx.beginPath();
      ctx.arc(EMITTER_POS.x - 2, EMITTER_POS.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.font = '900 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EMITTER', EMITTER_POS.x - 2, EMITTER_POS.y - 22);
      ctx.restore();

      // Observatory Receiver Lens (top-right)
      const receiverLit = solvedRef.current || (pState.completed && pState.trace?.hitReceiver);
      ctx.save();
      const pulseGlow = calmLights ? 0.6 : 0.45 + 0.3 * Math.sin(t * Math.PI * 2 * 0.7);
      if (receiverLit) {
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 22;
      }
      ctx.fillStyle = receiverLit ? '#0284c7' : '#0f172a';
      ctx.strokeStyle = receiverLit ? '#fde047' : `rgba(56, 189, 248, ${(0.55 + pulseGlow * 0.35).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(RECEIVER_POS.x, RECEIVER_POS.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner crystal lens rings
      ctx.strokeStyle = receiverLit ? '#fef08a' : '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(RECEIVER_POS.x, RECEIVER_POS.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = receiverLit ? '#fef08a' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(RECEIVER_POS.x, RECEIVER_POS.y, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = receiverLit ? '#fde047' : '#bae6fd';
      ctx.font = '900 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RECEIVER LENS', RECEIVER_POS.x, RECEIVER_POS.y - 29);
      ctx.restore();

      // Draw Active / Completed Glowing Cyan Starlight Photon Beam
      if (pState.trace && pState.trace.points.length >= 2) {
        const tr = pState.trace;
        const durationMs = calmLights ? 220 : Math.max(550, Math.min(1350, tr.totalLength * 1.45));
        const progress = pState.active
          ? Math.min(1, (now - pState.startedAt) / durationMs)
          : 1;
        const targetDist = tr.totalLength * progress;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const drawTracePath = () => {
          let remaining = targetDist;
          ctx.beginPath();
          ctx.moveTo(tr.points[0].x, tr.points[0].y);
          let headX = tr.points[0].x;
          let headY = tr.points[0].y;

          for (let i = 1; i < tr.points.length; i++) {
            const a = tr.points[i - 1];
            const b = tr.points[i];
            const segLen = Math.hypot(b.x - a.x, b.y - a.y);
            if (remaining >= segLen) {
              ctx.lineTo(b.x, b.y);
              headX = b.x;
              headY = b.y;
              remaining -= segLen;
            } else if (remaining > 0) {
              const frac = remaining / segLen;
              headX = a.x + (b.x - a.x) * frac;
              headY = a.y + (b.y - a.y) * frac;
              ctx.lineTo(headX, headY);
              remaining = 0;
              break;
            }
          }
          return { headX, headY };
        };

        // Outer cyan halo
        const head = drawTracePath();
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.36)';
        ctx.lineWidth = 10;
        ctx.stroke();

        // Bright starlight core
        drawTracePath();
        ctx.strokeStyle = tr.hitReceiver ? '#7dd3fc' : '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Photon pulse comet head
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(head.headX, head.headY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw the 3 Interactive Brass Prism Mirrors
      PRISM_MIRRORS.forEach((m, idx) => {
        const angleIdx = angles[idx] % 4;
        const rad = (angleIdx * Math.PI) / 4; // 0°, 45°, 90°, 135°
        const hitThisMirror = Boolean(pState.trace?.visitedMirrors.includes(m.id));

        ctx.save();
        ctx.translate(m.x, m.y);

        // Turntable base ring
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = hitThisMirror ? '#38bdf8' : '#b45309';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotating brass prism bar
        ctx.save();
        ctx.rotate(rad);
        ctx.fillStyle = '#ca8a04';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-22, -4.5, 44, 9, 3);
        ctx.fill();
        ctx.stroke();

        // Polished reflective crystal facet strip
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-19, -1.6, 38, 3.2);
        ctx.restore();

        // Center brass pivot pin
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Mirror label & angle badge
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const labelOffsetY = idx === 0 ? -31 : 38;
        ctx.fillText(`${m.label} • ${ANGLE_LABELS[angleIdx]}`, 0, labelOffsetY);

        ctx.restore();
      });

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [calmLights]);

  return (
    <div className="prism-bench-wrap">
      <div className="prism-canvas-col">
        <canvas
          ref={canvasRef}
          width={PRISM_W}
          height={PRISM_H}
          className="prism-bench-canvas"
          onPointerDown={handleCanvasClick}
          aria-label="3-Mirror Brass Prism Bounce Box. Click any mirror to rotate 45 degrees."
        />
      </div>

      <div className="prism-info-col">
        <p className="prism-status-text">{statusMsg}</p>

        <div className="prism-mirror-btns" role="group" aria-label="Rotate Brass Prism Mirrors">
          {PRISM_MIRRORS.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              className="prism-rotate-btn"
              onClick={() => rotateMirror(idx as 0 | 1 | 2)}
            >
              ↻ {m.label}: {ANGLE_LABELS[mirrorAngles[idx]]}
            </button>
          ))}
        </div>

        <div className="prism-action-row">
          <button type="button" className="prism-fire-btn" onClick={handleFirePhoton}>
            ⚡ Fire Photon Pulse
          </button>
          <button type="button" className="peg-reset-btn" onClick={handleResetMirrors}>
            Reset Mirrors
          </button>
        </div>

        {solved && (
          <div className="prism-unlocked-box" role="status">
            <div className="prism-unlocked-title">✓ OBSERVATORY RECEIVER LENS CHARGED</div>
            <p>
              Starlight telemetry is streaming to the Room C105 Punnett Array below. Calibrate both dials to unlock the
              Harmonic Electric-Cobalt Door.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BrainChamberModal({
  questProgress,
  calmLights,
  muted,
  onToggleCalmLights,
  onToggleMuted,
  onProgressChange,
  onReturnToHallway,
  onAdvanceToBarnyard,
}: BrainChamberModalProps) {
  const alreadyHasShard = Boolean(questProgress.brainShard);
  const [view, setView] = useState<BrainView>('observatory');
  const [beat1Unlocked, setBeat1Unlocked] = useState<boolean>(alreadyHasShard);

  // Beat 2: Room C105 Allele & Deck Telemetry Lock state
  const [selectedRatio, setSelectedRatio] = useState<RatioOption>('1:1');
  const [selectedDeckCount, setSelectedDeckCount] = useState<DeckCountOption>(8);
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>({});

  // Lab Bench Props & Echo's Recovery Hint
  const [propInspect, setPropInspect] = useState<'none' | 'flipbook' | 'duck'>('none');
  const [echoHintVisible, setEchoHintVisible] = useState<boolean>(false);
  const [closetLensNote, setClosetLensNote] = useState<boolean>(false);

  // Part C Reliquary state
  const [mintedShard, setMintedShard] = useState<string>(questProgress.brainShard ?? '');
  const [copiedShard, setCopiedShard] = useState<boolean>(false);
  const [minting, setMinting] = useState<boolean>(false);

  const isDetourView = view === 'detour' || view === 'closet';

  // Manage Brain Chamber procedural Web Audio soundscape
  useEffect(() => {
    startBrainChamberAudio(isDetourView ? 'detour' : 'observatory', muted);
  }, [isDetourView]);

  useEffect(() => {
    setBrainChamberMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      stopBrainChamberAudio();
    };
  }, []);

  // Escape key returns safely to 3-Door Hallway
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

  const isTelemetryAligned = useMemo(() => {
    return beat1Unlocked && selectedRatio === '3:1' && selectedDeckCount === 12;
  }, [beat1Unlocked, selectedRatio, selectedDeckCount]);

  const revealedCount = useMemo(
    () => Object.values(revealedCells).filter(Boolean).length,
    [revealedCells]
  );

  const togglePunnettCell = (id: string) => {
    sfxDialSelect();
    setRevealedCells((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const revealAllPunnettCells = () => {
    sfxDialSelect();
    setRevealedCells({ PP: true, Pp: true, pP: true, pp: true });
  };

  const handleObservatoryBulkheadDoor = async (doorChoice: 'left' | 'center' | 'right') => {
    if (minting) return;

    // Only the Central Harmonic Electric-Cobalt Synapse-Crown Door advances to Layer 2 Barnyard Parlour when Dial A = 3:1 AND Dial B = 12
    if (doorChoice === 'center' && isTelemetryAligned) {
      sfxBrainDoorTransition(true);
      onAdvanceToBarnyard();
      return;
    }

    // Any unaligned configuration or flanking door routes smoothly into Part B: The Observatory Darkroom Alley
    sfxBrainDoorTransition(false);
    setClosetLensNote(false);
    setView('detour');
  };

  const handleDetourDoorChoice = (doorKind: 'harmonic' | 'discordant') => {
    if (doorKind === 'harmonic') {
      sfxBrainDoorTransition(true);
      setEchoHintVisible(true);
      setView('observatory');
    } else {
      sfxBrainDoorTransition(false);
      setClosetLensNote(false);
      setView((prev) => (prev === 'detour' ? 'closet' : 'detour'));
    }
  };

  const handleCopyShard = async () => {
    if (!mintedShard) return;
    try {
      await navigator.clipboard.writeText(mintedShard);
      setCopiedShard(true);
      window.setTimeout(() => setCopiedShard(false), 2600);
    } catch {
      const tmp = document.createElement('textarea');
      tmp.value = mintedShard;
      tmp.setAttribute('readonly', 'true');
      document.body.appendChild(tmp);
      tmp.select();
      try {
        document.execCommand('copy');
        setCopiedShard(true);
        window.setTimeout(() => setCopiedShard(false), 2600);
      } catch {
        // Ignore clipboard errors in restricted sandboxes
      }
      document.body.removeChild(tmp);
    }
  };

  const allThreeDoorsCleared = Boolean(
    questProgress.clearedChambers.heart &&
      questProgress.clearedChambers.hand &&
      (questProgress.clearedChambers.brain || mintedShard)
  );

  // Swap left/right door positions between Observatory Darkroom Alley and Telescope Lens Closet
  const detourDoorsOrder: Array<'harmonic' | 'discordant'> =
    view === 'closet' ? ['discordant', 'harmonic'] : ['harmonic', 'discordant'];

  return (
    <div
      id="brain-chamber-modal"
      className="chamber-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brain-chamber-heading"
    >
      <div className="chamber-shell brain-chamber-shell">
        {/* TOP NAVIGATION & WCAG 2.3.1 ACCESSIBILITY BAR */}
        <header className="chamber-topbar brain-chamber-topbar">
          <div className="chamber-title-block">
            <span className="brain-chamber-badge ui-inline-row">
              <SanctumEngineIcon engine="brain" className="sanctum-badge-svg" />
              <span>DOOR 3 • ENGINE III • BRAIN</span>
            </span>
            <h2 id="brain-chamber-heading" className="chamber-heading">
              {view === 'observatory' && 'Brain Chamber I — The Wave-9 Telemetry Observatory'}
              {view === 'detour' && 'Detour Corridor — The Observatory Darkroom Alley'}
              {view === 'closet' && 'Detour Crossroad — Telescope Lens Closet'}
              {view === 'reliquary' && 'Brain Shard I Reliquary — Engine III Cleared'}
            </h2>
          </div>

          <div className="chamber-controls">
            {(mintedShard || questProgress.clearedChambers.brain) && (
              <button
                type="button"
                className="gym-tool-btn ui-inline-btn"
                onClick={onAdvanceToBarnyard}
              >
                Replay Barnyard Layer
              </button>
            )}
            {mintedShard && view !== 'reliquary' && (
              <button
                type="button"
                className="gym-tool-btn brain-reliquary-jump ui-inline-btn"
                onClick={() => setView('reliquary')}
              >
                <SanctumEngineIcon engine="brain" className="sanctum-hud-svg" />
                <span>View Brain Shard I</span>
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
              ← 3-Door Hallway
            </button>
          </div>
        </header>

        <div className="chamber-scroll-body">
          {/* ====================================================================
              PART A: BRAIN CHAMBER I ("THE WAVE-9 TELEMETRY OBSERVATORY & PUNNETT ARRAY")
              ==================================================================== */}
          {view === 'observatory' && (
            <>
              <div className="chamber-hero-frame brain-hero-frame">
                <ObservatoryAtmosphereCanvas calmLights={calmLights} />
              </div>

              {/* TWO CLICKABLE LAB BENCH PROPS */}
              <div className="triage-props-bar">
                <button
                  type="button"
                  className="triage-prop-btn brain-prop-btn"
                  onClick={() => {
                    sfxDialSelect();
                    setPropInspect((p) => (p === 'flipbook' ? 'none' : 'flipbook'));
                  }}
                >
                  📖 Inspect 8th Grade Science Flip-Book
                </button>
                <button
                  type="button"
                  className="triage-prop-btn brain-duck-prop-btn"
                  onClick={() => {
                    sfxEinsteinDuck();
                    setPropInspect((p) => (p === 'duck' ? 'none' : 'duck'));
                  }}
                >
                  <EinsteinDuckSvg />
                  <span>Inspect Room C105 Rubber Duck</span>
                </button>
              </div>

              {propInspect === 'flipbook' && (
                <div className="brain-prop-readout" role="status">
                  <div className="brain-prop-visual">
                    <EchoBatDoodleSvg />
                    <div>
                      <strong>8th Grade Science Two-in-One Flip-Book (Open on Bench):</strong> Margin doodle of{' '}
                      <em>Echo the Lab-Coat Bat</em> holding a Punnett clipboard —{' '}
                      <em>“Flip upside-down for 130 daily logs — AzSCI Ready!”</em>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="triage-prop-close"
                    onClick={() => setPropInspect('none')}
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {propInspect === 'duck' && (
                <div className="brain-prop-readout" role="status">
                  <div className="brain-prop-visual">
                    <EinsteinDuckSvg />
                    <div>
                      <strong>Room C105 Rubber Duck (Einstein Spectacles):</strong> Quack! Perched beside a Punnett
                      square notepad scrawled with: <em>“Pp × Pp → PP, Pp, pP, pp. Three dominant, one recessive. Count
                      every card in Brain Blaster’s Study Deck!”</em>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="triage-prop-close"
                    onClick={() => setPropInspect('none')}
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* ECHO'S RECOVERY NOTE AFTER RETURNING FROM DARKROOM ALLEY */}
              {echoHintVisible && (
                <div className="brain-echo-banner" role="status">
                  <strong>🦇 Echo the Bat’s Observatory Note:</strong> “Cross Pp with Pp for three dominant out of
                  four, and count all 12 cards in the Study Deck...”
                </div>
              )}

              {/* BEAT 1: ORBITAL PRISM BANK-SHOT */}
              <section className="triage-card brain-card">
                <div className="triage-card-head">
                  <div>
                    <div className="brain-beat-tag">BEAT 1 • OPTICAL BENCH WARM-UP</div>
                    <h3 className="triage-card-title">
                      Orbital Prism Bank-Shot (3-Mirror Brass Prism Bounce Box)
                    </h3>
                  </div>
                  <div className="console-loop-badge">
                    Receiver Lens:{' '}
                    <strong>{beat1Unlocked ? 'CHARGED ✓' : 'AWAITING STARLIGHT'}</strong>
                  </div>
                </div>

                <OrbitalPrismBankShot
                  solved={beat1Unlocked}
                  calmLights={calmLights}
                  onSolved={() => setBeat1Unlocked(true)}
                />
              </section>

              {/* BEAT 2: THE ROOM C105 ALLELE & DECK TELEMETRY LOCK */}
              <section className={`triage-card brain-card ${beat1Unlocked ? 'brain-console-powered' : ''}`}>
                <div className="triage-card-head">
                  <div>
                    <div className="brain-beat-tag">BEAT 2 • GENETICS &amp; TELEMETRY ARRAY</div>
                    <h3 className="triage-card-title">The Room C105 Allele &amp; Deck Telemetry Lock</h3>
                  </div>
                  <div className="console-loop-badge">
                    Alignment:{' '}
                    <strong>
                      Dial A {selectedRatio} • Dial B {selectedDeckCount} Cards
                    </strong>
                  </div>
                </div>

                {!beat1Unlocked ? (
                  <div className="console-lock-curtain">
                    🔭 Power offline. Bounce the cyan starlight photon pulse off all 3 brass mirrors into the
                    Observatory Receiver Lens in Beat 1 above to energize the Punnett Array.
                  </div>
                ) : (
                  <>
                    <div className="punnett-workbench-grid">
                      {/* INTERACTIVE 2x2 Pp x Pp PUNNETT SCRATCHPAD */}
                      <div className="punnett-scratchpad-card">
                        <div className="punnett-scratch-head">
                          <span className="punnett-scratch-title">
                            Interactive 2×2 Scratchpad: Pp × Pp
                          </span>
                          <button
                            type="button"
                            className="punnett-fill-btn"
                            onClick={revealAllPunnettCells}
                          >
                            Fill All 4
                          </button>
                        </div>
                        <p className="punnett-scratch-sub">
                          Tap each quadrant to cross two heterozygous asteroids (<strong>P</strong> = Dominant,{' '}
                          <strong>p</strong> = Recessive):
                        </p>

                        <div className="punnett-table" role="grid" aria-label="Pp by Pp Punnett Square Scratchpad">
                          <div className="punnett-corner">×</div>
                          <div className="punnett-axis-head">P</div>
                          <div className="punnett-axis-head">p</div>

                          <div className="punnett-axis-head">P</div>
                          {PUNNETT_CELLS.slice(0, 2).map((cell) => {
                            const shown = Boolean(revealedCells[cell.id]);
                            return (
                              <button
                                key={cell.id}
                                type="button"
                                className={`punnett-cell-btn ${
                                  shown
                                    ? cell.isDominant
                                      ? 'punnett-dom-lit'
                                      : 'punnett-rec-lit'
                                    : ''
                                }`}
                                onClick={() => togglePunnettCell(cell.id)}
                                aria-pressed={shown}
                              >
                                <span className="punnett-cell-geno">{shown ? cell.genotype : '?'}</span>
                                <span className="punnett-cell-pheno">
                                  {shown ? cell.phenotype : 'Tap to Cross'}
                                </span>
                              </button>
                            );
                          })}

                          <div className="punnett-axis-head">p</div>
                          {PUNNETT_CELLS.slice(2, 4).map((cell) => {
                            const shown = Boolean(revealedCells[cell.id]);
                            return (
                              <button
                                key={cell.id}
                                type="button"
                                className={`punnett-cell-btn ${
                                  shown
                                    ? cell.isDominant
                                      ? 'punnett-dom-lit'
                                      : 'punnett-rec-lit'
                                    : ''
                                }`}
                                onClick={() => togglePunnettCell(cell.id)}
                                aria-pressed={shown}
                              >
                                <span className="punnett-cell-geno">{shown ? cell.genotype : '?'}</span>
                                <span className="punnett-cell-pheno">
                                  {shown ? cell.phenotype : 'Tap to Cross'}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="punnett-tally-bar">
                          {revealedCount === 4 ? (
                            <span>
                              Cross Complete: <strong>3 Dominant</strong> (PP, Pp, pP) :{' '}
                              <strong>1 Recessive</strong> (pp)
                            </span>
                          ) : (
                            <span>
                              Quadrants Crossed: <strong>{revealedCount}/4</strong> — Tap quadrants to inspect
                              phenotypes.
                            </span>
                          )}
                        </div>
                      </div>

                      {/* DIAL A & DIAL B TELEMETRY CONTROLS */}
                      <div className="telemetry-dials-col">
                        <div className="telemetry-dial-box">
                          <div className="telemetry-dial-eyebrow">DIAL A • HETEROZYGOUS ASTEROID CROSS</div>
                          <div className="telemetry-dial-question">
                            What is the Dominant-to-Recessive phenotype ratio for <strong>Pp × Pp</strong>?
                          </div>
                          <div className="telemetry-options-row" role="radiogroup" aria-label="Dial A Phenotype Ratio">
                            {RATIO_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                className={`telemetry-chip-btn ${
                                  selectedRatio === opt.value ? 'telemetry-chip-active' : ''
                                }`}
                                onClick={() => {
                                  sfxDialSelect();
                                  setSelectedRatio(opt.value);
                                }}
                                aria-pressed={selectedRatio === opt.value}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="telemetry-dial-box">
                          <div className="telemetry-dial-eyebrow">DIAL B • ROOM C105 STUDY DECK COUNT</div>
                          <div className="telemetry-dial-question">
                            How many total Genetics Study Cards are inside Brain Blaster’s Study Deck?
                          </div>
                          <div className="telemetry-options-row" role="radiogroup" aria-label="Dial B Study Card Count">
                            {DECK_OPTIONS.map((num) => (
                              <button
                                key={num}
                                type="button"
                                className={`telemetry-chip-btn ${
                                  selectedDeckCount === num ? 'telemetry-chip-active' : ''
                                }`}
                                onClick={() => {
                                  sfxDialSelect();
                                  setSelectedDeckCount(num);
                                }}
                                aria-pressed={selectedDeckCount === num}
                              >
                                {num} Cards
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* THREE OBSERVATORY BULKHEAD DOORS */}
                    <div className="parlor-doors-label brain-doors-label">
                      CHOOSE YOUR OBSERVATORY BULKHEAD EXIT
                    </div>
                    <div className="parlor-doors-grid">
                      <button
                        type="button"
                        className="sanctum-decoy-door sanctum-decoy-rift parlor-door-btn parlor-door-flank"
                        onClick={() => handleObservatoryBulkheadDoor('left')}
                      >
                        <SanctumDecoyIcon variant="rift" />
                        <div className="sanctum-door-copy">
                          <span className="parlor-door-tag">PORT BULKHEAD</span>
                          <span className="parlor-door-name">Cryo-Plate Annex</span>
                          <span className="parlor-door-status">
                            Frosted darkroom vent humming along the west corridor.
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        className={`sanctum-engine-door engine-brain parlor-door-btn brain-bulkhead-center sanctum-bulkhead-btn ${
                          isTelemetryAligned ? 'brain-bulkhead-aligned' : ''
                        }`}
                        onClick={() => handleObservatoryBulkheadDoor('center')}
                      >
                        <SanctumEngineIcon engine="brain" />
                        <div className="sanctum-bulkhead-copy sanctum-door-copy">
                          <span className="parlor-door-tag">SYNAPSE-CROWN BULKHEAD</span>
                          <span className="parlor-door-name">Harmonic Electric-Cobalt Door</span>
                          <span className="parlor-door-status">
                            {isTelemetryAligned
                              ? 'Telemetry aligned! Step through to Layer 2: Pull-String Barnyard Parlour.'
                              : 'Synapse seal awaiting calibrated Punnett & Study Deck telemetry.'}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        className="sanctum-decoy-door sanctum-decoy-shaft parlor-door-btn parlor-door-flank"
                        onClick={() => handleObservatoryBulkheadDoor('right')}
                      >
                        <SanctumDecoyIcon variant="shaft" />
                        <div className="sanctum-door-copy">
                          <span className="parlor-door-tag">STARBOARD BULKHEAD</span>
                          <span className="parlor-door-name">Wave-9 Exhaust Duct</span>
                          <span className="parlor-door-status">
                            Cold draft whistling down toward the rooftop darkroom.
                          </span>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </section>
            </>
          )}

          {/* ====================================================================
              PART B: TWO-DOOR LABYRINTH RECOVERY ROOM ("THE OBSERVATORY DARKROOM ALLEY")
              ==================================================================== */}
          {isDetourView && (
            <>
              <div className="chamber-hero-frame brain-hero-frame">
                <DarkroomDetourCanvas calmLights={calmLights} isCloset={view === 'closet'} />
              </div>

              <div className="detour-narrative-box">
                <div className="detour-eyebrow">
                  {view === 'closet' ? 'DETOUR CROSSROAD • ROOFTOP STORAGE' : 'DETOUR CORRIDOR • WAVE-9 DARKROOM'}
                </div>
                <h3 className="detour-title">
                  {view === 'closet' ? 'Telescope Lens Closet' : 'The Observatory Darkroom Alley'}
                </h3>
                <p className="detour-copy">
                  {view === 'closet'
                    ? 'Rows of velvet-lined brass eyepieces line the closet shelves while smooth red and blue reflections ripple across the frosted glass behind you. Two corridor doors stand ahead—follow the warm electric-cobalt Synapse-Crown back to the Punnett Array.'
                    : 'Your bulkhead hatch opened onto a quiet after-hours darkroom alley beneath the observatory dome. Alternating red-and-blue patrol reflections wash softly over the frosted blinds while a snowy security CRT swings its star-chart pendulum. Choose between the two onward doors ahead.'}
                </p>

                {view === 'closet' && (
                  <div className="locker-duck-row">
                    <button
                      type="button"
                      className="locker-duck-btn"
                      onClick={() => {
                        sfxEinsteinDuck();
                        setClosetLensNote(true);
                      }}
                    >
                      🔭 Inspect Velvet Eyepiece Case
                    </button>
                    {closetLensNote && (
                      <span className="locker-duck-note" role="status">
                        Tucked beneath the 12mm lens: “Dominant beats recessive three to one—and 12 study cards live in
                        Room C105.”
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* EXACTLY TWO ONWARD DOORS (COLOR + ICONOLOGY GRAMMAR) */}
              <div className="detour-two-doors">
                {detourDoorsOrder.map((doorKind) => {
                  const decoyRoute: SanctumDecoyVariant = view === 'closet' ? 'shaft' : 'rift';
                  return doorKind === 'harmonic' ? (
                    <button
                      key="harmonic"
                      type="button"
                      className="sanctum-engine-door engine-brain detour-door-card detour-door-cobalt"
                      onClick={() => handleDetourDoorChoice('harmonic')}
                    >
                      <DetourBrainDoorEmblem variant="harmonic" />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">WARM HARMONIC ELECTRIC-COBALT DOOR</span>
                        <span className="detour-door-title">Synapse-Crown &amp; Compass-Eye Medallion</span>
                        <span className="detour-door-desc">
                          Clear celestial glass-organ notes and warm cobalt starlight beckon back toward the Punnett
                          Array.
                        </span>
                      </div>
                    </button>
                  ) : (
                    <button
                      key="discordant"
                      type="button"
                      className={`sanctum-decoy-door ${
                        decoyRoute === 'shaft' ? 'sanctum-decoy-shaft' : 'sanctum-decoy-rift'
                      } detour-door-card detour-door-static`}
                      onClick={() => handleDetourDoorChoice('discordant')}
                    >
                      <DetourBrainDoorEmblem variant="discordant" decoyVariant={decoyRoute} />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">COLD DISCORDANT SLATE DOOR</span>
                        <span className="detour-door-title">Inverted Fractured Icon</span>
                        <span className="detour-door-desc">
                          {view === 'closet'
                            ? 'A crooked darkroom service hatch looping back into the Observatory Darkroom Alley.'
                            : 'A frosted utility latch drifting deeper toward the Telescope Lens Closet.'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* ====================================================================
              PART C: BRAIN SHARD I RELIQUARY CARD
              ==================================================================== */}
          {view === 'reliquary' && (
            <div className="reliquary-view">
              <div className="reliquary-card brain-reliquary-card">
                <div className="reliquary-hero-row">
                  <SanctumDoorwaySvg
                    engine="brain"
                    cleared={true}
                    className="reliquary-sanctum-portal"
                  />
                  <div className="reliquary-hero-copy">
                    <div className="reliquary-badge-row">
                      <span className="brain-reliquary-cleared-badge ui-inline-row">
                        <SanctumEngineIcon engine="brain" className="sanctum-hud-svg" />
                        <span>Brain Door: CLEARED</span>
                      </span>
                      <span className="reliquary-engine-tag">ENGINE III • BRAIN CHAMBER I</span>
                    </div>
                    <h3 className="reliquary-heading">Brain Shard I Minted</h3>
                  </div>
                </div>
                <p className="reliquary-subcopy">
                  You banked the cyan starlight across all three brass prisms, solved the heterozygous{' '}
                  <strong>Pp × Pp (3 : 1)</strong> cross, and locked Room C105’s <strong>12-card</strong> Study Deck
                  telemetry. Your cryptographically sealed Brain Shard I is saved in this browser for the Unbroken
                  Press Grand Vault.
                </p>

                <div className="shard-token-box">
                  <div className="shard-token-label">SEALED BRAIN SHARD I TOKEN (SHA-256 VERIFIED)</div>
                  <div className="shard-token-row">
                    <code className="shard-token-code" id="brain-shard-token">
                      {mintedShard}
                    </code>
                    <button type="button" className="shard-copy-btn" onClick={handleCopyShard}>
                      {copiedShard ? '✓ Copied!' : '📋 Copy Brain Shard I'}
                    </button>
                  </div>
                </div>

                {/* GRAND CELEBRATION WHEN ALL 3 BRAIN BLASTER DOORS (HEART, HAND, BRAIN) ARE CLEARED */}
                {allThreeDoorsCleared && (
                  <div className="all-doors-celebration-card" role="status">
                    <div className="all-doors-eyebrow">ALL 3 BRAIN BLASTER ENGINE DOORS CLEARED</div>
                    <h4 className="all-doors-heading">
                      Heart, Hand &amp; Brain — Room C105 Complete!
                    </h4>
                    <p className="all-doors-copy">
                      Every After-Hours Gymnasium chamber on <strong>brainsblaster.com</strong> has been mastered! Bring
                      all three sealed shards forward to <strong>evocrush.com</strong> and the{' '}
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
                      {mintedShard && (
                        <span className="all-doors-shard-pill shard-pill-brain">
                          <SanctumEngineIcon engine="brain" className="sanctum-hud-svg" />
                          <span>{mintedShard}</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* BRASS-FRAMED CROSS-DOMAIN BRIDGE CLUE #1 */}
                <div className="bridge-clue-frame">
                  <div className="bridge-clue-eyebrow">CROSS-DOMAIN BRIDGE CLUE #1 • ROOFTOP TELEMETRY</div>
                  <p className="bridge-clue-text">
                    📡 TELEMETRY TO EVO CRUSH ROOFTOP (<code>evocrush.com</code> — Brain Door): Calibrate the Selection
                    Splicer to <strong>10 Vocabulary Mastery Stars</strong> and{' '}
                    <strong>4-in-a-Row Blaster Surge (2×)</strong>.
                  </p>
                </div>

                <div className="reliquary-actions">
                  <button
                    type="button"
                    className="reliquary-btn-primary brain-reliquary-primary"
                    onClick={onReturnToHallway}
                  >
                    Return to 3-Door Hallway
                  </button>
                  <button
                    type="button"
                    className="reliquary-btn-secondary"
                    onClick={onAdvanceToBarnyard}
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
                    unbrokenpress.com/#sanctum →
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
