/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useEffect, useRef, useState } from 'react';

export type BroadcastChannelId =
  | 'gym_riverboat'
  | 'heart_parlor'
  | 'heart_detour'
  | 'hand_locomotive'
  | 'hand_detour'
  | 'brain_observatory'
  | 'brain_detour';

export interface VintageCrtDrawOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  t: number; // elapsed time in seconds
  channel: BroadcastChannelId;
  calmLights: boolean;
  /** Timestamp (in seconds, matching `t`) when the user manually clicked to Fine-Tune V-Hold */
  manualVHoldStartSec?: number | null;
  hovered?: boolean;
}

interface ChannelMeta {
  chCode: string;
  label: string;
  rollIntervalSec: number;
  rollPhaseOffsetSec: number;
  accentLed: string;
  cabinetTint: [string, string, string];
}

const CHANNEL_META: Record<BroadcastChannelId, ChannelMeta> = {
  gym_riverboat: {
    chCode: 'CH 03',
    label: 'C105 RIVERBOAT',
    rollIntervalSec: 21.5,
    rollPhaseOffsetSec: 7.0,
    accentLed: '#f59e0b',
    cabinetTint: ['#3c352f', '#25201c', '#161311'],
  },
  heart_parlor: {
    chCode: 'CH 04',
    label: 'PARLOR SCOPE',
    rollIntervalSec: 19.5,
    rollPhaseOffsetSec: 4.5,
    accentLed: '#fb7185',
    cabinetTint: ['#33272c', '#1f181c', '#120e11'],
  },
  heart_detour: {
    chCode: 'CH 04',
    label: 'NOIR PARLOR',
    rollIntervalSec: 23.0,
    rollPhaseOffsetSec: 10.5,
    accentLed: '#fb7185',
    cabinetTint: ['#2c2730', '#1a171f', '#100e14'],
  },
  hand_locomotive: {
    chCode: 'CH 07',
    label: 'BOILER WORKS',
    rollIntervalSec: 22.0,
    rollPhaseOffsetSec: 8.5,
    accentLed: '#fbbf24',
    cabinetTint: ['#3a3128', '#241e18', '#15110e'],
  },
  hand_detour: {
    chCode: 'CH 07',
    label: 'GEAR RELAY',
    rollIntervalSec: 24.5,
    rollPhaseOffsetSec: 12.0,
    accentLed: '#fbbf24',
    cabinetTint: ['#312e2b', '#1e1c1b', '#121110'],
  },
  brain_observatory: {
    chCode: 'CH 09',
    label: '1902 LUNAR',
    rollIntervalSec: 20.5,
    rollPhaseOffsetSec: 6.0,
    accentLed: '#38bdf8',
    cabinetTint: ['#273140', '#18202c', '#0e131b'],
  },
  brain_detour: {
    chCode: 'CH 09',
    label: 'LUNAR OPTIC',
    rollIntervalSec: 24.0,
    rollPhaseOffsetSec: 11.5,
    accentLed: '#38bdf8',
    cabinetTint: ['#232d3b', '#151c27', '#0c1018'],
  },
};

/** Authentic 75% SMPTE NTSC Color Bars (top 67%) */
const SMPTE_TOP_BARS = [
  '#B4B4B4', // 75% White / Gray
  '#B4B410', // Yellow
  '#10B4B4', // Cyan
  '#10B410', // Green
  '#B410B4', // Magenta
  '#B41010', // Red
  '#1010B4', // Blue
] as const;

/** Authentic SMPTE Reverse Castellation Strip (middle 8%) */
const SMPTE_CASTELLATION = [
  '#1010B4',
  '#101010',
  '#B410B4',
  '#101010',
  '#10B4B4',
  '#101010',
  '#B4B4B4',
] as const;

const VHOLD_ROLL_DURATION = 3.4; // Smooth < 0.6 Hz upward roll (WCAG 2.3.1 safe, zero strobe)

/**
 * Computes active V-Hold SMPTE roll progress in [0, 1], or -1 when broadcast is locked.
 * Ensures smooth upward roll strictly below 0.6 Hz with staggered 18-25s automatic intervals.
 */
function getVHoldRollProgress(
  t: number,
  meta: ChannelMeta,
  calmLights: boolean,
  manualVHoldStartSec?: number | null
): number {
  if (manualVHoldStartSec != null && manualVHoldStartSec >= 0) {
    const elapsed = t - manualVHoldStartSec;
    if (elapsed >= 0 && elapsed < VHOLD_ROLL_DURATION) {
      return elapsed / VHOLD_ROLL_DURATION;
    }
  }
  if (calmLights) return -1;
  const cyclePos = (t + meta.rollPhaseOffsetSec) % meta.rollIntervalSec;
  if (cyclePos >= 0 && cyclePos < VHOLD_ROLL_DURATION) {
    return cyclePos / VHOLD_ROLL_DURATION;
  }
  return -1;
}

/**
 * Draws authentic 75% SMPTE NTSC Color Bars + reverse castellation + -I / White / +Q / Black PLUGE band
 * plus the dark horizontal V-blanking sync bar, drifting smoothly upward.
 */
function drawSmpteColorBars(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  offsetY: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const barW = sw / 7;
  const topH = sh * 0.66;
  const midH = sh * 0.085;
  const plugeH = sh - topH - midH;

  // Draw two stacked tiles so upward scroll wraps seamlessly
  for (let tile = -1; tile <= 1; tile++) {
    const baseY = sy + offsetY + tile * sh;
    if (baseY > sy + sh + 8 || baseY + sh < sy - 8) continue;

    // 1. Top 75% NTSC Color Bars
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = SMPTE_TOP_BARS[i];
      ctx.fillRect(sx + i * barW, baseY, Math.ceil(barW) + 0.5, topH);
    }

    // 2. Middle reverse-castellation strip
    const midY = baseY + topH;
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = SMPTE_CASTELLATION[i];
      ctx.fillRect(sx + i * barW, midY, Math.ceil(barW) + 0.5, midH);
    }

    // 3. Lower -I / 100% White / +Q / Black + PLUGE calibration band
    const botY = midY + midH;
    const segW = (sw * 5) / 7 / 4; // 4 equal chroma/luminance blocks under first 5 bars
    ctx.fillStyle = '#00214C'; // -I
    ctx.fillRect(sx, botY, segW + 0.5, plugeH);
    ctx.fillStyle = '#EBEBEB'; // 100% White
    ctx.fillRect(sx + segW, botY, segW + 0.5, plugeH);
    ctx.fillStyle = '#32006A'; // +Q
    ctx.fillRect(sx + segW * 2, botY, segW + 0.5, plugeH);
    ctx.fillStyle = '#101010'; // Black
    ctx.fillRect(sx + segW * 3, botY, segW + 0.5, plugeH);

    // PLUGE sub-bars under bars 6 and 7
    const plugeX = sx + (sw * 5) / 7;
    const remW = sw - (sw * 5) / 7;
    const subW = remW / 4;
    ctx.fillStyle = '#070707'; // -4 IRE
    ctx.fillRect(plugeX, botY, subW + 0.5, plugeH);
    ctx.fillStyle = '#101010'; // 0 IRE
    ctx.fillRect(plugeX + subW, botY, subW + 0.5, plugeH);
    ctx.fillStyle = '#1E1E1E'; // +4 IRE
    ctx.fillRect(plugeX + subW * 2, botY, subW + 0.5, plugeH);
    ctx.fillStyle = '#101010'; // Black
    ctx.fillRect(plugeX + subW * 3, botY, subW + 1, plugeH);

    // Dark horizontal vertical-blanking sync bar separating rolled frames
    ctx.fillStyle = '#08090c';
    ctx.fillRect(sx, baseY - 6, sw, 11);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(sx, baseY + 4, sw, 1);
  }

  ctx.restore();
}

/**
 * CHANNEL 1: Gymnasium Bleacher TV
 * Richly shaded vintage B&W riverboat deck & spinning wooden paddlewheel over moonlit water
 * with volumetric steam puffs, drifting clouds, and Room C105 Rubber Duck captain cameo.
 */
function drawGymRiverboatScene(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  t: number,
  calm: boolean
) {
  const animT = calm ? 4.2 : t;

  // 1. Moonlit silver-halide night sky gradient
  const skyGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh * 0.68);
  skyGrad.addColorStop(0, '#13161d');
  skyGrad.addColorStop(0.5, '#3a414d');
  skyGrad.addColorStop(1, '#8c94a0');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(sx, sy, sw, sh * 0.68);

  // Full luminous moon with volumetric atmospheric halo
  const moonX = sx + sw * 0.21;
  const moonY = sy + sh * 0.24;
  const moonHalo = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, sw * 0.26);
  moonHalo.addColorStop(0, 'rgba(248, 250, 252, 0.96)');
  moonHalo.addColorStop(0.28, 'rgba(226, 232, 240, 0.36)');
  moonHalo.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = moonHalo;
  ctx.fillRect(sx, sy, sw, sh * 0.66);

  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(moonX, moonY, Math.min(sw, sh) * 0.115, 0, Math.PI * 2);
  ctx.fill();
  // Subtle lunar mare shading
  ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
  ctx.beginPath();
  ctx.arc(moonX - 3, moonY - 2, 4.5, 0, Math.PI * 2);
  ctx.arc(moonX + 4, moonY + 3, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Drifting shaded vintage cumulus clouds
  const cloudDrift = calm ? 0 : (animT * 5.5) % (sw + 60);
  const clouds = [
    { x: sx + ((sw * 0.55 - cloudDrift + sw + 60) % (sw + 60)) - 30, y: sy + sh * 0.2, r: 12 },
    { x: sx + ((sw * 0.12 - cloudDrift * 0.6 + sw + 60) % (sw + 60)) - 26, y: sy + sh * 0.32, r: 10 },
  ];
  clouds.forEach((c) => {
    const cg = ctx.createLinearGradient(c.x, c.y - c.r, c.x, c.y + c.r);
    cg.addColorStop(0, 'rgba(241, 245, 249, 0.68)');
    cg.addColorStop(1, 'rgba(71, 85, 105, 0.38)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.arc(c.x + c.r * 0.9, c.y + 2, c.r * 0.82, 0, Math.PI * 2);
    ctx.arc(c.x - c.r * 0.85, c.y + 3, c.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  });

  // Distant moonlit riverbank treeline silhouette
  ctx.fillStyle = '#272c36';
  ctx.beginPath();
  ctx.moveTo(sx, sy + sh * 0.66);
  for (let i = 0; i <= 10; i++) {
    const rx = sx + (i / 10) * sw;
    const ry = sy + sh * 0.62 - Math.sin(i * 1.35) * 4.5 - (i % 2 === 0 ? 3 : 0);
    ctx.lineTo(rx, ry);
  }
  ctx.lineTo(sx + sw, sy + sh * 0.66);
  ctx.closePath();
  ctx.fill();

  // 2. Moonlit river surface with shimmering horizontal ripples
  const waterY = sy + sh * 0.65;
  const waterH = sh - (waterY - sy);
  const waterGrad = ctx.createLinearGradient(sx, waterY, sx, sy + sh);
  waterGrad.addColorStop(0, '#333b48');
  waterGrad.addColorStop(0.45, '#1e242d');
  waterGrad.addColorStop(1, '#0b0e14');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(sx, waterY, sw, waterH);

  // Shimmering moon reflection path on water
  for (let row = 0; row < 6; row++) {
    const ry = waterY + 4 + row * (waterH / 6.2);
    const sway = Math.sin(animT * 1.4 + row * 1.1) * 4;
    const rw = 22 - row * 1.6;
    ctx.fillStyle = `rgba(241, 245, 249, ${(0.42 - row * 0.05).toFixed(2)})`;
    ctx.fillRect(moonX - rw * 0.5 + sway, ry, rw, 1.8);
  }

  // Gentle riverboat bob (< 0.45 Hz)
  const bob = calm ? 0 : Math.sin(animT * Math.PI * 2 * 0.36) * 1.8;
  const boatX = sx + sw * 0.27;
  const boatY = waterY + 3 + bob;
  const boatW = sw * 0.62;

  // Volumetric layered steam puffs drifting from twin smokestacks
  const stack1X = boatX + boatW * 0.56;
  const stack2X = boatX + boatW * 0.68;
  const stackTopY = boatY - sh * 0.45;
  for (let p = 0; p < 7; p++) {
    const phase = ((animT * 0.28 + p / 7) % 1);
    const originX = p % 2 === 0 ? stack1X : stack2X;
    const px = originX - phase * sw * 0.28 - Math.sin(phase * 4) * 3;
    const py = stackTopY - phase * sh * 0.24;
    const pr = 3.5 + phase * 9.5;
    const pa = (1 - phase) * 0.55;
    const puffGrad = ctx.createRadialGradient(px - pr * 0.25, py - pr * 0.25, 1, px, py, pr);
    puffGrad.addColorStop(0, `rgba(248, 250, 252, ${pa.toFixed(2)})`);
    puffGrad.addColorStop(0.65, `rgba(186, 194, 206, ${(pa * 0.65).toFixed(2)})`);
    puffGrad.addColorStop(1, 'rgba(100, 110, 125, 0)');
    ctx.fillStyle = puffGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twin tall fluted iron smokestacks with decorative crown rims
  [stack1X, stack2X].forEach((stx) => {
    const sg = ctx.createLinearGradient(stx - 4, 0, stx + 4, 0);
    sg.addColorStop(0, '#0f1116');
    sg.addColorStop(0.45, '#525866');
    sg.addColorStop(1, '#181b22');
    ctx.fillStyle = sg;
    ctx.fillRect(stx - 3.5, stackTopY, 7, sh * 0.24);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(stx - 5, stackTopY, 10, 2.2);
  });

  // Upper pilothouse cabin with glowing warm silver windows
  const cabinX = boatX + boatW * 0.24;
  const cabinW = boatW * 0.56;
  const cabinH = sh * 0.16;
  const cabinY = boatY - sh * 0.25;
  const cabinGrad = ctx.createLinearGradient(cabinX, cabinY, cabinX, cabinY + cabinH);
  cabinGrad.addColorStop(0, '#d4d8e0');
  cabinGrad.addColorStop(1, '#646d7a');
  ctx.fillStyle = cabinGrad;
  ctx.fillRect(cabinX, cabinY, cabinW, cabinH);
  ctx.strokeStyle = '#181c24';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cabinX, cabinY, cabinW, cabinH);

  // Pilot wheelhouse & Room C105 Rubber Duck Captain Cameo!
  const helmX = cabinX + cabinW * 0.2;
  const helmY = cabinY - sh * 0.125;
  const helmW = cabinW * 0.42;
  const helmH = sh * 0.125;
  ctx.fillStyle = '#aeb6c4';
  ctx.fillRect(helmX, helmY, helmW, helmH);
  ctx.fillStyle = '#1e242d';
  ctx.fillRect(helmX + 2.5, helmY + 2.5, helmW - 5, helmH - 4.5);
  // Roof overhang
  ctx.fillStyle = '#272d38';
  ctx.fillRect(helmX - 2.5, helmY - 2, helmW + 5, 3);

  // Room C105 Rubber Duck Captain silhouette inside illuminated wheelhouse window
  const duckX = helmX + helmW * 0.48;
  const duckY = helmY + helmH * 0.68;
  const duckGlow = ctx.createRadialGradient(duckX, duckY, 1, duckX, duckY, 11);
  duckGlow.addColorStop(0, 'rgba(255, 251, 235, 0.85)');
  duckGlow.addColorStop(1, 'rgba(203, 213, 225, 0)');
  ctx.fillStyle = duckGlow;
  ctx.fillRect(helmX + 2.5, helmY + 2.5, helmW - 5, helmH - 4.5);

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(duckX - 0.5, duckY + 2, 5.2, 3.2, 0, 0, Math.PI * 2); // Duck body
  ctx.arc(duckX + 2, duckY - 2.2, 3.1, 0, Math.PI * 2); // Duck head
  ctx.fill();
  // Tiny bill facing right
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(duckX + 4.8, duckY - 2.4);
  ctx.lineTo(duckX + 8, duckY - 1.4);
  ctx.lineTo(duckX + 4.6, duckY - 0.6);
  ctx.closePath();
  ctx.fill();
  // Captain's visor cap perched on duck head
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(duckX - 1.5, duckY - 6.2, 6.2, 2.2);
  ctx.fillRect(duckX + 2.5, duckY - 4.4, 3.8, 1);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(duckX + 3, duckY - 2.6, 0.8, 0, Math.PI * 2);
  ctx.fill();

  // Illuminated cabin portholes along deckhouse
  for (let wIdx = 0; wIdx < 4; wIdx++) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cabinX + 6 + wIdx * ((cabinW - 14) / 4), cabinY + 4, 6, 7);
  }

  // Shaded main hull & curved prow
  const hullGrad = ctx.createLinearGradient(boatX, boatY - 12, boatX, boatY + 9);
  hullGrad.addColorStop(0, '#e2e8f0');
  hullGrad.addColorStop(0.45, '#64748b');
  hullGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(boatX + 4, boatY - 9);
  ctx.lineTo(boatX + boatW, boatY - 9);
  ctx.quadraticCurveTo(boatX + boatW + 10, boatY - 9, boatX + boatW + 4, boatY + 6);
  ctx.lineTo(boatX + 10, boatY + 6);
  ctx.closePath();
  ctx.fill();

  // Deck railing posts
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boatX + 12, boatY - 14);
  ctx.lineTo(boatX + boatW - 2, boatY - 14);
  ctx.stroke();

  // 3. Spinning Shaded Wooden Stern Paddlewheel with water churn spray
  const wheelX = boatX + 6;
  const wheelY = boatY - 2;
  const wheelR = Math.min(sw, sh) * 0.165;
  const wheelAngle = calm ? 0.35 : -animT * 1.45;

  ctx.save();
  ctx.translate(wheelX, wheelY);
  ctx.rotate(wheelAngle);
  // Outer and inner wooden wheel rims
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // 8 wooden paddle spokes & broad timber blades
  for (let s = 0; s < 8; s++) {
    const a = (s * Math.PI) / 4;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
    ctx.stroke();
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(wheelR - 4.5, -2.2, 6, 4.4);
    ctx.restore();
  }
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Foaming white wake spray behind spinning paddlewheel
  for (let sp = 0; sp < 5; sp++) {
    const spPhase = (animT * 1.8 + sp * 0.21) % 1;
    const spX = wheelX - wheelR * 0.5 - spPhase * 18;
    const spY = boatY + 4 - Math.sin(spPhase * Math.PI) * 5;
    ctx.fillStyle = `rgba(241, 245, 249, ${(0.58 * (1 - spPhase)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(spX, spY, 1.8 + spPhase * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * CHANNEL 2: Heart Chamber I & Detour TV
 * Moody chiaroscuro vintage parlor lantern illuminating an anatomical pulsing heart-wave
 * oscilloscope and richly shaded draped velvet theater curtains.
 */
function drawHeartParlorScene(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  t: number,
  calm: boolean,
  isDetour: boolean
) {
  const animT = calm ? 1.2 : t;
  // Smooth < 0.6 Hz cardiac lantern glow breathing
  const pulse = calm ? 0.55 : 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(animT * Math.PI * 2 * 0.52));

  // Deep chiaroscuro parlor backdrop
  const bg = ctx.createRadialGradient(
    sx + sw * 0.32,
    sy + sh * 0.46,
    4,
    sx + sw * 0.48,
    sy + sh * 0.5,
    sw * 0.85
  );
  bg.addColorStop(0, isDetour ? '#3b1d28' : '#4a1d28');
  bg.addColorStop(0.5, '#190f15');
  bg.addColorStop(1, '#07060a');
  ctx.fillStyle = bg;
  ctx.fillRect(sx, sy, sw, sh);

  // Warm tungsten chiaroscuro light pool from the parlor lantern
  const lanternX = sx + sw * 0.25;
  const lanternY = sy + sh * 0.47;
  const lanternHalo = ctx.createRadialGradient(
    lanternX,
    lanternY,
    2,
    lanternX,
    lanternY,
    sw * (0.48 + pulse * 0.08)
  );
  lanternHalo.addColorStop(0, `rgba(254, 243, 199, ${(0.56 + pulse * 0.16).toFixed(2)})`);
  lanternHalo.addColorStop(0.32, `rgba(245, 158, 11, ${(0.28 + pulse * 0.1).toFixed(2)})`);
  lanternHalo.addColorStop(0.7, `rgba(190, 18, 60, ${(0.12 + pulse * 0.06).toFixed(2)})`);
  lanternHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lanternHalo;
  ctx.fillRect(sx, sy, sw, sh);

  // Draped crimson velvet parlor curtains framing left & right edges
  const drawCurtain = (side: 'left' | 'right') => {
    const foldCount = 3;
    for (let f = 0; f < foldCount; f++) {
      const fx = side === 'left' ? sx + f * 7.5 : sx + sw - 8 - f * 7.5;
      const cg = ctx.createLinearGradient(fx, sy, fx + 9, sy);
      cg.addColorStop(0, '#1f070e');
      cg.addColorStop(0.45, side === 'left' ? '#7f1d32' : '#681628');
      cg.addColorStop(1, '#18050b');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(fx, sy);
      ctx.lineTo(fx + 9.5, sy);
      ctx.quadraticCurveTo(
        fx + (side === 'left' ? 5 : 4.5),
        sy + sh * 0.56,
        fx + (side === 'left' ? 1.5 : 8),
        sy + sh
      );
      ctx.lineTo(fx, sy + sh);
      ctx.closePath();
      ctx.fill();
    }
    // Gold braided tie-back cord & tassel
    const tx = side === 'left' ? sx + 15 : sx + sw - 15;
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side === 'left' ? sx : sx + sw, sy + sh * 0.64);
    ctx.quadraticCurveTo(tx, sy + sh * 0.69, side === 'left' ? sx + 19 : sx + sw - 19, sy + sh * 0.6);
    ctx.stroke();
  };
  drawCurtain('left');
  drawCurtain('right');

  // Brass parlor table surface
  const tableY = sy + sh * 0.77;
  const tableGrad = ctx.createLinearGradient(sx, tableY, sx, sy + sh);
  tableGrad.addColorStop(0, '#2e1d16');
  tableGrad.addColorStop(1, '#0c0807');
  ctx.fillStyle = tableGrad;
  ctx.fillRect(sx, tableY, sw, sy + sh - tableY);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
  ctx.fillRect(sx + 16, tableY, sw - 32, 1.2);

  // Vintage Brass Parlor Lantern (left-center)
  ctx.save();
  // Lantern hanging bail & cap
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY - 16, 7.5, Math.PI, Math.PI * 2);
  ctx.stroke();

  const brassGrad = ctx.createLinearGradient(lanternX - 10, 0, lanternX + 10, 0);
  brassGrad.addColorStop(0, '#78350f');
  brassGrad.addColorStop(0.45, '#fde68a');
  brassGrad.addColorStop(1, '#451a03');
  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.moveTo(lanternX - 10, lanternY - 11);
  ctx.lineTo(lanternX + 10, lanternY - 11);
  ctx.lineTo(lanternX + 6, lanternY - 17);
  ctx.lineTo(lanternX - 6, lanternY - 17);
  ctx.closePath();
  ctx.fill();

  // Glass globe & glowing teardrop wick flame
  const globeGrad = ctx.createRadialGradient(lanternX, lanternY, 1.5, lanternX, lanternY, 11);
  globeGrad.addColorStop(0, '#fffbeb');
  globeGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.78)');
  globeGrad.addColorStop(1, 'rgba(180, 83, 9, 0.28)');
  ctx.fillStyle = globeGrad;
  ctx.beginPath();
  ctx.ellipse(lanternX, lanternY + 1, 9.5, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Softly breathing candle wick flame
  const flameH = 6.5 + (calm ? 0 : Math.sin(animT * 3.1) * 1.1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(lanternX, lanternY + 5);
  ctx.quadraticCurveTo(lanternX - 3.5, lanternY + 1, lanternX, lanternY + 5 - flameH);
  ctx.quadraticCurveTo(lanternX + 3.5, lanternY + 1, lanternX, lanternY + 5);
  ctx.fill();

  // Brass reservoir pedestal base
  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.roundRect(lanternX - 11, lanternY + 13, 22, 10, 3);
  ctx.fill();
  ctx.fillRect(lanternX - 13, lanternY + 22, 26, 3.5);
  ctx.restore();

  // Anatomical Pulsing Heart-Wave Oscilloscope Console (right-center)
  const oscX = sx + sw * 0.44;
  const oscY = sy + sh * 0.2;
  const oscW = sw * 0.42;
  const oscH = sh * 0.55;

  // Shaded mahogany-and-brass oscilloscope hood
  ctx.fillStyle = '#18141c';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(oscX, oscY, oscW, oscH, 5);
  ctx.fill();
  ctx.stroke();

  // Dark phosphor glass tube inside oscilloscope
  const tubeX = oscX + 4;
  const tubeY = oscY + 4;
  const tubeW = oscW - 8;
  const tubeH = oscH - 8;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tubeX, tubeY, tubeW, tubeH, 3);
  ctx.clip();

  const tubeBg = ctx.createRadialGradient(
    tubeX + tubeW * 0.5,
    tubeY + tubeH * 0.5,
    4,
    tubeX + tubeW * 0.5,
    tubeY + tubeH * 0.5,
    tubeW * 0.72
  );
  tubeBg.addColorStop(0, '#2a0f18');
  tubeBg.addColorStop(1, '#09050a');
  ctx.fillStyle = tubeBg;
  ctx.fillRect(tubeX, tubeY, tubeW, tubeH);

  // Fine calibration graticule
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.16)';
  ctx.lineWidth = 0.7;
  for (let gx = tubeX + 8; gx < tubeX + tubeW; gx += 10) {
    ctx.beginPath();
    ctx.moveTo(gx, tubeY);
    ctx.lineTo(gx, tubeY + tubeH);
    ctx.stroke();
  }
  for (let gy = tubeY + 8; gy < tubeY + tubeH; gy += 10) {
    ctx.beginPath();
    ctx.moveTo(tubeX, gy);
    ctx.lineTo(tubeX + tubeW, gy);
    ctx.stroke();
  }

  // Shaded anatomical heart silhouette pulsing behind the ECG wave
  const hCx = tubeX + tubeW * 0.5;
  const hCy = tubeY + tubeH * 0.48;
  const hScale = 1 + pulse * 0.08;
  ctx.save();
  ctx.translate(hCx, hCy);
  ctx.scale(hScale, hScale);
  const hGrad = ctx.createRadialGradient(-3, -4, 1, 0, 0, 18);
  hGrad.addColorStop(0, `rgba(251, 113, 133, ${(0.55 + pulse * 0.25).toFixed(2)})`);
  hGrad.addColorStop(0.65, `rgba(190, 18, 60, ${(0.35 + pulse * 0.15).toFixed(2)})`);
  hGrad.addColorStop(1, 'rgba(76, 5, 25, 0.15)');
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-17, 4, -18, -12, -7, -13);
  ctx.bezierCurveTo(-2, -13, 0, -8, 0, -7);
  ctx.bezierCurveTo(0, -8, 2, -13, 7, -13);
  ctx.bezierCurveTo(18, -12, 17, 4, 0, 14);
  ctx.closePath();
  ctx.fill();
  // Aortic arch subtle highlight
  ctx.strokeStyle = 'rgba(254, 205, 211, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Live sweeping P-QRS-T cardiac waveform across the glass
  const midY = tubeY + tubeH * 0.56;
  const phaseShift = calm ? 0.35 : (animT * 0.48) % 1;
  ctx.strokeStyle = '#fda4af';
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 5;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (let px = 0; px <= tubeW; px += 1.5) {
    const u = ((px / tubeW) + phaseShift) % 1;
    let dy = 0;
    if (u > 0.18 && u < 0.26) dy = -Math.sin(((u - 0.18) / 0.08) * Math.PI) * 3.5; // P wave
    else if (u >= 0.32 && u < 0.35) dy = ((u - 0.32) / 0.03) * 4; // Q
    else if (u >= 0.35 && u < 0.39) dy = 4 - ((u - 0.35) / 0.04) * 22; // R spike
    else if (u >= 0.39 && u < 0.43) dy = -18 + ((u - 0.39) / 0.04) * 24; // S trough
    else if (u >= 0.43 && u < 0.46) dy = 6 - ((u - 0.43) / 0.03) * 6;
    else if (u >= 0.55 && u < 0.68) dy = -Math.sin(((u - 0.55) / 0.13) * Math.PI) * 5.2; // T wave
    const xPos = tubeX + px;
    const yPos = midY + dy;
    if (px === 0) ctx.moveTo(xPos, yPos);
    else ctx.lineTo(xPos, yPos);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.restore();
}

/**
 * CHANNEL 3: Hand Chamber I & Detour TV
 * High-detail shaded locomotive drive-wheel, brass pressure pistons, and interlocking
 * clocktower gears with volumetric rising steam depth.
 */
function drawHandLocomotiveScene(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  t: number,
  calm: boolean,
  isDetour: boolean
) {
  const animT = calm ? 2.4 : t;
  const wheelAngle = calm ? 0.5 : animT * 1.65;

  // Moody workshop iron-and-amber depth backdrop
  const bg = ctx.createRadialGradient(
    sx + sw * 0.45,
    sy + sh * 0.45,
    8,
    sx + sw * 0.5,
    sy + sh * 0.5,
    sw * 0.85
  );
  bg.addColorStop(0, isDetour ? '#2e3540' : '#423325');
  bg.addColorStop(0.55, isDetour ? '#181c24' : '#1f1813');
  bg.addColorStop(1, '#09090c');
  ctx.fillStyle = bg;
  ctx.fillRect(sx, sy, sw, sh);

  // Volumetric background steam plumes rising behind the clocktower gears
  for (let i = 0; i < 6; i++) {
    const p = (animT * 0.22 + i / 6) % 1;
    const px = sx + sw * (0.14 + (i % 3) * 0.28) + Math.sin(p * 3.5 + i) * 6;
    const py = sy + sh * (0.95 - p * 0.9);
    const pr = 10 + p * 18;
    const steamGrad = ctx.createRadialGradient(px, py, 1, px, py, pr);
    steamGrad.addColorStop(0, `rgba(226, 232, 240, ${(0.22 * (1 - p)).toFixed(2)})`);
    steamGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = steamGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to draw a beveled, shaded interlocking brass/steel clocktower gear
  const drawGear = (
    gx: number,
    gy: number,
    outerR: number,
    teeth: number,
    angle: number,
    brass: boolean
  ) => {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(angle);

    // Gear teeth
    ctx.fillStyle = brass ? '#b45309' : '#475569';
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(outerR - 2.5, -2.4, 5.2, 4.8);
      ctx.restore();
    }

    // Main beveled disc
    const gGrad = ctx.createRadialGradient(-outerR * 0.3, -outerR * 0.3, 2, 0, 0, outerR);
    if (brass) {
      gGrad.addColorStop(0, '#fef08a');
      gGrad.addColorStop(0.55, '#d97706');
      gGrad.addColorStop(1, '#451a03');
    } else {
      gGrad.addColorStop(0, '#e2e8f0');
      gGrad.addColorStop(0.55, '#64748b');
      gGrad.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(0, 0, outerR - 1, 0, Math.PI * 2);
    ctx.fill();

    // Inner recessed cutaway + spokes
    ctx.fillStyle = '#0f1116';
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.64, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = brass ? '#fbbf24' : '#cbd5e1';
    ctx.lineWidth = 2.6;
    for (let s = 0; s < 5; s++) {
      const sa = (s / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sa) * outerR * 0.68, Math.sin(sa) * outerR * 0.68);
      ctx.stroke();
    }

    // Center riveted hub
    ctx.fillStyle = brass ? '#fde68a' : '#f1f5f9';
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Interlocking clocktower gears in upper background
  drawGear(sx + sw * 0.22, sy + sh * 0.31, Math.min(sw, sh) * 0.22, 12, wheelAngle * 0.45, true);
  drawGear(sx + sw * 0.46, sy + sh * 0.24, Math.min(sw, sh) * 0.15, 9, -wheelAngle * 0.6 + 0.3, false);

  // Heavy iron locomotive boiler frame & horizontal riveted running board
  const railY = sy + sh * 0.89;
  ctx.fillStyle = '#181b22';
  ctx.fillRect(sx, railY, sw, sh - (railY - sy));
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(sx, railY, sw, 2);

  // Shaded Brass Pressure Cylinder (left-lower)
  const cylX = sx + sw * 0.08;
  const cylY = sy + sh * 0.56;
  const cylW = sw * 0.26;
  const cylH = sh * 0.24;
  const cylGrad = ctx.createLinearGradient(cylX, cylY, cylX, cylY + cylH);
  cylGrad.addColorStop(0, '#fde68a');
  cylGrad.addColorStop(0.32, '#d97706');
  cylGrad.addColorStop(0.75, '#78350f');
  cylGrad.addColorStop(1, '#291408');
  ctx.fillStyle = cylGrad;
  ctx.beginPath();
  ctx.roundRect(cylX, cylY, cylW, cylH, 4);
  ctx.fill();
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Brass cylinder end bands
  ctx.fillStyle = '#451a03';
  ctx.fillRect(cylX + 4, cylY, 3, cylH);
  ctx.fillRect(cylX + cylW - 7, cylY, 3, cylH);

  // Twin Heavy Spoked Locomotive Drive-Wheels (right-lower)
  const driveR = Math.min(sw, sh) * 0.24;
  const w1X = sx + sw * 0.56;
  const w2X = sx + sw * 0.84;
  const wY = railY - driveR;

  [w1X, w2X].forEach((wx) => {
    ctx.save();
    ctx.translate(wx, wY);
    ctx.rotate(wheelAngle);

    // Steel tire rim
    const rimGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, driveR);
    rimGrad.addColorStop(0, '#f8fafc');
    rimGrad.addColorStop(0.75, '#64748b');
    rimGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, driveR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#14171f';
    ctx.beginPath();
    ctx.arc(0, 0, driveR * 0.82, 0, Math.PI * 2);
    ctx.fill();

    // Crescent iron counterweight balance block
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, driveR * 0.82, Math.PI * 0.2, Math.PI * 0.8);
    ctx.arc(0, 0, driveR * 0.44, Math.PI * 0.8, Math.PI * 0.2, true);
    ctx.closePath();
    ctx.fill();

    // 10 crisp steel spokes
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    for (let sp = 0; sp < 10; sp++) {
      const a = (sp / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * driveR * 0.83, Math.sin(a) * driveR * 0.83);
      ctx.stroke();
    }

    // Center axle journal
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, driveR * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Reciprocating Steel & Brass Connecting Rods linked to Piston
  const crankX = Math.cos(wheelAngle) * driveR * 0.52;
  const crankY = Math.sin(wheelAngle) * driveR * 0.52;
  const pistonX = cylX + cylW + 7 + crankX * 0.55;
  const pistonY = cylY + cylH * 0.5;

  // Piston plunger rod sliding out of brass pressure cylinder
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(cylX + cylW - 2, pistonY);
  ctx.lineTo(pistonX, pistonY);
  ctx.stroke();

  // Main diagonal drive rod from crosshead to Drive-Wheel 1
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pistonX, pistonY);
  ctx.lineTo(w1X + crankX, wY + crankY);
  ctx.stroke();

  // Coupling side-rod linking Drive-Wheel 1 & Drive-Wheel 2
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(w1X + crankX, wY + crankY);
  ctx.lineTo(w2X + crankX, wY + crankY);
  ctx.stroke();

  // Polished brass crankpin bearings
  [
    [pistonX, pistonY],
    [w1X + crankX, wY + crankY],
    [w2X + crankX, wY + crankY],
  ].forEach(([bx, by]) => {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Foreground steam vent burst near piston valve
  const ventP = (animT * 0.55) % 1;
  const ventX = cylX + cylW + ventP * 14;
  const ventY = cylY + cylH - 2 + ventP * 8;
  const vGrad = ctx.createRadialGradient(ventX, ventY, 1, ventX, ventY, 6 + ventP * 8);
  vGrad.addColorStop(0, `rgba(248, 250, 252, ${(0.52 * (1 - ventP)).toFixed(2)})`);
  vGrad.addColorStop(1, 'rgba(248, 250, 252, 0)');
  ctx.fillStyle = vGrad;
  ctx.beginPath();
  ctx.arc(ventX, ventY, 6 + ventP * 8, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * CHANNEL 4: Brain Chamber I & Detour TV
 * Detailed 1902 cratered Moon portrait with shaded lunar mountains, brass observatory
 * telescope silhouette, and drifting starfields.
 */
function drawBrainObservatoryScene(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  t: number,
  calm: boolean,
  isDetour: boolean
) {
  const animT = calm ? 3.0 : t;

  // Deep midnight-indigo celestial vault
  const sky = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  sky.addColorStop(0, '#040712');
  sky.addColorStop(0.65, isDetour ? '#0c1629' : '#0f1c34');
  sky.addColorStop(1, '#1a2840');
  ctx.fillStyle = sky;
  ctx.fillRect(sx, sy, sw, sh);

  // Layered drifting deep-space starfield (slow parallax, zero strobe)
  for (let i = 0; i < 34; i++) {
    const speed = 1.2 + (i % 3) * 0.9;
    const starX = sx + (((i * 37.3 + (calm ? 0 : animT * speed)) % sw) + sw) % sw;
    const starY = sy + ((i * 23.7) % (sh * 0.82));
    const twinkle = calm ? 0.72 : 0.45 + 0.4 * Math.sin(animT * 1.1 + i * 2.3);
    const size = i % 5 === 0 ? 1.8 : 1.1;
    ctx.fillStyle = `rgba(224, 242, 254, ${twinkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(starX, starY, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft celestial meridian arcs (observatory star-chart overlay)
  ctx.strokeStyle = isDetour ? 'rgba(125, 211, 252, 0.24)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(sx + sw * 0.64, sy + sh * 0.42, Math.min(sw, sh) * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  // 1902 Detailed Cratered Moon Portrait (spherical relief + shaded lunar mountains)
  const moonX = sx + sw * 0.66;
  const moonY = sy + sh * 0.41;
  const moonR = Math.min(sw, sh) * 0.31;

  // Lunar atmospheric silver-cyan corona
  const corona = ctx.createRadialGradient(moonX, moonY, moonR * 0.8, moonX, moonY, moonR * 1.65);
  corona.addColorStop(0, 'rgba(224, 242, 254, 0.36)');
  corona.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 1.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.clip();

  // Base illuminated lunar sphere gradient (1902 silver-engraving lighting from upper-left)
  const moonGrad = ctx.createRadialGradient(
    moonX - moonR * 0.36,
    moonY - moonR * 0.32,
    moonR * 0.1,
    moonX + moonR * 0.12,
    moonY + moonR * 0.1,
    moonR * 1.18
  );
  moonGrad.addColorStop(0, '#f8fafc');
  moonGrad.addColorStop(0.52, '#cbd5e1');
  moonGrad.addColorStop(0.82, '#64748b');
  moonGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = moonGrad;
  ctx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);

  // Dark lunar maria (seas) for authentic telescopic contrast
  ctx.fillStyle = 'rgba(51, 65, 85, 0.36)';
  ctx.beginPath();
  ctx.ellipse(moonX - moonR * 0.24, moonY - moonR * 0.18, moonR * 0.32, moonR * 0.22, -0.3, 0, Math.PI * 2);
  ctx.ellipse(moonX + moonR * 0.22, moonY + moonR * 0.16, moonR * 0.28, moonR * 0.2, 0.4, 0, Math.PI * 2);
  ctx.ellipse(moonX + moonR * 0.08, moonY - moonR * 0.36, moonR * 0.22, moonR * 0.14, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Shaded sculptural lunar craters (dark floor shadow + sunlit crescent rim)
  const craters = [
    { dx: -0.32, dy: 0.22, r: 0.17 },
    { dx: 0.24, dy: -0.14, r: 0.14 },
    { dx: -0.06, dy: 0.04, r: 0.11 },
    { dx: 0.06, dy: 0.44, r: 0.12 },
    { dx: -0.44, dy: -0.26, r: 0.1 },
    { dx: 0.42, dy: 0.26, r: 0.09 },
  ];
  craters.forEach((cr) => {
    const cx = moonX + cr.dx * moonR;
    const cy = moonY + cr.dy * moonR;
    const rad = cr.r * moonR;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.48)';
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    // Sunlit inner rim highlight
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -0.3, Math.PI * 0.85);
    ctx.stroke();
  });

  // Shaded lunar mountain ridge arcs near terminator
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(moonX - moonR * 0.15, moonY - moonR * 0.42);
  ctx.quadraticCurveTo(moonX + moonR * 0.08, moonY - moonR * 0.12, moonX - moonR * 0.08, moonY + moonR * 0.24);
  ctx.stroke();
  ctx.restore();

  // Crisp subtle limb outline on Moon
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.stroke();

  // Detour optical brass eyepiece reticle crosshair around the Moon
  if (isDetour) {
    const reticleRot = calm ? 0.2 : animT * 0.22;
    ctx.save();
    ctx.translate(moonX, moonY);
    ctx.rotate(reticleRot);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, moonR + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (moonR + 2), Math.sin(a) * (moonR + 2));
      ctx.lineTo(Math.cos(a) * (moonR + 10), Math.sin(a) * (moonR + 10));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dark Observatory Hill Ridge & Brass Refractor Telescope Silhouette (lower-left)
  const hillY = sy + sh;
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.moveTo(sx, hillY);
  ctx.lineTo(sx, sy + sh * 0.72);
  ctx.quadraticCurveTo(sx + sw * 0.26, sy + sh * 0.62, sx + sw * 0.56, hillY);
  ctx.closePath();
  ctx.fill();

  // Observatory Dome Silhouette on far-left crest
  const domeX = sx + sw * 0.14;
  const domeY = sy + sh * 0.72;
  ctx.fillStyle = '#111827';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(domeX, domeY, 15, Math.PI, Math.PI * 2);
  ctx.lineTo(domeX + 15, domeY + 14);
  ctx.lineTo(domeX - 15, domeY + 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shaded Brass Equatorial Telescope pointing up toward the 1902 Moon
  const telBaseX = sx + sw * 0.26;
  const telBaseY = sy + sh * 0.74;
  // Tripod legs
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(telBaseX, telBaseY);
  ctx.lineTo(telBaseX - 9, sy + sh);
  ctx.moveTo(telBaseX, telBaseY);
  ctx.lineTo(telBaseX + 9, sy + sh);
  ctx.moveTo(telBaseX, telBaseY);
  ctx.lineTo(telBaseX, sy + sh);
  ctx.stroke();

  // Sweeping brass optical tube aimed gently at the Moon
  const aimAngle = -0.58 + (calm ? 0 : Math.sin(animT * Math.PI * 2 * 0.14) * 0.045);
  ctx.save();
  ctx.translate(telBaseX, telBaseY - 2);
  ctx.rotate(aimAngle);
  const tubeGrad = ctx.createLinearGradient(0, -4.5, 0, 4.5);
  tubeGrad.addColorStop(0, '#fef08a');
  tubeGrad.addColorStop(0.45, '#b45309');
  tubeGrad.addColorStop(1, '#291408');
  ctx.fillStyle = tubeGrad;
  // Tapered brass optical tube
  ctx.beginPath();
  ctx.moveTo(-10, -2.6);
  ctx.lineTo(26, -4.5);
  ctx.lineTo(26, 4.5);
  ctx.lineTo(-10, 2.6);
  ctx.closePath();
  ctx.fill();
  // Objective lens brass hood & moonlight glint
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(24, -5.4, 4.5, 10.8);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(28, -4.2, 1.8, 8.4);
  ctx.restore();
}

/**
 * Shared Canvas 2D renderer for the complete physical retro CRT television set:
 * - Angled chrome dipole antennas ("rabbit ears")
 * - Brushed metallic / walnut cabinet with realistic depth & bezel
 * - Curved glass CRT viewport with rich multi-layer shaded broadcast art
 * - Nostalgic upward-rolling 75% SMPTE NTSC Color Bars & V-Hold sync roll with RGB phosphor fringing
 * - Twin fluted VHF/UHF rotary tuner knobs, louvered speaker grille, and amber power pilot lamp
 */
export function drawVintageCrtIntoContext(
  ctx: CanvasRenderingContext2D,
  opts: VintageCrtDrawOptions
): void {
  const { x, y, w, h, t, channel, calmLights, manualVHoldStartSec, hovered } = opts;
  const meta = CHANNEL_META[channel];

  ctx.save();

  // Reserve small top space for angled chrome dipole antennas
  const antH = Math.max(10, Math.min(18, h * 0.11));
  const cabX = x;
  const cabY = y + antH;
  const cabW = w;
  const cabH = h - antH;

  // 1. Angled Chrome Dipole Antennas ("Rabbit Ears") + Brass Pivot Base
  const pivotX = cabX + cabW * 0.44;
  const pivotY = cabY + 1;
  ctx.save();
  // Base hub
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(pivotX, pivotY, 13, 4.2, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Left & right angled chrome dipoles with metallic specular tips
  const leftTipX = pivotX - Math.min(34, cabW * 0.19);
  const leftTipY = y + 2;
  const rightTipX = pivotX + Math.min(38, cabW * 0.21);
  const rightTipY = y + 1;

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pivotX - 4, pivotY - 2);
  ctx.lineTo(leftTipX, leftTipY);
  ctx.moveTo(pivotX + 4, pivotY - 2);
  ctx.lineTo(rightTipX, rightTipY);
  ctx.stroke();

  // Chrome ball tips
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(leftTipX, leftTipY, 2.3, 0, Math.PI * 2);
  ctx.arc(rightTipX, rightTipY, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Physical Retro CRT Cabinet Shell (beveled brushed wood/gunmetal)
  const cabGrad = ctx.createLinearGradient(cabX, cabY, cabX, cabY + cabH);
  cabGrad.addColorStop(0, meta.cabinetTint[0]);
  cabGrad.addColorStop(0.5, meta.cabinetTint[1]);
  cabGrad.addColorStop(1, meta.cabinetTint[2]);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = cabGrad;
  ctx.beginPath();
  ctx.roundRect(cabX, cabY, cabW, cabH, 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Brushed metal outer trim bezel (highlights subtly on hover)
  ctx.strokeStyle = hovered ? '#fbbf24' : '#78716c';
  ctx.lineWidth = hovered ? 2.2 : 1.8;
  ctx.beginPath();
  ctx.roundRect(cabX + 0.5, cabY + 0.5, cabW - 1, cabH - 1, 10);
  ctx.stroke();

  // Subtle top bevel rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cabX + 10, cabY + 2);
  ctx.lineTo(cabX + cabW - 10, cabY + 2);
  ctx.stroke();

  // 3. Recessed Brushed-Metal Screen Bezel + Curved CRT Glass Viewport
  const ctrlStripW = Math.max(36, Math.round(cabW * 0.21));
  const pad = Math.max(7, Math.round(cabH * 0.068));
  const sx = cabX + pad + 2;
  const sy = cabY + pad + 2;
  const sw = cabW - ctrlStripW - pad * 2 - 2;
  const sh = cabH - pad * 2 - 4;

  // Recessed metallic housing frame around tube
  const bezelGrad = ctx.createLinearGradient(sx - 3, sy - 3, sx + sw + 3, sy + sh + 3);
  bezelGrad.addColorStop(0, '#0c0e14');
  bezelGrad.addColorStop(0.5, '#334155');
  bezelGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.roundRect(sx - 3.5, sy - 3.5, sw + 7, sh + 7, 12);
  ctx.fill();

  // Clip to curved CRT glass aperture
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 10);
  ctx.clip();

  // Check if analog V-Hold SMPTE Color Bar sync roll is active
  const rollP = getVHoldRollProgress(t, meta, calmLights, manualVHoldStartSec);

  // Subtle vertical drift of live broadcast right as V-Hold slips in/out
  let broadcastOffsetY = 0;
  let smpteAlpha = 0;
  let smpteOffsetY = 0;
  if (rollP >= 0) {
    // Smooth sine-bell envelope: fades in, drifts upward smoothly (< 0.6 Hz), locks back in
    const env = Math.sin(rollP * Math.PI);
    smpteAlpha = calmLights ? env * 0.92 : Math.min(0.94, env * 1.18);
    smpteOffsetY = calmLights ? 0 : -rollP * sh * 1.15;
    broadcastOffsetY = calmLights ? 0 : -Math.sin(rollP * Math.PI) * sh * 0.14;
  }

  // Render the room-specific richly shaded multi-layer broadcast picture
  ctx.save();
  if (broadcastOffsetY !== 0) {
    ctx.translate(0, broadcastOffsetY);
  }
  if (channel === 'gym_riverboat') {
    drawGymRiverboatScene(ctx, sx, sy, sw, sh, t, calmLights);
  } else if (channel === 'heart_parlor' || channel === 'heart_detour') {
    drawHeartParlorScene(ctx, sx, sy, sw, sh, t, calmLights, channel === 'heart_detour');
  } else if (channel === 'hand_locomotive' || channel === 'hand_detour') {
    drawHandLocomotiveScene(ctx, sx, sy, sw, sh, t, calmLights, channel === 'hand_detour');
  } else {
    drawBrainObservatoryScene(ctx, sx, sy, sw, sh, t, calmLights, channel === 'brain_detour');
  }
  ctx.restore();

  // Overlay upward-rolling 75% SMPTE NTSC Color Bars & V-Hold sync bar when rolling
  if (smpteAlpha > 0.01) {
    drawSmpteColorBars(ctx, sx, sy, sw, sh, smpteOffsetY, smpteAlpha);

    // Subtle RGB phosphor color-fringing shift at edges during analog sync roll (non-strobing)
    if (!calmLights) {
      const fringe = Math.sin(rollP * Math.PI) * 2.2;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = `rgba(255, 42, 42, ${(0.12 * smpteAlpha).toFixed(3)})`;
      ctx.fillRect(sx - fringe, sy, 6, sh);
      ctx.fillStyle = `rgba(42, 224, 255, ${(0.12 * smpteAlpha).toFixed(3)})`;
      ctx.fillRect(sx + sw - 6 + fringe, sy, 6, sh);
      ctx.restore();
    }
  }

  // Delicate horizontal CRT scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let ly = sy; ly < sy + sh; ly += 2.6) {
    ctx.fillRect(sx, ly, sw, 0.9);
  }

  // Deep curved CRT glass edge shadow vignette
  const vignette = ctx.createRadialGradient(
    sx + sw * 0.5,
    sy + sh * 0.48,
    Math.min(sw, sh) * 0.34,
    sx + sw * 0.5,
    sy + sh * 0.5,
    Math.max(sw, sh) * 0.72
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.16)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.68)');
  ctx.fillStyle = vignette;
  ctx.fillRect(sx, sy, sw, sh);

  // Curved glass specular reflection arc (upper-left convex highlight)
  const glareGrad = ctx.createLinearGradient(sx, sy, sx + sw * 0.48, sy + sh * 0.46);
  glareGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  glareGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.06)');
  glareGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glareGrad;
  ctx.beginPath();
  ctx.moveTo(sx + 6, sy + 2);
  ctx.lineTo(sx + sw * 0.62, sy + 2);
  ctx.quadraticCurveTo(sx + sw * 0.26, sy + sh * 0.26, sx + 2, sy + sh * 0.56);
  ctx.lineTo(sx + 2, sy + 6);
  ctx.closePath();
  ctx.fill();

  // Tiny V-HOLD badge while manually or automatically tuning
  if (smpteAlpha > 0.18) {
    ctx.fillStyle = 'rgba(8, 10, 16, 0.78)';
    ctx.beginPath();
    ctx.roundRect(sx + 6, sy + sh - 17, 68, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 7.5px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('V-HOLD SYNC', sx + 10, sy + sh - 8);
  }

  ctx.restore(); // end CRT glass clip

  // 4. Right-Side Brushed-Metal Control Strip: VHF/UHF Rotary Knobs, Speaker Grille & Pilot LED
  const stripX = sx + sw + 6;
  const stripW = cabX + cabW - stripX - 5;
  const knobCx = stripX + stripW * 0.5;

  // Brushed aluminum control face inset
  const plateGrad = ctx.createLinearGradient(stripX, cabY + pad, stripX + stripW, cabY + cabH - pad);
  plateGrad.addColorStop(0, '#2a303c');
  plateGrad.addColorStop(0.5, '#1b2029');
  plateGrad.addColorStop(1, '#12151c');
  ctx.fillStyle = plateGrad;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(stripX, cabY + pad, stripW, cabH - pad * 2, 5);
  ctx.fill();
  ctx.stroke();

  // Twin VHF & UHF fluted rotary knobs with silver indicator notches
  const knobR = Math.max(5.5, Math.min(8.5, stripW * 0.27));
  const knobY1 = cabY + pad + knobR + 9;
  const knobY2 = knobY1 + knobR * 2.7;
  const vholdNotch = rollP >= 0 ? rollP * Math.PI * 1.5 : 0;

  [
    { ky: knobY1, rot: -0.65 + vholdNotch, tag: 'VHF' },
    { ky: knobY2, rot: 0.55 - vholdNotch * 0.5, tag: 'UHF' },
  ].forEach(({ ky, rot }) => {
    // Outer knurled dial shadow
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(knobCx, ky + 1.2, knobR + 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Brushed silver collar
    const kGrad = ctx.createLinearGradient(knobCx - knobR, ky - knobR, knobCx + knobR, ky + knobR);
    kGrad.addColorStop(0, '#cbd5e1');
    kGrad.addColorStop(0.5, '#475569');
    kGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = kGrad;
    ctx.beginPath();
    ctx.arc(knobCx, ky, knobR, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark cap + white pointer ridge
    ctx.fillStyle = '#1e2430';
    ctx.beginPath();
    ctx.arc(knobCx, ky, knobR * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(knobCx, ky);
    ctx.lineTo(knobCx + Math.cos(rot) * knobR * 0.85, ky + Math.sin(rot) * knobR * 0.85);
    ctx.stroke();
  });

  // Channel badge text
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 7px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(meta.chCode, knobCx, knobY2 + knobR + 10);

  // Horizontal louvered speaker grille slots
  const grilleTop = knobY2 + knobR + 15;
  const grilleBottom = cabY + cabH - pad - 14;
  for (let gy = grilleTop; gy < grilleBottom; gy += 4.2) {
    ctx.fillStyle = '#07090d';
    ctx.fillRect(stripX + 4, gy, stripW - 8, 2);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.fillRect(stripX + 4, gy + 2, stripW - 8, 0.7);
  }

  // Warm power pilot jewel LED at bottom of control strip
  const ledY = cabY + cabH - pad - 6.5;
  ctx.fillStyle = meta.accentLed;
  ctx.shadowColor = meta.accentLed;
  ctx.shadowBlur = 5;
  ctx.beginPath();
  ctx.arc(knobCx, ledY, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

export interface VintageBroadcastTVProps {
  channel: BroadcastChannelId;
  calmLights: boolean;
  width?: number;
  height?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Standalone, Retina-sharp (`window.devicePixelRatio` scaled), Chromebook-safe
 * vintage CRT television React component with clean rAF teardown on unmount
 * and click-to-"Fine-Tune V-Hold" SMPTE NTSC Color Bar sync roll.
 */
export default function VintageBroadcastTV({
  channel,
  calmLights,
  width = 228,
  height = 156,
  className = '',
  ariaLabel,
}: VintageBroadcastTVProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const manualVHoldRef = useRef<number | null>(null);
  const clockSecRef = useRef<number>(0);
  const hoveredRef = useRef<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [vHoldTick, setVHoldTick] = useState<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveCalm = calmLights || reducedMotion;

  useEffect(() => {
    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const elapsedSec = (nowMs - startMs) / 1000;
      clockSecRef.current = elapsedSec;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      drawVintageCrtIntoContext(ctx, {
        x: 2,
        y: 1,
        w: width - 4,
        h: height - 3,
        t: elapsedSec,
        channel,
        calmLights: effectiveCalm,
        manualVHoldStartSec: manualVHoldRef.current,
        hovered: hoveredRef.current,
      });

      ctx.restore();

      const manualActive =
        manualVHoldRef.current != null &&
        elapsedSec - manualVHoldRef.current >= 0 &&
        elapsedSec - manualVHoldRef.current < VHOLD_ROLL_DURATION;

      if (!effectiveCalm || manualActive) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [channel, effectiveCalm, width, height, vHoldTick]);

  const handleFineTuneVHold = () => {
    manualVHoldRef.current = clockSecRef.current;
    setVHoldTick((n) => n + 1);
  };

  const meta = CHANNEL_META[channel];

  return (
    <button
      type="button"
      className={`vintage-crt-tv-btn ${className}`.trim()}
      onClick={handleFineTuneVHold}
      onMouseEnter={() => {
        hoveredRef.current = true;
        if (effectiveCalm) setVHoldTick((n) => n + 1);
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        if (effectiveCalm) setVHoldTick((n) => n + 1);
      }}
      title="Fine-Tune V-Hold (SMPTE NTSC Color Bars)"
      aria-label={
        ariaLabel ??
        `Vintage CRT Television tuned to ${meta.label} (${meta.chCode}). Click to fine-tune V-Hold.`
      }
    >
      <canvas
        ref={canvasRef}
        className="vintage-crt-tv-canvas"
        style={{ width: `${width}px`, height: `${height}px` }}
      />
      <span className="vintage-crt-tv-hint" aria-hidden="true">
        Fine-Tune V-Hold
      </span>
    </button>
  );
}
