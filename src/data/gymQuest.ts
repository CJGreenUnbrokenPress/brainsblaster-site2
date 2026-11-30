/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import { DoorId, verifyDoorKey } from './doors';

export const QUEST_STORAGE_KEY = 'unbroken_bb_quest_v1';
export const SANCTUM_URL = 'https://unbrokenpress.com/#sanctum';

export type EngineSphereId = DoorId; // 'heart' | 'hand' | 'brain'

export interface GymQuestProgress {
  dunked: Record<EngineSphereId, boolean>;
  hallwayUnlocked: boolean;
  duckFound: boolean;
  clearedChambers: Record<EngineSphereId, boolean>;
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
};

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
    badgeText: 'Threshold Cleared — Interior Engine Chamber Locking In Next Wave',
    loreInscription:
      'Beyond this crimson bulkhead beats the Story Furnace of the Living Arch. Only warmth carried through long winters can steady its brass valves.',
    shardPrompt: 'Enter a Keystone Shard phrase from the Heart chronicle to test alignment...',
  },
  {
    id: 'hand',
    doorNumber: 'Door 2',
    doorName: 'THE HAND DOOR',
    engineLabel: 'Engine II • Hand',
    trimColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    badgeText: 'Threshold Cleared — Interior Engine Chamber Locking In Next Wave',
    loreInscription:
      'Forged amber-iron plates frame the Workshop Anvil corridor. Every gear inside turns only for builders who test their craft under heat and pressure.',
    shardPrompt: 'Enter a Keystone Shard phrase from the Hand forge to test alignment...',
  },
  {
    id: 'brain',
    doorNumber: 'Door 3',
    doorName: 'THE BRAIN DOOR',
    engineLabel: 'Engine III • Brain',
    trimColor: '#0284c7',
    glowColor: 'rgba(2, 132, 199, 0.48)',
    badgeText: 'Threshold Cleared — Interior Engine Chamber Locking In Next Wave',
    loreInscription:
      'Electric cobalt conduits link Room C105 directly to the Synapse Crown. Clear observation and calm deduction unlock the compass-eye lock.',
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
    return {
      dunked,
      hallwayUnlocked: Boolean(parsed.hallwayUnlocked || allDunked),
      duckFound: Boolean(parsed.duckFound),
      clearedChambers: {
        heart: Boolean(parsed.clearedChambers?.heart),
        hand: Boolean(parsed.clearedChambers?.hand),
        brain: Boolean(parsed.clearedChambers?.brain),
      },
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
 * Computes a Web Crypto SHA-256 hex digest on normalized (.trim().toLowerCase()) input.
 */
export async function digestKeystoneSha256(input: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const normalized = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return '';
  const bytes = new TextEncoder().encode(normalized);
  const buffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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
  };
}
