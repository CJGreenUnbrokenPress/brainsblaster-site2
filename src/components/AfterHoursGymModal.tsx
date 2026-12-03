/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  countDunkedSpheres,
  DEFAULT_GYM_QUEST_PROGRESS,
  EASTER_EGG_PROPS,
  EngineSphereId,
  GymQuestProgress,
  HALLWAY_DOORS,
  HallwayDoorMeta,
  SANCTUM_URL,
  saveGymQuestProgress,
  verifyKeystoneShard,
} from '../data/gymQuest';
import { SanctumDoorwaySvg, SanctumEngineIcon } from './SanctumEmblems';
import {
  setGymAudioMuted,
  sfxBeachBallBoing,
  sfxDuckQuack,
  sfxLaunchShot,
  sfxPickupBall,
  sfxSolidSphereChime,
  sfxStripedSqueak,
  sfxWallSlideOpen,
  startGymSoundscape,
  stopGymSoundscape,
} from '../utils/gymAudio';
import HeartChamberModal from './HeartChamberModal';
import HandChamberModal from './HandChamberModal';
import BrainChamberModal from './BrainChamberModal';
import BarnyardParlourModal from './BarnyardParlourModal';

interface AfterHoursGymModalProps {
  questProgress: GymQuestProgress;
  onProgressChange: (next: GymQuestProgress) => void;
  onClose: () => void;
}

const W = 1120;
const H = 680;
const COURT_LEFT = 42;
const COURT_RIGHT = 1028;
const COURT_TOP = 182;
const COURT_BOTTOM = 648;
const HOOP_X = 1036;
const HOOP_Y = 406;
const BALL_R = 23;
const AVATAR_R = 22;

interface BeachBall {
  id: number;
  kind: 'striped' | 'solid';
  solidId?: EngineSphereId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  rot: number;
  r: number;
  dunked: boolean;
  inFlight: boolean;
  flightT: number;
  flightDur: number;
  flightStartX: number;
  flightStartY: number;
  flightStartZ: number;
  flightEndX: number;
  flightEndY: number;
  scoredThisFlight: boolean;
}

interface GymParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface DiscoFleck {
  baseX: number;
  baseY: number;
  rx: number;
  ry: number;
  speedX: number;
  speedY: number;
  phase: number;
  size: number;
  hue: number;
}

interface GymSim {
  avatar: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    facingX: number;
    facingY: number;
    walkPhase: number;
    carryingId: number | null;
    pickupCooldown: number;
  };
  keys: Record<string, boolean>;
  dragTarget: { active: boolean; x: number; y: number };
  balls: BeachBall[];
  particles: GymParticle[];
  flecks: DiscoFleck[];
  netSwish: number;
  wallOpenProgress: number;
  hallwayUnlocked: boolean;
  dunked: Record<EngineSphereId, boolean>;
  hoveredProp: 'duck' | 'pennant' | 'crate' | null;
  hoveredDoor: EngineSphereId | null;
  nearDoor: EngineSphereId | null;
  crtNoiseSeed: number;
}

const SOLID_COLORS: Record<
  EngineSphereId,
  { main: string; light: string; dark: string; rim: string; label: string }
> = {
  heart: {
    main: '#E11D48',
    light: '#FFE4E6',
    dark: '#4C0519',
    rim: '#FB7185',
    label: 'Solid Crimson Heart Sphere',
  },
  hand: {
    main: '#D97706',
    light: '#FEF3C7',
    dark: '#451A03',
    rim: '#FBBF24',
    label: 'Solid Forged Amber-Gold Hand Sphere',
  },
  brain: {
    main: '#0284C7',
    light: '#CFFAFE',
    dark: '#082F49',
    rim: '#22D3EE',
    label: 'Solid Electric Cobalt Brain Sphere',
  },
};

const PROP_RECTS = {
  pennant: { x: 34, y: 18, w: 184, h: 58 },
  crate: { x: 34, y: 92, w: 162, h: 66 },
  duck: { x: 208, y: 96, w: 68, h: 62 },
};

const HALLWAY_DOOR_RECTS: Record<EngineSphereId, { x: number; y: number; w: number; h: number }> = {
  heart: { x: 334, y: 24, w: 132, h: 136 },
  hand: { x: 494, y: 24, w: 132, h: 136 },
  brain: { x: 654, y: 24, w: 132, h: 136 },
};

function createBeachBallPile(
  dunkedState: Record<EngineSphereId, boolean>,
  partToSidelines: boolean
): BeachBall[] {
  const balls: BeachBall[] = [];
  const totalStriped = 32;
  const solidSpecs: EngineSphereId[] = ['heart', 'hand', 'brain'];

  // Create 35 randomized slots across the center/left gym court floor
  const slots: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < totalStriped + solidSpecs.length; i++) {
    const col = i % 7;
    const row = Math.floor(i / 7);
    let sx = 175 + col * 102 + (Math.random() - 0.5) * 44;
    let sy = 248 + row * 74 + (Math.random() - 0.5) * 34;
    if (partToSidelines) {
      sx = i % 2 === 0 ? 78 + Math.random() * 140 : 868 + Math.random() * 115;
      sy = 225 + Math.random() * 380;
    }
    slots.push({
      x: Math.max(COURT_LEFT + BALL_R + 6, Math.min(COURT_RIGHT - 90, sx)),
      y: Math.max(COURT_TOP + BALL_R + 6, Math.min(COURT_BOTTOM - BALL_R - 6, sy)),
    });
  }

  // Shuffle slots so the 3 solid spheres are genuinely hidden inside the beach ball sea
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = slots[i];
    slots[i] = slots[j];
    slots[j] = tmp;
  }

  let nextId = 1;
  for (let i = 0; i < totalStriped; i++) {
    const p = slots[i];
    balls.push({
      id: nextId++,
      kind: 'striped',
      x: p.x,
      y: p.y,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 14,
      z: Math.random() * 8,
      vz: 0,
      rot: Math.random() * Math.PI * 2,
      r: BALL_R,
      dunked: false,
      inFlight: false,
      flightT: 0,
      flightDur: 0.58,
      flightStartX: p.x,
      flightStartY: p.y,
      flightStartZ: 0,
      flightEndX: HOOP_X,
      flightEndY: HOOP_Y,
      scoredThisFlight: false,
    });
  }

  solidSpecs.forEach((solidId, idx) => {
    const p = slots[totalStriped + idx];
    balls.push({
      id: nextId++,
      kind: 'solid',
      solidId,
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      z: 4,
      vz: 0,
      rot: Math.random() * Math.PI * 2,
      r: BALL_R,
      dunked: Boolean(dunkedState[solidId]),
      inFlight: false,
      flightT: 0,
      flightDur: 0.58,
      flightStartX: p.x,
      flightStartY: p.y,
      flightStartZ: 0,
      flightEndX: HOOP_X,
      flightEndY: HOOP_Y,
      scoredThisFlight: false,
    });
  });

  return balls;
}

function createDiscoFlecks(): DiscoFleck[] {
  const hues = [46, 194, 348, 38, 206, 52];
  return Array.from({ length: 24 }, (_, idx) => ({
    baseX: 110 + ((idx * 173) % 900),
    baseY: 225 + ((idx * 97) % 390),
    rx: 55 + (idx % 5) * 26,
    ry: 32 + (idx % 4) * 18,
    // Strictly below 1.2 Hz sinusoidal drift (0.18 to 0.48 Hz)
    speedX: 0.18 + (idx % 5) * 0.06,
    speedY: 0.15 + (idx % 4) * 0.055,
    phase: idx * 0.85,
    size: 7 + (idx % 4) * 3,
    hue: hues[idx % hues.length],
  }));
}

function AirlockDoorEmblem({
  doorId,
  cleared = false,
}: {
  doorId: EngineSphereId;
  cleared?: boolean;
}) {
  return (
    <SanctumDoorwaySvg
      engine={doorId}
      cleared={cleared}
      className="airlock-emblem-svg airlock-sanctum-portal"
    />
  );
}

export default function AfterHoursGymModal({
  questProgress,
  onProgressChange,
  onClose,
}: AfterHoursGymModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef<GymQuestProgress>(questProgress);
  progressRef.current = questProgress;

  const [calmLights, setCalmLights] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const calmLightsRef = useRef<boolean>(calmLights);
  calmLightsRef.current = calmLights;

  const [muted, setMuted] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>(
    'Walk with WASD / Arrows or click-and-drag. Dig through the beach balls to dunk the 3 pure solid Engine spheres!'
  );
  const [carryingLabel, setCarryingLabel] = useState<string>('');
  const [nearDoorHint, setNearDoorHint] = useState<EngineSphereId | null>(null);

  // Chamber Airlock Modal state, Heart Chamber I (Door 1), Hand Chamber I (Door 2), & Brain Chamber I (Door 3)
  const [airlockDoorId, setAirlockDoorId] = useState<EngineSphereId | null>(null);
  const airlockDoorIdRef = useRef<EngineSphereId | null>(null);
  airlockDoorIdRef.current = airlockDoorId;
  const [heartChamberOpen, setHeartChamberOpen] = useState<boolean>(false);
  const heartChamberOpenRef = useRef<boolean>(false);
  heartChamberOpenRef.current = heartChamberOpen;
  const [handChamberOpen, setHandChamberOpen] = useState<boolean>(false);
  const handChamberOpenRef = useRef<boolean>(false);
  handChamberOpenRef.current = handChamberOpen;
  const [brainChamberOpen, setBrainChamberOpen] = useState<boolean>(false);
  const brainChamberOpenRef = useRef<boolean>(false);
  brainChamberOpenRef.current = brainChamberOpen;
  const [barnyardEngine, setBarnyardEngine] = useState<EngineSphereId | null>(null);
  const barnyardEngineRef = useRef<EngineSphereId | null>(null);
  barnyardEngineRef.current = barnyardEngine;
  const [barnyardHeartParams, setBarnyardHeartParams] = useState<
    { solvedPods: number[]; dialBpm: number } | undefined
  >(undefined);
  const [barnyardHandParams, setBarnyardHandParams] = useState<
    { portPsi: number; centerPsi: number; starboardPsi: number } | undefined
  >(undefined);
  const isSubRoomActive =
    heartChamberOpen || handChamberOpen || brainChamberOpen || barnyardEngine !== null;
  const [shardInput, setShardInput] = useState<string>('');
  const [shardStatus, setShardStatus] = useState<'idle' | 'verified' | 'invalid'>('idle');
  const shardInputRef = useRef<HTMLInputElement | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((text: string, durationMs = 4200) => {
    setToastMsg(text);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg('');
    }, durationMs);
  }, []);

  const simRef = useRef<GymSim>({
    avatar: {
      x: 135,
      y: 425,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      walkPhase: 0,
      carryingId: null,
      pickupCooldown: 0,
    },
    keys: {},
    dragTarget: { active: false, x: 135, y: 425 },
    balls: createBeachBallPile(questProgress.dunked, questProgress.hallwayUnlocked),
    particles: [],
    flecks: createDiscoFlecks(),
    netSwish: 0,
    wallOpenProgress: questProgress.hallwayUnlocked ? 1 : 0,
    hallwayUnlocked: questProgress.hallwayUnlocked,
    dunked: { ...questProgress.dunked },
    hoveredProp: null,
    hoveredDoor: null,
    nearDoor: null,
    crtNoiseSeed: 0,
  });

  // Start procedural parlor piano + 52 Hz boiler heartbeat on mount; pause while inside any Layer 1 Chamber or Layer 2 Barnyard Parlour
  useEffect(() => {
    if (isSubRoomActive) {
      stopGymSoundscape();
    } else {
      startGymSoundscape(muted);
    }
  }, [isSubRoomActive]);

  useEffect(() => {
    return () => {
      stopGymSoundscape();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setGymAudioMuted(muted);
  }, [muted]);

  // Reset airlock input when opening a door
  useEffect(() => {
    if (airlockDoorId) {
      setShardInput('');
      setShardStatus(progressRef.current.clearedChambers[airlockDoorId] ? 'verified' : 'idle');
      window.setTimeout(() => shardInputRef.current?.focus(), 30);
    }
  }, [airlockDoorId]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 20) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 210;
      s.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        life: 0.55 + Math.random() * 0.4,
        maxLife: 0.95,
        color,
        size: 3 + Math.random() * 4.5,
      });
    }
  }, []);

  const updateCarryingHud = useCallback(() => {
    const s = simRef.current;
    if (s.avatar.carryingId === null) {
      setCarryingLabel('');
      return;
    }
    const ball = s.balls.find((b) => b.id === s.avatar.carryingId);
    if (!ball) {
      setCarryingLabel('');
      return;
    }
    if (ball.kind === 'solid' && ball.solidId) {
      setCarryingLabel(SOLID_COLORS[ball.solidId].label);
    } else {
      setCarryingLabel('Standard Striped Beach Ball');
    }
  }, []);

  const launchCarriedBall = useCallback(() => {
    const s = simRef.current;
    if (s.avatar.carryingId === null) return false;
    const ball = s.balls.find((b) => b.id === s.avatar.carryingId);
    s.avatar.carryingId = null;
    s.avatar.pickupCooldown = 0.58;
    updateCarryingHud();
    if (!ball) return false;

    const distToHoop = Math.hypot(HOOP_X - s.avatar.x, HOOP_Y - s.avatar.y);
    // Forgiving arc shot toward the side-bolted hoop from anywhere on the right/center court!
    const aimAtHoop = distToHoop < 580 || s.avatar.facingX > 0.15;
    ball.inFlight = true;
    ball.flightT = 0;
    ball.scoredThisFlight = false;
    ball.flightStartX = s.avatar.x + s.avatar.facingX * 16;
    ball.flightStartY = s.avatar.y + s.avatar.facingY * 12;
    ball.flightStartZ = 34;

    if (aimAtHoop) {
      ball.flightEndX = HOOP_X - 4;
      ball.flightEndY = HOOP_Y;
      ball.flightDur = Math.max(0.38, Math.min(0.76, distToHoop / 640));
    } else {
      ball.flightEndX = Math.max(
        COURT_LEFT + BALL_R,
        Math.min(COURT_RIGHT - BALL_R, s.avatar.x + s.avatar.facingX * 220)
      );
      ball.flightEndY = Math.max(
        COURT_TOP + BALL_R,
        Math.min(COURT_BOTTOM - BALL_R, s.avatar.y + s.avatar.facingY * 220)
      );
      ball.flightDur = 0.42;
    }
    sfxLaunchShot();
    return true;
  }, [updateCarryingHud]);

  const openHallwayDoor = useCallback((doorId: EngineSphereId) => {
    if (doorId === 'heart') {
      setAirlockDoorId(null);
      setHandChamberOpen(false);
      setBrainChamberOpen(false);
      setBarnyardEngine(null);
      setHeartChamberOpen(true);
    } else if (doorId === 'hand') {
      setAirlockDoorId(null);
      setHeartChamberOpen(false);
      setBrainChamberOpen(false);
      setBarnyardEngine(null);
      setHandChamberOpen(true);
    } else if (doorId === 'brain') {
      setAirlockDoorId(null);
      setHeartChamberOpen(false);
      setHandChamberOpen(false);
      setBarnyardEngine(null);
      setBrainChamberOpen(true);
    } else {
      setAirlockDoorId(doorId);
    }
  }, []);

  const enterBarnyardLayer = useCallback(
    (
      engine: EngineSphereId,
      opts?: {
        heartParams?: { solvedPods: number[]; dialBpm: number };
        handParams?: { portPsi: number; centerPsi: number; starboardPsi: number };
      }
    ) => {
      setAirlockDoorId(null);
      setHeartChamberOpen(false);
      setHandChamberOpen(false);
      setBrainChamberOpen(false);
      setBarnyardHeartParams(opts?.heartParams);
      setBarnyardHandParams(opts?.handParams);
      setBarnyardEngine(engine);
    },
    []
  );

  const tryManualAction = useCallback(() => {
    const s = simRef.current;
    if (
      airlockDoorIdRef.current ||
      heartChamberOpenRef.current ||
      handChamberOpenRef.current ||
      brainChamberOpenRef.current ||
      barnyardEngineRef.current !== null
    )
      return;

    // 1. If hallway is open and avatar is standing right at a door, enter/inspect that door
    if (s.hallwayUnlocked && s.nearDoor) {
      openHallwayDoor(s.nearDoor);
      return;
    }

    // 2. If carrying a ball, shoot/toss it!
    if (s.avatar.carryingId !== null) {
      launchCarriedBall();
      return;
    }

    // 3. Otherwise grab the nearest loose ball within generous reach
    let best: BeachBall | null = null;
    let bestDist = 82;
    for (const b of s.balls) {
      if (b.dunked || b.inFlight) continue;
      const d = Math.hypot(b.x - s.avatar.x, b.y - s.avatar.y);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    if (best) {
      s.avatar.carryingId = best.id;
      best.vx = 0;
      best.vy = 0;
      sfxPickupBall();
      updateCarryingHud();
    }
  }, [launchCarriedBall, updateCarryingHud]);

  const handleResetBalls = useCallback(() => {
    const resetProgress: GymQuestProgress = {
      ...DEFAULT_GYM_QUEST_PROGRESS,
      duckFound: progressRef.current.duckFound,
      clearedChambers: { ...progressRef.current.clearedChambers },
      heartShard: progressRef.current.heartShard,
      handShard: progressRef.current.handShard,
      brainShard: progressRef.current.brainShard,
    };
    saveGymQuestProgress(resetProgress);
    onProgressChange(resetProgress);

    const s = simRef.current;
    s.dunked = { heart: false, hand: false, brain: false };
    s.hallwayUnlocked = false;
    s.wallOpenProgress = 0;
    s.avatar.carryingId = null;
    s.avatar.x = 135;
    s.avatar.y = 425;
    s.dragTarget.active = false;
    s.balls = createBeachBallPile(s.dunked, false);
    setAirlockDoorId(null);
    updateCarryingHud();
    showToast('Beach ball floor pile reset! Dig out all 3 pure solid Engine spheres and dunk them on the right wall.');
  }, [onProgressChange, showToast, updateCarryingHud]);

  // Keyboard listeners for WASD, Arrow Keys, Space, E, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        heartChamberOpenRef.current ||
        handChamberOpenRef.current ||
        brainChamberOpenRef.current ||
        barnyardEngineRef.current !== null
      )
        return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (airlockDoorIdRef.current) {
          setAirlockDoorId(null);
        } else {
          onClose();
        }
        return;
      }

      if (airlockDoorIdRef.current) return;

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        simRef.current.keys[k] = true;
        simRef.current.dragTarget.active = false;
      } else if (k === ' ' || k === 'e') {
        e.preventDefault();
        tryManualAction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (simRef.current.keys[k]) {
        simRef.current.keys[k] = false;
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [onClose, tryManualAction]);

  // Coordinate helper for pointer events
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const hitRect = (px: number, py: number, r: { x: number; y: number; w: number; h: number }) =>
    px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      airlockDoorIdRef.current ||
      heartChamberOpenRef.current ||
      handChamberOpenRef.current ||
      brainChamberOpenRef.current
    )
      return;
    const { x, y } = getCanvasPoint(e);
    const s = simRef.current;

    // 1. Clickable Unbroken Press Easter Egg props
    if (hitRect(x, y, PROP_RECTS.duck)) {
      sfxDuckQuack();
      spawnBurst(PROP_RECTS.duck.x + 34, PROP_RECTS.duck.y + 26, '#fde047', 16);
      if (!progressRef.current.duckFound) {
        const next: GymQuestProgress = { ...progressRef.current, duckFound: true };
        saveGymQuestProgress(next);
        onProgressChange(next);
      }
      showToast(EASTER_EGG_PROPS.duck.message, 5200);
      return;
    }
    if (hitRect(x, y, PROP_RECTS.pennant)) {
      showToast(EASTER_EGG_PROPS.pennant.message, 5200);
      return;
    }
    if (hitRect(x, y, PROP_RECTS.crate)) {
      showToast(EASTER_EGG_PROPS.crate.message, 5200);
      return;
    }

    // 2. Clickable Three Hallway Doors once the north gym wall has slid open
    if (s.hallwayUnlocked && s.wallOpenProgress > 0.65) {
      for (const door of HALLWAY_DOORS) {
        if (hitRect(x, y, HALLWAY_DOOR_RECTS[door.id])) {
          openHallwayDoor(door.id);
          return;
        }
      }
    }

    // 3. Tapping directly on the right-wall hoop while carrying a ball shoots immediately!
    if (s.avatar.carryingId !== null && Math.hypot(x - HOOP_X, y - HOOP_Y) < 95) {
      launchCarriedBall();
      return;
    }

    // 4. Otherwise engage smooth click/tap-and-drag avatar navigation
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    s.dragTarget = { active: true, x, y };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasPoint(e);
    const s = simRef.current;

    if (s.dragTarget.active && e.buttons > 0) {
      s.dragTarget.x = x;
      s.dragTarget.y = y;
    }

    // Hover cursor feedback for Easter Egg props & Hallway Doors
    let hoveredProp: 'duck' | 'pennant' | 'crate' | null = null;
    if (hitRect(x, y, PROP_RECTS.duck)) hoveredProp = 'duck';
    else if (hitRect(x, y, PROP_RECTS.pennant)) hoveredProp = 'pennant';
    else if (hitRect(x, y, PROP_RECTS.crate)) hoveredProp = 'crate';
    s.hoveredProp = hoveredProp;

    let hoveredDoor: EngineSphereId | null = null;
    if (s.hallwayUnlocked && s.wallOpenProgress > 0.65) {
      for (const door of HALLWAY_DOORS) {
        if (hitRect(x, y, HALLWAY_DOOR_RECTS[door.id])) {
          hoveredDoor = door.id;
          break;
        }
      }
    }
    s.hoveredDoor = hoveredDoor;
  };

  const handleCanvasPointerUp = () => {
    simRef.current.dragTarget.active = false;
  };

  // Main 60fps 2D Physics & Gymnasium Canvas Loop — strictly cancelled when a Layer 1 Chamber or Layer 2 Barnyard Parlour is active!
  useEffect(() => {
    if (isSubRoomActive) return;
    let rafId = 0;
    let last = performance.now();

    const handleHoopScore = (ball: BeachBall) => {
      const s = simRef.current;
      s.netSwish = 1.0;

      if (ball.kind === 'striped') {
        sfxStripedSqueak();
        spawnBurst(HOOP_X - 8, HOOP_Y + 6, '#facc15', 14);
        ball.inFlight = false;
        ball.x = HOOP_X - 28;
        ball.y = HOOP_Y + (Math.random() - 0.5) * 28;
        ball.z = 48;
        ball.vz = 150;
        ball.vx = -220 - Math.random() * 90;
        ball.vy = (Math.random() - 0.5) * 180;
        showToast('Standard striped issue—keep digging for the three pure Engine spheres.', 3800);
        return;
      }

      if (ball.kind === 'solid' && ball.solidId) {
        const sid = ball.solidId;
        ball.inFlight = false;
        ball.dunked = true;

        const alreadyHad = s.dunked[sid];
        s.dunked[sid] = true;
        const totalNow = countDunkedSpheres(s.dunked);
        const colorInfo = SOLID_COLORS[sid];
        spawnBurst(HOOP_X - 6, HOOP_Y, colorInfo.rim, 34);
        sfxSolidSphereChime(totalNow);

        const allDone = totalNow === 3;
        if (allDone && !s.hallwayUnlocked) {
          s.hallwayUnlocked = true;
          sfxWallSlideOpen();
          // Gently part remaining striped balls toward the left/right sidelines
          s.balls.forEach((b, idx) => {
            if (!b.dunked && !b.inFlight) {
              const goLeft = b.x < W * 0.52 ? true : idx % 2 === 0;
              b.vx += goLeft ? -230 - Math.random() * 110 : 210 + Math.random() * 100;
              b.vy += (Math.random() - 0.5) * 90;
              b.vz = 110 + Math.random() * 70;
            }
          });
          showToast(
            'All 3 Engine spheres locked in! The north gym wall slides open to reveal the Three-Door Hallway!',
            6000
          );
        } else if (!alreadyHad) {
          showToast(
            `${colorInfo.label} locked in! (${totalNow}/3 Engine Spheres socketed above the north wall.)`,
            4200
          );
        }

        const nextProgress: GymQuestProgress = {
          ...progressRef.current,
          dunked: { ...s.dunked },
          hallwayUnlocked: s.hallwayUnlocked,
        };
        saveGymQuestProgress(nextProgress);
        onProgressChange(nextProgress);
      }
    };

    const stepPhysics = (dt: number) => {
      const s = simRef.current;

      // Animate north wall slide open & net swish decay
      if (s.hallwayUnlocked && s.wallOpenProgress < 1) {
        s.wallOpenProgress = Math.min(1, s.wallOpenProgress + dt * 0.72);
      }
      if (s.netSwish > 0) {
        s.netSwish = Math.max(0, s.netSwish - dt * 2.2);
      }
      if (s.avatar.pickupCooldown > 0) {
        s.avatar.pickupCooldown = Math.max(0, s.avatar.pickupCooldown - dt);
      }

      // 1. Avatar Movement (Keyboard WASD/Arrows or Touch/Mouse Drag)
      let moveX = 0;
      let moveY = 0;
      if (
        !airlockDoorIdRef.current &&
        !heartChamberOpenRef.current &&
        !handChamberOpenRef.current &&
        !brainChamberOpenRef.current
      ) {
        if (s.keys['w'] || s.keys['arrowup']) moveY -= 1;
        if (s.keys['s'] || s.keys['arrowdown']) moveY += 1;
        if (s.keys['a'] || s.keys['arrowleft']) moveX -= 1;
        if (s.keys['d'] || s.keys['arrowright']) moveX += 1;

        if (moveX === 0 && moveY === 0 && s.dragTarget.active) {
          const dx = s.dragTarget.x - s.avatar.x;
          const dy = s.dragTarget.y - s.avatar.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 10) {
            moveX = dx / dist;
            moveY = dy / dist;
          }
        }
      }

      const mLen = Math.hypot(moveX, moveY);
      const maxSpeed = 275;
      if (mLen > 0.01) {
        const nx = moveX / mLen;
        const ny = moveY / mLen;
        s.avatar.vx += (nx * maxSpeed - s.avatar.vx) * Math.min(1, dt * 14);
        s.avatar.vy += (ny * maxSpeed - s.avatar.vy) * Math.min(1, dt * 14);
        s.avatar.facingX = nx;
        s.avatar.facingY = ny;
        s.avatar.walkPhase += dt * 11;
      } else {
        s.avatar.vx *= Math.pow(0.06, dt);
        s.avatar.vy *= Math.pow(0.06, dt);
      }

      s.avatar.x += s.avatar.vx * dt;
      s.avatar.y += s.avatar.vy * dt;

      // Allow walking north into the revealed hallway threshold when unlocked
      const inHallwayLane = s.hallwayUnlocked && s.wallOpenProgress > 0.7 && s.avatar.x > 318 && s.avatar.x < 802;
      const minY = inHallwayLane ? 148 : COURT_TOP + AVATAR_R;
      s.avatar.x = Math.max(COURT_LEFT + AVATAR_R, Math.min(COURT_RIGHT - AVATAR_R, s.avatar.x));
      s.avatar.y = Math.max(minY, Math.min(COURT_BOTTOM - AVATAR_R, s.avatar.y));

      // Detect proximity to any of the 3 Hallway Doors
      let foundNearDoor: EngineSphereId | null = null;
      if (s.hallwayUnlocked && s.wallOpenProgress > 0.75 && s.avatar.y < 214) {
        for (const door of HALLWAY_DOORS) {
          const rect = HALLWAY_DOOR_RECTS[door.id];
          const cx = rect.x + rect.w / 2;
          if (Math.abs(s.avatar.x - cx) < 62) {
            foundNearDoor = door.id;
            break;
          }
        }
      }
      if (foundNearDoor !== s.nearDoor) {
        s.nearDoor = foundNearDoor;
        setNearDoorHint(foundNearDoor);
      }

      // Auto-dunk when walking right up to the hoop zone while carrying a ball!
      if (s.avatar.carryingId !== null && Math.hypot(HOOP_X - s.avatar.x, HOOP_Y - s.avatar.y) < 118) {
        launchCarriedBall();
      }

      // 2. Beach Ball Movement, Gravity Bobbing & Flight Arcs
      const gravity = 680;
      const damping = Math.pow(0.24, dt);

      for (const b of s.balls) {
        if (b.dunked) continue;

        if (b.id === s.avatar.carryingId) {
          b.x = s.avatar.x + s.avatar.facingX * 16;
          b.y = s.avatar.y + s.avatar.facingY * 10 - 6;
          b.z = 32 + Math.sin(s.avatar.walkPhase) * 2.5;
          b.vx = 0;
          b.vy = 0;
          b.vz = 0;
          continue;
        }

        if (b.inFlight) {
          b.flightT += dt;
          const p = Math.min(1, b.flightT / b.flightDur);
          b.x = b.flightStartX + (b.flightEndX - b.flightStartX) * p;
          b.y = b.flightStartY + (b.flightEndY - b.flightStartY) * p;
          const baseZ = b.flightStartZ * (1 - p) + 32 * p;
          b.z = baseZ + Math.sin(p * Math.PI) * 145;
          b.rot += dt * 7.5;

          if (p >= 1 && !b.scoredThisFlight) {
            b.scoredThisFlight = true;
            if (Math.hypot(b.x - HOOP_X, b.y - HOOP_Y) < 54) {
              handleHoopScore(b);
            } else {
              b.inFlight = false;
              b.vx = (b.flightEndX - b.flightStartX) * 0.45;
              b.vy = (b.flightEndY - b.flightStartY) * 0.45;
              b.vz = 95;
            }
          }
          continue;
        }

        // Standard rolling + vertical bounce bobbing
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= damping;
        b.vy *= damping;

        const spd = Math.hypot(b.vx, b.vy);
        if (spd > 2) {
          b.rot += (b.vx >= 0 ? 1 : -1) * (spd * dt) / b.r;
        }

        // Simulated vertical bounce gravity
        b.vz -= gravity * dt;
        b.z += b.vz * dt;
        if (b.z <= 0) {
          b.z = 0;
          if (b.vz < -55) {
            b.vz = -b.vz * 0.56;
          } else {
            b.vz = 0;
          }
        }

        // Keep sidelines gently cleared once hallway opens
        if (s.hallwayUnlocked && b.y < 285 && b.x > 290 && b.x < 830) {
          b.vx += b.x < W * 0.5 ? -180 * dt : 180 * dt;
        }

        // Wall collisions with springy vinyl bounce restitution
        if (b.x - b.r < COURT_LEFT) {
          b.x = COURT_LEFT + b.r;
          b.vx = Math.abs(b.vx) * 0.76;
          if (Math.abs(b.vx) > 45) sfxBeachBallBoing(0.35);
        } else if (b.x + b.r > COURT_RIGHT) {
          b.x = COURT_RIGHT - b.r;
          b.vx = -Math.abs(b.vx) * 0.76;
          if (Math.abs(b.vx) > 45) sfxBeachBallBoing(0.35);
        }
        if (b.y - b.r < COURT_TOP) {
          b.y = COURT_TOP + b.r;
          b.vy = Math.abs(b.vy) * 0.76;
        } else if (b.y + b.r > COURT_BOTTOM) {
          b.y = COURT_BOTTOM - b.r;
          b.vy = -Math.abs(b.vy) * 0.76;
        }
      }

      // 3. Avatar-to-Ball Jostling & Automatic Proximity Pickup
      for (const b of s.balls) {
        if (b.dunked || b.inFlight || b.id === s.avatar.carryingId) continue;
        const dx = b.x - s.avatar.x;
        const dy = b.y - s.avatar.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = AVATAR_R + b.r;

        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          b.x += nx * overlap * 0.9;
          b.y += ny * overlap * 0.9;

          // Transfer playful jostle momentum + little vertical hop
          const pushSpd = Math.max(95, Math.hypot(s.avatar.vx, s.avatar.vy) * 0.92);
          b.vx += nx * pushSpd * 0.65;
          b.vy += ny * pushSpd * 0.65;
          if (b.z <= 2) {
            b.vz = 55 + Math.random() * 55;
          }
          sfxBeachBallBoing(Math.min(1, pushSpd / 260));

          // Automatic pickup when empty-handed and bumping cleanly into a solid sphere
          // (or when bumping directly head-on into any ball after cooldown)
          if (s.avatar.carryingId === null && s.avatar.pickupCooldown <= 0) {
            const headingDot = nx * s.avatar.facingX + ny * s.avatar.facingY;
            if (b.kind === 'solid' || (headingDot > 0.72 && overlap > 4.5)) {
              s.avatar.carryingId = b.id;
              b.vx = 0;
              b.vy = 0;
              sfxPickupBall();
              updateCarryingHud();
            }
          }
        }
      }

      // 4. Circle-to-Circle Inertia & Ripple Solver (3 passes for natural sea-of-balls wading)
      const activeBalls = s.balls.filter((b) => !b.dunked && !b.inFlight && b.id !== s.avatar.carryingId);
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < activeBalls.length; i++) {
          const a = activeBalls[i];
          for (let j = i + 1; j < activeBalls.length; j++) {
            const b = activeBalls[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy;
            const minD = a.r + b.r;
            if (distSq > 0.001 && distSq < minD * minD) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minD - dist) * 0.52;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              if (pass === 0) {
                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlongNormal = rvx * nx + rvy * ny;
                if (velAlongNormal < 0) {
                  const restitution = 0.74;
                  const imp = -(1 + restitution) * velAlongNormal * 0.5;
                  a.vx -= imp * nx;
                  a.vy -= imp * ny;
                  b.vx += imp * nx;
                  b.vy += imp * ny;
                  if (Math.abs(velAlongNormal) > 85) {
                    if (a.z <= 2) a.vz = 40 + Math.random() * 35;
                    if (b.z <= 2) b.vz = 40 + Math.random() * 35;
                  }
                }
              }
            }
          }
        }
      }

      // 5. Update Celebration Particles
      s.particles = s.particles.filter((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 240 * dt;
        return p.life > 0;
      });
    };

    const drawBeachBall = (ctx: CanvasRenderingContext2D, b: BeachBall) => {
      const drawY = b.y - b.z * 0.85;
      const shadowScale = Math.max(0.42, 1 - b.z / 260);

      // Soft contact shadow on hardwood court
      ctx.save();
      ctx.fillStyle = 'rgba(10, 8, 6, 0.34)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.r * 0.68, b.r * 0.92 * shadowScale, b.r * 0.42 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(b.x, drawY);

      if (b.kind === 'solid' && b.solidId) {
        const pal = SOLID_COLORS[b.solidId];
        // Pure solid glossy/metallic Engine sphere (ZERO stripes!)
        const grad = ctx.createRadialGradient(-b.r * 0.32, -b.r * 0.35, b.r * 0.14, 0, 0, b.r);
        grad.addColorStop(0, pal.light);
        grad.addColorStop(0.42, pal.main);
        grad.addColorStop(1, pal.dark);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 2.2;
        ctx.strokeStyle = pal.light;
        ctx.stroke();

        // Crisp glossy sheen oval
        ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.beginPath();
        ctx.ellipse(-b.r * 0.32, -b.r * 0.36, b.r * 0.34, b.r * 0.18, -0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Classic 6-stripe multicolored beach ball (red/white/yellow/white/blue/white curved panels)
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.clip();

        ctx.rotate(b.rot);
        const panelColors = ['#ef4444', '#f8fafc', '#facc15', '#f8fafc', '#2563eb', '#f8fafc'];
        const slice = (Math.PI * 2) / 6;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, b.r + 1, i * slice, (i + 1) * slice);
          ctx.closePath();
          ctx.fillStyle = panelColors[i];
          ctx.fill();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        // Center vinyl cap button
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.stroke();

        // Spherical shading overlay
        const shade = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.32, b.r * 0.12, 0, 0, b.r);
        shade.addColorStop(0, 'rgba(255,255,255,0.34)');
        shade.addColorStop(0.62, 'rgba(255,255,255,0)');
        shade.addColorStop(1, 'rgba(15,23,42,0.4)');
        ctx.fillStyle = shade;
        ctx.fillRect(-b.r, -b.r, b.r * 2, b.r * 2);
      }

      ctx.restore();
    };

    const drawRetroCrtTv = (ctx: CanvasRenderingContext2D, t: number, calm: boolean) => {
      const tx = 878;
      const ty = 18;
      const tw = 190;
      const th = 132;

      ctx.save();
      // Rabbit-ear antennas
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tx + 82, ty + 2);
      ctx.lineTo(tx + 54, ty - 14);
      ctx.moveTo(tx + 108, ty + 2);
      ctx.lineTo(tx + 138, ty - 13);
      ctx.stroke();

      // Dusty vintage TV casing
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 12);
      ctx.fill();
      ctx.stroke();

      // Right-hand rotary tuning dials
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.arc(tx + tw - 16, ty + 34, 7, 0, Math.PI * 2);
      ctx.arc(tx + tw - 16, ty + 56, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#44403c';
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(tx + tw - 24, ty + 76 + i * 7, 16, 3);
      }

      // B&W CRT glass screen viewport
      const sx = tx + 11;
      const sy = ty + 11;
      const sw = 142;
      const sh = 110;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 10);
      ctx.clip();

      // Vintage monochrome silver-grey backdrop
      const bg = ctx.createRadialGradient(sx + sw * 0.5, sy + sh * 0.48, 8, sx + sw * 0.5, sy + sh * 0.5, sw * 0.72);
      bg.addColorStop(0, '#e5e7eb');
      bg.addColorStop(0.75, '#9ca3af');
      bg.addColorStop(1, '#374151');
      ctx.fillStyle = bg;
      ctx.fillRect(sx, sy, sw, sh);

      // Smooth 1928-1929 public-domain style B&W rubber-hose cartoon loop (steamboat wheel + dancing skeleton)
      const beat = calm ? 0 : t * 3.1; // Gentle smooth bounce, zero flashing
      const bounce = Math.abs(Math.sin(beat)) * 6;

      // Floor horizon line
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 88);
      ctx.lineTo(sx + sw, sy + 88);
      ctx.stroke();

      // Spinning Steamboat Captain's Wheel on right side of CRT
      const wx = sx + 106;
      const wy = sy + 64 - bounce * 0.35;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(calm ? 0.4 : Math.sin(t * 1.4) * 0.9);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
        ctx.stroke();
      }
      ctx.restore();

      // Dancing 1929 pie-eyed skeleton silhouette on left side of CRT
      const kx = sx + 48 + Math.sin(beat * 0.5) * 6;
      const ky = sy + 54 - bounce;
      ctx.strokeStyle = '#09090b';
      ctx.fillStyle = '#09090b';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      // Skull
      ctx.beginPath();
      ctx.arc(kx, ky - 20, 10, 0, Math.PI * 2);
      ctx.fill();
      // Classic pie-cut white eyes
      ctx.fillStyle = '#f3f4f6';
      ctx.beginPath();
      ctx.arc(kx - 3.5, ky - 21, 2.5, 0, Math.PI * 2);
      ctx.arc(kx + 3.5, ky - 21, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Spine & rib lines
      ctx.beginPath();
      ctx.moveTo(kx, ky - 10);
      ctx.lineTo(kx, ky + 14);
      ctx.moveTo(kx - 7, ky - 3);
      ctx.lineTo(kx + 7, ky - 3);
      ctx.moveTo(kx - 6, ky + 4);
      ctx.lineTo(kx + 6, ky + 4);
      // Rubber-hose waving arms
      const armWave = Math.sin(beat) * 11;
      ctx.moveTo(kx, ky - 6);
      ctx.quadraticCurveTo(kx - 14, ky - 10 + armWave, kx - 20, ky - 2 - armWave);
      ctx.moveTo(kx, ky - 6);
      ctx.quadraticCurveTo(kx + 14, ky - 10 - armWave, kx + 21, ky - 4 + armWave);
      // High-stepping legs
      const legKick = Math.sin(beat) * 9;
      ctx.moveTo(kx, ky + 14);
      ctx.lineTo(kx - 9, ky + 32 - Math.max(0, legKick));
      ctx.moveTo(kx, ky + 14);
      ctx.lineTo(kx + 9, ky + 32 - Math.max(0, -legKick));
      ctx.stroke();

      // Subtle CRT scanlines & faint film grain (no flicker)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let y = sy; y < sy + sh; y += 3) {
        ctx.fillRect(sx, y, sw, 1);
      }
      ctx.restore();

      // "1929 B&W" tiny bezel plate
      ctx.fillStyle = '#a8a29e';
      ctx.font = '800 8.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CRT • 1929 LOOP', tx + 82, ty + th - 2.5);
      ctx.restore();
    };

    const drawEasterEggProps = (ctx: CanvasRenderingContext2D, hovered: 'duck' | 'pennant' | 'crate' | null) => {
      ctx.save();

      // 1. "Echo the Lab-Coat Bat" Pennant on upper-left gym wall
      const pr = PROP_RECTS.pennant;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y + 4);
      ctx.lineTo(pr.x + pr.w, pr.y + pr.h * 0.5);
      ctx.lineTo(pr.x, pr.y + pr.h - 4);
      ctx.closePath();
      ctx.fillStyle = hovered === 'pennant' ? '#581c87' : '#3b0764';
      ctx.fill();
      ctx.lineWidth = hovered === 'pennant' ? 3 : 2;
      ctx.strokeStyle = hovered === 'pennant' ? '#fde047' : '#c084fc';
      ctx.stroke();

      // Tiny bat silhouette inside pennant
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.moveTo(pr.x + 26, pr.y + 30);
      ctx.quadraticCurveTo(pr.x + 14, pr.y + 18, pr.x + 10, pr.y + 32);
      ctx.quadraticCurveTo(pr.x + 18, pr.y + 34, pr.x + 26, pr.y + 35);
      ctx.quadraticCurveTo(pr.x + 34, pr.y + 34, pr.x + 42, pr.y + 32);
      ctx.quadraticCurveTo(pr.x + 38, pr.y + 18, pr.x + 26, pr.y + 30);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('ECHO THE', pr.x + 46, pr.y + 27);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '800 9.5px system-ui, sans-serif';
      ctx.fillText('LAB-COAT BAT', pr.x + 46, pr.y + 40);
      ctx.restore();

      // 2. Stenciled Wooden Crate: "HEY CLANKER: How Many Beach Balls Does One Squirrel Need?"
      const cr = PROP_RECTS.crate;
      ctx.save();
      ctx.fillStyle = hovered === 'crate' ? '#78350f' : '#5c2d0e';
      ctx.strokeStyle = hovered === 'crate' ? '#fde047' : '#a16207';
      ctx.lineWidth = hovered === 'crate' ? 2.6 : 2;
      ctx.beginPath();
      ctx.roundRect(cr.x, cr.y, cr.w, cr.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cr.x + 6, cr.y + 6, cr.w - 12, cr.h - 12);

      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('HEY CLANKER:', cr.x + cr.w / 2, cr.y + 23);
      ctx.font = '800 8px ui-monospace, monospace';
      ctx.fillText('How Many Beach Balls', cr.x + cr.w / 2, cr.y + 37);
      ctx.fillText('Does One Squirrel Need?', cr.x + cr.w / 2, cr.y + 50);
      ctx.restore();

      // 3. Scorer's Table + Collectible Yellow Room C105 Rubber Duck
      const dr = PROP_RECTS.duck;
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = hovered === 'duck' ? '#fde047' : '#64748b';
      ctx.lineWidth = hovered === 'duck' ? 2.6 : 2;
      ctx.beginPath();
      ctx.roundRect(dr.x, dr.y + 24, dr.w, 36, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCORER C105', dr.x + dr.w / 2, dr.y + 51);

      // Cute yellow rubber duck on table
      const dx = dr.x + dr.w / 2;
      const dy = dr.y + 20;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.6;
      // Body
      ctx.beginPath();
      ctx.ellipse(dx, dy + 6, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Head
      ctx.beginPath();
      ctx.arc(dx + 7, dy - 4, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Orange bill
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(dx + 16, dy - 3, 5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eye
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(dx + 9.5, dy - 6, 1.8, 0, Math.PI * 2);
      ctx.fill();
      if (progressRef.current.duckFound) {
        ctx.fillStyle = '#4ade80';
        ctx.font = '900 9px system-ui, sans-serif';
        ctx.fillText('★ FOUND', dx, dr.y + 7);
      }
      ctx.restore();

      ctx.restore();
    };

    const drawNorthWallAndHallway = (ctx: CanvasRenderingContext2D, s: GymSim, t: number, calm: boolean) => {
      const gx = 294;
      const gy = 8;
      const gw = 532;
      const gh = 166;

      ctx.save();
      ctx.beginPath();
      ctx.rect(gx, gy, gw, gh);
      ctx.clip();

      // Glowing Perspective Hallway behind the sliding north wall
      const hallGrad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
      hallGrad.addColorStop(0, '#090f1d');
      hallGrad.addColorStop(0.65, '#162138');
      hallGrad.addColorStop(1, '#27201a');
      ctx.fillStyle = hallGrad;
      ctx.fillRect(gx, gy, gw, gh);

      // Perspective architectural floor lines
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.lineWidth = 1.4;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + i * 56, gy + 12);
        ctx.lineTo(W / 2 + i * 94, gy + gh);
        ctx.stroke();
      }

      // Draw THREE CANONICAL OBSIDIAN SANCTUM ENGINE DOORWAYS
      HALLWAY_DOORS.forEach((door) => {
        const rect = HALLWAY_DOOR_RECTS[door.id];
        const isActive = s.hoveredDoor === door.id || s.nearDoor === door.id;
        const isCleared = progressRef.current.clearedChambers[door.id];
        const pal =
          door.id === 'heart'
            ? { core: '#E11D48', glow: '#FB7185', deep: '#4C0519', spark: '#FFE4E6' }
            : door.id === 'hand'
              ? { core: '#D97706', glow: '#FBBF24', deep: '#451A03', spark: '#FEF3C7' }
              : { core: '#0284C7', glow: '#22D3EE', deep: '#082F49', spark: '#CFFAFE' };

        ctx.save();
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + 62;
        const pulse = calm
          ? 0.65
          : 0.55 + 0.25 * Math.sin(t * 2.1 + (door.id === 'heart' ? 0 : door.id === 'hand' ? 2.1 : 4.2));

        // Obsidian Stone Archway Frame + Engine Rim Glow
        ctx.shadowColor = isCleared ? '#FBBF24' : pal.glow;
        ctx.shadowBlur = isActive ? 22 : 12 * pulse;
        ctx.fillStyle = '#161925';
        ctx.strokeStyle = isCleared ? '#FBBF24' : pal.glow;
        ctx.lineWidth = isActive ? 3.2 : 2.2;
        ctx.beginPath();
        ctx.moveTo(rect.x + 6, rect.y + rect.h - 2);
        ctx.lineTo(rect.x + 6, rect.y + 54);
        ctx.quadraticCurveTo(rect.x + 6, rect.y + 4, cx, rect.y + 4);
        ctx.quadraticCurveTo(rect.x + rect.w - 6, rect.y + 4, rect.x + rect.w - 6, rect.y + 54);
        ctx.lineTo(rect.x + rect.w - 6, rect.y + rect.h - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Carved Stone Columns (Left & Right)
        ctx.fillStyle = '#2A3042';
        ctx.fillRect(rect.x + 3, rect.y + 48, 12, 6);
        ctx.fillRect(rect.x + rect.w - 15, rect.y + 48, 12, 6);
        ctx.fillStyle = '#161925';
        ctx.strokeStyle = '#2A3042';
        ctx.lineWidth = 1.2;
        ctx.fillRect(rect.x + 5, rect.y + 54, 9, rect.h - 58);
        ctx.strokeRect(rect.x + 5, rect.y + 54, 9, rect.h - 58);
        ctx.fillRect(rect.x + rect.w - 14, rect.y + 54, 9, rect.h - 58);
        ctx.strokeRect(rect.x + rect.w - 14, rect.y + 54, 9, rect.h - 58);

        // Vaulted Obsidian Double Door Recess
        ctx.fillStyle = '#0B0D13';
        ctx.strokeStyle = '#2A3042';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(rect.x + 17, rect.y + rect.h - 6);
        ctx.lineTo(rect.x + 17, rect.y + 56);
        ctx.quadraticCurveTo(rect.x + 17, rect.y + 18, cx, rect.y + 18);
        ctx.quadraticCurveTo(rect.x + rect.w - 17, rect.y + 18, rect.x + rect.w - 17, rect.y + 56);
        ctx.lineTo(rect.x + rect.w - 17, rect.y + rect.h - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Ambient Radial Core Glow inside Recess
        const auraGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
        auraGrad.addColorStop(0, pal.glow + '66');
        auraGrad.addColorStop(0.55, pal.core + '30');
        auraGrad.addColorStop(1, 'rgba(11, 13, 19, 0)');
        ctx.fillStyle = auraGrad;
        ctx.fill();

        // Bolted Vertical Center Seam
        ctx.fillStyle = '#161925';
        ctx.fillRect(cx - 2.5, rect.y + 20, 5, rect.h - 28);

        // 4-Quadrant Radiating Energy Fissures (Arterial / Forge / Neural)
        ctx.save();
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = 0.52 + 0.32 * pulse;
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 10);
        ctx.quadraticCurveTo(cx - 24, cy - 22, cx - 30, cy - 34);
        ctx.moveTo(cx + 12, cy - 10);
        ctx.quadraticCurveTo(cx + 24, cy - 22, cx + 30, cy - 34);
        ctx.moveTo(cx - 12, cy + 10);
        ctx.quadraticCurveTo(cx - 24, cy + 20, cx - 32, cy + 32);
        ctx.moveTo(cx + 12, cy + 10);
        ctx.quadraticCurveTo(cx + 24, cy + 20, cx + 32, cy + 32);
        ctx.stroke();
        ctx.restore();

        // Apex Riveted Keystone Crest
        ctx.fillStyle = '#161925';
        ctx.strokeStyle = isCleared ? '#FBBF24' : pal.glow;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 16, rect.y + 1);
        ctx.lineTo(cx + 16, rect.y + 1);
        ctx.lineTo(cx + 12, rect.y + 20);
        ctx.lineTo(cx - 12, rect.y + 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.glow;
        ctx.beginPath();
        ctx.arc(cx, rect.y + 10.5, 3.4, 0, Math.PI * 2);
        ctx.fill();

        // Central Bolted Sanctum Medallion Ring
        ctx.fillStyle = pal.deep;
        ctx.strokeStyle = isCleared ? '#FBBF24' : pal.glow;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Dashed Inner Ritual Track
        ctx.save();
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 2.5]);
        ctx.beginPath();
        ctx.arc(cx, cy, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Canonical Engine Glyph Inside Medallion
        if (door.id === 'heart') {
          ctx.fillStyle = pal.core;
          ctx.strokeStyle = pal.glow;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy + 12);
          ctx.bezierCurveTo(cx - 15, cy + 3, cx - 14, cy - 11, cx, cy - 3);
          ctx.bezierCurveTo(cx + 14, cy - 11, cx + 15, cy + 3, cx, cy + 12);
          ctx.fill();
          ctx.stroke();
          // Incandescent EKG pulse line
          ctx.strokeStyle = pal.spark;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx - 10, cy + 1);
          ctx.lineTo(cx - 5, cy + 1);
          ctx.lineTo(cx - 2.5, cy - 4);
          ctx.lineTo(cx + 0.5, cy + 5);
          ctx.lineTo(cx + 3.5, cy - 1.5);
          ctx.lineTo(cx + 6, cy + 1);
          ctx.lineTo(cx + 10, cy + 1);
          ctx.stroke();
        } else if (door.id === 'hand') {
          // Raised gauntlet outline + glowing anvil base
          ctx.fillStyle = pal.core;
          ctx.strokeStyle = pal.glow;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(cx - 8, cy - 10, 16, 14, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pal.spark;
          ctx.beginPath();
          ctx.moveTo(cx - 9, cy + 4);
          ctx.lineTo(cx + 9, cy + 4);
          ctx.lineTo(cx + 6, cy + 8);
          ctx.lineTo(cx + 10, cy + 11);
          ctx.lineTo(cx - 10, cy + 11);
          ctx.lineTo(cx - 6, cy + 8);
          ctx.closePath();
          ctx.fill();
        } else {
          // Crowned dual brain hemispheres + central compass eye
          ctx.fillStyle = pal.spark;
          ctx.beginPath();
          ctx.arc(cx, cy - 13, 1.8, 0, Math.PI * 2);
          ctx.arc(cx - 6.5, cy - 11, 1.3, 0, Math.PI * 2);
          ctx.arc(cx + 6.5, cy - 11, 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pal.core;
          ctx.strokeStyle = pal.glow;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(cx - 5, cy + 1, 6, 9, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 5, cy + 1, 6, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Central All-Seeing Eye
          ctx.fillStyle = pal.deep;
          ctx.strokeStyle = pal.spark;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cx - 7, cy + 1);
          ctx.quadraticCurveTo(cx, cy - 4.5, cx + 7, cy + 1);
          ctx.quadraticCurveTo(cx, cy + 6.5, cx - 7, cy + 1);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#67E8F9';
          ctx.beginPath();
          ctx.arc(cx, cy + 1, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Door title & sub-label plaque
        ctx.fillStyle = 'rgba(11, 13, 19, 0.88)';
        ctx.fillRect(rect.x + 14, rect.y + 88, rect.w - 28, 36);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(door.doorName, cx, rect.y + 101);

        ctx.fillStyle = isCleared ? '#FBBF24' : pal.spark;
        ctx.font = '800 9px system-ui, sans-serif';
        ctx.fillText(isCleared ? 'SANCTUM CLEARED ✓' : 'CHAMBER I OPEN', cx, rect.y + 115);

        if (isActive) {
          ctx.fillStyle = '#FBBF24';
          ctx.font = '900 9px system-ui, sans-serif';
          ctx.fillText('[ CLICK OR SPACE ]', cx, rect.y + 131);
        }
        ctx.restore();
      });

      // Sliding Sealed North Gym Bulkhead Doors (slide left & right as wallOpenProgress goes 0 -> 1)
      if (s.wallOpenProgress < 0.995) {
        const slideOffset = s.wallOpenProgress * (gw * 0.52);
        const halfW = gw / 2;

        // Left sliding bulkhead panel
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.fillRect(gx - slideOffset, gy, halfW, gh);
        ctx.strokeRect(gx - slideOffset + 2, gy + 2, halfW - 4, gh - 4);

        // Right sliding bulkhead panel
        ctx.fillRect(gx + halfW + slideOffset, gy, halfW, gh);
        ctx.strokeRect(gx + halfW + slideOffset + 2, gy + 2, halfW - 4, gh - 4);

        // Center industrial seam & sealed text
        if (s.wallOpenProgress < 0.15) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '900 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SEALED NORTH GYM DIVIDER — DUNK ALL 3 PURE SPHERES', gx + gw / 2, gy + 126);
        }
      }

      ctx.restore();

      // Three Engine Indicator Emblems mounted above the north gym divider
      const count = countDunkedSpheres(s.dunked);
      const lampSpecs: Array<{ id: EngineSphereId; x: number; color: string; label: string }> = [
        { id: 'heart', x: gx + gw / 2 - 96, color: '#E11D48', label: 'HEART' },
        { id: 'hand', x: gx + gw / 2, color: '#D97706', label: 'HAND' },
        { id: 'brain', x: gx + gw / 2 + 96, color: '#0284C7', label: 'BRAIN' },
      ];
      ctx.save();
      ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(gx + gw / 2 - 155, 10, 310, 34, 9);
      ctx.fill();
      ctx.stroke();

      lampSpecs.forEach((lamp) => {
        const lit = s.dunked[lamp.id];
        ctx.beginPath();
        ctx.arc(lamp.x - 24, 27, 8, 0, Math.PI * 2);
        ctx.fillStyle = lit ? lamp.color : '#1e293b';
        if (lit) {
          ctx.shadowColor = lamp.color;
          ctx.shadowBlur = 12;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = lit ? '#fef08a' : '#475569';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = lit ? '#f8fafc' : '#64748b';
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(lamp.label, lamp.x - 11, 30.5);
      });

      ctx.fillStyle = count === 3 ? '#4ade80' : '#fcd34d';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${count}/3`, gx + gw / 2 + 145, 30.5);
      ctx.restore();
    };

    const drawSideBasketballHoop = (ctx: CanvasRenderingContext2D, swish: number) => {
      ctx.save();

      // Floor painted dunk/shoot key zone in front of right hoop
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(HOOP_X - 6, HOOP_Y, 106, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHOOT / DUNK', HOOP_X - 66, HOOP_Y + 4);
      ctx.restore();

      // Wall-bolted heavy steel brackets on right gym wall
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.fillRect(HOOP_X + 26, HOOP_Y - 54, 42, 14);
      ctx.fillRect(HOOP_X + 26, HOOP_Y + 40, 42, 14);

      // Generous white/acrylic backboard mounted vertically along right wall
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(HOOP_X + 18, HOOP_Y - 72, 15, 144, 4);
      ctx.fill();
      ctx.stroke();

      // Swishing mesh net beneath orange rim
      const netSway = Math.sin(swish * Math.PI * 4) * swish * 9;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 1.8;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(HOOP_X - 24 + i * 7, HOOP_Y + 4);
        ctx.quadraticCurveTo(HOOP_X - 10 + netSway, HOOP_Y + 26, HOOP_X - 18 + i * 5 + netSway, HOOP_Y + 44);
        ctx.stroke();
      }

      // Bright oversized orange basketball rim
      ctx.beginPath();
      ctx.ellipse(HOOP_X - 6, HOOP_Y, 28, 34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.strokeStyle = '#fdba74';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    };

    const drawAvatar = (ctx: CanvasRenderingContext2D, s: GymSim) => {
      const av = s.avatar;
      const stride = Math.sin(av.walkPhase) * 4.5;

      ctx.save();
      ctx.translate(av.x, av.y);

      // Contact shadow
      ctx.fillStyle = 'rgba(10, 8, 6, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated sneakers
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(-8, 11 + stride * 0.5, 6.5, 4.2, 0, 0, Math.PI * 2);
      ctx.ellipse(8, 11 - stride * 0.5, 6.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Torso (Room C105 lab hoodie / jacket)
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-15, -10, 30, 22, 9);
      ctx.fill();
      ctx.stroke();

      // Raised hands if carrying a beach ball
      ctx.fillStyle = '#fde68a';
      if (av.carryingId !== null) {
        ctx.beginPath();
        ctx.arc(-14, -14, 5, 0, Math.PI * 2);
        ctx.arc(14, -14, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(-16, 2 - stride * 0.4, 4.5, 0, Math.PI * 2);
        ctx.arc(16, 2 + stride * 0.4, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expressive head
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -14, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cap/hair tuft
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -18, 12, Math.PI, Math.PI * 2);
      ctx.fill();

      // Eyes looking in facing direction
      const lookX = av.facingX * 3.2;
      const lookY = av.facingY * 2.2;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-4.2 + lookX, -13 + lookY, 2.1, 0, Math.PI * 2);
      ctx.arc(4.2 + lookX, -13 + lookY, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = simRef.current;
      const t = now / 1000;
      const calm = calmLightsRef.current;

      ctx.save();
      // 1. Dark Gymnasium Wall & Bleacher Deck Background
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, W, H);

      // Subtle bleacher wood steps left & right
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(16, 8, 272, 166);
      ctx.fillRect(832, 8, 272, 166);

      // 2. Hardwood Maple Gymnasium Floor
      const floorGrad = ctx.createLinearGradient(0, COURT_TOP, 0, COURT_BOTTOM);
      floorGrad.addColorStop(0, '#a16207');
      floorGrad.addColorStop(0.5, '#b4741a');
      floorGrad.addColorStop(1, '#854d0e');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(COURT_LEFT, COURT_TOP, COURT_RIGHT - COURT_LEFT + 44, COURT_BOTTOM - COURT_TOP);

      // Wood plank striping
      for (let py = COURT_TOP; py < COURT_BOTTOM; py += 18) {
        ctx.fillStyle = (Math.floor(py / 18) % 2 === 0) ? 'rgba(254, 243, 199, 0.08)' : 'rgba(69, 26, 3, 0.1)';
        ctx.fillRect(COURT_LEFT, py, COURT_RIGHT - COURT_LEFT + 44, 17);
      }

      // Painted gym court lines & center circle
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(COURT_LEFT + 6, COURT_TOP + 6, COURT_RIGHT - COURT_LEFT + 30, COURT_BOTTOM - COURT_TOP - 12);
      ctx.beginPath();
      ctx.arc(W * 0.49, (COURT_TOP + COURT_BOTTOM) / 2, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 251, 235, 0.22)';
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROOM C105', W * 0.49, (COURT_TOP + COURT_BOTTOM) / 2 + 6);

      // 3. Gentle Pulsing Engine Wall Sconces (<1.2 Hz sinusoidal, WCAG 2.3.1 safe)
      const sconcePulse = calm ? 0.5 : 0.42 + 0.24 * Math.sin(t * Math.PI * 2 * 0.42);
      const sconces = [
        { x: 288, y: 178, col: `rgba(225, 29, 72, ${sconcePulse.toFixed(2)})` },
        { x: 560, y: 178, col: `rgba(245, 158, 11, ${sconcePulse.toFixed(2)})` },
        { x: 832, y: 178, col: `rgba(56, 189, 248, ${sconcePulse.toFixed(2)})` },
      ];
      sconces.forEach((sc) => {
        const g = ctx.createRadialGradient(sc.x, sc.y, 4, sc.x, sc.y, 110);
        g.addColorStop(0, sc.col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 110, 0, Math.PI * 2);
        ctx.fill();
      });

      // 4. Overhead Rotating Mirror / Disco-Ball Diamond Light Flecks (<1.2 Hz smooth drift)
      if (!calm) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(COURT_LEFT, COURT_TOP, COURT_RIGHT - COURT_LEFT + 44, COURT_BOTTOM - COURT_TOP);
        ctx.clip();
        for (const f of s.flecks) {
          const fx = f.baseX + Math.sin(t * f.speedX * Math.PI * 2 + f.phase) * f.rx;
          const fy = f.baseY + Math.cos(t * f.speedY * Math.PI * 2 + f.phase * 1.3) * f.ry;
          const alpha = 0.14 + 0.12 * Math.sin(t * 0.55 * Math.PI * 2 + f.phase);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(Math.PI / 4 + t * 0.35);
          ctx.fillStyle = `hsla(${f.hue}, 95%, 82%, ${alpha.toFixed(3)})`;
          ctx.fillRect(-f.size / 2, -f.size / 2, f.size, f.size);
          ctx.restore();
        }
        ctx.restore();
      }

      // 5. North Gym Divider, Revealed Three-Door Hallway, Retro CRT TV, and Easter Egg Props
      drawNorthWallAndHallway(ctx, s, t, calm);
      drawEasterEggProps(ctx, s.hoveredProp);
      drawRetroCrtTv(ctx, t, calm);

      // 6. Side-Bolted Basketball Hoop on Right Wall
      drawSideBasketballHoop(ctx, s.netSwish);

      // 7. Touch/Drag Navigation Marker
      if (s.dragTarget.active) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.dragTarget.x, s.dragTarget.y, 14, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 8. Depth-Sorted Floor Beach Balls + Avatar + Airborne/Carried Ball
      const floorBalls = s.balls
        .filter((b) => !b.dunked && !b.inFlight && b.id !== s.avatar.carryingId)
        .sort((a, b) => a.y - b.y);

      let avatarDrawn = false;
      for (const b of floorBalls) {
        if (!avatarDrawn && b.y > s.avatar.y) {
          drawAvatar(ctx, s);
          avatarDrawn = true;
        }
        drawBeachBall(ctx, b);
      }
      if (!avatarDrawn) {
        drawAvatar(ctx, s);
      }

      // Draw carried ball visibly overhead/in front + faint aim arc guide
      if (s.avatar.carryingId !== null) {
        const carried = s.balls.find((b) => b.id === s.avatar.carryingId);
        if (carried) {
          ctx.save();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(carried.x, carried.y - carried.z * 0.85);
          ctx.quadraticCurveTo(
            (carried.x + HOOP_X) / 2,
            Math.min(carried.y, HOOP_Y) - 110,
            HOOP_X - 4,
            HOOP_Y
          );
          ctx.stroke();
          ctx.restore();
          drawBeachBall(ctx, carried);
        }
      }

      // Draw balls currently arcing through the air
      for (const b of s.balls) {
        if (b.inFlight) drawBeachBall(ctx, b);
      }

      // 9. Celebration Particles
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      stepPhysics(dt);
      render(now);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isSubRoomActive, launchCarriedBall, onProgressChange, showToast, spawnBurst, updateCarryingHud]);

  const activeAirlockDoor: HallwayDoorMeta | null = airlockDoorId
    ? HALLWAY_DOORS.find((d) => d.id === airlockDoorId) ?? null
    : null;

  const handleShardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAirlockDoor) return;
    const isValid = await verifyKeystoneShard(activeAirlockDoor.id, shardInput);
    if (isValid) {
      setShardStatus('verified');
      const next: GymQuestProgress = {
        ...progressRef.current,
        clearedChambers: {
          ...progressRef.current.clearedChambers,
          [activeAirlockDoor.id]: true,
        },
      };
      saveGymQuestProgress(next);
      onProgressChange(next);
      sfxSolidSphereChime(3);
    } else {
      setShardStatus('invalid');
    }
  };

  const dunkedCount = countDunkedSpheres(questProgress.dunked);

  return (
    <div
      id="after-hours-gym-modal"
      className="gym-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gym-modal-title"
    >
      <div className="gym-modal-shell">
        {/* TOP GYMNASIUM CONTROL BAR */}
        <header className="gym-topbar">
          <div className="gym-title-cluster">
            <h2 id="gym-modal-title" className="gym-title">
              ROOM C105 AFTER-HOURS GYMNASIUM
            </h2>
            <div className="gym-sphere-counters" aria-label="Engine Spheres Dunked">
              <span className={`gym-sphere-chip chip-heart ${questProgress.dunked.heart ? 'chip-heart-lit' : ''}`}>
                <SanctumEngineIcon engine="heart" className="sanctum-hud-svg" />
                <span>{questProgress.dunked.heart ? '1/3 Crimson' : 'Crimson'}</span>
              </span>
              <span className={`gym-sphere-chip chip-hand ${questProgress.dunked.hand ? 'chip-hand-lit' : ''}`}>
                <SanctumEngineIcon engine="hand" className="sanctum-hud-svg" />
                <span>{questProgress.dunked.hand ? '2/3 Amber' : 'Amber'}</span>
              </span>
              <span className={`gym-sphere-chip chip-brain ${questProgress.dunked.brain ? 'chip-brain-lit' : ''}`}>
                <SanctumEngineIcon engine="brain" className="sanctum-hud-svg" />
                <span>{questProgress.dunked.brain ? '3/3 Cobalt' : 'Cobalt'}</span>
              </span>
              <span className="gym-total-chip">{dunkedCount}/3 Locked</span>
              {questProgress.clearedChambers.heart && (
                <span className="gym-heart-cleared-badge">
                  <SanctumEngineIcon engine="heart" className="sanctum-hud-svg" />
                  <span>Heart Door: CLEARED</span>
                  <button
                    type="button"
                    className="gym-replay-barnyard-btn"
                    onClick={() => enterBarnyardLayer('heart')}
                  >
                    Replay Barnyard Layer
                  </button>
                </span>
              )}
              {questProgress.clearedChambers.hand && (
                <span className="gym-hand-cleared-badge">
                  <SanctumEngineIcon engine="hand" className="sanctum-hud-svg" />
                  <span>Hand Door: CLEARED</span>
                  <button
                    type="button"
                    className="gym-replay-barnyard-btn"
                    onClick={() => enterBarnyardLayer('hand')}
                  >
                    Replay Barnyard Layer
                  </button>
                </span>
              )}
              {questProgress.clearedChambers.brain && (
                <span className="gym-brain-cleared-badge">
                  <SanctumEngineIcon engine="brain" className="sanctum-hud-svg" />
                  <span>Brain Door: CLEARED</span>
                  <button
                    type="button"
                    className="gym-replay-barnyard-btn"
                    onClick={() => enterBarnyardLayer('brain')}
                  >
                    Replay Barnyard Layer
                  </button>
                </span>
              )}
              {questProgress.clearedChambers.heart &&
                questProgress.clearedChambers.hand &&
                questProgress.clearedChambers.brain && (
                  <span className="gym-all-cleared-badge">ALL 3 DOORS CLEARED</span>
                )}
            </div>
          </div>

          <div className="gym-toolbar-actions">
            <button
              type="button"
              className={`gym-tool-btn ${calmLights ? 'gym-tool-active' : ''}`}
              onClick={() => setCalmLights((prev) => !prev)}
              aria-pressed={calmLights}
            >
              🌙 Calm Lights
            </button>
            <button
              type="button"
              className={`gym-tool-btn ${muted ? 'gym-tool-active' : ''}`}
              onClick={() => setMuted((prev) => !prev)}
              aria-pressed={muted}
            >
              {muted ? '🔇 Muted' : '🔇 Mute Audio'}
            </button>
            <button type="button" className="gym-tool-btn" onClick={handleResetBalls}>
              Reset Balls
            </button>
            <button type="button" className="gym-exit-btn" onClick={onClose}>
              ✖ Back to Game
            </button>
          </div>
        </header>

        {/* FULL-PANEL INTERACTIVE 2D GYMNASIUM CANVAS */}
        <div className="gym-canvas-stage">
          <canvas
            ref={canvasRef}
            id="after-hours-gym-canvas"
            width={W}
            height={H}
            className="gym-canvas"
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
          />

          {toastMsg && (
            <div className="gym-toast" role="status">
              {toastMsg}
            </div>
          )}

          {/* COMPACT TOUCH / KEYBOARD ACTION BAR (NEVER BLOCKS COURT) */}
          <div className="gym-bottom-bar">
            <div className="gym-controls-hint">
              {carryingLabel
                ? `Holding: ${carryingLabel} — Press Space / E or walk to the right hoop to shoot!`
                : nearDoorHint
                  ? 'Standing at Engine Door — Press Space / E or Click Door to open Airlock'
                  : 'Move: WASD / Arrows or Tap-and-Drag • Click bleachers for Room C105 secrets'}
            </div>
            <div className="gym-action-buttons">
              <button
                type="button"
                className="gym-action-btn"
                onClick={tryManualAction}
              >
                {nearDoorHint
                  ? 'Inspect Engine Door'
                  : carryingLabel
                    ? '🏀 Shoot / Toss [Space]'
                    : '✋ Grab Nearest Ball [Space]'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CHAMBER AIRLOCK MODAL (THREE HALLWAY DOORS) */}
      {activeAirlockDoor && (
        <div
          id="chamber-airlock-modal"
          className="modal airlock-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="airlock-door-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAirlockDoorId(null);
          }}
        >
          <div className={`airlock-card airlock-${activeAirlockDoor.id}`}>
            <div className="airlock-header">
              <div className="airlock-title-wrap">
                <AirlockDoorEmblem
                  doorId={activeAirlockDoor.id}
                  cleared={questProgress.clearedChambers[activeAirlockDoor.id]}
                />
                <div>
                  <div className="airlock-eyebrow">
                    {activeAirlockDoor.doorNumber} • {activeAirlockDoor.engineLabel}
                  </div>
                  <h3 id="airlock-door-heading" className="airlock-heading">
                    {activeAirlockDoor.doorName}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                className="door-close-btn"
                onClick={() => setAirlockDoorId(null)}
              >
                Close Airlock
              </button>
            </div>

            <div className="airlock-status-badge">{activeAirlockDoor.badgeText}</div>

            <p className="airlock-lore">{activeAirlockDoor.loreInscription}</p>

            <form className="airlock-shard-form" onSubmit={handleShardSubmit}>
              <label htmlFor="keystone-shard-input" className="airlock-shard-label">
                Keystone Shard Verification (SHA-256 Gate Lock)
              </label>
              <div className="door-key-form">
                <input
                  ref={shardInputRef}
                  id="keystone-shard-input"
                  type="text"
                  className="door-key-input"
                  placeholder={activeAirlockDoor.shardPrompt}
                  value={shardInput}
                  onChange={(e) => {
                    setShardInput(e.target.value);
                    if (shardStatus === 'invalid') setShardStatus('idle');
                  }}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button type="submit" className="door-unlock-btn">
                  Verify Shard
                </button>
              </div>

              {shardStatus === 'verified' && (
                <div className="airlock-verified-msg" role="status">
                  Keystone Shard Verified — {activeAirlockDoor.engineLabel} resonance recorded for the Next Wave.
                </div>
              )}
              {shardStatus === 'invalid' && (
                <div className="door-error-msg" role="alert">
                  Shard hash did not match this Engine lock. Keep exploring Room C105 and Unbroken Press.
                </div>
              )}
            </form>

            <div className="airlock-footer-actions">
              <a
                href={SANCTUM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="door-chamber-link"
              >
                Inspect the Grand Vault Preview →
              </a>
              <button
                type="button"
                className="door-secondary-btn"
                onClick={() => setAirlockDoorId(null)}
              >
                Return to Hallway
              </button>
            </div>
          </div>
        </div>
      )}
      {/* DOOR 1 — HEART CHAMBER I ("THE TRIAGE PARLOR & CLANKER OVERRIDE") + DETOUR LABYRINTH */}
      {heartChamberOpen && (
        <HeartChamberModal
          questProgress={questProgress}
          calmLights={calmLights}
          muted={muted}
          onToggleCalmLights={() => setCalmLights((prev) => !prev)}
          onToggleMuted={() => setMuted((prev) => !prev)}
          onProgressChange={onProgressChange}
          onReturnToHallway={() => setHeartChamberOpen(false)}
          onAdvanceToBarnyard={(heartParams) =>
            enterBarnyardLayer('heart', { heartParams })
          }
        />
      )}
      {/* DOOR 2 — HAND CHAMBER I ("THE BOILER-LINE THRUSTER RIG & BREAKROOM CUP TOSS") */}
      {handChamberOpen && (
        <HandChamberModal
          questProgress={questProgress}
          calmLights={calmLights}
          muted={muted}
          onToggleCalmLights={() => setCalmLights((prev) => !prev)}
          onToggleMuted={() => setMuted((prev) => !prev)}
          onProgressChange={onProgressChange}
          onReturnToHallway={() => setHandChamberOpen(false)}
          onAdvanceToBarnyard={(handParams) =>
            enterBarnyardLayer('hand', { handParams })
          }
        />
      )}
      {/* DOOR 3 — BRAIN CHAMBER I ("THE WAVE-9 TELEMETRY OBSERVATORY & PUNNETT ARRAY") */}
      {brainChamberOpen && (
        <BrainChamberModal
          questProgress={questProgress}
          calmLights={calmLights}
          muted={muted}
          onToggleCalmLights={() => setCalmLights((prev) => !prev)}
          onToggleMuted={() => setMuted((prev) => !prev)}
          onProgressChange={onProgressChange}
          onReturnToHallway={() => setBrainChamberOpen(false)}
          onAdvanceToBarnyard={() => enterBarnyardLayer('brain')}
        />
      )}
      {/* LAYER 2 — "THE PULL-STRING BARNYARD PARLOUR" (CLASSIC 'THE COW SAYS MOO' WHEEL) */}
      {barnyardEngine !== null && (
        <BarnyardParlourModal
          activeEngine={barnyardEngine}
          questProgress={questProgress}
          calmLights={calmLights}
          muted={muted}
          heartMintParams={barnyardHeartParams}
          handMintParams={barnyardHandParams}
          onToggleCalmLights={() => setCalmLights((prev) => !prev)}
          onToggleMuted={() => setMuted((prev) => !prev)}
          onProgressChange={onProgressChange}
          onReturnToHallway={() => setBarnyardEngine(null)}
        />
      )}
    </div>
  );
}
