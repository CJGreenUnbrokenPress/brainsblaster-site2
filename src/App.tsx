/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CARDS, FlashcardData, MODULE_CONFIG } from './data/cards';
import { DoorId, IN_GAME_FIELD_CLUE } from './data/doors';
import {
  GymQuestProgress,
  loadGymQuestProgress,
  shouldBypassThresholdCurtain,
} from './data/gymQuest';
import ThresholdCurtain from './components/ThresholdCurtain';
import AfterHoursGymModal from './components/AfterHoursGymModal';
import ThreeDoorsHub from './components/ThreeDoorsHub';
import {
  BlasterIcon,
  CheckNodeIcon,
  ChronoAwardIcon,
  CompassClueIcon,
  CrossHazardIcon,
  DeckCardsIcon,
  FlameStreakIcon,
  HeartShieldIcon,
  KeyBulkheadIcon,
  LockShieldIcon,
  MedalRankIcon,
  PauseClockIcon,
  PortalGatewayIcon,
  ResetOrbitIcon,
  ScrollBoardIcon,
  TrophyIcon,
} from './components/GameIcons';
import { auth, signInWithGooglePopup } from './firebase';
import {
  createLiveSession,
  finishLiveSession,
  isValidInitials,
  LiveSessionEntry,
  PlayScoreEntry,
  recordPlayScore,
  sanitizeInitialsInput,
  subscribeLiveSessions,
  subscribeTop50Scores,
  updateLiveSessionHeartbeat,
} from './services/leaderboard';
import {
  sfxClusterBonus,
  sfxCoreGrind,
  sfxCountdownTick,
  sfxHullReset,
  sfxLaserGood,
  sfxTimeUp,
  sfxWrongBuzz,
} from './utils/audio';

const W = 1120;
const H = 680;
const CX = W / 2;
const CY = H / 2;
const CORE_R = 136;
const SHIELD_DURATION = 10.0;
const CORE_GRAVITY = 16.5;
const MAX_ASTEROID_SPEED = 92;
const WRONG_HIT_GOLD_PENALTY = 100;
const ROUND_DURATION = 120;
const MAX_WRONG_ANSWERS = 25;

enum AppMode {
  GAME = 'GAME',
  STUDY = 'STUDY',
}

enum LeaderboardTab {
  TOP50 = 'TOP50',
  TOP10 = 'TOP10',
  LIVE = 'LIVE',
}

interface Vertex {
  ang: number;
  rad: number;
}

interface Crater {
  ox: number;
  oy: number;
  r: number;
}

interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  rotSpd: number;
  text: string;
  correct: boolean;
  verts: Vertex[];
  craters: Crater[];
  grindTimer: number;
  grindDir: number;
  grindCooldown: number;
  spawnT: number;
}

interface Laser {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  color?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  emoji: string;
  size?: number;
}

interface VectorSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface RockDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpd: number;
  size: number;
  life: number;
  maxLife: number;
  sides: number;
  tone: string;
  rim: string;
}

interface GoldOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  maxLife: number;
  trail: { x: number; y: number }[];
}

interface ImpactFlash {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ChainArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  seed: number;
}

interface AmbientMeteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  len: number;
}

interface Floater {
  x: number;
  y: number;
  timer: number;
  kind: 'miss' | 'grind' | 'cluster';
  label?: string;
  stepIndex?: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  tw: number;
  depth: number;
  color: string;
}

interface GameSimState {
  queue: number[];
  currentCard: FlashcardData;
  asteroids: Asteroid[];
  lasers: Laser[];
  shockwaves: Shockwave[];
  particles: Particle[];
  sparks: VectorSpark[];
  debris: RockDebris[];
  goldOrbs: GoldOrb[];
  flashes: ImpactFlash[];
  chainArcs: ChainArc[];
  meteors: AmbientMeteor[];
  meteorCooldown: number;
  floaters: Floater[];
  score: number;
  streak: number;
  bestStreak: number;
  cardsClearedTotal: number;
  wrongHits: number;
  timeLeft: number;
  lastDisplaySec: number;
  shake: number;
  corePulse: number;
  shieldTimer: number;
  coreGrindFlash: number;
  hitsThisCard: number;
  roundLocked: boolean;
  isWon: boolean;
  bannerMsg: string;
  bannerColor: string;
  bannerTimer: number;
  pointerPos: {
    active: boolean;
    x: number;
    y: number;
  };
  padCursor: {
    active: boolean;
    x: number;
    y: number;
    cooldown: number;
    navCooldown: number;
  };
}

function LifeBarSvg({
  livesLeft,
  maxLives,
}: {
  livesLeft: number;
  maxLives: number;
}) {
  const activeColor =
    livesLeft > 16 ? '#4ade80' : livesLeft > 8 ? '#facc15' : '#ef4444';

  return (
    <svg viewBox="0 0 150 14" className="life-bar-svg" aria-hidden="true" focusable="false">
      {Array.from({ length: maxLives }, (_, idx) => {
        const filled = idx < livesLeft;
        return (
          <rect
            key={idx}
            x={(1.5 + idx * 5.92).toFixed(2)}
            y="2"
            width="4.4"
            height="10"
            rx="1.2"
            fill={filled ? activeColor : '#0b1120'}
            stroke={filled ? 'rgba(255,255,255,0.22)' : '#334155'}
            strokeWidth="0.6"
          />
        );
      })}
    </svg>
  );
}

function formatCountdown(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function getTimerPhaseClass(displaySec: number): string {
  if (displaySec > 60) return 'timer-green';
  if (displaySec > 30) return 'timer-yellow';
  if (displaySec > 15) return 'timer-red';
  return 'timer-blink-red';
}

function CountdownClockIcon({
  remainingSec,
  totalSec,
}: {
  remainingSec: number;
  totalSec: number;
}) {
  const ratio = Math.max(0, Math.min(1, remainingSec / totalSec));
  const elapsedAngle = (1 - ratio) * Math.PI * 2;
  const handX = 12 + Math.sin(elapsedAngle) * 6.4;
  const handY = 13 - Math.cos(elapsedAngle) * 6.4;

  // Pie-wedge path representing remaining time on the clock face
  const r = 7.4;
  const endAng = -Math.PI / 2 + elapsedAngle;
  const startX = 12 + Math.cos(endAng) * r;
  const startY = 13 + Math.sin(endAng) * r;
  const largeArc = ratio > 0.5 ? 1 : 0;
  const wedgePath =
    ratio >= 0.999
      ? `M 12 ${13 - r} A ${r} ${r} 0 1 1 11.99 ${13 - r} Z`
      : ratio <= 0.001
        ? ''
        : `M 12 13 L ${startX.toFixed(2)} ${startY.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 12 ${13 - r} Z`;

  return (
    <svg viewBox="0 0 24 24" className="clock-icon" aria-hidden="true" focusable="false">
      {/* Stopwatch top button & ears */}
      <line x1="9.5" y1="2" x2="14.5" y2="2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <line x1="12" y1="2" x2="12" y2="4.2" stroke="currentColor" strokeWidth="2.1" />
      <line x1="18.2" y1="5.2" x2="19.8" y2="3.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {/* Outer clock bezel */}
      <circle cx="12" cy="13" r="9.2" fill="rgba(6, 9, 19, 0.55)" stroke="currentColor" strokeWidth="2.1" />
      {/* Remaining-time sweep sector */}
      {wedgePath && <path d={wedgePath} fill="currentColor" opacity="0.28" />}
      {/* Sweeping countdown hand */}
      <line
        x1="12"
        y1="13"
        x2={handX.toFixed(2)}
        y2={handY.toFixed(2)}
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="12" cy="13" r="1.4" fill="currentColor" />
    </svg>
  );
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeCraggyShape(points = 11): Vertex[] {
  const verts: Vertex[] = [];
  for (let i = 0; i < points; i++) {
    const ang = (i / points) * Math.PI * 2;
    const rad = 0.84 + Math.random() * 0.24;
    verts.push({ ang, rad });
  }
  return verts;
}

function makeAsteroidCraters(): Crater[] {
  // Uniform rocky surface craters placed near asteroid perimeter so center text stays crystal clear
  return [0, 1, 2].map((i) => {
    const ang = (i * Math.PI * 2) / 3 + Math.random() * 1.1;
    const dist = 0.44 + Math.random() * 0.22;
    return {
      ox: Math.cos(ang) * dist,
      oy: Math.sin(ang) * dist,
      r: 0.11 + Math.random() * 0.08,
    };
  });
}

function calcUnevenGrindPenalty(totalGold: number): { penalty: number; pctLabel: string } {
  // Compute an unpredictable odd ("uneven") integer representing 5% to 15% of total gold.
  // When gold is < 20 (e.g. 0 at mission start), use a 100-gold baseline so an uneven 5..15 penalty still applies.
  const base = totalGold >= 20 ? totalGold : 100;
  const pct = 0.05 + Math.random() * 0.1;
  const minBound = Math.max(1, Math.floor(base * 0.05));
  const maxBound = Math.max(minBound + 2, Math.ceil(base * 0.15));

  // Collect all odd ("uneven") integers in [minBound, maxBound]
  const oddCandidates: number[] = [];
  for (let v = minBound; v <= maxBound; v++) {
    if (v % 2 !== 0) {
      oddCandidates.push(v);
    }
  }

  let penalty: number;
  if (oddCandidates.length > 0) {
    penalty = oddCandidates[Math.floor(Math.random() * oddCandidates.length)];
  } else {
    const raw = Math.max(1, Math.round(base * pct));
    penalty = raw % 2 !== 0 ? raw : raw + 1;
  }

  const shownPct =
    totalGold >= 20
      ? Math.max(5, Math.min(15, Math.round((penalty / totalGold) * 100)))
      : Math.max(5, Math.min(15, Math.round((penalty / 100) * 100)));

  return {
    penalty,
    pctLabel: `${shownPct}%`,
  };
}

function GoldCoinPilesIcon({ className }: { className?: string }) {
  const gradId = useId();

  const renderStack = (cx: number, baseY: number, count: number, rx: number, ry: number) => {
    const coins: React.ReactNode[] = [];
    const stepY = 3.1;
    const rimH = 2.0;
    for (let i = 0; i < count; i++) {
      const cy = baseY - i * stepY;
      coins.push(
        <g key={`${cx}-${i}`}>
          <path
            d={`M ${cx - rx} ${cy} L ${cx - rx} ${cy + rimH} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy + rimH} L ${cx + rx} ${cy} Z`}
            fill="#b45309"
            stroke="#78350f"
            strokeWidth="0.85"
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill={`url(#${gradId})`}
            stroke="#92400e"
            strokeWidth="0.85"
          />
          <ellipse
            cx={cx}
            cy={cy - 0.15}
            rx={rx * 0.68}
            ry={ry * 0.58}
            fill="none"
            stroke="#fef08a"
            strokeWidth="0.65"
            opacity="0.85"
          />
        </g>
      );
    }
    return coins;
  };

  return (
    <svg
      viewBox="0 0 38 28"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      {/* Left pile of gold coins (3 stacked) */}
      {renderStack(9.2, 22.2, 3, 6.6, 2.5)}
      {/* Right pile of gold coins (4 stacked) */}
      {renderStack(28.8, 22.2, 4, 6.6, 2.5)}
      {/* Center tall pile of gold coins (5 stacked) */}
      {renderStack(19.0, 23.8, 5, 7.2, 2.7)}
      {/* Gleaming sparkle at crest of coin piles */}
      <path
        d="M 19 2.2 L 19.8 4.4 L 22 5.2 L 19.8 6.0 L 19 8.2 L 18.2 6.0 L 16 5.2 L 18.2 4.4 Z"
        fill="#fef9c3"
      />
    </svg>
  );
}

function drawCanvasCoinPile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const drawStack = (sx: number, baseY: number, count: number, rx: number, ry: number) => {
    const step = 3.2;
    const rim = 2.0;
    for (let i = 0; i < count; i++) {
      const y = baseY - i * step;
      // 3D coin cylinder edge
      ctx.beginPath();
      ctx.moveTo(sx - rx, y);
      ctx.lineTo(sx - rx, y + rim);
      ctx.ellipse(sx, y + rim, rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(sx + rx, y);
      ctx.closePath();
      ctx.fillStyle = '#b45309';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#78350f';
      ctx.stroke();

      // Coin top face
      ctx.beginPath();
      ctx.ellipse(sx, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.lineWidth = 0.95;
      ctx.strokeStyle = '#92400e';
      ctx.stroke();

      // Specular inner rim highlight
      ctx.beginPath();
      ctx.ellipse(sx - 0.6, y - 0.3, rx * 0.58, ry * 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
    }
  };

  drawStack(-7.5, 5.5, 2, 5.2, 2.1);
  drawStack(7.5, 5.5, 3, 5.2, 2.1);
  drawStack(0, 7.0, 4, 5.8, 2.3);

  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildAsteroidsForCard(card: FlashcardData, excludeWrongTexts?: Set<string>): Asteroid[] {
  // Gather all possible wrong distractors across the deck + card's non-example
  const allWrongCandidates: string[] = [card.nonExample];
  for (const other of CARDS) {
    if (other.id !== card.id) {
      allWrongCandidates.push(other.def, other.example);
    }
  }

  // Prefer fresh wrong options that weren't just shown before a miss-hit
  const freshWrong = excludeWrongTexts
    ? allWrongCandidates.filter((txt) => !excludeWrongTexts.has(txt))
    : allWrongCandidates;
  const wrongSource = freshWrong.length >= 4 ? freshWrong : allWrongCandidates;
  const chosenWrong = shuffle(Array.from(new Set(wrongSource))).slice(0, 4);

  // Always 2 Correct answers + 4 Wrong answers, shuffled into new positions
  const pool = shuffle([
    { text: card.def, correct: true },
    { text: card.example, correct: true },
    ...chosenWrong.map((text) => ({ text, correct: false })),
  ]);

  // Outer perimeter slots well clear of the center shield so gravity pulls them in gradually
  const slots = shuffle([
    { x: 162, y: 132 },
    { x: 958, y: 132 },
    { x: 162, y: 548 },
    { x: 958, y: 548 },
    { x: 352, y: 102 },
    { x: 768, y: 578 },
  ]);

  return pool.map((item, idx) => {
    const pos = slots[idx];
    const x = pos.x + (Math.random() - 0.5) * 24;
    const y = pos.y + (Math.random() - 0.5) * 18;

    // Give each asteroid a gentle orbital/tangential drift so low-level gravity spirals it inward
    const dx = x - CX;
    const dy = y - CY;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    const orbitDir = Math.random() < 0.5 ? 1 : -1;
    const tx = -ny * orbitDir;
    const ty = nx * orbitDir;
    const tangSpd = 24 + Math.random() * 14;
    const radDrift = (Math.random() - 0.55) * 10;

    return {
      x,
      y,
      vx: tx * tangSpd + nx * radDrift,
      vy: ty * tangSpd + ny * radDrift,
      r: 76,
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.45,
      text: item.text,
      correct: item.correct,
      verts: makeCraggyShape(11),
      craters: makeAsteroidCraters(),
      grindTimer: 0,
      grindDir: orbitDir,
      grindCooldown: 0,
      spawnT: 0,
    };
  });
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nextCardTimeoutRef = useRef<number | null>(null);
  const starsRef = useRef<Star[]>(
    Array.from({ length: 110 }, (_, idx) => {
      const palette = ['#e2e8f0', '#bae6fd', '#fef08a', '#cbd5e1', '#7dd3fc'];
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.7 + Math.random() * 1.9,
        tw: Math.random() * 6.28,
        depth: 0.35 + (idx % 4) * 0.22,
        color: palette[idx % palette.length],
      };
    })
  );

  const [mode, setMode] = useState<AppMode>(AppMode.GAME);
  const modeRef = useRef<AppMode>(AppMode.GAME);
  modeRef.current = mode;

  // HUD & Center Core UI state
  const [currentCard, setCurrentCard] = useState<FlashcardData>(CARDS[0]);
  const [hitsThisCard, setHitsThisCard] = useState<number>(0);
  const [clearedCount, setClearedCount] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [wrongHits, setWrongHits] = useState<number>(0);
  const [displaySeconds, setDisplaySeconds] = useState<number>(ROUND_DURATION);
  const [isWon, setIsWon] = useState<boolean>(false);
  const [displayScore, setDisplayScore] = useState<number>(0);
  const displayScoreRef = useRef<number>(0);
  const [scorePopPulse, setScorePopPulse] = useState<boolean>(false);
  const [hullDamageFlash, setHullDamageFlash] = useState<boolean>(false);
  const [coreHitRecoil, setCoreHitRecoil] = useState<boolean>(false);
  const prevScoreRef = useRef<number>(0);
  const prevWrongHitsRef = useRef<number>(0);

  // Study Flashcards UI state
  const [fcIndex, setFcIndex] = useState<number>(0);
  const [fcFlipped, setFcFlipped] = useState<boolean>(false);

  // Firebase Auth, Score Recording & Global High Scores Modal state
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [showHighScores, setShowHighScores] = useState<boolean>(false);
  const showHighScoresRef = useRef<boolean>(false);
  showHighScoresRef.current = showHighScores;

  const [showStartScreen, setShowStartScreen] = useState<boolean>(
    () => !shouldBypassThresholdCurtain()
  );
  const showStartScreenRef = useRef<boolean>(showStartScreen);
  showStartScreenRef.current = showStartScreen;

  const [showGymQuest, setShowGymQuest] = useState<boolean>(false);
  const showGymQuestRef = useRef<boolean>(false);
  showGymQuestRef.current = showGymQuest;

  const [showSanctumDock, setShowSanctumDock] = useState<boolean>(false);
  const showSanctumDockRef = useRef<boolean>(false);
  showSanctumDockRef.current = showSanctumDock;
  const [activeSanctumDoorId, setActiveSanctumDoorId] = useState<DoorId | null>(null);

  const [questProgress, setQuestProgress] = useState<GymQuestProgress>(() =>
    loadGymQuestProgress()
  );

  useEffect(() => {
    const handleMasterBypass = () => {
      setQuestProgress(loadGymQuestProgress());
    };
    window.addEventListener('unbroken:masterBypassUnlocked', handleMasterBypass);
    return () => window.removeEventListener('unbroken:masterBypassUnlocked', handleMasterBypass);
  }, []);

  const [showFieldClue, setShowFieldClue] = useState<boolean>(false);
  const [showRoundClue, setShowRoundClue] = useState<boolean>(false);

  const [lbTab, setLbTab] = useState<LeaderboardTab>(LeaderboardTab.TOP50);
  const [top50Scores, setTop50Scores] = useState<PlayScoreEntry[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionEntry[]>([]);
  const [initialsInput, setInitialsInput] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(`${MODULE_CONFIG.moduleId}_pilot_initials`);
      return saved ? sanitizeInitialsInput(saved) : '';
    } catch {
      return '';
    }
  });
  const initialsRef = useRef<string>(initialsInput);
  initialsRef.current = initialsInput;

  const [isSubmittingScore, setIsSubmittingScore] = useState<boolean>(false);
  const [scoreRecordedId, setScoreRecordedId] = useState<string | null>(null);
  const scoreRecordedIdRef = useRef<string | null>(null);
  scoreRecordedIdRef.current = scoreRecordedId;
  const [recordError, setRecordError] = useState<string>('');

  const liveSessionIdRef = useRef<string | null>(null);
  const liveSessionCreatingRef = useRef<boolean>(false);

  const simRef = useRef<GameSimState>({
    queue: [],
    currentCard: CARDS[0],
    asteroids: [],
    lasers: [],
    shockwaves: [],
    particles: [],
    sparks: [],
    debris: [],
    goldOrbs: [],
    flashes: [],
    chainArcs: [],
    meteors: [],
    meteorCooldown: 2.4,
    floaters: [],
    score: 0,
    streak: 0,
    bestStreak: 0,
    cardsClearedTotal: 0,
    wrongHits: 0,
    timeLeft: ROUND_DURATION,
    lastDisplaySec: ROUND_DURATION,
    shake: 0,
    corePulse: 0,
    shieldTimer: SHIELD_DURATION,
    coreGrindFlash: 0,
    hitsThisCard: 0,
    roundLocked: false,
    isWon: false,
    bannerMsg: '',
    bannerColor: '#fde047',
    bannerTimer: 0,
    pointerPos: {
      active: false,
      x: CX,
      y: CY,
    },
    padCursor: {
      active: false,
      x: CX + 220,
      y: CY,
      cooldown: 0,
      navCooldown: 0,
    },
  });

  const closeCurrentLiveSession = useCallback(() => {
    const activeId = liveSessionIdRef.current;
    if (!activeId) return;
    liveSessionIdRef.current = null;
    const s = simRef.current;
    finishLiveSession(activeId, {
      initials: initialsRef.current || 'PLT',
      score: s.score,
      cardsCleared: s.cardsClearedTotal,
      streak: s.streak,
    }).catch(() => {});
  }, []);

  const syncReactHUD = useCallback(() => {
    const s = simRef.current;
    setCurrentCard(s.currentCard);
    setHitsThisCard(s.hitsThisCard);
    setClearedCount(s.cardsClearedTotal);
    setScore(s.score);
    setStreak(s.streak);
    setBestStreak(s.bestStreak);
    setWrongHits(s.wrongHits);
    setDisplaySeconds(s.lastDisplaySec);
    setIsWon(s.isWon);
  }, []);

  const loadNextCard = useCallback(() => {
    const s = simRef.current;
    if (s.isWon || s.timeLeft <= 0) {
      return;
    }
    if (s.queue.length === 0) {
      // Player cleared all 12 cards with time still on the clock — reshuffle a new wave for more Gold!
      s.queue = shuffle(CARDS.map((_, i) => i));
      if (s.cardsClearedTotal > 0) {
        s.bannerMsg = '🌟 ALL 12 CLEARED! Deck reshuffled — keep stacking Gold before 0:00!';
        s.bannerColor = '#38bdf8';
        s.bannerTimer = 2.3;
      }
    }
    const nextCard = CARDS[s.queue[0]];
    s.currentCard = nextCard;
    s.asteroids = buildAsteroidsForCard(nextCard);
    s.shieldTimer = SHIELD_DURATION;
    s.coreGrindFlash = 0;
    s.hitsThisCard = 0;
    s.roundLocked = false;
    syncReactHUD();
  }, [syncReactHUD]);

  const startNewMission = useCallback(
    (reason: 'init' | 'manual' | 'hull_breach' = 'manual') => {
      if (nextCardTimeoutRef.current !== null) {
        window.clearTimeout(nextCardTimeoutRef.current);
        nextCardTimeoutRef.current = null;
      }
      closeCurrentLiveSession();

      const s = simRef.current;
      s.queue = shuffle(CARDS.map((_, i) => i));
      s.score = 0;
      s.streak = 0;
      s.bestStreak = 0;
      s.cardsClearedTotal = 0;
      s.wrongHits = 0;
      s.timeLeft = ROUND_DURATION;
      s.lastDisplaySec = ROUND_DURATION;
      s.shake = reason === 'hull_breach' ? 22 : 0;
      s.corePulse = 0;
      s.shieldTimer = SHIELD_DURATION;
      s.coreGrindFlash = 0;
      s.lasers = [];
      s.shockwaves = [];
      s.particles = [];
      s.sparks = [];
      s.debris = [];
      s.goldOrbs = [];
      s.flashes = [];
      s.chainArcs = [];
      s.floaters = [];
      s.bannerMsg =
        reason === 'hull_breach'
          ? `💥 HULL BREACHED! ${MAX_WRONG_ANSWERS} Wrong Answers — Game Reset to 2:00 & 0 Gold!`
          : '';
      s.bannerColor = reason === 'hull_breach' ? '#ef4444' : '#fde047';
      s.bannerTimer = reason === 'hull_breach' ? 3.2 : 0;
      s.isWon = false;
      s.roundLocked = false;

      setScoreRecordedId(null);
      setRecordError('');
      setShowHighScores(false);
      if (reason !== 'init') {
        setShowStartScreen(false);
      }
      setMode(AppMode.GAME);
      loadNextCard();
    },
    [closeCurrentLiveSession, loadNextCard]
  );

  const explodeAsteroid = useCallback(
    (ast: Asteroid, burstMode: 'gold' | 'cluster' | 'shockwave' | 'scramble' = 'gold') => {
      const s = simRef.current;
      const emojis =
        burstMode === 'scramble'
          ? ['🪨', '💨', '✨']
          : burstMode === 'shockwave'
            ? ['💥', '🪨', '✨']
            : burstMode === 'cluster'
              ? ['🪙', '💥', '🪙', '✨']
              : ['🪙', '🪙', '😄', '🪙', '✨'];
      const count = burstMode === 'scramble' ? 6 : 9;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 60 + Math.random() * 130;
        s.particles.push({
          x: ast.x,
          y: ast.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.82,
          maxLife: 0.82,
          emoji: emojis[i % emojis.length],
          size: 26,
        });
      }

      // Instant starburst impact flash bloom
      const flashColor =
        burstMode === 'scramble'
          ? '#f87171'
          : burstMode === 'cluster'
            ? '#fde047'
            : burstMode === 'shockwave'
              ? '#38bdf8'
              : '#67e8f9';
      s.flashes.push({
        x: ast.x,
        y: ast.y,
        r: burstMode === 'cluster' ? 78 : burstMode === 'scramble' ? 54 : 68,
        life: 0.2,
        maxLife: 0.2,
        color: flashColor,
      });

      // Tumbling polygonal space-rock debris shards
      const debrisCount = burstMode === 'scramble' ? 7 : 11;
      for (let i = 0; i < debrisCount; i++) {
        const a = (i / debrisCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const spd = 75 + Math.random() * 195;
        const life = 0.5 + Math.random() * 0.42;
        s.debris.push({
          x: ast.x + Math.cos(a) * (8 + Math.random() * 18),
          y: ast.y + Math.sin(a) * (8 + Math.random() * 18),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          rot: Math.random() * Math.PI * 2,
          rotSpd: (Math.random() - 0.5) * 11,
          size: 6 + Math.random() * 9.5,
          life,
          maxLife: life,
          sides: 4 + (i % 3),
          tone: i % 2 === 0 ? '#334155' : '#1e293b',
          rim:
            burstMode === 'cluster'
              ? '#fde047'
              : burstMode === 'scramble'
                ? '#fca5a5'
                : '#7dd3fc',
        });
      }

      // Crisp procedural vector plasma sparks & luminous debris streaks
      const sparkPalette =
        burstMode === 'scramble'
          ? ['#94a3b8', '#cbd5e1', '#f87171']
          : burstMode === 'cluster'
            ? ['#fde047', '#fbbf24', '#4ade80', '#ffffff']
            : burstMode === 'shockwave'
              ? ['#38bdf8', '#94a3b8', '#fde047']
              : ['#38bdf8', '#fde047', '#4ade80', '#e0f2fe'];
      const sparkCount = burstMode === 'scramble' ? 16 : 30;
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 110 + Math.random() * 275;
        const life = 0.34 + Math.random() * 0.38;
        s.sparks.push({
          x: ast.x + (Math.random() - 0.5) * 18,
          y: ast.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life,
          maxLife: life,
          color: sparkPalette[i % sparkPalette.length],
          size: 2.1 + Math.random() * 2.9,
        });
      }

      // Homing Gold Energy Orbs that burst out and swoop into the Center Core on rewards
      if (burstMode === 'gold' || burstMode === 'cluster') {
        const orbCount = burstMode === 'cluster' ? 6 : 5;
        for (let i = 0; i < orbCount; i++) {
          const a = (i / orbCount) * Math.PI * 2 + Math.random() * 0.5;
          const burstSpd = 120 + Math.random() * 110;
          s.goldOrbs.push({
            x: ast.x,
            y: ast.y,
            vx: Math.cos(a) * burstSpd,
            vy: Math.sin(a) * burstSpd,
            age: 0,
            life: 0.92 + Math.random() * 0.18,
            maxLife: 1.1,
            trail: [],
          });
        }
      }
    },
    []
  );

  const fireAtPoint = useCallback(
    (px: number, py: number) => {
      const s = simRef.current;
      if (
        modeRef.current !== AppMode.GAME ||
        showStartScreenRef.current ||
        showHighScoresRef.current ||
        s.roundLocked ||
        s.isWon
      ) {
        return;
      }

      // Check topmost clicked asteroid
      const idx = s.asteroids.findIndex((a) => Math.hypot(px - a.x, py - a.y) <= a.r * 1.06);
      if (idx === -1) return;

      const hit = s.asteroids[idx];
      if (hit.correct) {
        sfxLaserGood();
        s.corePulse = 1.0;
        s.shake = Math.max(s.shake, 5.5);
        setCoreHitRecoil(true);
        window.setTimeout(() => setCoreHitRecoil(false), 160);
        s.lasers.push({ x1: CX, y1: CY, x2: hit.x, y2: hit.y, color: '#38bdf8', life: 0.25 });
        s.shockwaves.push({ x: hit.x, y: hit.y, r: 20, maxR: 300, life: 0.45 });
        explodeAsteroid(hit, 'gold');
        s.asteroids.splice(idx, 1);

        // Collect nearby WRONG asteroids crushed within the 300px blast circle
        const crushedTargets: { ast: Asteroid; dist: number }[] = [];
        for (let i = s.asteroids.length - 1; i >= 0; i--) {
          const other = s.asteroids[i];
          if (!other.correct) {
            const d = Math.hypot(other.x - hit.x, other.y - hit.y);
            if (d < 300) {
              crushedTargets.push({ ast: other, dist: d });
              s.asteroids.splice(i, 1);
            }
          }
        }

        // Sort closest-first so bonus doubles with each crushed wrong answer: +100, +200, +400, +800
        crushedTargets.sort((a, b) => a.dist - b.dist);

        let clusterBonusTotal = 0;
        const stepLabels: string[] = [];
        crushedTargets.forEach(({ ast }, k) => {
          const stepBonus = 100 * Math.pow(2, k);
          clusterBonusTotal += stepBonus;
          stepLabels.push(`+${stepBonus}`);
          explodeAsteroid(ast, 'cluster');
          s.chainArcs.push({
            x1: hit.x,
            y1: hit.y,
            x2: ast.x,
            y2: ast.y,
            life: 0.38,
            maxLife: 0.38,
            seed: Math.random() * 100,
          });
          s.shockwaves.push({
            x: ast.x,
            y: ast.y,
            r: 14,
            maxR: 98,
            life: 0.4,
            color: '#fbbf24',
          });
          s.floaters.push({
            x: ast.x,
            y: ast.y,
            timer: 1.65,
            kind: 'cluster',
            label: `+${stepBonus}`,
            stepIndex: k,
          });
        });

        if (crushedTargets.length > 0) {
          sfxClusterBonus(crushedTargets.length);
          s.shake = Math.max(s.shake, 9);
        }

        s.hitsThisCard++;
        s.streak++;
        if (s.streak > s.bestStreak) {
          s.bestStreak = s.streak;
        }
        s.score += 150 + s.streak * 25 + clusterBonusTotal;
        s.bannerMsg =
          crushedTargets.length > 1
            ? `🪙 CLUSTER CRUSH x${crushedTargets.length}! ${stepLabels.join(' ')} = +${clusterBonusTotal} Bonus Gold!`
            : crushedTargets.length === 1
              ? `🪙 CLUSTER CRUSH! +100 Bonus Gold for crushing 1 trap asteroid!`
              : `😄🪙 PURE GOLD! Direct hit on ${s.currentCard.word}!`;
        s.bannerColor = crushedTargets.length > 0 ? '#fde047' : '#4ade80';
        s.bannerTimer = crushedTargets.length > 0 ? 2.25 : 1.6;
        syncReactHUD();

        // Check if all correct asteroids for this term are cleared
        if (!s.asteroids.some((a) => a.correct)) {
          s.roundLocked = true;
          s.cardsClearedTotal++;
          // Vaporize any remaining distant wrong rocks outside the blast circle
          s.asteroids.forEach((rem) => explodeAsteroid(rem, 'shockwave'));
          s.asteroids = [];
          s.queue.shift();
          syncReactHUD();
          nextCardTimeoutRef.current = window.setTimeout(() => {
            nextCardTimeoutRef.current = null;
            loadNextCard();
          }, 950);
        }
      } else {
        // WRONG ASTEROID HIT -> Increment wrong-answer counter on the 25-hit Life Bar!
        s.wrongHits++;

        if (s.wrongHits >= MAX_WRONG_ANSWERS) {
          // 25th Wrong Answer -> Life bar depleted, reset entire game!
          sfxHullReset();
          s.asteroids.forEach((a) => explodeAsteroid(a, 'scramble'));
          startNewMission('hull_breach');
          return;
        }

        // Otherwise: Gold penalty, erase streak, and scramble/reset all 6 asteroids
        // with fresh options (2 correct + 4 wrong) WITHOUT revealing right/wrong answers!
        sfxWrongBuzz();
        s.shake = 14;
        s.streak = 0;
        s.score -= WRONG_HIT_GOLD_PENALTY;
        s.hitsThisCard = 0;
        s.roundLocked = true;

        s.lasers.push({ x1: CX, y1: CY, x2: hit.x, y2: hit.y, color: '#ef4444', life: 0.28 });
        s.floaters.push({
          x: hit.x,
          y: hit.y,
          timer: 1.55,
          kind: 'miss',
          label: `-${WRONG_HIT_GOLD_PENALTY}`,
        });

        const previousWrongTexts = new Set(
          s.asteroids.filter((a) => !a.correct).map((a) => a.text)
        );

        // Puff all asteroids uniformly so right & wrong answers are never revealed
        s.asteroids.forEach((a) => explodeAsteroid(a, 'scramble'));
        s.asteroids = [];

        const livesLeft = MAX_WRONG_ANSWERS - s.wrongHits;
        s.bannerMsg = `💀💩 MISS-HIT! -${WRONG_HIT_GOLD_PENALTY} Gold • Life ${livesLeft}/${MAX_WRONG_ANSWERS} — Asteroids Scrambled!`;
        s.bannerColor = '#f87171';
        s.bannerTimer = 2.2;
        syncReactHUD();

        if (nextCardTimeoutRef.current !== null) {
          window.clearTimeout(nextCardTimeoutRef.current);
        }
        const cardToReset = s.currentCard;
        nextCardTimeoutRef.current = window.setTimeout(() => {
          nextCardTimeoutRef.current = null;
          s.asteroids = buildAsteroidsForCard(cardToReset, previousWrongTexts);
          s.shieldTimer = SHIELD_DURATION;
          s.coreGrindFlash = 0;
          s.hitsThisCard = 0;
          s.roundLocked = false;
          syncReactHUD();
        }, 420);
      }
    },
    [explodeAsteroid, loadNextCard, startNewMission, syncReactHUD]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to Global Top 50 Scores & Live Sessions once authenticated
  useEffect(() => {
    if (!authReady || !authUser) {
      setTop50Scores([]);
      setLiveSessions([]);
      return;
    }
    const unsubScores = subscribeTop50Scores((scores) => {
      setTop50Scores(scores);
    });
    const unsubLive = subscribeLiveSessions((sessions) => {
      setLiveSessions(sessions);
    });
    return () => {
      unsubScores();
      unsubLive();
    };
  }, [authReady, authUser]);

  // Periodic Live Ranking Heartbeat while signed in and actively playing
  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified || isWon) {
      return;
    }

    const syncLive = () => {
      const s = simRef.current;
      if (s.isWon || s.timeLeft <= 0) return;

      if (!liveSessionIdRef.current && !liveSessionCreatingRef.current) {
        liveSessionCreatingRef.current = true;
        createLiveSession({
          initials: initialsRef.current || 'PLT',
          score: s.score,
          cardsCleared: s.cardsClearedTotal,
          streak: s.streak,
          timeLeftSec: s.lastDisplaySec,
        })
          .then((id) => {
            if (id && !simRef.current.isWon) {
              liveSessionIdRef.current = id;
            }
          })
          .catch(() => {})
          .finally(() => {
            liveSessionCreatingRef.current = false;
          });
      } else if (liveSessionIdRef.current) {
        updateLiveSessionHeartbeat(liveSessionIdRef.current, {
          initials: initialsRef.current || 'PLT',
          score: s.score,
          cardsCleared: s.cardsClearedTotal,
          streak: s.streak,
          timeLeftSec: s.lastDisplaySec,
        }).catch(() => {});
      }
    };

    syncLive();
    const intervalId = window.setInterval(syncLive, 4000);
    return () => window.clearInterval(intervalId);
  }, [authReady, authUser, isWon]);

  // Trigger crisp HUD pop pulse & smooth rolling arcade Gold ticker
  useEffect(() => {
    let popTimer: number | undefined;
    if (score > prevScoreRef.current) {
      setScorePopPulse(true);
      popTimer = window.setTimeout(() => setScorePopPulse(false), 220);
    }
    prevScoreRef.current = score;

    if (score <= displayScoreRef.current) {
      displayScoreRef.current = score;
      setDisplayScore(score);
      return () => {
        if (popTimer !== undefined) window.clearTimeout(popTimer);
      };
    }

    const startVal = displayScoreRef.current;
    const delta = score - startVal;
    const duration = Math.min(420, Math.max(160, delta * 0.65));
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const nextVal = Math.round(startVal + delta * eased);
      displayScoreRef.current = nextVal;
      setDisplayScore(nextVal);
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      if (popTimer !== undefined) window.clearTimeout(popTimer);
    };
  }, [score]);

  // Trigger crisp shield/hull pulse feedback whenever player health drops
  useEffect(() => {
    if (wrongHits > prevWrongHitsRef.current) {
      setHullDamageFlash(true);
      const tId = window.setTimeout(() => setHullDamageFlash(false), 420);
      prevWrongHitsRef.current = wrongHits;
      return () => window.clearTimeout(tId);
    }
    prevWrongHitsRef.current = wrongHits;
  }, [wrongHits]);

  // Apply MODULE_CONFIG themeAccent CSS variable on mount
  useEffect(() => {
    document.documentElement.style.setProperty('--accent-color', MODULE_CONFIG.themeAccent);
  }, []);

  // Initialize mission on mount
  useEffect(() => {
    startNewMission('init');
    return () => {
      if (nextCardTimeoutRef.current !== null) {
        window.clearTimeout(nextCardTimeoutRef.current);
      }
    };
  }, [startNewMission]);

  // Keyboard navigation for Start Screen, Field Clue dismissal & Study Flashcards mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showGymQuestRef.current) return;
      if (e.key === 'Escape') {
        setShowFieldClue(false);
        if (showSanctumDockRef.current) {
          setShowSanctumDock(false);
        }
        return;
      }
      if (showSanctumDockRef.current) return;
      if (showStartScreenRef.current && !showHighScoresRef.current) {
        const tag = (document.activeElement?.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setShowStartScreen(false);
          setMode(AppMode.GAME);
        }
        return;
      }
      if (modeRef.current === AppMode.STUDY) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setFcFlipped((prev) => !prev);
        } else if (e.key === 'ArrowRight') {
          setFcIndex((prev) => (prev + 1) % CARDS.length);
          setFcFlipped(false);
        } else if (e.key === 'ArrowLeft') {
          setFcIndex((prev) => (prev - 1 + CARDS.length) % CARDS.length);
          setFcFlipped(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Main 60fps Canvas & Xbox Gamepad loop
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const updateGame = (dt: number) => {
      const s = simRef.current;

      // Poll Xbox Gamepad if connected (paused while After-Hours Gymnasium or Sanctum Dock is open)
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = showGymQuestRef.current || showSanctumDockRef.current ? null : pads[0];
      if (gp) {
        if (s.padCursor.cooldown > 0) s.padCursor.cooldown -= dt;
        if (s.padCursor.navCooldown > 0) s.padCursor.navCooldown -= dt;

        // Y button (3) or View/Select (8) toggles Game / Study mode
        const toggleModePressed = Boolean(gp.buttons[3]?.pressed || gp.buttons[8]?.pressed);
        if (toggleModePressed && s.padCursor.navCooldown <= 0) {
          setMode((prev) => (prev === AppMode.GAME ? AppMode.STUDY : AppMode.GAME));
          s.padCursor.navCooldown = 0.35;
        }

        if (showStartScreenRef.current && !showHighScoresRef.current) {
          const launchPressed = Boolean(gp.buttons[0]?.pressed || gp.buttons[9]?.pressed);
          if (launchPressed && s.padCursor.cooldown <= 0) {
            setShowStartScreen(false);
            setMode(AppMode.GAME);
            s.padCursor.cooldown = 0.35;
          }
        } else if (modeRef.current === AppMode.GAME && !showHighScoresRef.current && !showStartScreenRef.current) {
          if (s.isWon) {
            const replayPressed = Boolean(gp.buttons[9]?.pressed);
            if (replayPressed && scoreRecordedIdRef.current && s.padCursor.cooldown <= 0) {
              startNewMission('manual');
              s.padCursor.cooldown = 0.35;
            }
          } else {
            if (Math.abs(gp.axes[0] ?? 0) > 0.18 || Math.abs(gp.axes[1] ?? 0) > 0.18) {
              s.padCursor.active = true;
              s.padCursor.x = Math.max(
                30,
                Math.min(W - 30, s.padCursor.x + (gp.axes[0] ?? 0) * 420 * dt)
              );
              s.padCursor.y = Math.max(
                30,
                Math.min(H - 30, s.padCursor.y + (gp.axes[1] ?? 0) * 420 * dt)
              );
            }
            const fire = Boolean(
              gp.buttons[0]?.pressed || (gp.buttons[7] && gp.buttons[7].value > 0.5)
            );
            if (fire && s.padCursor.cooldown <= 0) {
              s.padCursor.active = true;
              fireAtPoint(s.padCursor.x, s.padCursor.y);
              s.padCursor.cooldown = 0.25;
            }
          }
        } else if (modeRef.current === AppMode.STUDY && !showHighScoresRef.current) {
          // Xbox controller navigation in Study Mode
          if (s.padCursor.navCooldown <= 0) {
            if (gp.buttons[0]?.pressed) {
              setFcFlipped((prev) => !prev);
              s.padCursor.navCooldown = 0.3;
            } else if (
              gp.buttons[15]?.pressed ||
              gp.buttons[5]?.pressed ||
              (gp.axes[0] ?? 0) > 0.6
            ) {
              setFcIndex((prev) => (prev + 1) % CARDS.length);
              setFcFlipped(false);
              s.padCursor.navCooldown = 0.3;
            } else if (
              gp.buttons[14]?.pressed ||
              gp.buttons[4]?.pressed ||
              (gp.axes[0] ?? 0) < -0.6
            ) {
              setFcIndex((prev) => (prev - 1 + CARDS.length) % CARDS.length);
              setFcFlipped(false);
              s.padCursor.navCooldown = 0.3;
            }
          }
        }
      }

      // Freeze countdown & physics whenever on Start Screen, Study Cards tab, High Scores, Sanctum Dock, or After-Hours Gym!
      if (
        modeRef.current !== AppMode.GAME ||
        showStartScreenRef.current ||
        showHighScoresRef.current ||
        showGymQuestRef.current ||
        showSanctumDockRef.current
      ) {
        return;
      }

      // Advance 2-minute countdown timer while actively in Asteroid Blaster mode
      if (!s.isWon) {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        const curSec = Math.max(0, Math.ceil(s.timeLeft));
        if (curSec !== s.lastDisplaySec) {
          s.lastDisplaySec = curSec;
          setDisplaySeconds(curSec);
          if (curSec > 0 && curSec <= 15) {
            sfxCountdownTick(curSec <= 5);
          }
        }
        if (s.timeLeft <= 0) {
          if (nextCardTimeoutRef.current !== null) {
            window.clearTimeout(nextCardTimeoutRef.current);
            nextCardTimeoutRef.current = null;
          }
          s.timeLeft = 0;
          s.lastDisplaySec = 0;
          s.isWon = true;
          s.roundLocked = true;
          closeCurrentLiveSession();
          sfxTimeUp();
          syncReactHUD();
          return;
        }
      }

      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 36);
      if (s.corePulse > 0) s.corePulse = Math.max(0, s.corePulse - dt * 4.2);
      if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);
      if (s.shieldTimer > 0 && !s.roundLocked && !s.isWon) {
        s.shieldTimer = Math.max(0, s.shieldTimer - dt);
      }
      if (s.coreGrindFlash > 0) {
        s.coreGrindFlash = Math.max(0, s.coreGrindFlash - dt);
      }

      // Move asteroids under low-level center gravity, wall bounds, and center shield / grinding ring
      for (let i = 0; i < s.asteroids.length; i++) {
        const a = s.asteroids[i];
        if (a.spawnT < 1) {
          a.spawnT = Math.min(1, a.spawnT + dt * 4.4);
        }
        if (a.grindCooldown > 0) {
          a.grindCooldown = Math.max(0, a.grindCooldown - dt);
        }

        if (a.grindTimer > 0) {
          // Active grinding scrape on the center ring before bouncing off!
          a.grindTimer -= dt;
          s.coreGrindFlash = Math.max(s.coreGrindFlash, 0.08);

          const dxC = a.x - CX;
          const dyC = a.y - CY;
          const curAng = Math.atan2(dyC, dxC) + a.grindDir * 0.65 * dt;
          const ringContactDist = CORE_R + 4 + a.r;
          const nx = Math.cos(curAng);
          const ny = Math.sin(curAng);
          a.x = CX + nx * ringContactDist;
          a.y = CY + ny * ringContactDist;
          a.rot += a.grindDir * 4.2 * dt;

          // Emit tangent vector sparks & ember particles along the ring contact edge
          if (Math.random() < dt * 36) {
            const sx = CX + nx * (CORE_R + 6);
            const sy = CY + ny * (CORE_R + 6);
            const tx = -ny * a.grindDir;
            const ty = nx * a.grindDir;
            const sparkSpd = 120 + Math.random() * 140;
            const life = 0.24 + Math.random() * 0.22;
            s.sparks.push({
              x: sx,
              y: sy,
              vx: (tx * 0.85 + nx * 0.45 + (Math.random() - 0.5) * 0.4) * sparkSpd,
              vy: (ty * 0.85 + ny * 0.45 + (Math.random() - 0.5) * 0.4) * sparkSpd,
              life,
              maxLife: life,
              color: Math.random() < 0.55 ? '#fde047' : '#fb923c',
              size: 2.2 + Math.random() * 1.8,
            });
          }
          if (Math.random() < dt * 22) {
            const sx = CX + nx * (CORE_R + 6);
            const sy = CY + ny * (CORE_R + 6);
            const tx = -ny * a.grindDir;
            const ty = nx * a.grindDir;
            const sparkSpd = 55 + Math.random() * 95;
            s.particles.push({
              x: sx,
              y: sy,
              vx: (tx * 0.8 + nx * 0.5 + (Math.random() - 0.5) * 0.5) * sparkSpd,
              vy: (ty * 0.8 + ny * 0.5 + (Math.random() - 0.5) * 0.5) * sparkSpd,
              life: 0.42,
              maxLife: 0.42,
              emoji: Math.random() < 0.6 ? '⚡' : '✨',
              size: 18,
            });
          }

          // Finish grinding -> bounce off outward cleanly!
          if (a.grindTimer <= 0) {
            a.grindTimer = 0;
            a.grindCooldown = 0.65;
            const tx = -ny * a.grindDir;
            const ty = nx * a.grindDir;
            a.vx = nx * 82 + tx * 26;
            a.vy = ny * 82 + ty * 26;
          }
          continue;
        }

        // Low-level gravity slowly pulling every asteroid toward the center label
        const toCX = CX - a.x;
        const toCY = CY - a.y;
        const distToCenter = Math.hypot(toCX, toCY) || 1;
        a.vx += (toCX / distToCenter) * CORE_GRAVITY * dt;
        a.vy += (toCY / distToCenter) * CORE_GRAVITY * dt;

        // Cap max speed so text remains crisp and readable
        const spd = Math.hypot(a.vx, a.vy);
        if (spd > MAX_ASTEROID_SPEED) {
          a.vx = (a.vx / spd) * MAX_ASTEROID_SPEED;
          a.vy = (a.vy / spd) * MAX_ASTEROID_SPEED;
        }

        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.rot += a.rotSpd * dt;

        const pad = a.r + 8;
        if (a.x < pad) {
          a.x = pad;
          a.vx = Math.abs(a.vx);
        }
        if (a.x > W - pad) {
          a.x = W - pad;
          a.vx = -Math.abs(a.vx);
        }
        if (a.y < pad) {
          a.y = pad;
          a.vy = Math.abs(a.vy);
        }
        if (a.y > H - pad) {
          a.y = H - pad;
          a.vy = -Math.abs(a.vy);
        }

        // Check Center Shield (first 10 seconds) vs. Exposed Center Grinding Ring
        const dxC = a.x - CX;
        const dyC = a.y - CY;
        const distC = Math.hypot(dxC, dyC) || 1;
        const nx = dxC / distC;
        const ny = dyC / distC;

        if (s.shieldTimer > 0) {
          // 10-second grace shield is active: clean elastic bounce with zero penalty
          const minShieldDist = CORE_R + 18 + a.r;
          if (distC < minShieldDist) {
            a.x = CX + nx * minShieldDist;
            a.y = CY + ny * minShieldDist;
            const dot = a.vx * nx + a.vy * ny;
            if (dot < 0) {
              a.vx -= 2 * dot * nx;
              a.vy -= 2 * dot * ny;
            }
            const outDot = a.vx * nx + a.vy * ny;
            if (outDot < 55) {
              a.vx += nx * (55 - outDot);
              a.vy += ny * (55 - outDot);
            }
          }
        } else {
          // Shield has blinked out! Touching the middle ring triggers grinding + 5%–15% uneven gold loss!
          const minRingDist = CORE_R + 4 + a.r;
          if (distC < minRingDist) {
            a.x = CX + nx * minRingDist;
            a.y = CY + ny * minRingDist;

            if (a.grindCooldown <= 0 && !s.roundLocked && !s.isWon) {
              const cross = nx * a.vy - ny * a.vx;
              a.grindDir = cross >= 0 ? 1 : -1;
              a.grindTimer = 0.24;
              s.coreGrindFlash = 0.32;
              s.shake = Math.max(s.shake, 8);

              sfxCoreGrind();

              const { penalty, pctLabel } = calcUnevenGrindPenalty(s.score);
              s.score -= penalty;

              const contactX = CX + nx * (CORE_R + 10);
              const contactY = CY + ny * (CORE_R + 10);

              s.shockwaves.push({
                x: contactX,
                y: contactY,
                r: 10,
                maxR: 95,
                life: 0.32,
                color: '#f59e0b',
              });

              for (let k = 0; k < 7; k++) {
                const sa = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.5;
                const ss = 65 + Math.random() * 95;
                s.particles.push({
                  x: contactX,
                  y: contactY,
                  vx: Math.cos(sa) * ss,
                  vy: Math.sin(sa) * ss,
                  life: 0.55,
                  maxLife: 0.55,
                  emoji: k % 2 === 0 ? '⚡' : '🔥',
                  size: 22,
                });
              }

              s.floaters.push({
                x: CX + nx * (CORE_R + 44),
                y: CY + ny * (CORE_R + 44),
                timer: 1.45,
                kind: 'grind',
                label: `-${penalty} (${pctLabel})`,
              });

              s.bannerMsg = `⚙️ CORE GRIND! Ring hit cost -${penalty} Gold (${pctLabel}) before bouncing off!`;
              s.bannerColor = '#fbbf24';
              s.bannerTimer = 2.1;
              syncReactHUD();
            } else {
              // Recently bounced: push outward cleanly
              const dot = a.vx * nx + a.vy * ny;
              if (dot < 0) {
                a.vx -= 2 * dot * nx;
                a.vy -= 2 * dot * ny;
              }
              const outDot = a.vx * nx + a.vy * ny;
              if (outDot < 68) {
                a.vx += nx * (68 - outDot);
                a.vy += ny * (68 - outDot);
              }
            }
          }
        }
      }

      // Asteroid-to-asteroid separation so labels stay readable
      for (let i = 0; i < s.asteroids.length; i++) {
        for (let j = i + 1; j < s.asteroids.length; j++) {
          const a = s.asteroids[i];
          const b = s.asteroids[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          const minD = a.r + b.r + 8;
          if (dist < minD) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minD - dist;
            if (a.grindTimer > 0 && b.grindTimer <= 0) {
              b.x += nx * overlap;
              b.y += ny * overlap;
              b.vx = Math.abs(b.vx) * Math.sign(nx || 1) || nx * 60;
              b.vy = Math.abs(b.vy) * Math.sign(ny || 1) || ny * 60;
            } else if (b.grindTimer > 0 && a.grindTimer <= 0) {
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              a.vx = -nx * 60;
              a.vy = -ny * 60;
            } else {
              a.x -= nx * overlap * 0.5;
              a.y -= ny * overlap * 0.5;
              b.x += nx * overlap * 0.5;
              b.y += ny * overlap * 0.5;
              const tx = a.vx;
              const ty = a.vy;
              a.vx = b.vx;
              a.vy = b.vy;
              b.vx = tx;
              b.vy = ty;
            }
          }
        }
      }

      s.lasers = s.lasers.filter((l) => {
        l.life -= dt;
        return l.life > 0;
      });
      s.shockwaves = s.shockwaves.filter((sw) => {
        sw.life -= dt;
        sw.r += (sw.maxR - sw.r) * dt * 8;
        return sw.life > 0;
      });
      s.particles = s.particles.filter((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        return p.life > 0;
      });
      s.sparks = s.sparks.filter((sp) => {
        sp.life -= dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.18, dt);
        sp.vy *= Math.pow(0.18, dt);
        return sp.life > 0;
      });
      s.debris = s.debris.filter((db) => {
        db.life -= dt;
        db.x += db.vx * dt;
        db.y += db.vy * dt;
        db.vx *= Math.pow(0.32, dt);
        db.vy *= Math.pow(0.32, dt);
        db.rot += db.rotSpd * dt;
        return db.life > 0;
      });
      s.goldOrbs = s.goldOrbs.filter((orb) => {
        orb.age += dt;
        orb.life -= dt;
        orb.trail.push({ x: orb.x, y: orb.y });
        if (orb.trail.length > 7) orb.trail.shift();

        // After brief burst-out (0.14s), smoothly steer and accelerate back into Center Core
        if (orb.age > 0.14) {
          const toX = CX - orb.x;
          const toY = CY - orb.y;
          const dist = Math.hypot(toX, toY) || 1;
          if (dist < CORE_R * 0.72) {
            s.corePulse = Math.max(s.corePulse, 0.55);
            return false;
          }
          const pull = 1280 + orb.age * 900;
          orb.vx += (toX / dist) * pull * dt;
          orb.vy += (toY / dist) * pull * dt;
          const spd = Math.hypot(orb.vx, orb.vy);
          const maxOrbSpd = 660;
          if (spd > maxOrbSpd) {
            orb.vx = (orb.vx / spd) * maxOrbSpd;
            orb.vy = (orb.vy / spd) * maxOrbSpd;
          }
        }
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        return orb.life > 0;
      });
      s.flashes = s.flashes.filter((fl) => {
        fl.life -= dt;
        return fl.life > 0;
      });
      s.chainArcs = s.chainArcs.filter((arc) => {
        arc.life -= dt;
        return arc.life > 0;
      });

      // Occasional subtle distant deep-space meteors
      s.meteorCooldown -= dt;
      if (s.meteorCooldown <= 0) {
        s.meteorCooldown = 3.2 + Math.random() * 4.5;
        const fromLeft = Math.random() < 0.5;
        const startX = fromLeft ? -40 : W + 40;
        const startY = 40 + Math.random() * (H * 0.55);
        const spd = 420 + Math.random() * 240;
        const ang = fromLeft ? 0.22 + Math.random() * 0.25 : Math.PI - (0.22 + Math.random() * 0.25);
        s.meteors.push({
          x: startX,
          y: startY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1.6,
          maxLife: 1.6,
          len: 52 + Math.random() * 42,
        });
      }
      s.meteors = s.meteors.filter((m) => {
        m.life -= dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        return m.life > 0 && m.x > -140 && m.x < W + 140 && m.y < H + 100;
      });

      s.floaters = s.floaters.filter((f) => {
        f.timer -= dt;
        return f.timer > 0;
      });
    };

    const renderGame = (now: number) => {
      if (modeRef.current !== AppMode.GAME) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = simRef.current;
      const t = now / 1000;

      ctx.save();
      if (s.shake > 0) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Layered deep-space orbital nebula canvas backdrop
      const spaceGrad = ctx.createRadialGradient(CX, CY, 48, CX, CY, W * 0.68);
      spaceGrad.addColorStop(0, '#0d1b34');
      spaceGrad.addColorStop(0.45, '#070f21');
      spaceGrad.addColorStop(1, '#030610');
      ctx.fillStyle = spaceGrad;
      ctx.fillRect(0, 0, W, H);

      // Soft drifting atmospheric cosmic nebulae (sapphire upper-left + warm amber-gold lower-right)
      const neb1 = ctx.createRadialGradient(
        W * 0.22 + Math.sin(t * 0.14) * 24,
        H * 0.24 + Math.cos(t * 0.11) * 16,
        18,
        W * 0.22,
        H * 0.24,
        360
      );
      neb1.addColorStop(0, 'rgba(14, 165, 233, 0.14)');
      neb1.addColorStop(0.55, 'rgba(30, 58, 138, 0.08)');
      neb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, W, H);

      const neb2 = ctx.createRadialGradient(
        W * 0.79 + Math.cos(t * 0.12) * 22,
        H * 0.78 + Math.sin(t * 0.15) * 16,
        14,
        W * 0.79,
        H * 0.78,
        320
      );
      neb2.addColorStop(0, 'rgba(245, 158, 11, 0.11)');
      neb2.addColorStop(0.55, 'rgba(120, 53, 15, 0.05)');
      neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, W, H);

      // Subtle orbital radar range rings for spatial orientation
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
      ctx.lineWidth = 1;
      [255, 390, 520].forEach((rad) => {
        ctx.beginPath();
        ctx.arc(CX, CY, rad, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();

      // Multi-temperature parallax starfield
      for (const st of starsRef.current) {
        const sx = (st.x + t * 3.2 * st.depth) % W;
        const alpha = 0.28 + 0.56 * (0.5 + 0.5 * Math.sin(t * 1.9 + st.tw));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.arc(sx, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
        if (st.r > 2.1) {
          ctx.strokeStyle = st.color;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(sx - st.r * 2.1, st.y);
          ctx.lineTo(sx + st.r * 2.1, st.y);
          ctx.moveTo(sx, st.y - st.r * 2.1);
          ctx.lineTo(sx, st.y + st.r * 2.1);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // Subtle distant shooting meteors in deep-space background
      for (const m of s.meteors) {
        const mAlpha = Math.sin(Math.max(0, m.life / m.maxLife) * Math.PI) * 0.28;
        const spd = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / spd) * m.len;
        const ty = m.y - (m.vy / spd) * m.len;
        const mGrad = ctx.createLinearGradient(m.x, m.y, tx, ty);
        mGrad.addColorStop(0, `rgba(224, 242, 254, ${mAlpha.toFixed(3)})`);
        mGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.strokeStyle = mGrad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      // Subtle inward-contracting gravity rings showing low-level pull toward the center core
      for (let g = 0; g < 3; g++) {
        const phase = (t * 0.32 + g / 3) % 1;
        const gravR = CORE_R + 20 + (1 - phase) * 150;
        const alpha = Math.sin(phase * Math.PI) * 0.14;
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 10]);
        ctx.beginPath();
        ctx.arc(CX, CY, gravR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Center Shield (10-second grace shield with dynamic countdown ring) OR Exposed Center Grinding Ring
      if (s.shieldTimer > 0) {
        // Steady for first ~8.0s, then blinks out rapidly over final ~2.0s
        const blinking = s.shieldTimer < 2.0;
        const blinkVisible = !blinking || Math.sin(t * 34) > -0.1;
        const shieldRatio = Math.max(0, Math.min(1, s.shieldTimer / SHIELD_DURATION));

        if (blinkVisible) {
          const shieldAlpha = blinking ? 0.45 + 0.4 * Math.abs(Math.sin(t * 34)) : 0.88;
          const shieldR = CORE_R + 18;

          // Protective energy aura
          const grad = ctx.createRadialGradient(CX, CY, CORE_R - 4, CX, CY, shieldR + 12);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          grad.addColorStop(0.75, `rgba(56, 189, 248, ${(shieldAlpha * 0.22).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(CX, CY, shieldR + 12, 0, Math.PI * 2);
          ctx.fill();

          // Faint full-circle track for the 10-second shield countdown ring
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(CX, CY, shieldR, 0, Math.PI * 2);
          ctx.stroke();

          // Dynamic 10-second countdown progress arc
          const startAng = -Math.PI / 2;
          const endAng = startAng + shieldRatio * Math.PI * 2;
          ctx.strokeStyle = blinking
            ? `rgba(251, 191, 36, ${shieldAlpha.toFixed(3)})`
            : `rgba(56, 189, 248, ${shieldAlpha.toFixed(3)})`;
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(CX, CY, shieldR, startAng, endAng);
          ctx.stroke();
          ctx.lineCap = 'butt';

          // Segmented rotating energy arcs
          ctx.strokeStyle = `rgba(186, 230, 253, ${(shieldAlpha * 0.9).toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([22, 14]);
          ctx.lineDashOffset = -t * 48;
          ctx.beginPath();
          ctx.arc(CX, CY, shieldR - 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }

        // Dynamic HUD shield countdown badge right below the shield ring
        const shieldBadgeY = CY + CORE_R + 34;
        const shieldSecText = `🛡️ 10s SHIELD: ${s.shieldTimer.toFixed(1)}s`;
        ctx.font = '800 12.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const badgeW = ctx.measureText(shieldSecText).width + 18;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = blinking ? '#fbbf24' : '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(CX - badgeW / 2, shieldBadgeY - 11, badgeW, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = blinking ? '#fde047' : '#bae6fd';
        ctx.fillText(shieldSecText, CX, shieldBadgeY + 0.5);
      } else {
        // Shield has blinked out -> Exposed metallic/hazard grinder ring around center core
        const grindingNow = s.coreGrindFlash > 0;
        const ringR = CORE_R + 5;

        ctx.strokeStyle = grindingNow
          ? 'rgba(248, 113, 113, 0.95)'
          : 'rgba(251, 191, 36, 0.42)';
        ctx.lineWidth = grindingNow ? 5.5 : 3;
        ctx.beginPath();
        ctx.arc(CX, CY, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Subtle gear-tooth ticks on the exposed grinding ring
        ctx.strokeStyle = grindingNow
          ? 'rgba(254, 240, 138, 0.95)'
          : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 9]);
        ctx.lineDashOffset = t * 14;
        ctx.beginPath();
        ctx.arc(CX, CY, ringR + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }

      // Multi-pass Glowing Plasma Lasers with Energy Helix, Muzzle Ring & Impact Starburst
      for (const l of s.lasers) {
        const lifeAlpha = Math.max(0, Math.min(1, l.life / 0.25));
        const ang = Math.atan2(l.y2 - l.y1, l.x2 - l.x1);
        const mx = l.x1 + Math.cos(ang) * (CORE_R + 4);
        const my = l.y1 + Math.sin(ang) * (CORE_R + 4);
        const beamLen = Math.hypot(l.x2 - mx, l.y2 - my);
        const perpX = -Math.sin(ang);
        const perpY = Math.cos(ang);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        // Outer luminous bloom
        ctx.globalAlpha = lifeAlpha * 0.36;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 20;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();

        // Mid plasma beam
        ctx.globalAlpha = lifeAlpha * 0.88;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();

        // Electric plasma helix ripple wrapped around the beam
        const segs = 12;
        ctx.globalAlpha = lifeAlpha * 0.72;
        ctx.strokeStyle = l.color === '#ef4444' ? '#fecaca' : '#fde047';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        for (let k = 0; k <= segs; k++) {
          const frac = k / segs;
          const amp = Math.sin(frac * Math.PI) * 8.5 * lifeAlpha;
          const wave = Math.sin(frac * Math.PI * 5 + t * 48) * amp;
          const bx = mx + (l.x2 - mx) * frac + perpX * wave;
          const by = my + (l.y2 - my) * frac + perpY * wave;
          if (k === 0) ctx.moveTo(bx, by);
          else ctx.lineTo(bx, by);
        }
        ctx.stroke();

        // White-hot core beam
        ctx.globalAlpha = lifeAlpha;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();

        // Muzzle flare ring & target impact bloom
        const flareR = 16 + (1 - lifeAlpha) * 16;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = lifeAlpha * 0.75;
        ctx.beginPath();
        ctx.arc(mx, my, 10 + (1 - lifeAlpha) * 14, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = lifeAlpha * 0.92;
        ctx.beginPath();
        ctx.arc(mx, my, 7.5 * lifeAlpha, 0, Math.PI * 2);
        ctx.arc(l.x2, l.y2, (beamLen > 20 ? flareR : 10) * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Cluster-Crush Crackling Chain Lightning Arcs
      for (const arc of s.chainArcs) {
        const a = Math.max(0, arc.life / arc.maxLife);
        const dx = arc.x2 - arc.x1;
        const dy = arc.y2 - arc.y1;
        const len = Math.hypot(dx, dy) || 1;
        const px = -dy / len;
        const py = dx / len;
        const steps = 9;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        const drawBolt = (width: number, color: string, alpha: number) => {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const frac = i / steps;
            const jitter =
              i === 0 || i === steps
                ? 0
                : Math.sin(arc.seed + i * 7.3 + t * 55) * 15 * Math.sin(frac * Math.PI);
            const bx = arc.x1 + dx * frac + px * jitter;
            const by = arc.y1 + dy * frac + py * jitter;
            if (i === 0) ctx.moveTo(bx, by);
            else ctx.lineTo(bx, by);
          }
          ctx.stroke();
        };

        drawBolt(8.5, '#fbbf24', a * 0.38);
        drawBolt(3.4, '#4ade80', a * 0.85);
        drawBolt(1.5, '#ffffff', a);
        ctx.restore();
      }

      // Dual-ring Expanding Plasma Shockwaves
      for (const sw of s.shockwaves) {
        const alpha = Math.max(0, Math.min(1, sw.life * 2.2));
        const rgb = sw.color ? '245, 158, 11' : '56, 189, 248';
        ctx.save();
        ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.35).toFixed(3)})`;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = sw.color
          ? `rgba(253, 224, 71, ${alpha.toFixed(3)})`
          : `rgba(74, 222, 128, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r * 0.96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Determine active hovered asteroid (for crisp target lock-on reticle without revealing answers!)
      const aimX = s.padCursor.active ? s.padCursor.x : s.pointerPos.x;
      const aimY = s.padCursor.active ? s.padCursor.y : s.pointerPos.y;
      const aimActive = (s.padCursor.active || s.pointerPos.active) && !s.roundLocked && !s.isWon;

      // 3D-Shaded Cratered Asteroids (100% uniform appearance — never reveals right vs. wrong!)
      for (const a of s.asteroids) {
        const isTargeted = aimActive && Math.hypot(aimX - a.x, aimY - a.y) <= a.r * 1.06;
        // Ease-out back pop-in scale when wave spawns
        const st = a.spawnT;
        const popScale =
          st >= 1 ? 1 : 1 + 2.1 * Math.pow(st - 1, 3) + 1.1 * Math.pow(st - 1, 2);

        ctx.save();
        ctx.translate(a.x, a.y);
        if (popScale !== 1) {
          ctx.scale(Math.max(0.05, popScale), Math.max(0.05, popScale));
          ctx.globalAlpha = Math.min(1, st * 1.5);
        }

        // Ambient floating depth shadow
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 18, 0.52)';
        ctx.beginPath();
        ctx.ellipse(6, 10, a.r * 0.92, a.r * 0.88, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Shaded craggy rocky body + craters
        ctx.save();
        ctx.rotate(a.rot);
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          const vx = Math.cos(v.ang) * a.r * v.rad;
          const vy = Math.sin(v.ang) * a.r * v.rad;
          if (idx === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        });
        ctx.closePath();

        // 3D directional space-rock lighting gradient
        const rockGrad = ctx.createRadialGradient(-a.r * 0.34, -a.r * 0.34, a.r * 0.08, 0, 0, a.r * 1.15);
        rockGrad.addColorStop(0, isTargeted ? '#4f627d' : '#43536b');
        rockGrad.addColorStop(0.5, '#253145');
        rockGrad.addColorStop(1, '#0e1624');
        ctx.fillStyle = rockGrad;
        ctx.fill();

        // Clipped procedural surface craters & bevel highlight
        ctx.save();
        ctx.clip();
        for (const cr of a.craters) {
          const cxCr = cr.ox * a.r;
          const cyCr = cr.oy * a.r;
          const crR = cr.r * a.r;
          ctx.fillStyle = 'rgba(11, 18, 32, 0.56)';
          ctx.beginPath();
          ctx.arc(cxCr, cyCr, crR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cxCr + 1, cyCr + 1, crR * 0.9, -Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle =
          a.grindTimer > 0 ? '#fbbf24' : isTargeted ? '#38bdf8' : 'rgba(148, 163, 184, 0.78)';
        ctx.lineWidth = a.grindTimer > 0 ? 3.8 : isTargeted ? 3.2 : 2.3;
        if (isTargeted) {
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 14;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();

        // Crisp tactical target lock-on brackets when hovering over an asteroid
        if (isTargeted) {
          const br = a.r + 7;
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.4;
          for (let q = 0; q < 4; q++) {
            const startA = q * (Math.PI / 2) + 0.25 + t * 0.6;
            ctx.beginPath();
            ctx.arc(0, 0, br, startA, startA + 0.45);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Subtle dark readability lens behind text for WCAG contrast over craters
        ctx.fillStyle = 'rgba(8, 13, 26, 0.62)';
        ctx.beginPath();
        ctx.ellipse(0, 0, a.r * 0.82, a.r * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();

        // Readable horizontal text plate inside the rock
        const fontSize = 13.5;
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = wrapLines(ctx, a.text, a.r * 1.48);
        const lh = fontSize * 1.24;
        const startY = -((lines.length - 1) * lh) / 2;
        lines.forEach((ln, i) => {
          ctx.strokeStyle = 'rgba(4, 7, 16, 0.94)';
          ctx.lineWidth = 3.8;
          ctx.strokeText(ln, 0, startY + i * lh);
          ctx.fillText(ln, 0, startY + i * lh);
        });
        ctx.restore();
      }

      // Tumbling Polygonal Space-Rock Debris Shards
      for (const db of s.debris) {
        const a = Math.max(0, db.life / db.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(db.x, db.y);
        ctx.rotate(db.rot);
        const sc = 0.4 + 0.6 * a;
        ctx.scale(sc, sc);
        ctx.beginPath();
        for (let k = 0; k < db.sides; k++) {
          const ang = (k / db.sides) * Math.PI * 2;
          const rr = db.size * (k % 2 === 0 ? 1 : 0.72);
          const vx = Math.cos(ang) * rr;
          const vy = Math.sin(ang) * rr;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fillStyle = db.tone;
        ctx.fill();
        ctx.strokeStyle = db.rim;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // Instant 4-Point Starburst Impact Flash Blooms
      for (const fl of s.flashes) {
        const a = Math.max(0, fl.life / fl.maxLife);
        const rad = fl.r * (1.28 - a * 0.45);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(fl.x, fl.y, 2, fl.x, fl.y, rad);
        fg.addColorStop(0, `rgba(255, 255, 255, ${(a * 0.95).toFixed(3)})`);
        fg.addColorStop(0.35, fl.color);
        fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = a;
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, rad, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 4-point star flare spikes
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4 * a;
        ctx.beginPath();
        ctx.moveTo(fl.x - rad * 1.15, fl.y);
        ctx.lineTo(fl.x + rad * 1.15, fl.y);
        ctx.moveTo(fl.x, fl.y - rad * 1.15);
        ctx.lineTo(fl.x, fl.y + rad * 1.15);
        ctx.stroke();
        ctx.restore();
      }

      // Additive-Blended Procedural Glowing Vector Spark Streaks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const sp of s.sparks) {
        const a = Math.max(0, sp.life / sp.maxLife);
        ctx.globalAlpha = a;
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size * (0.45 + a * 0.55);
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(sp.x - sp.vx * 0.052, sp.y - sp.vy * 0.052);
        ctx.stroke();

        // Hot-white spark tip
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * 0.42 * a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Homing Gold Energy Orbs swooping into Center Core with luminous trails
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const orb of s.goldOrbs) {
        const a = Math.min(1, orb.life * 2.2);
        if (orb.trail.length > 1) {
          for (let i = 1; i < orb.trail.length; i++) {
            const frac = i / orb.trail.length;
            ctx.globalAlpha = a * frac * 0.72;
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.5 + frac * 4.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(orb.trail[i - 1].x, orb.trail[i - 1].y);
            ctx.lineTo(orb.trail[i].x, orb.trail[i].y);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = a;
        const og = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, 12);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.45, '#fde047');
        og.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Gold Coin / Smiley / Spark burst particles
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.font = `${p.size ?? 28}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.emoji, p.x, p.y);
      }
      ctx.globalAlpha = 1;

      // Callout floaters (Cluster Bonus Gold, Miss-hit Penalty, or Core Grind Gold Drain)
      for (const f of s.floaters) {
        if (f.kind === 'miss') {
          ctx.font = '52px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('💀💩', f.x, f.y);
          if (f.label) {
            ctx.font = '700 22px "Chakra Petch", system-ui, sans-serif';
            const textW = ctx.measureText(f.label).width;
            const textX = f.x - 14;
            const textY = f.y - 46;
            ctx.strokeStyle = 'rgba(6, 9, 19, 0.95)';
            ctx.lineWidth = 5;
            ctx.strokeText(f.label, textX, textY);
            ctx.fillStyle = '#f87171';
            ctx.fillText(f.label, textX, textY);
            drawCanvasCoinPile(ctx, textX + textW / 2 + 17, textY - 7, 0.95);
          }
          ctx.font = '24px sans-serif';
          for (let k = 0; k < 5; k++) {
            const ang = t * 6.5 + k * 1.25;
            const fx = f.x + Math.cos(ang) * 48;
            const fy = f.y + Math.sin(ang * 1.4) * 32 - 12;
            ctx.fillText('🪰', fx, fy);
          }
        } else if (f.kind === 'cluster') {
          // Exponential Cluster-Crush Bonus Gold (+100, +200, +400, +800)
          const step = f.stepIndex ?? 0;
          const rise = (1.65 - f.timer) * 34;
          ctx.globalAlpha = Math.min(1, f.timer * 1.5);
          if (f.label) {
            const fSize = 23 + step * 3;
            ctx.font = `700 ${fSize}px "Chakra Petch", system-ui, sans-serif`;
            ctx.textAlign = 'center';
            const textW = ctx.measureText(f.label).width;
            const textX = f.x - 15;
            const textY = f.y - rise;

            ctx.strokeStyle = 'rgba(6, 9, 19, 0.96)';
            ctx.lineWidth = 6;
            ctx.strokeText(f.label, textX, textY);
            ctx.fillStyle = step >= 1 ? '#fde047' : '#fbbf24';
            ctx.fillText(f.label, textX, textY);

            drawCanvasCoinPile(ctx, textX + textW / 2 + 19, textY - 8, 1.05 + step * 0.08);

            const tag = step > 0 ? `CLUSTER x${step + 1}!` : 'CRUSH BONUS!';
            ctx.font = '700 13px "Chakra Petch", system-ui, sans-serif';
            ctx.lineWidth = 4;
            ctx.strokeText(tag, f.x, textY - fSize * 0.85);
            ctx.fillStyle = '#4ade80';
            ctx.fillText(tag, f.x, textY - fSize * 0.85);
          }
          ctx.globalAlpha = 1;
        } else {
          // Core ring grind penalty callout
          const rise = (1.45 - f.timer) * 26;
          ctx.globalAlpha = Math.min(1, f.timer * 1.4);
          ctx.font = '32px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚙️⚡', f.x, f.y - rise);
          if (f.label) {
            ctx.font = '700 20px "Chakra Petch", system-ui, sans-serif';
            const textW = ctx.measureText(f.label).width;
            const textX = f.x - 14;
            const textY = f.y - rise - 30;
            ctx.strokeStyle = 'rgba(6, 9, 19, 0.95)';
            ctx.lineWidth = 5;
            ctx.strokeText(f.label, textX, textY);
            ctx.fillStyle = '#fbbf24';
            ctx.fillText(f.label, textX, textY);
            drawCanvasCoinPile(ctx, textX + textW / 2 + 16, textY - 7, 0.9);
          }
          ctx.globalAlpha = 1;
        }
      }

      // Precision 4-bracket Xbox targeting crosshair if active
      if (s.padCursor.active) {
        ctx.save();
        ctx.translate(s.padCursor.x, s.padCursor.y);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-10, 0);
        ctx.moveTo(10, 0);
        ctx.lineTo(24, 0);
        ctx.moveTo(0, -24);
        ctx.lineTo(0, -10);
        ctx.moveTo(0, 10);
        ctx.lineTo(0, 24);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle atmospheric edge vignette framing
      const vig = ctx.createRadialGradient(CX, CY, H * 0.42, CX, CY, W * 0.65);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(2, 5, 14, 0.48)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // Beveled glassmorphic top feedback banner
      if (s.bannerTimer > 0 && s.bannerMsg) {
        const bAlpha = Math.min(1, s.bannerTimer * 2.5);
        ctx.save();
        ctx.globalAlpha = bAlpha;
        ctx.fillStyle = 'rgba(11, 18, 34, 0.92)';
        ctx.strokeStyle = s.bannerColor;
        ctx.lineWidth = 2;
        ctx.shadowColor = s.bannerColor;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(CX - 344, 12, 688, 38, 12);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = s.bannerColor;
        ctx.font = '700 15.5px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.bannerMsg, CX, 31, 660);
        ctx.restore();
      }

      // Final 15-second pulsing red urgency frame on Canvas
      if (!s.isWon && s.lastDisplaySec <= 15 && s.lastDisplaySec > 0) {
        const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 11.4));
        ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(3)})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, W - 6, H - 6);
      }

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      updateGame(dt);
      renderGame(now);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [closeCurrentLiveSession, fireAtPoint, startNewMission, syncReactHUD]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    simRef.current.pointerPos = { active: true, x, y };
    fireAtPoint(x, y);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    simRef.current.pointerPos = { active: true, x, y };
    simRef.current.padCursor.active = false;
  };

  const handleCanvasPointerLeave = () => {
    simRef.current.pointerPos.active = false;
  };

  const handleRecordScoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingScore || scoreRecordedId) return;

    const clean = sanitizeInitialsInput(initialsInput);
    if (!isValidInitials(clean)) {
      setRecordError('Please enter exactly 3 letters (A–Z).');
      return;
    }

    setRecordError('');
    setIsSubmittingScore(true);
    try {
      if (!auth.currentUser) {
        await signInWithGooglePopup();
      }
      try {
        window.localStorage.setItem(`${MODULE_CONFIG.moduleId}_pilot_initials`, clean);
      } catch {
        // Ignore storage quota errors
      }
      const savedId = await recordPlayScore({
        initials: clean,
        score,
        cardsCleared: clearedCount,
        bestStreak,
      });
      setScoreRecordedId(savedId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/popup-closed-by-user')) {
        setRecordError('Google sign-in popup was closed. Click again to record your score.');
      } else if (msg.includes('auth/popup-blocked')) {
        setRecordError('Browser blocked the sign-in popup. Allow popups for this site and click again.');
      } else if (msg.includes('auth/unauthorized-domain')) {
        setRecordError(
          'Add this deployed domain in Firebase Console → Authentication → Settings → Authorized domains to enable cloud score sync.'
        );
      } else if (msg.includes('Quota exceeded')) {
        setRecordError('Daily free cloud quota reached — scores will resume tomorrow.');
      } else {
        setRecordError('Could not save cloud score (school account may restrict sign-in popups).');
      }
    } finally {
      setIsSubmittingScore(false);
    }
  };

  const handleGoogleSignInClick = async () => {
    setRecordError('');
    try {
      await signInWithGooglePopup();
    } catch {
      // Ignore popup cancellation
    }
  };

  const studyCard = CARDS[fcIndex];
  const timerPhaseClass = getTimerPhaseClass(displaySeconds);
  const isTimerPaused =
    (showStartScreen || mode === AppMode.STUDY || showHighScores || showGymQuest || showSanctumDock) &&
    !isWon;
  const formattedClock = formatCountdown(displaySeconds);
  const moduleSubtitle = `${MODULE_CONFIG.moduleNumber}: ${MODULE_CONFIG.moduleTitle}`;
  const livesLeft = Math.max(0, MAX_WRONG_ANSWERS - wrongHits);
  const lifeCountClass =
    livesLeft > 16
      ? 'life-count-green'
      : livesLeft > 8
        ? 'life-count-yellow'
        : 'life-count-red';

  const top10Scores = top50Scores.slice(0, 10);
  const recordedRankIndex = scoreRecordedId
    ? top50Scores.findIndex((entry) => entry.id === scoreRecordedId)
    : -1;

  const renderRankBadge = (idx: number) => {
    if (idx === 0) {
      return (
        <span className="ui-inline-row">
          <MedalRankIcon tier="gold" />
          <span>#1</span>
        </span>
      );
    }
    if (idx === 1) {
      return (
        <span className="ui-inline-row">
          <MedalRankIcon tier="silver" />
          <span>#2</span>
        </span>
      );
    }
    if (idx === 2) {
      return (
        <span className="ui-inline-row">
          <MedalRankIcon tier="bronze" />
          <span>#3</span>
        </span>
      );
    }
    return <span>#{idx + 1}</span>;
  };

  const getRowRankClass = (idx: number): string => {
    if (idx === 0) return 'hs-row-top1';
    if (idx === 1) return 'hs-row-top2';
    if (idx === 2) return 'hs-row-top3';
    return '';
  };

  return (
    <>
      <div className="bb-viewport-shell">
      <div id="topbar">
        <div id="hud-brand-badge" className="hud-brand-badge">
          <span className="hud-series-logo">{MODULE_CONFIG.seriesTitle}</span>
          <span className="hud-module-sub">{moduleSubtitle}</span>
        </div>

        <div className="topbar-modes">
          <button
            type="button"
            className={`top-btn ui-inline-btn ${mode === AppMode.GAME && !showHighScores ? 'active' : ''}`}
            id="mode-game-btn"
            onClick={() => {
              setShowStartScreen(false);
              setShowHighScores(false);
              setMode(AppMode.GAME);
            }}
          >
            <BlasterIcon />
            <span>Blaster</span>
          </button>
          <button
            type="button"
            className={`top-btn ui-inline-btn ${mode === AppMode.STUDY && !showHighScores ? 'active' : ''}`}
            id="mode-study-btn"
            onClick={() => {
              setShowStartScreen(false);
              setShowHighScores(false);
              setMode(AppMode.STUDY);
            }}
          >
            <DeckCardsIcon />
            <span>Study ({CARDS.length})</span>
          </button>
          <button
            type="button"
            className={`top-btn ui-inline-btn hs-top-btn ${showHighScores ? 'active' : ''}`}
            id="high-scores-btn"
            onClick={() => setShowHighScores((prev) => !prev)}
          >
            <TrophyIcon />
            <span>High Scores</span>
          </button>
        </div>

        <div
          id="timer-ui"
          className={`timer-pill ${timerPhaseClass} ${isTimerPaused ? 'timer-paused' : ''}`}
        >
          <CountdownClockIcon remainingSec={displaySeconds} totalSec={ROUND_DURATION} />
          <span className="timer-digits">{formattedClock}</span>
          {isTimerPaused && <span className="timer-paused-tag">PAUSED</span>}
        </div>

        <div
          id="life-ui"
          className={`life-pill ${livesLeft <= 6 ? 'life-critical' : ''} ${hullDamageFlash ? 'life-hit-flash' : ''}`}
          title="25 wrong answers resets the game"
        >
          <HeartShieldIcon />
          <LifeBarSvg livesLeft={livesLeft} maxLives={MAX_WRONG_ANSWERS} />
          <span className={lifeCountClass}>
            {livesLeft}/{MAX_WRONG_ANSWERS}
          </span>
        </div>

        <div className={`pill hud-score-pill ${scorePopPulse ? 'hud-score-pop' : ''}`}>
          <GoldCoinPilesIcon className="coin-pile-icon" /> Gold:{' '}
          <span id="score-ui" className="gold">
            {displayScore}
          </span>{' '}
          <span className="hud-sep" aria-hidden="true">·</span>
          <FlameStreakIcon />
          <span id="streak-ui" className="gold">{streak}</span>{' '}
          <span className="hud-sep" aria-hidden="true">·</span>
          <CheckNodeIcon />
          <span id="cleared-ui" className="cyan">
            {clearedCount}
          </span>
        </div>

        <button
          type="button"
          className={`top-btn ui-inline-btn portal-top-btn ${showSanctumDock ? 'active' : ''}`}
          id="sanctum-portals-btn"
          onClick={() => {
            setShowFieldClue(false);
            setShowHighScores(false);
            setShowSanctumDock((prev) => !prev);
          }}
        >
          <PortalGatewayIcon />
          <span>Sanctum</span>
        </button>

        <button
          type="button"
          className={`top-btn ui-inline-btn clue-top-btn ${showFieldClue ? 'active' : ''}`}
          id="field-clue-btn"
          aria-expanded={showFieldClue}
          aria-controls="field-clue-popover"
          onClick={() => setShowFieldClue((prev) => !prev)}
        >
          <CompassClueIcon />
          <span>Field Clue</span>
        </button>

        <button
          type="button"
          className="top-btn ui-inline-btn"
          id="reset-btn"
          onClick={() => {
            setShowFieldClue(false);
            setShowRoundClue(false);
            startNewMission('manual');
          }}
        >
          <ResetOrbitIcon />
          <span>Reset</span>
        </button>
      </div>

      {/* NON-INTRUSIVE DISMISSIBLE IN-GAME FIELD CLUE POPOVER */}
      {showFieldClue && !showStartScreen && !showHighScores && !showGymQuest && (
        <aside
          id="field-clue-popover"
          className="field-clue-popover"
          role="region"
          aria-label={IN_GAME_FIELD_CLUE.engineLabel}
        >
          <div className="field-clue-header">
            <span className="field-clue-eyebrow">{IN_GAME_FIELD_CLUE.engineLabel}</span>
            <button
              type="button"
              className="field-clue-dismiss"
              onClick={() => setShowFieldClue(false)}
              aria-label="Dismiss Field Clue"
            >
              Dismiss
            </button>
          </div>
          <p className="field-clue-text">{IN_GAME_FIELD_CLUE.clueText}</p>
          <div className="field-clue-footer">
            <span>{IN_GAME_FIELD_CLUE.footerTip}</span>
            <button
              type="button"
              className="field-clue-gate-btn"
              onClick={() => {
                setShowFieldClue(false);
                setShowGymQuest(true);
              }}
            >
              After-Hours Gym
            </button>
          </div>
        </aside>
      )}

      {/* ASTEROID BLASTER MODE */}
      <div id="game-stage" className={mode === AppMode.GAME ? '' : 'hidden'}>
        <div id="canvas-wrap" className={hullDamageFlash ? 'stage-hull-hit' : ''}>
          <canvas
            ref={canvasRef}
            id="space"
            width={W}
            height={H}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerLeave={handleCanvasPointerLeave}
          />
          <div id="center-core" className={coreHitRecoil ? 'core-recoil' : ''}>
            <div id="core-svg">{currentCard.renderSvg()}</div>
            <div id="core-term">{currentCard.word}</div>
            <div id="core-pron">
              {currentCard.pron} · {currentCard.syllables}
            </div>
            <div id="core-targets">Blast 2 Correct Asteroids: {hitsThisCard} / 2</div>
          </div>
        </div>
      </div>

      {/* STUDY FLASHCARD MODE */}
      <div id="study-stage" className={mode === AppMode.STUDY ? '' : 'hidden'}>
        <div className="study-pause-banner ui-inline-row">
          <PauseClockIcon />
          <span>
            Clock Frozen at <strong>{formattedClock}</strong> — Study the cards for the right answers, then flip back to Asteroid Blaster to resume!
          </span>
        </div>
        <div className="fc-scene">
          <div
            id="flashcard-box"
            className={fcFlipped ? 'fc-is-back' : 'fc-is-front'}
            onClick={() => setFcFlipped((prev) => !prev)}
            role="button"
            tabIndex={0}
            aria-label={`Flashcard ${fcIndex + 1} of ${CARDS.length}: ${studyCard.word}. Click or press Space to flip.`}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                setFcFlipped((prev) => !prev);
              }
            }}
          >
            {/* FRONT FACE */}
            <div className="fc-face fc-face-front">
              <div className="fc-side-badge fc-side-badge-front">FRONT • TAP CARD TO FLIP</div>
              <div className="fc-count-badge">
                Card {fcIndex + 1} of {CARDS.length}
              </div>
              <div className="fc-content">
                <div id="fc-art">{studyCard.renderSvg()}</div>
                <div className="fc-word">{studyCard.word}</div>
                <div className="fc-meta">
                  {studyCard.pron} • {studyCard.syllables}
                </div>
                <p className="fc-cue">
                  <em>Image Cue: {studyCard.cue}</em>
                </p>
              </div>
            </div>

            {/* BACK FACE */}
            <div className="fc-face fc-face-back">
              <div className="fc-side-badge fc-side-badge-back">BACK • DEFINITION &amp; EXAMPLES</div>
              <div className="fc-count-badge">
                Card {fcIndex + 1} of {CARDS.length}
              </div>
              <div className="fc-content">
                <div className="fc-word fc-word-back">{studyCard.word}</div>
                <div className="fc-meta">
                  {studyCard.pos} • {studyCard.syllables} • {studyCard.pron}
                </div>
                <div className="fc-detail">
                  <strong>Definition:</strong> {studyCard.def}
                </div>
                <div className="fc-detail fc-example-row">
                  <CheckNodeIcon className="ui-svg-icon-sm icon-check" />
                  <strong>{studyCard.example}</strong>
                </div>
                <div className="fc-detail fc-non-example fc-example-row">
                  <CrossHazardIcon className="ui-svg-icon-sm icon-hazard" />
                  <span>
                    <strong>Non-example:</strong> {studyCard.nonExample}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="fc-controls">
          <button
            type="button"
            className="top-btn"
            id="prev-fc-btn"
            onClick={() => {
              setFcIndex((prev) => (prev - 1 + CARDS.length) % CARDS.length);
              setFcFlipped(false);
            }}
          >
            ◀ Previous Card
          </button>
          <button
            type="button"
            className="big-btn flip-btn ui-inline-btn"
            id="flip-fc-btn"
            onClick={() => setFcFlipped((prev) => !prev)}
          >
            <ResetOrbitIcon />
            <span>Flip Card [Space]</span>
          </button>
          <button
            type="button"
            className="top-btn"
            id="next-fc-btn"
            onClick={() => {
              setFcIndex((prev) => (prev + 1) % CARDS.length);
              setFcFlipped(false);
            }}
          >
            Next Card ▶
          </button>
        </div>
      </div>

      <footer id="copyright-footer">
        <span className="copyright-footer-text">
          Mr. Green&apos;s Brain Blaster™ | © 2026 Unbroken Press LLC. All rights reserved.
        </span>
        <div className="footer-action-cluster">
          <button
            type="button"
            id="footer-sanctum-dock-btn"
            className="footer-gym-trigger footer-sanctum-trigger ui-inline-btn"
            onClick={() => {
              setShowFieldClue(false);
              setShowHighScores(false);
              setShowStartScreen(false);
              setShowSanctumDock(true);
            }}
          >
            <PortalGatewayIcon className="ui-svg-icon-sm icon-portal" />
            <span>Three-Engine Sanctum Portals</span>
          </button>
          <button
            type="button"
            id="footer-gym-quest-btn"
            className="footer-gym-trigger ui-inline-btn"
            onClick={() => {
              setShowFieldClue(false);
              setShowHighScores(false);
              setShowStartScreen(false);
              setShowGymQuest(true);
            }}
          >
            <KeyBulkheadIcon />
            <span>Room C105 After-Hours Gym</span>
          </button>
          <a href="#unbroken-book-bridge" className="footer-books-link">
            Room C105 Books ↓
          </a>
        </div>
      </footer>
      </div>

      {/* WAVE 1 — CONTEXTUAL BELOW-THE-FOLD BOOK BRIDGE */}
      <section
        id="unbroken-book-bridge"
        className="up-book-bridge"
        aria-label="Unbroken Press Room C105 Book Bridge"
      >
        <div className="up-book-bridge-inner">
          <div className="up-book-bridge-copy">
            <div className="up-book-bridge-eyebrow">
              <span className="up-book-bridge-seam" aria-hidden="true" />
              <span>Unbroken Press • Room C105 Book Bridge</span>
            </div>
            <h2 className="up-book-bridge-title">
              Unbroken Learning <span>2-in-1 Arizona Science Flip-Books</span> &amp;{' '}
              <span>Hey Clanker?</span>
            </h2>
            <p className="up-book-bridge-credit">
              <em>Built in Room C105 by C.J. Green &amp; Sandra Green</em> — classroom-tested
              genetics, evolution, and STEM story companions crafted for students, teachers, and
              curious families.
            </p>
          </div>

          <div className="up-book-bridge-cards">
            <div className="up-book-spotlight">
              <span className="up-book-spotlight-tag">Classroom Flip-Books</span>
              <div className="up-book-spotlight-name">
                Unbroken Learning 2-in-1 Arizona Science Flip-Books
              </div>
              <div className="up-book-spotlight-desc">
                Dual-sided Room C105 field guides pairing crisp visual genetics &amp; standards-aligned
                mastery.
              </div>
            </div>
            <div className="up-book-spotlight">
              <span className="up-book-spotlight-tag">Unbroken Press Story</span>
              <div className="up-book-spotlight-name">Hey Clanker?</div>
              <div className="up-book-spotlight-desc">
                Witty sci-fi humor and human-hearted critical thinking straight from Mr. Green&apos;s
                Room C105 lab.
              </div>
            </div>
          </div>

          <div className="up-book-bridge-cta-wrap">
            <a
              href="https://unbrokenpress.com"
              target="_blank"
              rel="noopener noreferrer"
              className="up-book-bridge-cta"
            >
              <span>Explore Unbroken Press</span>
              <span aria-hidden="true">→</span>
            </a>
            <span className="up-book-bridge-domain">unbrokenpress.com</span>
          </div>
        </div>
      </section>

      {/* PART A — THE THRESHOLD CURTAIN (ZERO-FRICTION CLASSROOM LAUNCH + DOCKED SANCTUM PORTALS) */}
      {showStartScreen && !showHighScores && !showGymQuest && !showSanctumDock && (
        <ThresholdCurtain
          seriesTitle={MODULE_CONFIG.seriesTitle}
          moduleSubtitle={moduleSubtitle}
          cardCount={CARDS.length}
          questProgress={questProgress}
          onPlayNow={() => {
            setShowStartScreen(false);
            setMode(AppMode.GAME);
          }}
          onOpenStudy={() => {
            setShowStartScreen(false);
            setMode(AppMode.STUDY);
          }}
          onEnterGym={() => {
            setShowStartScreen(false);
            setShowGymQuest(true);
          }}
          onOpenSanctumDoor={(doorId) => {
            setShowStartScreen(false);
            setActiveSanctumDoorId(doorId);
            setShowSanctumDock(true);
          }}
        />
      )}

      {/* ROOM C105 THREE-ENGINE SANCTUM PORTALS DOCK (ACCESSIBLE ANYTIME FROM MAIN HUD & CURTAIN) */}
      {showSanctumDock && (
        <div
          id="sanctum-dock-modal"
          className="modal sanctum-dock-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Room C105 Three-Engine Sanctum Portals Dock"
          onClick={(e) => {
            if (e.target === e.currentTarget && !activeSanctumDoorId) {
              setShowSanctumDock(false);
            }
          }}
        >
          <div className="sanctum-dock-shell">
            <div className="sanctum-dock-header">
              <div className="sanctum-dock-title-group">
                <PortalGatewayIcon className="ui-svg-icon sanctum-dock-icon" />
                <div>
                  <div className="sanctum-dock-eyebrow">ROOM C105 SPACE STATION • DIMENSIONAL DOCK</div>
                  <h2 className="sanctum-dock-heading">THREE-ENGINE SANCTUM GATEWAY</h2>
                </div>
              </div>
              <div className="sanctum-dock-actions">
                <button
                  type="button"
                  className="top-btn ui-inline-btn"
                  onClick={() => {
                    setActiveSanctumDoorId(null);
                    setShowSanctumDock(false);
                    setShowGymQuest(true);
                  }}
                >
                  <KeyBulkheadIcon />
                  <span>After-Hours Gym</span>
                </button>
                <button
                  type="button"
                  className="hs-close-btn"
                  onClick={() => {
                    setActiveSanctumDoorId(null);
                    setShowSanctumDock(false);
                  }}
                >
                  Close
                </button>
              </div>
            </div>
            <ThreeDoorsHub
              activeDoorId={activeSanctumDoorId}
              onActiveDoorChange={setActiveSanctumDoorId}
            />
          </div>
        </div>
      )}

      {/* PART B — ROOM C105 AFTER-HOURS GYMNASIUM & THREE-DOOR HALLWAY */}
      {showGymQuest && (
        <AfterHoursGymModal
          questProgress={questProgress}
          onProgressChange={setQuestProgress}
          onClose={() => setShowGymQuest(false)}
        />
      )}

      {/* 2-MINUTE ROUND COMPLETE & MANDATORY 3-LETTER INITIALS SCORE RECORDER */}
      <div id="win-modal" className={`modal ${isWon && !showHighScores ? '' : 'hidden'}`}>
        <div className="modal-card">
          <div className="modal-brand-header">
            <div className="modal-series-logo">{MODULE_CONFIG.seriesTitle}</div>
            <div className="modal-module-sub">{moduleSubtitle}</div>
          </div>
          <div className="modal-icons">
            <ChronoAwardIcon />
            <GoldCoinPilesIcon className="coin-pile-icon-lg modal-coin-float" />
            <TrophyIcon className="ui-svg-icon-lg modal-trophy-float" />
          </div>
          <h1 className="modal-title">2:00 TIME&apos;S UP! RECORD YOUR SCORE!</h1>
          <p id="win-summary" className="modal-summary">
            <span>
              Final Gold: <strong className="gold">{score}</strong>
            </span>
            <GoldCoinPilesIcon className="coin-pile-icon" />
            <span>
              | Cleared: <strong className="cyan">{clearedCount}</strong> | Best Streak:{' '}
              <strong className="gold">{bestStreak}</strong>
            </span>
          </p>

          {!scoreRecordedId ? (
            <form className="initials-panel" onSubmit={handleRecordScoreSubmit}>
              <label htmlFor="initials-input" className="initials-label">
                Enter 3-Letter Initials (A–Z) to Save Play to Global Memory
              </label>
              <div className="initials-row">
                <input
                  id="initials-input"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={3}
                  placeholder="AAA"
                  value={initialsInput}
                  onChange={(e) => {
                    setInitialsInput(sanitizeInitialsInput(e.target.value));
                    if (recordError) setRecordError('');
                  }}
                  className="initials-input"
                />
                <button
                  type="submit"
                  className="big-btn record-btn ui-inline-btn"
                  disabled={isSubmittingScore || !isValidInitials(initialsInput)}
                >
                  {isSubmittingScore ? (
                    <span>Saving...</span>
                  ) : authUser ? (
                    <>
                      <TrophyIcon />
                      <span>Record Score</span>
                    </>
                  ) : (
                    <>
                      <KeyBulkheadIcon />
                      <span>Sign In &amp; Record Score</span>
                    </>
                  )}
                </button>
              </div>
              {recordError && (
                <>
                  <div className="record-error">{recordError}</div>
                  <button
                    type="button"
                    className="secondary-btn ui-inline-btn"
                    onClick={() => startNewMission('manual')}
                  >
                    <BlasterIcon />
                    <span>Play New 2:00 Round Anyway</span>
                  </button>
                </>
              )}
            </form>
          ) : (
            <div className="initials-panel">
              <div className="record-feedback ui-inline-row">
                <CheckNodeIcon />
                <span>
                  Saved to Global Memory as <strong>{initialsInput}</strong>!
                  {recordedRankIndex >= 0
                    ? ` Ranked #${recordedRankIndex + 1} in the Global Top 50!`
                    : ''}
                </span>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn ui-inline-btn"
                  onClick={() => {
                    setLbTab(LeaderboardTab.TOP50);
                    setShowHighScores(true);
                  }}
                >
                  <TrophyIcon />
                  <span>View Top 50 High Scores</span>
                </button>
                <button
                  type="button"
                  className="big-btn ui-inline-btn"
                  id="replay-btn"
                  onClick={() => startNewMission('manual')}
                >
                  <BlasterIcon />
                  <span>Start New 2:00 Gold Rush</span>
                </button>
              </div>
            </div>
          )}
          <div className="between-rounds-clue">
            <div className="between-rounds-clue-row">
              <span className="between-rounds-clue-label">{IN_GAME_FIELD_CLUE.engineLabel}</span>
              <button
                type="button"
                className="between-rounds-clue-toggle"
                aria-expanded={showRoundClue}
                onClick={() => setShowRoundClue((prev) => !prev)}
              >
                {showRoundClue ? 'Hide Clue' : 'Reveal Clue'}
              </button>
            </div>
            {showRoundClue && (
              <p className="between-rounds-clue-text">
                {IN_GAME_FIELD_CLUE.clueText}
              </p>
            )}
          </div>

          <div className="modal-copyright">
            Mr. Green&apos;s Brain Blaster™ | © 2026 Unbroken Press LLC. All rights reserved.
          </div>
        </div>
      </div>

      {/* GLOBAL HIGH SCORES & LIVE RANKINGS MODAL */}
      <div id="highscores-modal" className={`modal ${showHighScores ? '' : 'hidden'}`}>
        <div className="hs-modal-card">
          <div className="hs-header">
            <div className="hs-title-wrap">
              <GoldCoinPilesIcon className="coin-pile-icon" />
              <h2 className="hs-title">GLOBAL HIGH SCORES</h2>
            </div>
            <button
              type="button"
              className="hs-close-btn"
              onClick={() => setShowHighScores(false)}
            >
              Close
            </button>
          </div>

          <div className="hs-auth-bar">
            {authUser ? (
              <span className="ui-inline-row">
                <span className="hs-online-dot" aria-hidden="true" />
                <span>Global Cloud Memory Active ({authUser.email ?? 'Signed In'})</span>
              </span>
            ) : (
              <>
                <span className="ui-inline-row">
                  <LockShieldIcon />
                  <span>Sign in with Google to view &amp; sync global scores across all devices</span>
                </span>
                <button type="button" className="top-btn ui-inline-btn" onClick={handleGoogleSignInClick}>
                  <KeyBulkheadIcon />
                  <span>Sign In with Google</span>
                </button>
              </>
            )}
          </div>

          <div className="hs-tabs">
            <button
              type="button"
              className={`hs-tab-btn ui-inline-btn ${lbTab === LeaderboardTab.TOP50 ? 'active' : ''}`}
              onClick={() => setLbTab(LeaderboardTab.TOP50)}
            >
              <ScrollBoardIcon />
              <span>Top 50 Scores ({top50Scores.length})</span>
            </button>
            <button
              type="button"
              className={`hs-tab-btn ui-inline-btn ${lbTab === LeaderboardTab.TOP10 ? 'active' : ''}`}
              onClick={() => setLbTab(LeaderboardTab.TOP10)}
            >
              <MedalRankIcon tier="gold" />
              <span>Global Best Top 10</span>
            </button>
            <button
              type="button"
              className={`hs-tab-btn ui-inline-btn ${lbTab === LeaderboardTab.LIVE ? 'active' : ''}`}
              onClick={() => setLbTab(LeaderboardTab.LIVE)}
            >
              <span className="hs-live-dot" />
              <span>Live Playing Now ({liveSessions.length})</span>
            </button>
          </div>

          <div className="hs-scroll-body">
            {!authUser ? (
              <div className="hs-empty">
                <div>Sign in with Google once to unlock live Global Top 50 rankings.</div>
                <button type="button" className="big-btn record-btn ui-inline-btn" onClick={handleGoogleSignInClick}>
                  <KeyBulkheadIcon />
                  <span>Connect Google Account</span>
                </button>
              </div>
            ) : lbTab === LeaderboardTab.LIVE ? (
              liveSessions.length === 0 ? (
                <div className="hs-empty">
                  No active 2-minute runs in progress right now. Launch a run to appear live!
                </div>
              ) : (
                liveSessions.map((sess, idx) => (
                  <div
                    key={sess.id}
                    className={`hs-row ${getRowRankClass(idx)} ${
                      sess.authorUid === authUser.uid ? 'hs-row-highlight' : ''
                    }`}
                  >
                    <div className="hs-rank">{renderRankBadge(idx)}</div>
                    <div className="hs-initials-badge">{sess.initials}</div>
                    <div className="hs-gold-val">
                      <GoldCoinPilesIcon className="coin-pile-icon" />
                      <span>{sess.score}</span>
                    </div>
                    <div className="hs-stats-meta ui-inline-row">
                      <PauseClockIcon className="ui-svg-icon-xs" />
                      <span>{formatCountdown(sess.timeLeftSec)}</span>
                      <span aria-hidden="true">·</span>
                      <CheckNodeIcon className="ui-svg-icon-xs" />
                      <span>{sess.cardsCleared}</span>
                    </div>
                  </div>
                ))
              )
            ) : (lbTab === LeaderboardTab.TOP10 ? top10Scores : top50Scores).length === 0 ? (
              <div className="hs-empty">
                No completed 2:00 scores recorded yet — finish a 2-minute run to claim #1!
              </div>
            ) : (
              (lbTab === LeaderboardTab.TOP10 ? top10Scores : top50Scores).map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`hs-row ${getRowRankClass(idx)} ${
                    entry.id === scoreRecordedId ? 'hs-row-highlight' : ''
                  }`}
                >
                  <div className="hs-rank">{renderRankBadge(idx)}</div>
                  <div className="hs-initials-badge">{entry.initials}</div>
                  <div className="hs-gold-val">
                    <GoldCoinPilesIcon className="coin-pile-icon" />
                    <span>{entry.score}</span>
                  </div>
                  <div className="hs-stats-meta ui-inline-row">
                    <CheckNodeIcon className="ui-svg-icon-xs" />
                    <span>{entry.cardsCleared} Cards</span>
                    <span aria-hidden="true">·</span>
                    <FlameStreakIcon className="ui-svg-icon-xs" />
                    <span>{entry.bestStreak}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {isWon && (
            <div className="modal-actions">
              <button
                type="button"
                className="big-btn record-btn ui-inline-btn"
                onClick={() => startNewMission('manual')}
              >
                <BlasterIcon />
                <span>Start New 2:00 Gold Rush</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
