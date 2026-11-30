/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import { DoorId, verifyDoorKey } from './doors';

export const QUEST_STORAGE_KEY = 'unbroken_bb_quest_v1';
export const SANCTUM_URL = 'https://unbrokenpress.com/#sanctum';
export const EVOCRUSH_URL = 'https://evocrush.com';

export type EngineSphereId = DoorId; // 'heart' | 'hand' | 'brain'

export interface GymQuestProgress {
  dunked: Record<EngineSphereId, boolean>;
  hallwayUnlocked: boolean;
  duckFound: boolean;
  clearedChambers: Record<EngineSphereId, boolean>;
  heartShard?: string;
  handShard?: string;
  brainShard?: string;
}

export const DEFAULT_GYM_QUEST_PROGRESS: GymQuestProgress = {
  dunked: {
    heart: false,
    hand: false,
    brain: false,
  },
  hallwayUnlocked: false,
  duckFound: false,
  clearedChambers: {
    heart: false,
    hand: false,
    brain: false,
  },
  heartShard: undefined,
  handShard: undefined,
  brainShard: undefined,
};

export interface CrewPodLog {
  id: number;
  podLabel: string;
  role: string;
  occupant: string;
  bpm: number;
  jitter: number;
  statusTag: string;
  logText: string;
  isMutualTriage: boolean;
}

export const HEART_CHAMBER_CREW_PODS: CrewPodLog[] = [
  {
    id: 1,
    podLabel: 'Pod 1',
    role: 'Quartermaster',
    occupant: 'H. Vance',
    bpm: 118,
    jitter: 0.85,
    statusTag: 'SPIKING • 118 BPM',
    logText:
      'Hoarding spare oxygen canisters under his bunk while BPM spikes jitterily across the hull telemetry bus.',
    isMutualTriage: false,
  },
  {
    id: 2,
    podLabel: 'Pod 2',
    role: 'Hull Welder',
    occupant: 'Mara',
    bpm: 64,
    jitter: 0.08,
    statusTag: 'STEADY • 64 BPM',
    logText:
      'Quietly rerouted 20% of her O2 line to stabilize Pod 4; steady, calm selfless pulse holding smooth on the rail.',
    isMutualTriage: true,
  },
  {
    id: 3,
    podLabel: 'Pod 3',
    role: 'Cargo Broker',
    occupant: 'D. Korr',
    bpm: 112,
    jitter: 0.72,
    statusTag: 'ELEVATED • 112 BPM',
    logText:
      'Demanding priority evac for his locked bullion crate while slamming the intercom override switch.',
    isMutualTriage: false,
  },
  {
    id: 4,
    podLabel: 'Pod 4',
    role: 'Apprentice',
    occupant: 'Tomás',
    bpm: 64,
    jitter: 0.08,
    statusTag: 'STEADY • 64 BPM',
    logText:
      'Rerouted his thermal blanket heater back to Pod 5’s incubator; steady harmonic pulse synced to the med-bay clock.',
    isMutualTriage: true,
  },
  {
    id: 5,
    podLabel: 'Pod 5',
    role: 'Botanist',
    occupant: 'Lin',
    bpm: 64,
    jitter: 0.08,
    statusTag: 'STEADY • 64 BPM',
    logText:
      'Sharing emergency glucose reserves across Pods 2 & 4; steady harmonic pulse closing the triage loop.',
    isMutualTriage: true,
  },
];

export interface HallwayDoorMeta {
  id: EngineSphereId;
  doorNumber: string;
  doorName: string;
  engineLabel: string;
  trimColor: string;
  glowColor: string;
  badgeText: string;
  loreInscription: string;
  shardPrompt: string;
}

export const HALLWAY_DOORS: HallwayDoorMeta[] = [
  {
    id: 'heart',
    doorNumber: 'Door 1',
    doorName: 'THE HEART DOOR',
    engineLabel: 'Engine I • Heart',
    trimColor: '#e11d48',
    glowColor: 'rgba(225, 29, 72, 0.45)',
    badgeText: 'Heart Chamber I Open — Enter The Triage Parlor',
    loreInscription:
      'Beyond this crimson bulkhead beats the Triage Parlor of the Unbroken Mark. Step inside to override the Clanker arithmetic and mint Heart Shard I.',
    shardPrompt: 'Enter a Keystone Shard phrase from the Heart chronicle to test alignment...',
  },
  {
    id: 'hand',
    doorNumber: 'Door 2',
    doorName: 'THE HAND DOOR',
    engineLabel: 'Engine II • Hand',
    trimColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    badgeText: 'Hand Chamber I Open — Enter The Boiler-Line Shop',
    loreInscription:
      'Beyond this forged amber-iron bulkhead hums the Boiler-Line Thruster Rig beneath Room C105. Step inside to balance the manifold and mint Hand Shard I.',
    shardPrompt: 'Enter a Keystone Shard phrase from the Hand forge to test alignment...',
  },
  {
    id: 'brain',
    doorNumber: 'Door 3',
    doorName: 'THE BRAIN DOOR',
    engineLabel: 'Engine III • Brain',
    trimColor: '#0284c7',
    glowColor: 'rgba(2, 132, 199, 0.48)',
    badgeText: 'Brain Chamber I Open — Enter The Wave-9 Observatory',
    loreInscription:
      'Beyond this electric cobalt bulkhead rises Room C105’s rooftop genetics & star-telemetry dome. Step inside to align the Punnett Array and mint Brain Shard I.',
    shardPrompt: 'Enter a Keystone Shard phrase from Room C105 to test alignment...',
  },
];

export interface EasterEggPropMeta {
  id: 'duck' | 'pennant' | 'crate';
  title: string;
  message: string;
}

export const EASTER_EGG_PROPS: Record<'duck' | 'pennant' | 'crate', EasterEggPropMeta> = {
  duck: {
    id: 'duck',
    title: 'Room C105 Rubber Duck',
    message:
      'Quack! You found the legendary Room C105 Rubber Duck on the scorer’s table—official debugging mascot of Mr. Green’s lab.',
  },
  pennant: {
    id: 'pennant',
    title: 'Echo the Lab-Coat Bat Pennant',
    message:
      '“Echo the Lab-Coat Bat — Night-Shift Genetics Varsity.” Rumor says Echo still roosts above the gymnasium rafters after 6 PM.',
  },
  crate: {
    id: 'crate',
    title: 'Stenciled Supply Crate',
    message:
      'Stencil reads: “HEY CLANKER: How Many Beach Balls Does One Squirrel Need?” Someone definitely ordered three dozen too many.',
  },
};

/**
 * Checks whether the current URL requests instant classroom launch (?play=1 or #play).
 */
export function shouldBypassThresholdCurtain(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('play') === '1') return true;
    const hash = window.location.hash.trim().toLowerCase();
    if (hash === '#play' || hash.startsWith('#play&') || hash.startsWith('#play?')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function loadGymQuestProgress(): GymQuestProgress {
  try {
    const raw = window.localStorage.getItem(QUEST_STORAGE_KEY);
    if (!raw) return cloneDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<GymQuestProgress> | null;
    if (!parsed || typeof parsed !== 'object') return cloneDefaultProgress();
    const dunked = {
      heart: Boolean(parsed.dunked?.heart),
      hand: Boolean(parsed.dunked?.hand),
      brain: Boolean(parsed.dunked?.brain),
    };
    const allDunked = dunked.heart && dunked.hand && dunked.brain;
    const heartShard =
      typeof parsed.heartShard === 'string' && /^HRT1-[A-Z0-9]{4}-[A-F0-9]{8}$/.test(parsed.heartShard)
        ? parsed.heartShard
        : undefined;
    const handShard =
      typeof parsed.handShard === 'string' && /^HND1-[A-Z0-9]{4}-[A-F0-9]{8}$/.test(parsed.handShard)
        ? parsed.handShard
        : undefined;
    const brainShard =
      typeof parsed.brainShard === 'string' && /^BRN1-[A-Z0-9]{4}-[A-F0-9]{8}$/.test(parsed.brainShard)
        ? parsed.brainShard
        : undefined;
    return {
      dunked,
      hallwayUnlocked: Boolean(parsed.hallwayUnlocked || allDunked),
      duckFound: Boolean(parsed.duckFound),
      clearedChambers: {
        heart: Boolean(parsed.clearedChambers?.heart || heartShard),
        hand: Boolean(parsed.clearedChambers?.hand || handShard),
        brain: Boolean(parsed.clearedChambers?.brain || brainShard),
      },
      heartShard,
      handShard,
      brainShard,
    };
  } catch {
    return cloneDefaultProgress();
  }
}

export function saveGymQuestProgress(progress: GymQuestProgress): void {
  try {
    window.localStorage.setItem(QUEST_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors inside restricted school-iframe sandboxes
  }
}

export function countDunkedSpheres(dunked: Record<EngineSphereId, boolean>): number {
  return (dunked.heart ? 1 : 0) + (dunked.hand ? 1 : 0) + (dunked.brain ? 1 : 0);
}

/**
 * Exact Web Crypto SHA-256 helper for Unbroken Press Shard minting & verification.
 */
export async function unbrokenSha256(str: string): Promise<string> {
  const buf = new TextEncoder().encode(str.trim().toLowerCase());
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Dynamically mints a Heart Shard I token (HRT1-XXXX-XXXXXXXX) from the solved biophysical readings
 * and a random hex nibble without any static shard string in source code.
 */
export async function mintHeartShardToken(solvedPods: number[], solvedBpm: number): Promise<string> {
  const bioSeed = solvedPods.reduce((acc, id) => acc * 10 + id, 0) + solvedBpm * 7;
  const bioPrefix = (bioSeed % 1296).toString(36).padStart(2, '0').slice(-2);
  let randHex = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(1);
    crypto.getRandomValues(arr);
    randHex = arr[0].toString(16).padStart(2, '0');
  } else {
    randHex = Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  const p = `${bioPrefix}${randHex}`.toLowerCase().replace(/[^a-z0-9]/g, '0').slice(0, 4);
  const seal = (await unbrokenSha256('unbroken-heart-v1:bb:' + p)).slice(0, 8);
  return `HRT1-${p.toUpperCase()}-${seal.toUpperCase()}`;
}

/**
 * Dynamically mints a Hand Shard I token (HND1-XXXX-XXXXXXXX) from the solved manifold PSI readings
 * and a random hex nibble without any static shard string in source code.
 */
export async function mintHandShardToken(
  portPsi: number,
  centerPsi: number,
  starboardPsi: number
): Promise<string> {
  const rigSeed = portPsi * 13 + centerPsi * 7 + starboardPsi * 11;
  const rigPrefix = (rigSeed % 1296).toString(36).padStart(2, '0').slice(-2);
  let randHex = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(1);
    crypto.getRandomValues(arr);
    randHex = arr[0].toString(16).padStart(2, '0');
  } else {
    randHex = Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  const p = `${rigPrefix}${randHex}`.toLowerCase().replace(/[^a-z0-9]/g, '0').slice(0, 4);
  const seal = (await unbrokenSha256('unbroken-hand-v1:bb:' + p)).slice(0, 8);
  return `HND1-${p.toUpperCase()}-${seal.toUpperCase()}`;
}

/**
 * Dynamically mints a Brain Shard I token (BRN1-XXXX-XXXXXXXX) from the solved Punnett ratio & deck count
 * plus a random hex nibble without any static shard string in source code.
 */
export async function mintBrainShardToken(ratioCode: number, deckCount: number): Promise<string> {
  const obsSeed = ratioCode * 19 + deckCount * 23;
  const obsPrefix = (obsSeed % 1296).toString(36).padStart(2, '0').slice(-2);
  let randHex = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(1);
    crypto.getRandomValues(arr);
    randHex = arr[0].toString(16).padStart(2, '0');
  } else {
    randHex = Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  const p = `${obsPrefix}${randHex}`.toLowerCase().replace(/[^a-z0-9]/g, '0').slice(0, 4);
  const seal = (await unbrokenSha256('unbroken-brain-v1:bb:' + p)).slice(0, 8);
  return `BRN1-${p.toUpperCase()}-${seal.toUpperCase()}`;
}

/**
 * Computes a Web Crypto SHA-256 hex digest on normalized (.trim().toLowerCase()) input.
 */
export async function digestKeystoneSha256(input: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const normalized = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return '';
  return unbrokenSha256(normalized);
}

/**
 * Verifies a Keystone Shard input against the SHA-256 Engine gate digests (zero plaintext secrets).
 */
export async function verifyKeystoneShard(doorId: EngineSphereId, input: string): Promise<boolean> {
  return verifyDoorKey(doorId, input);
}

function cloneDefaultProgress(): GymQuestProgress {
  return {
    dunked: { ...DEFAULT_GYM_QUEST_PROGRESS.dunked },
    hallwayUnlocked: false,
    duckFound: false,
    clearedChambers: { ...DEFAULT_GYM_QUEST_PROGRESS.clearedChambers },
    heartShard: undefined,
    handShard: undefined,
    brainShard: undefined,
  };
}
