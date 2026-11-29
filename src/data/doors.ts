/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */

export type DoorId = 'heart' | 'hand' | 'brain';

export interface DoorGateEntry {
  keyHash: string;
  site: string;
  baseUrl: string;
}

// =============================================================================
// UNBROKEN PRESS PUZZLE HUNT — THREE DOORS GATE CONFIG (SHA-256 HASHED)
// Raw passphrases are never stored in client source code.
// =============================================================================
export const PRIMARY_GAME_ENGINE: DoorId = 'brain';

export const PUBLIC_CHAMBER_BASE_URL = 'https://unbrokenpress.com/';

// SHA-256 hex digests of normalized (.trim().toLowerCase()) door passphrases
export const HEART_KEY_HASH = 'bc55aba01bda9d32bd95d4555b12784b6f00a15712eb55bea7a48c525bfc4d17';
export const HAND_KEY_HASH = 'bc7ce4684367ad550fa30291fadb5da28320e11a9c5c47a3396a0fece9005b84';
export const BRAIN_KEY_HASH = '4ffd51c1032ea283de29b3bef35368153a4579941ddbd26f7e769c3f1e909a72';

export const THREE_DOORS_GATE_CONFIG: Record<DoorId, DoorGateEntry> = {
  heart: {
    keyHash: HEART_KEY_HASH,
    site: 'living-arch.com',
    baseUrl: PUBLIC_CHAMBER_BASE_URL,
  },
  hand: {
    keyHash: HAND_KEY_HASH,
    site: 'evocrush.com',
    baseUrl: PUBLIC_CHAMBER_BASE_URL,
  },
  brain: {
    keyHash: BRAIN_KEY_HASH,
    site: 'brainsblaster.com',
    baseUrl: PUBLIC_CHAMBER_BASE_URL,
  },
};

export const DOORS_STORAGE_KEY = 'unbroken_hunt_doors';

export const IN_GAME_FIELD_CLUE = {
  engineLabel: 'Engine III • Brain Field Clue',
  headline: 'Room C105 Archive Note',
  clueText:
    'Every asteroid you clear with calm deduction lights a three-word ignition phrase for The Brain Engine: a bright flash, joined by a two-letter bridge, belonging to logic and scientific thought.',
  footerTip: 'Enter the 3-word phrase in The Brain door on the landing gate to open the Chamber.',
};

export interface UnlockedDoorsState {
  heart: boolean;
  hand: boolean;
  brain: boolean;
}

export interface DoorDefinition {
  id: DoorId;
  cardTitle: string;
  engineTitle: string;
  domainLabel: string;
  subLabel: string;
  riddle: string;
  hint: string;
  unlockHeadline: string;
  unlockMessage: string;
  destinationUrl: string;
}

export const DEFAULT_UNLOCKED_DOORS: UnlockedDoorsState = {
  heart: false,
  hand: false,
  brain: false,
};

export const DOORS: DoorDefinition[] = [
  {
    id: 'heart',
    cardTitle: 'THE HEART',
    engineTitle: 'The Heart Engine',
    domainLabel: 'Empathy & Story',
    subLabel: 'Engine I • Heart',
    riddle:
      'Warm embers glow beneath the brass ribs of the vault. Speak the Heart Key Phrase gathered from living-arch.com—two words naming a home fire that endures the siege.',
    hint: 'Two words from the Living Arch: begin with the Press watchword for what cannot be shattered, followed by the fireside stone at the center of a home.',
    unlockHeadline: 'The Heart Engine Ignites!',
    unlockMessage:
      'The brass valves unlatch with a warm resonant chime. The passage toward the Chamber of Empathy & Story now stands open.',
    destinationUrl: PUBLIC_CHAMBER_BASE_URL,
  },
  {
    id: 'hand',
    cardTitle: 'THE HAND',
    engineTitle: 'The Hand Engine',
    domainLabel: 'Craft & Action',
    subLabel: 'Engine II • Hand',
    riddle:
      'Anvil sparks illuminate the workshop floor. Enter the Hand Key Phrase earned at evocrush.com—three words describing a gauntlet shaped under heat and hammer.',
    hint: 'Three words from the workshop at EvoCrush: shaped by hammer and flame inside the toughest dark metal on the anvil.',
    unlockHeadline: 'The Hand Engine Unseals!',
    unlockMessage:
      'Heavy iron tumblers lock into alignment with an anvil strike. The forge doors part toward the Chamber of Craft & Action.',
    destinationUrl: PUBLIC_CHAMBER_BASE_URL,
  },
  {
    id: 'brain',
    cardTitle: 'THE BRAIN',
    engineTitle: 'The Brain Engine',
    domainLabel: 'Logic & Science',
    subLabel: 'Engine III • Brain',
    riddle:
      'Gears and copper circuits hum inside Room C105. Enter the Brain Key Phrase hidden inside Mr. Green’s Brain Blaster—three words naming the flash that powers logic and science.',
    hint: 'Check the Field Clue inside Brain Blaster: three words pairing a tiny burst of ignition with clear scientific logic.',
    unlockHeadline: 'The Brain Engine Engages!',
    unlockMessage:
      'Arcane copper relays flare with bright cyan light. The vault corridor opens toward the Chamber of Logic & Science.',
    destinationUrl: PUBLIC_CHAMBER_BASE_URL,
  },
];

export function normalizeDoorPhrase(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Computes a lowercase hex SHA-256 digest via Web Crypto API.
 */
export async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return '';
  }
  const encoded = new TextEncoder().encode(value);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const hashBytes = Array.from(new Uint8Array(hashBuffer));
  return hashBytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Builds the chamber URL dynamically at runtime once a player verifies their key phrase.
 */
export function buildChamberDestinationUrl(verifiedInput?: string): string {
  if (!verifiedInput) return PUBLIC_CHAMBER_BASE_URL;
  const normalized = normalizeDoorPhrase(verifiedInput);
  if (!normalized) return PUBLIC_CHAMBER_BASE_URL;
  return `${PUBLIC_CHAMBER_BASE_URL}#key=${encodeURIComponent(normalized)}`;
}

/**
 * Asynchronously verifies a player's entered Key Phrase via SHA-256 digest comparison.
 */
export async function verifyDoorKey(doorId: DoorId, input: string): Promise<boolean> {
  const entry = THREE_DOORS_GATE_CONFIG[doorId];
  if (!entry || typeof input !== 'string') return false;
  const normalized = normalizeDoorPhrase(input);
  if (!normalized) return false;
  const digest = await sha256Hex(normalized);
  return digest.length === 64 && digest === entry.keyHash;
}

/**
 * Safely loads unlocked door states from localStorage under `unbroken_hunt_doors`.
 */
export function loadUnlockedDoors(): UnlockedDoorsState {
  try {
    const raw = window.localStorage.getItem(DOORS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UNLOCKED_DOORS };
    const parsed = JSON.parse(raw) as Partial<UnlockedDoorsState> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_UNLOCKED_DOORS };
    return {
      heart: Boolean(parsed.heart),
      hand: Boolean(parsed.hand),
      brain: Boolean(parsed.brain),
    };
  } catch {
    return { ...DEFAULT_UNLOCKED_DOORS };
  }
}

/**
 * Safely persists unlocked door states to localStorage under `unbroken_hunt_doors`.
 */
export function saveUnlockedDoors(state: UnlockedDoorsState): void {
  try {
    window.localStorage.setItem(DOORS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore storage errors in restricted school-iframe environments
  }
}

export function areAllDoorsUnlocked(state: UnlockedDoorsState): boolean {
  return Boolean(state.heart && state.hand && state.brain);
}
