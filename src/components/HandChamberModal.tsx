/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EVOCRUSH_URL,
  GymQuestProgress,
  mintHandShardToken,
  SANCTUM_URL,
  saveGymQuestProgress,
} from '../data/gymQuest';
import {
  setHandChamberMuted,
  sfxCorkToss,
  sfxHandShardMint,
  sfxHatchTransition,
  sfxMechanicDuck,
  sfxMugRimBounce,
  sfxMugSink,
  sfxSteamHiss,
  sfxValveClick,
  startHandChamberAudio,
  stopHandChamberAudio,
} from '../utils/handChamberAudio';
import { SanctumDecoyIcon, SanctumDecoyVariant, SanctumDoorwaySvg, SanctumEngineIcon } from './SanctumEmblems';

interface HandChamberModalProps {
  questProgress: GymQuestProgress;
  calmLights: boolean;
  muted: boolean;
  onToggleCalmLights: () => void;
  onToggleMuted: () => void;
  onProgressChange: (next: GymQuestProgress) => void;
  onReturnToHallway: () => void;
  onAdvanceToBarnyard: (params?: { portPsi: number; centerPsi: number; starboardPsi: number }) => void;
}

type HandView = 'shop' | 'detour' | 'cage' | 'reliquary';

interface ShopMug {
  id: number;
  x: number;
  y: number;
  rowLabel: string;
  sunk: boolean;
}

interface CorkBall {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const PONG_W = 560;
const PONG_H = 270;
const LAUNCH_X = 76;
const LAUNCH_Y = 178;
const GRAVITY = 560;
const TABLE_Y = 240;

function createTriangleMugs(): ShopMug[] {
  // Classic 3-2-1 triangle of 6 heavy tin shop-mugs in 2.5D breakroom table perspective
  return [
    { id: 1, x: 326, y: 214, rowLabel: '1', sunk: false },
    { id: 2, x: 382, y: 196, rowLabel: '2', sunk: false },
    { id: 3, x: 398, y: 226, rowLabel: '2', sunk: false },
    { id: 4, x: 444, y: 182, rowLabel: '3', sunk: false },
    { id: 5, x: 462, y: 208, rowLabel: '3', sunk: false },
    { id: 6, x: 480, y: 232, rowLabel: '3', sunk: false },
  ];
}

/**
 * Panoramic HTML5 Canvas Shop Wall for Part A ("The Boiler-Line Thruster Rig"):
 * - Iron floor grates breathing warm molten amber-brass glow smoothly at 0.75 Hz (<1.2 Hz WCAG 2.3.1 safe)
 * - Gently swaying overhead shop-cage bulb casting soft warm cone shadows across brass gauges
 * - Corner grease-smudged B&W CRT TV looping a 1923 Safety Last! / 1926 The General vignette
 */
function ShopAtmosphereCanvas({ calmLights }: { calmLights: boolean }) {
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

      // Dark riveted steel maintenance bay backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0c0b0e');
      bg.addColorStop(0.6, '#171311');
      bg.addColorStop(1, '#100b09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Smooth 0.75 Hz molten amber-brass glow rising through iron floor grates (WCAG 2.3.1 safe)
      const molten = calmLights ? 0.52 : 0.34 + 0.34 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.75));
      const grateGlow = ctx.createLinearGradient(0, h - 54, 0, h);
      grateGlow.addColorStop(0, 'rgba(217, 119, 6, 0)');
      grateGlow.addColorStop(0.55, `rgba(245, 158, 11, ${(molten * 0.36).toFixed(3)})`);
      grateGlow.addColorStop(1, `rgba(234, 88, 12, ${(molten * 0.78).toFixed(3)})`);
      ctx.fillStyle = grateGlow;
      ctx.fillRect(0, h - 54, w, 54);

      // Iron floor grate crossbars along bottom edge
      ctx.strokeStyle = 'rgba(15, 15, 20, 0.85)';
      ctx.lineWidth = 3;
      for (let gx = 16; gx < w - 240; gx += 26) {
        ctx.beginPath();
        ctx.moveTo(gx, h - 22);
        ctx.lineTo(gx + 10, h);
        ctx.stroke();
      }

      // Overhead gently swaying shop-cage bulb (0.38 Hz gentle pendulum, static in Calm Lights)
      const swayAngle = calmLights ? 0 : Math.sin(t * Math.PI * 2 * 0.38) * 0.14;
      const pivotX = 520;
      const pivotY = 0;
      const cordLen = 46;
      const bulbX = pivotX + Math.sin(swayAngle) * cordLen;
      const bulbY = pivotY + Math.cos(swayAngle) * cordLen;

      // Soft warm light cone cast across mounted wall brass gauges
      ctx.save();
      const cone = ctx.createRadialGradient(bulbX, bulbY + 8, 6, bulbX, bulbY + 60, 220);
      cone.addColorStop(0, `rgba(254, 240, 138, ${(0.32 + molten * 0.14).toFixed(3)})`);
      cone.addColorStop(0.5, 'rgba(245, 158, 11, 0.1)');
      cone.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cone;
      ctx.fillRect(260, 0, 520, h);

      // Cord + metal wire shop cage + glowing filament bulb
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bulbX, bulbY);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(bulbX, bulbY + 8, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bulbX, bulbY + 9, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Wall-mounted brass boiler pipes & decorative pressure dials
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 96);
      ctx.lineTo(w - 255, 96);
      ctx.stroke();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 94);
      ctx.lineTo(w - 255, 94);
      ctx.stroke();

      [420, 520, 620].forEach((dx, idx) => {
        ctx.save();
        ctx.fillStyle = '#1e1b18';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(dx, 96, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const ang = -Math.PI * 0.75 + (calmLights ? 0.8 : Math.sin(t * 0.7 + idx * 1.4) * 0.4 + 0.9);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dx, 96);
        ctx.lineTo(dx + Math.cos(ang) * 11, 96 + Math.sin(ang) * 11);
        ctx.stroke();
        ctx.restore();
      });

      // Shop Brass Bay Plaque (top-left)
      ctx.save();
      ctx.fillStyle = 'rgba(20, 16, 14, 0.88)';
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(22, 16, 356, 58, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.fillText('HAND CHAMBER I • ROOM C105 SUB-BASEMENT SHOP', 36, 37);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText('THE BOILER-LINE THRUSTER RIG & BREAKROOM', 36, 58);
      ctx.restore();

      // Corner Grease-Smudged B&W CRT Television (upper-right)
      // Procedural 1923 Safety Last! (giant clock-tower gears) + 1926 The General (locomotive drive-rods)
      const tx = w - 234;
      const ty = 12;
      const tw = 214;
      const th = 152;

      ctx.save();
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 11);
      ctx.fill();
      ctx.stroke();

      const sx = tx + 11;
      const sy = ty + 11;
      const sw = tw - 42;
      const sh = th - 22;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 8);
      ctx.clip();

      // Vintage silver-screen backdrop
      const crtBg = ctx.createRadialGradient(sx + sw * 0.5, sy + sh * 0.5, 6, sx + sw * 0.5, sy + sh * 0.5, sw * 0.82);
      crtBg.addColorStop(0, '#e4e4e7');
      crtBg.addColorStop(0.65, '#71717a');
      crtBg.addColorStop(1, '#18181b');
      ctx.fillStyle = crtBg;
      ctx.fillRect(sx, sy, sw, sh);

      // Left half: 1923 Safety Last! Giant Clock-Tower Face & Interlocking Gear
      const gearRot = calmLights ? 0.3 : t * 0.9;
      const cx = sx + 44;
      const cy = sy + 50;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(gearRot);
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#fafafa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.fillStyle = '#fafafa';
        ctx.fillRect(Math.cos(a) * 24 - 2.5, Math.sin(a) * 24 - 2.5, 5, 5);
      }
      // Clock hands
      ctx.strokeStyle = '#f4f4f5';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -16);
      ctx.moveTo(0, 0);
      ctx.lineTo(13, 4);
      ctx.stroke();
      ctx.restore();

      // Right half: 1926 The General Steam Locomotive Wheels & Pumping Drive-Rod
      const wheelRot = calmLights ? 0 : t * 2.8;
      const wy = sy + sh - 26;
      const wx1 = sx + 94;
      const wx2 = sx + 136;
      // Locomotive boiler silhouette above wheels
      ctx.fillStyle = '#18181b';
      ctx.fillRect(sx + 80, sy + 52, 74, 34);
      ctx.fillRect(sx + 132, sy + 32, 14, 22); // funnel stack
      // Rising silent-film steam puffs
      const puff = calmLights ? 0 : (t * 16) % 24;
      ctx.fillStyle = 'rgba(250,250,250,0.75)';
      ctx.beginPath();
      ctx.arc(sx + 139 - puff * 0.5, sy + 26 - puff * 0.6, 6 + puff * 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Spoked wheels
      [wx1, wx2].forEach((wx) => {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(wheelRot);
        ctx.fillStyle = '#27272a';
        ctx.strokeStyle = '#fafafa';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let s = 0; s < 4; s++) {
          const sa = (s * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(sa) * -14, Math.sin(sa) * -14);
          ctx.lineTo(Math.cos(sa) * 14, Math.sin(sa) * 14);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Reciprocating steel drive-rod linking both wheels
      const rodOffX = Math.cos(wheelRot) * 9;
      const rodOffY = Math.sin(wheelRot) * 9;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(wx1 + rodOffX, wy + rodOffY);
      ctx.lineTo(wx2 + rodOffX, wy + rodOffY);
      ctx.stroke();

      // Subtle CRT scanlines + film scratch
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let ly = sy; ly < sy + sh; ly += 3) {
        ctx.fillRect(sx, ly, sw, 1);
      }
      if (!calmLights) {
        const scratchX = sx + ((Math.floor(t * 36) * 43) % sw);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(scratchX, sy, 1, sh);
      }
      ctx.restore();

      // CRT bezel knobs + grease smudge accent
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.arc(tx + tw - 16, ty + 34, 6.5, 0, Math.PI * 2);
      ctx.arc(tx + tw - 16, ty + 56, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(tx + tw - 16, ty + th - 22, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.font = '800 8px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('1926 B&W', tx + tw - 16, ty + 84);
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
      height={176}
      className="heart-wall-canvas"
      aria-label="Boiler-Line maintenance shop wall with breathing amber floor grates, swaying shop-cage bulb, and a 1923 Safety Last and 1926 The General vintage B&W CRT television"
    />
  );
}

/**
 * Panoramic HTML5 Canvas for Part B ("The Service Alley Loading Dock" & "Spare Gasket Cage"):
 * - Frosted wire-mesh shop blinds swept by smooth alternating red-and-blue night-patrol beams (0.55 Hz sine, <3 Hz)
 * - Static-heavy B&W portable TV showing 1936 Disorder in the Court-style leaky-pipe slapstick silhouettes between snow
 */
function ServiceAlleyDetourCanvas({
  calmLights,
  variant,
}: {
  calmLights: boolean;
  variant: 'detour' | 'cage';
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

      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 0, w, h);

      // Smooth 0.55 Hz sinusoidal night-patrol red/blue cruiser sweep (WCAG 2.3.1 safe, zero strobes)
      const wave = calmLights ? 0 : Math.sin(t * Math.PI * 2 * 0.55);
      const redAmt = calmLights ? 0.22 : 0.2 + 0.28 * Math.max(0, wave);
      const blueAmt = calmLights ? 0.22 : 0.2 + 0.28 * Math.max(0, -wave);

      const leftWash = ctx.createRadialGradient(w * 0.25, h * 0.45, 20, w * 0.25, h * 0.45, 360);
      leftWash.addColorStop(0, `rgba(220, 38, 38, ${redAmt.toFixed(3)})`);
      leftWash.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leftWash;
      ctx.fillRect(0, 0, w, h);

      const rightWash = ctx.createRadialGradient(w * 0.58, h * 0.45, 20, w * 0.58, h * 0.45, 360);
      rightWash.addColorStop(0, `rgba(37, 99, 235, ${blueAmt.toFixed(3)})`);
      rightWash.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rightWash;
      ctx.fillRect(0, 0, w, h);

      // Frosted Wire-Mesh Shop Blinds Window
      const wx = 42;
      const wy = 16;
      const ww = 664;
      const wh = 148;
      ctx.save();
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeRect(wx, wy, ww, wh);

      const paneGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      paneGrad.addColorStop(0, `rgba(239, 68, 68, ${(redAmt * 0.92).toFixed(3)})`);
      paneGrad.addColorStop(0.5, 'rgba(30, 41, 59, 0.52)');
      paneGrad.addColorStop(1, `rgba(59, 130, 246, ${(blueAmt * 0.92).toFixed(3)})`);
      ctx.fillStyle = paneGrad;
      ctx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

      // Diamond wire-mesh glass pattern
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
      ctx.lineWidth = 1;
      for (let mx = wx + 8; mx < wx + ww; mx += 22) {
        ctx.beginPath();
        ctx.moveTo(mx, wy + 4);
        ctx.lineTo(mx + 22, wy + wh - 4);
        ctx.moveTo(mx + 22, wy + 4);
        ctx.lineTo(mx, wy + wh - 4);
        ctx.stroke();
      }

      // Horizontal shop blinds slats
      for (let sy = wy + 12; sy < wy + wh - 6; sy += 14) {
        ctx.fillStyle = 'rgba(8, 10, 16, 0.82)';
        ctx.fillRect(wx + 4, sy, ww - 8, 7);
      }

      ctx.fillStyle = 'rgba(254, 243, 199, 0.62)';
      ctx.font = '900 12px ui-monospace, monospace';
      ctx.fillText(
        variant === 'detour'
          ? 'SERVICE ALLEY LOADING DOCK • MACHINE DETOUR'
          : 'SPARE GASKET CAGE • REAR BOILER CORRIDOR',
        wx + 20,
        wy + 30
      );
      ctx.restore();

      // Static-Heavy Portable B&W CRT TV (1936 Disorder in the Court-style leaky-pipe slapstick)
      const tx = w - 252;
      const ty = 14;
      const tw = 224;
      const th = 152;
      ctx.save();
      ctx.fillStyle = '#1c1f29';
      ctx.strokeStyle = '#52525b';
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

      // Gentle vintage snow
      const seed = calmLights ? 2 : Math.floor(t * 14);
      for (let i = 0; i < 40; i++) {
        const nx = sx + (((i * 53 + seed * 31) % 100) / 100) * sw;
        const ny = sy + (((i * 37 + seed * 19) % 100) / 100) * sh;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(244,244,245,0.22)' : 'rgba(24,24,27,0.35)';
        ctx.fillRect(nx, ny, 4, 2);
      }

      // Slapstick leaky standpipe spouting playful arcs + wrench-waving silhouette
      ctx.strokeStyle = '#f4f4f5';
      ctx.fillStyle = '#f4f4f5';
      ctx.lineWidth = 4;
      const px = sx + 54;
      ctx.beginPath();
      ctx.moveTo(px, sy + sh);
      ctx.lineTo(px, sy + 52);
      ctx.lineTo(px + 22, sy + 52);
      ctx.stroke();

      // Spouting water arcs
      const spray = calmLights ? 0 : Math.sin(t * 4.2) * 8;
      ctx.strokeStyle = '#e4e4e7';
      ctx.lineWidth = 2;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(px + 22, sy + 52);
        ctx.quadraticCurveTo(px + 48 + k * 8, sy + 28 + spray * 0.5, px + 72 + k * 12, sy + 72);
        ctx.stroke();
      }

      // Frantic wrench-waving plumber silhouette ducking the spray
      const plX = sx + 122;
      const plY = sy + sh - 18;
      const waveArm = calmLights ? 0.3 : Math.sin(t * 5.2);
      ctx.fillStyle = '#fafafa';
      ctx.beginPath();
      ctx.arc(plX, plY - 38, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(plX - 7, plY - 29, 14, 20);
      ctx.strokeStyle = '#fafafa';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(plX - 6, plY - 24);
      ctx.lineTo(plX - 24, plY - 32 + waveArm * 10);
      ctx.moveTo(plX + 6, plY - 24);
      ctx.lineTo(plX + 20, plY - 16 - waveArm * 8);
      ctx.moveTo(plX - 4, plY - 9);
      ctx.lineTo(plX - 8, plY + 12);
      ctx.moveTo(plX + 4, plY - 9);
      ctx.lineTo(plX + 8, plY + 12);
      ctx.stroke();

      // Scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let ly = sy; ly < sy + sh; ly += 3) {
        ctx.fillRect(sx, ly, sw, 1);
      }
      ctx.restore();

      ctx.fillStyle = '#52525b';
      ctx.beginPath();
      ctx.arc(tx + tw - 15, ty + 38, 6, 0, Math.PI * 2);
      ctx.arc(tx + tw - 15, ty + 60, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '800 8px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('1936 B&W', tx + tw - 15, ty + 90);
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
      aria-label="Service alley loading dock with frosted wire-mesh blinds lit by smooth alternating red and blue patrol beams and a static-filled 1936 slapstick B&W TV"
    />
  );
}

/**
 * Analog Brass Pressure Valve Dial SVG (0 to 75 PSI)
 */
function BrassPressureDial({
  label,
  psi,
  safeMax,
  targetHint,
  onStep,
}: {
  label: string;
  psi: number;
  safeMax: number;
  targetHint: string;
  onStep: (delta: number) => void;
}) {
  const isOverload = psi > safeMax;
  // Sweep needle from -130deg (0 PSI) to +130deg (75 PSI)
  const angleDeg = -130 + (psi / 75) * 260;
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  const nx = 64 + Math.cos(angleRad) * 34;
  const ny = 64 + Math.sin(angleRad) * 34;

  return (
    <div className={`valve-card ${isOverload ? 'valve-overload' : ''}`}>
      <div className="valve-card-title">{label}</div>
      <svg viewBox="0 0 128 128" className="valve-dial-svg" aria-hidden="true" focusable="false">
        <circle cx="64" cy="64" r="56" fill="#171310" stroke={isOverload ? '#ef4444' : '#d97706'} strokeWidth="5" />
        <circle cx="64" cy="64" r="48" fill="#0d0b0a" stroke="rgba(254, 240, 138, 0.25)" strokeWidth="1.5" />
        {/* Tick marks */}
        {[0, 15, 30, 45, 60, 75].map((tick) => {
          const deg = -130 + (tick / 75) * 260;
          const rad = ((deg - 90) * Math.PI) / 180;
          const x1 = 64 + Math.cos(rad) * 39;
          const y1 = 64 + Math.sin(rad) * 39;
          const x2 = 64 + Math.cos(rad) * 46;
          const y2 = 64 + Math.sin(rad) * 46;
          return (
            <line
              key={tick}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={tick > safeMax ? '#ef4444' : '#fcd34d'}
              strokeWidth="2.5"
            />
          );
        })}
        {/* Needle */}
        <line
          x1="64"
          y1="64"
          x2={nx}
          y2={ny}
          stroke={isOverload ? '#f87171' : '#fef08a'}
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <circle cx="64" cy="64" r="7" fill="#d97706" stroke="#fef08a" strokeWidth="1.5" />
        <text
          x="64"
          y="99"
          textAnchor="middle"
          fill={isOverload ? '#fca5a5' : '#fef08a'}
          fontSize="14"
          fontWeight="900"
        >
          {psi} PSI
        </text>
      </svg>

      <div className="valve-safe-note">
        {isOverload ? `⚠️ REDLINE (> ${safeMax} PSI)` : targetHint}
      </div>

      <div className="valve-controls">
        <button
          type="button"
          className="valve-btn"
          onClick={() => onStep(-5)}
          disabled={psi <= 0}
          aria-label={`Decrease ${label} by 5 PSI`}
        >
          −5 PSI
        </button>
        <button
          type="button"
          className="valve-btn"
          onClick={() => onStep(5)}
          disabled={psi >= 75}
          aria-label={`Increase ${label} by 5 PSI`}
        >
          +5 PSI
        </button>
      </div>
    </div>
  );
}

/**
 * Canonical Engine II: Hands SVG (Warm Harmonic Return Door)
 */
function HarmonicAnvilHandEmblem() {
  return <SanctumEngineIcon engine="hand" />;
}

/**
 * Canonical Decoy Route SVG (Detour Loop Door)
 */
function DiscordantFracturedGearEmblem({ variant }: { variant: SanctumDecoyVariant }) {
  return <SanctumDecoyIcon variant={variant} />;
}

/**
 * Cute Room C105 Rubber Duck wearing a tiny mechanic's welding visor holding a crescent wrench
 */
function MechanicDuckIcon() {
  return (
    <svg viewBox="0 0 40 36" className="mechanic-duck-svg" aria-hidden="true" focusable="false">
      {/* Yellow body & head */}
      <ellipse cx="18" cy="24" rx="12" ry="8" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
      <circle cx="24" cy="13" r="7.5" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
      {/* Orange bill */}
      <ellipse cx="32" cy="14" rx="4.5" ry="2.4" fill="#f97316" />
      {/* Tiny dark steel mechanic welding visor on forehead */}
      <rect x="18" y="6" width="13" height="6" rx="2" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
      <rect x="21" y="7.5" width="7" height="3" rx="1" fill="#38bdf8" />
      {/* Tiny silver crescent wrench held under wing */}
      <line x1="6" y1="22" x2="17" y2="27" stroke="#cbd5e1" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="6" cy="22" r="3" fill="#cbd5e1" />
      <circle cx="5" cy="21" r="1.4" fill="#1e293b" />
    </svg>
  );
}

/**
 * Beat 1 Interactive Canvas Mini-Game: Breakroom Cup Pong / Shop-Mug Toss
 * 6 heavy tin shop-mugs in a classic 3-2-1 triangle; sink 3 mugs to unlock the brass thruster manifold!
 */
function BreakroomCupToss({
  alreadyCleared,
  onCleared,
}: {
  alreadyCleared: boolean;
  onCleared: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sunkCount, setSunkCount] = useState<number>(alreadyCleared ? 3 : 0);
  const [tossCount, setTossCount] = useState<number>(0);
  const [statusLine, setStatusLine] = useState<string>(
    alreadyCleared
      ? 'Breakroom dare cleared — Brass Thruster Manifold unlocked below!'
      : 'Click/tap any tin mug (or drag back from the cork ball) to toss! Sink 3 mugs to unlock the manifold.'
  );

  const simRef = useRef<{
    mugs: ShopMug[];
    ball: CorkBall;
    sparks: Spark[];
    aim: { dragging: boolean; vx: number; vy: number };
    clearedNotified: boolean;
  }>({
    mugs: createTriangleMugs(),
    ball: { active: false, x: LAUNCH_X, y: LAUNCH_Y, vx: 0, vy: 0, bounces: 0, trail: [] },
    sparks: [],
    aim: { dragging: false, vx: 325, vy: -315 },
    clearedNotified: alreadyCleared,
  });

  const launchWithVelocity = useCallback((vx: number, vy: number) => {
    const s = simRef.current;
    if (s.ball.active) return;
    s.ball = {
      active: true,
      x: LAUNCH_X,
      y: LAUNCH_Y,
      vx,
      vy,
      bounces: 0,
      trail: [{ x: LAUNCH_X, y: LAUNCH_Y }],
    };
    setTossCount((c) => c + 1);
    sfxCorkToss();
  }, []);

  const solveArcToTarget = useCallback((tx: number, ty: number) => {
    // Choose a lively parabolic arc flight time based on horizontal distance
    const dx = Math.max(120, tx - LAUNCH_X);
    const dy = ty - LAUNCH_Y;
    const flightTime = Math.max(0.72, Math.min(1.08, dx / 410));
    // Subtle organic cork variation so rim bounces feel tactile yet forgiving
    const jitterX = (Math.random() - 0.5) * 18;
    const vx = (dx + jitterX) / flightTime;
    const vy = (dy - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
    return { vx, vy };
  }, []);

  const handleQuickToss = useCallback(() => {
    const standing = simRef.current.mugs.filter((m) => !m.sunk);
    if (standing.length === 0) return;
    const target = standing[Math.floor(Math.random() * standing.length)];
    const { vx, vy } = solveArcToTarget(target.x, target.y - 16);
    simRef.current.aim = { dragging: false, vx, vy };
    launchWithVelocity(vx, vy);
  }, [launchWithVelocity, solveArcToTarget]);

  const handleResetCups = useCallback(() => {
    const s = simRef.current;
    s.mugs = createTriangleMugs();
    s.ball = { active: false, x: LAUNCH_X, y: LAUNCH_Y, vx: 0, vy: 0, bounces: 0, trail: [] };
    s.sparks = [];
    setSunkCount(0);
    setTossCount(0);
    setStatusLine('Fresh 6-mug triangle racked! Tap a mug or drag back to launch a cork ball.');
  }, []);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * PONG_W,
      y: ((e.clientY - r.top) / r.height) * PONG_H,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.ball.active) return;
    const pt = getPt(e);

    // If tapping near the mugs on the right side, aim and toss smoothly at that mug!
    if (pt.x > 240) {
      let bestMug: ShopMug | null = null;
      let bestDist = 72;
      for (const m of s.mugs) {
        if (m.sunk) continue;
        const d = Math.hypot(pt.x - m.x, pt.y - (m.y - 10));
        if (d < bestDist) {
          bestDist = d;
          bestMug = m;
        }
      }
      const aimX = bestMug ? bestMug.x : Math.min(510, pt.x);
      const aimY = bestMug ? bestMug.y - 16 : Math.min(220, pt.y);
      const { vx, vy } = solveArcToTarget(aimX, aimY);
      s.aim = { dragging: false, vx, vy };
      launchWithVelocity(vx, vy);
      return;
    }

    // Otherwise start slingshot/trajectory drag from launcher side
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    s.aim.dragging = true;
    const pullX = LAUNCH_X - pt.x;
    const pullY = LAUNCH_Y - pt.y;
    s.aim.vx = Math.max(170, Math.min(540, 260 + pullX * 3.1));
    s.aim.vy = Math.max(-490, Math.min(-180, -250 + pullY * 2.6));
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.aim.dragging) return;
    const pt = getPt(e);
    const pullX = LAUNCH_X - pt.x;
    const pullY = LAUNCH_Y - pt.y;
    s.aim.vx = Math.max(170, Math.min(540, 260 + pullX * 3.1));
    s.aim.vy = Math.max(-490, Math.min(-180, -250 + pullY * 2.6));
  };

  const onPointerUp = () => {
    const s = simRef.current;
    if (!s.aim.dragging) return;
    s.aim.dragging = false;
    launchWithVelocity(s.aim.vx, s.aim.vy);
  };

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const spawnSparks = (x: number, y: number, color: string, count = 14) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 140;
        simRef.current.sparks.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 45,
          life: 0.45 + Math.random() * 0.25,
          color,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;
      const s = simRef.current;

      // Update cork ball physics
      if (s.ball.active) {
        const b = s.ball;
        const prevY = b.y;
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 18) b.trail.shift();

        // Check tin shop-mug mouth capture & rim bounce when descending
        if (b.vy > 0) {
          for (const m of s.mugs) {
            if (m.sunk) continue;
            const rimY = m.y - 18;
            if (prevY <= rimY + 6 && b.y >= rimY - 6) {
              const dx = Math.abs(b.x - m.x);
              if (dx <= 16.5) {
                // Clean cup sink!
                m.sunk = true;
                b.active = false;
                sfxMugSink();
                spawnSparks(m.x, rimY, '#fde047', 18);
                const totalSunk = s.mugs.filter((cup) => cup.sunk).length;
                setSunkCount(totalSunk);
                if (totalSunk >= 3 && !s.clearedNotified) {
                  s.clearedNotified = true;
                  setStatusLine('3 tin mugs sunk! Breakroom latch snapped open — Brass Thruster Manifold unlocked below!');
                  onCleared();
                } else if (totalSunk < 3) {
                  setStatusLine(`Clink! Mug #${m.id} sunk (${totalSunk}/3 needed to unlock the Thruster Manifold).`);
                }
                break;
              } else if (dx <= 25) {
                // Tactile metallic rim bounce!
                sfxMugRimBounce();
                spawnSparks(b.x, rimY, '#cbd5e1', 8);
                b.y = rimY - 6;
                b.vy = -Math.abs(b.vy) * 0.52 - 55;
                b.vx = (b.x < m.x ? -1 : 1) * (65 + Math.random() * 50);
                b.bounces += 1;
                setStatusLine('Clang! Bounced off the tin rim — toss again!');
              }
            }
          }
        }

        // Table surface bounce
        if (b.active && b.y >= TABLE_Y - 7) {
          b.y = TABLE_Y - 7;
          b.vy = -Math.abs(b.vy) * 0.56;
          b.vx *= 0.78;
          b.bounces += 1;
          if (b.bounces >= 3 || Math.abs(b.vy) < 42) {
            b.active = false;
          }
        }

        // Out of bounds reset
        if (b.active && (b.x > PONG_W + 20 || b.x < -20 || b.y > PONG_H + 20)) {
          b.active = false;
        }
      }

      // Update sparks
      s.sparks = s.sparks.filter((sp) => {
        sp.life -= dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 260 * dt;
        return sp.life > 0;
      });

      // Render Breakroom Stainless Table & Tin Mugs
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Warm dark breakroom backdrop
          const bg = ctx.createLinearGradient(0, 0, 0, PONG_H);
          bg.addColorStop(0, '#131114');
          bg.addColorStop(0.75, '#1d1715');
          bg.addColorStop(1, '#120f0d');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, PONG_W, PONG_H);

          // Brushed stainless steel breakroom tabletop
          const tableGrad = ctx.createLinearGradient(0, 175, 0, PONG_H);
          tableGrad.addColorStop(0, '#334155');
          tableGrad.addColorStop(0.45, '#475569');
          tableGrad.addColorStop(1, '#1e293b');
          ctx.fillStyle = tableGrad;
          ctx.beginPath();
          ctx.moveTo(22, 184);
          ctx.lineTo(PONG_W - 22, 184);
          ctx.lineTo(PONG_W - 6, PONG_H - 12);
          ctx.lineTo(6, PONG_H - 12);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Launcher cork pad on left
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(LAUNCH_X, LAUNCH_Y + 18, 28, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Trajectory dotted preview arc while idle or dragging
          if (!s.ball.active) {
            ctx.save();
            ctx.fillStyle = s.aim.dragging ? '#fde047' : 'rgba(253, 224, 71, 0.45)';
            for (let i = 1; i <= 14; i++) {
              const simT = i * 0.065;
              const px = LAUNCH_X + s.aim.vx * simT;
              const py = LAUNCH_Y + s.aim.vy * simT + 0.5 * GRAVITY * simT * simT;
              if (py > TABLE_Y) break;
              ctx.beginPath();
              ctx.arc(px, py, s.aim.dragging ? 3.2 : 2.3, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Draw 6 heavy tin shop-mugs sorted back-to-front (top y to bottom y)
          const sortedMugs = [...s.mugs].sort((a, b) => a.y - b.y);
          for (const m of sortedMugs) {
            ctx.save();
            // Mug contact shadow
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            ctx.beginPath();
            ctx.ellipse(m.x, m.y + 10, 21, 7, 0, 0, Math.PI * 2);
            ctx.fill();

            // Tin mug handle
            ctx.strokeStyle = m.sunk ? '#4ade80' : '#94a3b8';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(m.x + 17, m.y - 3, 7, -Math.PI * 0.5, Math.PI * 0.5);
            ctx.stroke();

            // Heavy tin mug cylinder body
            const bodyGrad = ctx.createLinearGradient(m.x - 18, m.y, m.x + 18, m.y);
            if (m.sunk) {
              bodyGrad.addColorStop(0, '#14532d');
              bodyGrad.addColorStop(0.5, '#22c55e');
              bodyGrad.addColorStop(1, '#14532d');
            } else {
              bodyGrad.addColorStop(0, '#475569');
              bodyGrad.addColorStop(0.42, '#cbd5e1');
              bodyGrad.addColorStop(1, '#334155');
            }
            ctx.fillStyle = bodyGrad;
            ctx.strokeStyle = m.sunk ? '#86efac' : '#f59e0b';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(m.x - 17, m.y - 18, 34, 28, [3, 3, 7, 7]);
            ctx.fill();
            ctx.stroke();

            // Dark mug interior mouth ellipse
            ctx.fillStyle = m.sunk ? '#052e16' : '#0f172a';
            ctx.strokeStyle = m.sunk ? '#fde047' : '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(m.x, m.y - 18, 17, 6.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (m.sunk) {
              ctx.fillStyle = '#fef08a';
              ctx.font = '900 13px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('✓', m.x, m.y + 1);
            }
            ctx.restore();
          }

          // Cork ball trail & cork ball
          if (s.ball.active) {
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            s.ball.trail.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();
          }

          const bx = s.ball.active ? s.ball.x : LAUNCH_X;
          const by = s.ball.active ? s.ball.y : LAUNCH_Y;
          ctx.fillStyle = '#d97706';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Sparks
          for (const sp of s.sparks) {
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = Math.max(0, sp.life * 1.5);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Subtle HUD label on canvas
          ctx.fillStyle = '#fde68a';
          ctx.font = '900 11px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillText('TAP ANY MUG OR DRAG CORK TO TOSS', 16, 22);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [onCleared]);

  return (
    <div className="cup-pong-wrap">
      <div className="cup-pong-canvas-col">
        <canvas
          ref={canvasRef}
          width={PONG_W}
          height={PONG_H}
          className="cup-pong-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>
      <div className="cup-pong-info-col">
        <div className="peg-counter-pill">
          Mugs Sunk: <strong>{Math.min(6, sunkCount)} / 3 Needed</strong> • Tosses: <strong>{tossCount}</strong>
        </div>
        <p className="cup-pong-status">{statusLine}</p>
        <div className="cup-pong-actions">
          <button type="button" className="cup-toss-btn" onClick={handleQuickToss}>
            🎯 Toss Cork Ball
          </button>
          <button type="button" className="peg-reset-btn" onClick={handleResetCups}>
            Reset Cups
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HandChamberModal({
  questProgress,
  calmLights,
  muted,
  onToggleCalmLights,
  onToggleMuted,
  onProgressChange,
  onReturnToHallway,
  onAdvanceToBarnyard,
}: HandChamberModalProps) {
  const [view, setView] = useState<HandView>('shop');

  // Beat 1: Breakroom Cup Toss unlock state
  const [cupsCleared, setCupsCleared] = useState<boolean>(() => Boolean(questProgress.clearedChambers.hand));

  // Beat 2: 3 Heavy Brass Pressure Valves (0..75 PSI in 5 PSI steps)
  const [portPsi, setPortPsi] = useState<number>(30);
  const [centerPsi, setCenterPsi] = useState<number>(20);
  const [starboardPsi, setStarboardPsi] = useState<number>(40);

  const [chalkHint, setChalkHint] = useState<string>('');
  const [inspectedProp, setInspectedProp] = useState<string>('');
  const [cageGasketNote, setCageGasketNote] = useState<boolean>(false);
  const [mintingShard, setMintingShard] = useState<boolean>(false);
  const [copiedShard, setCopiedShard] = useState<boolean>(false);

  // Switch Hand Chamber procedural Web Audio seamlessly between Shop (Maple Leaf Rag + 54 Hz pipes) & Detour
  useEffect(() => {
    const mode = view === 'detour' || view === 'cage' ? 'detour' : 'shop';
    startHandChamberAudio(mode, muted);
  }, [view]);

  useEffect(() => {
    setHandChamberMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      stopHandChamberAudio();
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

  const adjustValve = (which: 'port' | 'center' | 'starboard', delta: number) => {
    const clamp = (v: number) => Math.max(0, Math.min(75, v + delta));
    if (which === 'port') {
      const next = clamp(portPsi);
      setPortPsi(next);
      sfxValveClick(next);
      if (next > 45) sfxSteamHiss();
    } else if (which === 'center') {
      const next = clamp(centerPsi);
      setCenterPsi(next);
      sfxValveClick(next);
      if (next > 30) sfxSteamHiss();
    } else {
      const next = clamp(starboardPsi);
      setStarboardPsi(next);
      sfxValveClick(next);
      if (next > 45) sfxSteamHiss();
    }
  };

  // Live Hull Stress & Drift computations
  const totalPsi = portPsi + centerPsi + starboardPsi;
  const driftDeg = Math.round(((starboardPsi - portPsi) / 75) * 30);
  const latchTotalOk = totalPsi === 120;
  const latchSymmetricOk = portPsi === starboardPsi && portPsi > 0;
  const latchSafeLoadOk = centerPsi <= 30 && portPsi <= 45 && starboardPsi <= 45;
  const isManifoldAligned =
    portPsi === 45 && centerPsi === 30 && starboardPsi === 45 && latchTotalOk && latchSymmetricOk && latchSafeLoadOk;

  const handleEnterHatch = async (hatch: 'port' | 'center' | 'starboard') => {
    if (mintingShard) return;
    if (hatch === 'center' && isManifoldAligned) {
      sfxHatchTransition(true);
      onAdvanceToBarnyard({ portPsi, centerPsi, starboardPsi });
      return;
    }

    // Miscalibrated hatch or flanking false hatch routes seamlessly into Part B Detour!
    sfxHatchTransition(false);
    setView('detour');
  };

  const handleDetourDoorPick = (kind: 'amber_return' | 'slate_drift') => {
    if (kind === 'amber_return') {
      sfxHatchTransition(true);
      setChalkHint('Symmetric outer shoulders carry 45 apiece while the center line holds 30...');
      setView('shop');
      return;
    }
    sfxHatchTransition(false);
    setView((prev) => (prev === 'detour' ? 'cage' : 'detour'));
  };

  const handleCopyShard = async () => {
    const token = questProgress.handShard;
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopiedShard(true);
      window.setTimeout(() => setCopiedShard(false), 2400);
    } catch {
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

  const handleCupsCleared = useCallback(() => {
    setCupsCleared(true);
  }, []);

  const driftStatusText = useMemo(() => {
    if (driftDeg === 0) return '0° HULL DRIFT (SYMMETRIC)';
    return driftDeg > 0 ? `+${driftDeg}° STARBOARD DRIFT` : `${driftDeg}° PORT DRIFT`;
  }, [driftDeg]);

  return (
    <div
      id="hand-chamber-modal"
      className="heart-chamber-overlay hand-chamber-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hand-chamber-title"
    >
      <div className="heart-chamber-shell hand-chamber-shell">
        {/* TOP HEADER BAR WITH WCAG-SAFE CALM LIGHTS & MUTE AUDIO TOGGLES */}
        <header className="heart-chamber-topbar hand-chamber-topbar">
          <div className="heart-topbar-left">
            <span className="hand-chamber-badge ui-inline-row">
              <SanctumEngineIcon engine="hand" className="sanctum-badge-svg" />
              <span>DOOR 2 • ENGINE II</span>
            </span>
            <h2 id="hand-chamber-title" className="heart-chamber-heading">
              {view === 'shop' && 'HAND CHAMBER I — THE BOILER-LINE THRUSTER RIG'}
              {view === 'detour' && 'DETOUR LABYRINTH — THE SERVICE ALLEY LOADING DOCK'}
              {view === 'cage' && 'DETOUR LABYRINTH — SPARE GASKET CAGE'}
              {view === 'reliquary' && 'HAND SHARD I — RELIQUARY SEALED'}
            </h2>
          </div>

          <div className="heart-topbar-actions">
            {(questProgress.handShard || questProgress.clearedChambers.hand) && (
              <button
                type="button"
                className="gym-tool-btn ui-inline-btn"
                onClick={() => onAdvanceToBarnyard({ portPsi: 45, centerPsi: 30, starboardPsi: 45 })}
              >
                Replay Barnyard Layer
              </button>
            )}
            {questProgress.handShard && view !== 'reliquary' && (
              <button
                type="button"
                className="gym-tool-btn hand-reliquary-jump ui-inline-btn"
                onClick={() => setView('reliquary')}
              >
                <SanctumEngineIcon engine="hand" className="sanctum-hud-svg" />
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

        <div className="heart-chamber-body">
          {/* =================================================================
              PART A: HAND CHAMBER I — "THE BOILER-LINE THRUSTER RIG & CUP TOSS"
              ================================================================= */}
          {view === 'shop' && (
            <div className="hand-shop-view">
              <div className="heart-wall-wrap">
                <ShopAtmosphereCanvas calmLights={calmLights} />
              </div>

              {/* Two Clickable Unbroken Press Shop Props */}
              <div className="triage-props-bar" aria-label="Inspectable Boiler Shop Props">
                <button
                  type="button"
                  className="triage-prop-btn triage-prop-slate"
                  onClick={() => {
                    sfxValveClick(35);
                    setInspectedProp(
                      'BRUSHED-STEEL PREP COUNTER PLAQUE: “25 Years on the Restaurant Line — Prep Clean, Hold the Ceiling (Hey Clanker).”'
                    );
                  }}
                >
                  🔩 Read Brushed-Steel Prep Counter Plaque
                </button>
                <button
                  type="button"
                  className="triage-prop-btn hand-duck-prop-btn"
                  onClick={() => {
                    sfxMechanicDuck();
                    setInspectedProp(
                      'MECHANIC RUBBER DUCK (ROOM C105): A yellow rubber duck wearing a tiny welding visor and gripping a crescent wrench. It quacks approvingly at clean torque.'
                    );
                  }}
                >
                  <MechanicDuckIcon />
                  <span>Inspect Room C105 Welding-Visor Rubber Duck</span>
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

              {chalkHint && (
                <div className="hand-chalk-banner" role="status">
                  🖍️ <strong>Mechanic&apos;s Chalk Hint:</strong> {chalkHint}
                </div>
              )}

              {/* BEAT 1: BREAKROOM CUP PONG / SHOP-MUG TOSS */}
              <section className="triage-card" aria-label="Breakroom Cup Pong Shop-Mug Toss">
                <div className="triage-card-head">
                  <div>
                    <div className="hand-beat-tag">BEAT 1 • BREAKROOM BENCH DARE</div>
                    <h3 className="triage-card-title">Breakroom Cup Pong / Shop-Mug Toss</h3>
                  </div>
                  <div className="console-loop-badge">
                    {cupsCleared ? '✅ Manifold Latch Unlocked' : 'Sink 3 of 6 Tin Mugs to Unlock'}
                  </div>
                </div>

                <BreakroomCupToss alreadyCleared={cupsCleared} onCleared={handleCupsCleared} />
              </section>

              {/* BEAT 2: THE MANUAL THRUSTER PRESSURE & TORQUE RIG */}
              <section
                className={`triage-card ${cupsCleared ? 'hand-rig-powered' : 'console-locked'}`}
                aria-label="The Manual Thruster Pressure and Torque Rig"
              >
                <div className="triage-card-head">
                  <div>
                    <div className="hand-beat-tag">BEAT 2 • BRASS THRUSTER MANIFOLD</div>
                    <h3 className="triage-card-title">Manual Thruster Pressure &amp; Torque Rig</h3>
                  </div>
                  <div className="console-loop-badge">
                    Total: <strong>{totalPsi} PSI</strong> • <strong>{driftStatusText}</strong>
                  </div>
                </div>

                {!cupsCleared ? (
                  <div className="console-lock-curtain">
                    🔒 Sink <strong>3 tin shop-mugs</strong> in the Breakroom Cup Toss above to
                    release the brass manifold latch and power the 3 thruster valves.
                  </div>
                ) : (
                  <>
                    {/* Shop Manual Brass Plate */}
                    <div className="shop-manual-plate">
                      <strong>SHOP MANUAL PLATE:</strong> “To hold hull equilibrium without blowing
                      a gasket: Total Manifold Pressure must equal <strong>exactly 120 PSI</strong>,
                      Port and Starboard must carry <strong>identical symmetric thrust</strong> (
                      <code>0° Hull Drift</code>), and the thin Center Mainline bursts above{' '}
                      <strong>30 PSI</strong> while outer lines safely shoulder{' '}
                      <strong>45 PSI</strong>.”
                    </div>

                    {/* Live Hull Stress & Drift Gauge + 3 Mechanical Green Latches */}
                    <div className="hull-gauge-strip">
                      <div className={`latch-pill ${latchTotalOk ? 'latch-locked' : ''}`}>
                        {latchTotalOk ? '🟢' : '⚪'} Total Manifold: {totalPsi} / 120 PSI
                      </div>
                      <div className={`latch-pill ${latchSymmetricOk ? 'latch-locked' : ''}`}>
                        {latchSymmetricOk ? '🟢' : '⚪'} {driftStatusText}
                      </div>
                      <div className={`latch-pill ${latchSafeLoadOk ? 'latch-locked' : ''}`}>
                        {latchSafeLoadOk ? '🟢' : '🔴'} Gasket Load:{' '}
                        {latchSafeLoadOk ? 'SAFE (ZERO REDLINE)' : 'STEAM BLOWOUT WARNING!'}
                      </div>
                    </div>

                    {/* 3 Heavy Brass Pressure Valves */}
                    <div className="valves-grid">
                      <BrassPressureDial
                        label="Port Thruster"
                        psi={portPsi}
                        safeMax={45}
                        targetHint="Outer line safe up to 45 PSI"
                        onStep={(d) => adjustValve('port', d)}
                      />
                      <BrassPressureDial
                        label="Center Mainline"
                        psi={centerPsi}
                        safeMax={30}
                        targetHint="Thin center line safe up to 30 PSI"
                        onStep={(d) => adjustValve('center', d)}
                      />
                      <BrassPressureDial
                        label="Starboard Thruster"
                        psi={starboardPsi}
                        safeMax={45}
                        targetHint="Outer line safe up to 45 PSI"
                        onStep={(d) => adjustValve('starboard', d)}
                      />
                    </div>

                    {/* THREE BULKHEAD HATCH DOORS */}
                    <div className="parlor-doors-section">
                      <div className="parlor-doors-label">
                        BOILER BAY BULKHEAD — STEP THROUGH A HATCH DOOR
                      </div>
                      <div className="parlor-doors-grid">
                        <button
                          type="button"
                          className="sanctum-decoy-door sanctum-decoy-rift parlor-door-btn parlor-door-flank"
                          onClick={() => handleEnterHatch('port')}
                        >
                          <SanctumDecoyIcon variant="rift" />
                          <div className="sanctum-door-copy">
                            <span className="parlor-door-tag">PORT HATCH</span>
                            <span className="parlor-door-name">Left Steam Bleed Hatch</span>
                            <span className="parlor-door-status">
                              Secondary maintenance chute • Unbalanced line
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className={`sanctum-engine-door engine-hands parlor-door-btn hand-hatch-center sanctum-bulkhead-btn ${
                            isManifoldAligned ? 'hand-hatch-aligned' : ''
                          }`}
                          onClick={() => handleEnterHatch('center')}
                          disabled={mintingShard}
                        >
                          <SanctumEngineIcon engine="hand" />
                          <div className="sanctum-bulkhead-copy sanctum-door-copy">
                            <span className="parlor-door-tag">
                              {isManifoldAligned
                                ? 'ALL 3 GREEN LATCHES LOCKED'
                                : 'CENTER FORGED-AMBER HATCH'}
                            </span>
                            <span className="parlor-door-name">
                              Harmonic Forged-Amber Anvil-Hand Hatch
                            </span>
                            <span className="parlor-door-status">
                              {isManifoldAligned
                                ? '45 / 30 / 45 PSI (120 PSI • 0° Drift) — Step through to Layer 2: Barnyard Parlour'
                                : `Current rig: ${portPsi} / ${centerPsi} / ${starboardPsi} PSI — Step through to test hatch`}
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="sanctum-decoy-door sanctum-decoy-shaft parlor-door-btn parlor-door-flank"
                          onClick={() => handleEnterHatch('starboard')}
                        >
                          <SanctumDecoyIcon variant="shaft" />
                          <div className="sanctum-door-copy">
                            <span className="parlor-door-tag">STARBOARD HATCH</span>
                            <span className="parlor-door-name">Right Slag Exhaust Hatch</span>
                            <span className="parlor-door-status">
                              Auxiliary overflow bulkhead • Service alley draft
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
              PART B: TWO-DOOR MACHINE-ALLEY DETOUR LABYRINTH
              ("THE SERVICE ALLEY LOADING DOCK" & "SPARE GASKET CAGE")
              ================================================================= */}
          {(view === 'detour' || view === 'cage') && (
            <div className="detour-labyrinth-view">
              <div className="heart-wall-wrap">
                <ServiceAlleyDetourCanvas calmLights={calmLights} variant={view} />
              </div>

              <div className="detour-narrative-box">
                {view === 'detour' ? (
                  <>
                    <div className="detour-eyebrow">MISCALIBRATED HATCH DETOUR</div>
                    <h3 className="detour-title">The Service Alley Loading Dock</h3>
                    <p className="detour-copy">
                      The hatch clanged shut behind you, dropping you into a shadowed loading dock
                      behind the boiler bay. Smooth red-and-blue patrol lights sweep across frosted
                      wire-mesh blinds while a portable B&amp;W TV spits leaky-pipe slapstick. Read
                      the <strong>Color + Iconology</strong> of the two doors ahead to return to the
                      manifold.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="detour-eyebrow">SLATE DRIFT LOOP • REAR CORRIDOR</div>
                    <h3 className="detour-title">Spare Gasket Cage</h3>
                    <p className="detour-copy">
                      The cold slate doorway looped you into a chain-link spare gasket cage hissing
                      with steam vents. Follow the warm forged-amber Anvil-Hand medallion rather
                      than the inverted fractured slate icon to get back to the boiler rig.
                    </p>
                    <div className="locker-duck-row">
                      <button
                        type="button"
                        className="locker-duck-btn"
                        onClick={() => {
                          sfxValveClick(45);
                          setCageGasketNote(true);
                        }}
                      >
                        🔧 Check Chalk Tag on Spare Brass Gasket Box
                      </button>
                      {cageGasketNote && (
                        <span className="locker-duck-note" role="status">
                          Chalk note: “Upright Forged-Amber Anvil leads back to the Boiler-Line!”
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* EXACTLY TWO ONWARD DOORS (COLOR + ICONOLOGY GRAMMAR — ORDER SWAPS IN CAGE VARIANT) */}
              <div className="detour-two-doors" aria-label="Two Onward Machine-Alley Doors">
                {view === 'detour' ? (
                  <>
                    <button
                      type="button"
                      className="sanctum-engine-door engine-hands detour-door-card detour-door-amber"
                      onClick={() => handleDetourDoorPick('amber_return')}
                    >
                      <HarmonicAnvilHandEmblem />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">WARM FORGED-AMBER • UPRIGHT ANVIL</span>
                        <span className="detour-door-title">
                          Warm Harmonic Forged-Amber Door
                        </span>
                        <span className="detour-door-desc">
                          Warm amber-brass trim, upright Anvil-Hand &amp; Gear medallion, steady
                          boiler-room warmth humming behind the latch.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="sanctum-decoy-door sanctum-decoy-rift detour-door-card detour-door-static"
                      onClick={() => handleDetourDoorPick('slate_drift')}
                    >
                      <DiscordantFracturedGearEmblem variant="rift" />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">COLD SLATE • INVERTED FRACTURE</span>
                        <span className="detour-door-title">Cold Discordant Slate Door</span>
                        <span className="detour-door-desc">
                          Desaturated slate trim, inverted fractured icon, rattling steam hiss
                          drifting down an unlit service corridor.
                        </span>
                      </div>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="sanctum-decoy-door sanctum-decoy-shaft detour-door-card detour-door-static"
                      onClick={() => handleDetourDoorPick('slate_drift')}
                    >
                      <DiscordantFracturedGearEmblem variant="shaft" />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">COLD SLATE • INVERTED FRACTURE</span>
                        <span className="detour-door-title">Cold Discordant Slate Door</span>
                        <span className="detour-door-desc">
                          Desaturated slate trim, inverted fractured icon, echoing alley draft
                          circling back toward the dock.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="sanctum-engine-door engine-hands detour-door-card detour-door-amber"
                      onClick={() => handleDetourDoorPick('amber_return')}
                    >
                      <HarmonicAnvilHandEmblem />
                      <div className="detour-door-copy sanctum-door-copy">
                        <span className="detour-door-kicker">WARM FORGED-AMBER • UPRIGHT ANVIL</span>
                        <span className="detour-door-title">
                          Warm Harmonic Forged-Amber Door
                        </span>
                        <span className="detour-door-desc">
                          Warm amber-brass trim, upright Anvil-Hand &amp; Gear medallion, leading
                          cleanly back to the Brass Thruster Manifold.
                        </span>
                      </div>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              PART C: HAND SHARD I RELIQUARY CARD & CROSS-DOMAIN BRIDGE CLUE #1
              ================================================================= */}
          {view === 'reliquary' && (
            <div className="reliquary-view">
              <div className="reliquary-card hand-reliquary-card">
                <div className="reliquary-hero-row">
                  <SanctumDoorwaySvg
                    engine="hand"
                    cleared={true}
                    className="reliquary-sanctum-portal"
                  />
                  <div className="reliquary-hero-copy">
                    <div className="reliquary-badge-row">
                      <span className="hand-reliquary-cleared-badge ui-inline-row">
                        <SanctumEngineIcon engine="hand" className="sanctum-hud-svg" />
                        <span>Hand Door: CLEARED</span>
                      </span>
                      <span className="reliquary-engine-tag">ENGINE II • BOILER-LINE THRUSTER RIG</span>
                    </div>
                    <h3 className="reliquary-heading">Hand Shard I Minted</h3>
                  </div>
                </div>
                <p className="reliquary-subcopy">
                  Hull equilibrium held cleanly at <strong>120 PSI</strong> (Port 45 PSI • Center 30
                  PSI • Starboard 45 PSI, 0° Hull Drift) with zero blown gaskets. Your cryptographic
                  Hand Shard I has been saved to local quest memory.
                </p>

                <div className="shard-token-box">
                  <div className="shard-token-label">CRYPTOGRAPHIC HAND SHARD I TOKEN</div>
                  <div className="shard-token-row">
                    <code className="shard-token-code">
                      {questProgress.handShard ?? 'MINTING...'}
                    </code>
                    <button type="button" className="shard-copy-btn" onClick={handleCopyShard}>
                      {copiedShard ? '✅ Copied Shard!' : '📋 Copy Hand Shard I'}
                    </button>
                  </div>
                </div>

                {/* BRASS-FRAMED CROSS-DOMAIN BRIDGE CLUE #1 */}
                <div className="bridge-clue-frame">
                  <div className="bridge-clue-eyebrow">CROSS-DOMAIN BRIDGE CLUE #1</div>
                  <p className="bridge-clue-text">
                    📡 DISPATCH TO STARLIGHT CONCESSION (<code>evocrush.com</code> — Hand Door): On
                    the Winter Granary Scale, balance{' '}
                    <strong>4 Winter Survival Measures : 4 Spring Seed Measures</strong> — and leave
                    greedy hoard bullion off the beam.
                  </p>
                </div>

                <div className="reliquary-actions">
                  <button
                    type="button"
                    className="reliquary-btn-primary hand-reliquary-primary"
                    onClick={onReturnToHallway}
                  >
                    ↩ Return to 3-Door Hallway
                  </button>
                  <button
                    type="button"
                    className="reliquary-btn-secondary"
                    onClick={() =>
                      onAdvanceToBarnyard({ portPsi: 45, centerPsi: 30, starboardPsi: 45 })
                    }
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
