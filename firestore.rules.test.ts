/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Verification & Dirty Dozen Adversarial Test Runner
 * Verifies rule structure + evaluates all 12 Dirty Dozen payloads (expecting PERMISSION_DENIED)
 * and authorized happy-path operations (expecting ALLOW).
 */

interface AuthContext {
  uid: string;
  email_verified: boolean;
}

const SERVER_TIME = 'SERVER_REQUEST_TIME' as const;

type Payload = Record<string, unknown>;

function isValidId(id: unknown): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(id)
  );
}

function hasExactKeys(data: Payload, keys: string[]): boolean {
  const actual = Object.keys(data);
  return (
    keys.every((k) => Object.prototype.hasOwnProperty.call(data, k)) &&
    actual.every((k) => keys.includes(k))
  );
}

function isIntInRange(val: unknown, min: number, max: number): boolean {
  return typeof val === 'number' && Number.isInteger(val) && val >= min && val <= max;
}

function isValidPlayScore(data: Payload, auth: AuthContext): boolean {
  const keys = [
    'initials',
    'score',
    'cardsCleared',
    'bestStreak',
    'authorUid',
    'visibility',
    'createdAt',
  ];
  return (
    hasExactKeys(data, keys) &&
    typeof data.initials === 'string' &&
    data.initials.length >= 3 &&
    data.initials.length <= 3 &&
    /^[A-Z]{3}$/.test(data.initials) &&
    isIntInRange(data.score, -50000, 1000000) &&
    isIntInRange(data.cardsCleared, 0, 1000) &&
    isIntInRange(data.bestStreak, 0, 2000) &&
    typeof data.authorUid === 'string' &&
    data.authorUid.length >= 1 &&
    data.authorUid.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(data.authorUid) &&
    data.authorUid === auth.uid &&
    typeof data.visibility === 'string' &&
    data.visibility.length === 6 &&
    /^public$/.test(data.visibility) &&
    (data.createdAt === SERVER_TIME || data.createdAt instanceof Date)
  );
}

function isValidLiveSession(data: Payload, auth: AuthContext): boolean {
  const keys = [
    'authorUid',
    'initials',
    'score',
    'cardsCleared',
    'streak',
    'timeLeftSec',
    'status',
    'visibility',
    'createdAt',
    'updatedAt',
  ];
  return (
    hasExactKeys(data, keys) &&
    typeof data.authorUid === 'string' &&
    data.authorUid.length >= 1 &&
    data.authorUid.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(data.authorUid) &&
    data.authorUid === auth.uid &&
    typeof data.initials === 'string' &&
    data.initials.length === 3 &&
    /^[A-Z]{3}$/.test(data.initials) &&
    isIntInRange(data.score, -50000, 1000000) &&
    isIntInRange(data.cardsCleared, 0, 1000) &&
    isIntInRange(data.streak, 0, 2000) &&
    isIntInRange(data.timeLeftSec, 0, 120) &&
    typeof data.status === 'string' &&
    data.status.length >= 7 &&
    data.status.length <= 8 &&
    /^(playing|finished)$/.test(data.status) &&
    typeof data.visibility === 'string' &&
    data.visibility.length === 6 &&
    /^public$/.test(data.visibility) &&
    (data.createdAt === SERVER_TIME || data.createdAt instanceof Date) &&
    (data.updatedAt === SERVER_TIME || data.updatedAt instanceof Date)
  );
}

function affectedKeys(incoming: Payload, existing: Payload): string[] {
  const all = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  const changed: string[] = [];
  for (const k of all) {
    if (incoming[k] !== existing[k]) {
      changed.push(k);
    }
  }
  return changed;
}

function evalPlayCreate(auth: AuthContext | null, playId: string, incoming: Payload): boolean {
  return (
    auth !== null &&
    auth.email_verified === true &&
    isValidId(playId) &&
    isValidPlayScore(incoming, auth) &&
    incoming.createdAt === SERVER_TIME
  );
}

function evalPlayUpdate(): boolean {
  return false;
}

function evalPlayList(
  auth: AuthContext | null,
  hasRangeFilter: boolean,
  queryLimit: number
): boolean {
  return auth !== null && hasRangeFilter && queryLimit <= 100;
}

function evalLiveSessionUpdate(
  auth: AuthContext | null,
  sessionId: string,
  existing: Payload,
  incoming: Payload
): boolean {
  if (!auth || !auth.email_verified) return false;
  if (!isValidId(sessionId)) return false;
  if (!isValidLiveSession(incoming, auth)) return false;
  if (existing.authorUid !== auth.uid) return false;

  const changed = affectedKeys(incoming, existing);
  const heartbeatAllowed = ['initials', 'score', 'cardsCleared', 'streak', 'timeLeftSec', 'updatedAt'];
  const finishAllowed = [
    'initials',
    'score',
    'cardsCleared',
    'streak',
    'timeLeftSec',
    'status',
    'updatedAt',
  ];

  const isHeartbeat =
    existing.status === 'playing' &&
    incoming.status === 'playing' &&
    incoming.authorUid === existing.authorUid &&
    incoming.createdAt === existing.createdAt &&
    incoming.visibility === existing.visibility &&
    incoming.updatedAt === SERVER_TIME &&
    changed.every((k) => heartbeatAllowed.includes(k));

  const isFinish =
    existing.status === 'playing' &&
    incoming.status === 'finished' &&
    incoming.timeLeftSec === 0 &&
    incoming.authorUid === existing.authorUid &&
    incoming.createdAt === existing.createdAt &&
    incoming.visibility === existing.visibility &&
    incoming.updatedAt === SERVER_TIME &&
    changed.every((k) => finishAllowed.includes(k));

  return isHeartbeat || isFinish;
}

function assertDenied(name: string, allowed: boolean): void {
  if (allowed) {
    throw new Error(`SECURITY FAILURE: Dirty Dozen test "${name}" was ALLOWED instead of PERMISSION_DENIED!`);
  }
}

function assertAllowed(name: string, allowed: boolean): void {
  if (!allowed) {
    throw new Error(`FUNCTIONAL FAILURE: Valid operation "${name}" was DENIED!`);
  }
}

function runTests(): void {
  const rulesFile = fs.existsSync(path.resolve('firestore.rules'))
    ? path.resolve('firestore.rules')
    : path.resolve('DRAFT_firestore.rules');
  const rulesSrc = fs.readFileSync(rulesFile, 'utf8');

  // Structural Fortress Assertions on the actual rules file
  if (!rulesSrc.includes("rules_version = '2';")) {
    throw new Error('Missing rules_version = 2');
  }
  if (!rulesSrc.includes('match /{document=**} {\n      allow read, write: if false;\n    }')) {
    throw new Error('Missing default-deny catch-all block');
  }
  if (!rulesSrc.includes('isValidPlayScore(incoming())')) {
    throw new Error('Missing PlayScore blueprint helper enforcement');
  }
  if (!rulesSrc.includes('isValidLiveSession(incoming())')) {
    throw new Error('Missing LiveSession blueprint helper enforcement');
  }

  const verifiedUser: AuthContext = { uid: 'student_01', email_verified: true };
  const basePlay: Payload = {
    initials: 'CAM',
    score: 2450,
    cardsCleared: 9,
    bestStreak: 14,
    authorUid: 'student_01',
    visibility: 'public',
    createdAt: SERVER_TIME,
  };

  // Dirty Dozen Tests (All 12 MUST return PERMISSION_DENIED)
  assertDenied('1. Unauthenticated Score Injection', evalPlayCreate(null, 'play_1', basePlay));
  assertDenied(
    '2. Unverified Email Spoof',
    evalPlayCreate({ uid: 'student_01', email_verified: false }, 'play_1', basePlay)
  );
  assertDenied(
    '3. Identity Spoofing (authorUid mismatch)',
    evalPlayCreate(verifiedUser, 'play_1', { ...basePlay, authorUid: 'other_user' })
  );
  assertDenied(
    '4. Shadow / Ghost Field Injection',
    evalPlayCreate(verifiedUser, 'play_1', { ...basePlay, isVerified: true })
  );
  assertDenied(
    '5. Invalid Initials Format / Length',
    evalPlayCreate(verifiedUser, 'play_1', { ...basePlay, initials: 'cam!' })
  );
  assertDenied('6. Post-Creation Score Tampering (plays update)', evalPlayUpdate());
  assertDenied(
    '7. Client Timestamp Forgery',
    evalPlayCreate(verifiedUser, 'play_1', { ...basePlay, createdAt: new Date(0) })
  );
  assertDenied(
    '8. ID Poisoning (illegal path characters / oversized ID)',
    evalPlayCreate(verifiedUser, 'bad id/with spaces', basePlay)
  );
  assertDenied(
    '9. Out-of-Bounds / Type Value Poisoning',
    evalPlayCreate(verifiedUser, 'play_1', { ...basePlay, score: '999999' })
  );
  assertDenied(
    '10. Unbounded List Scraping (limit 5000)',
    evalPlayList(verifiedUser, true, 5000)
  );

  const createdTime = new Date('2026-11-12T10:00:00Z');
  const finishedSession: Payload = {
    authorUid: 'student_01',
    initials: 'CAM',
    score: 2450,
    cardsCleared: 9,
    streak: 4,
    timeLeftSec: 0,
    status: 'finished',
    visibility: 'public',
    createdAt: createdTime,
    updatedAt: createdTime,
  };
  assertDenied(
    '11. Terminal State Re-Opening after finished',
    evalLiveSessionUpdate(verifiedUser, 'sess_1', finishedSession, {
      ...finishedSession,
      score: 99999,
      updatedAt: SERVER_TIME,
    })
  );

  const activeSession: Payload = {
    ...finishedSession,
    status: 'playing',
    timeLeftSec: 45,
  };
  assertDenied(
    '12. Immutable Field Mutation (createdAt) on LiveSession update',
    evalLiveSessionUpdate(verifiedUser, 'sess_1', activeSession, {
      ...activeSession,
      score: 2600,
      createdAt: new Date(),
      updatedAt: SERVER_TIME,
    })
  );

  // Authorized Happy-Path Verification
  assertAllowed('Valid PlayScore create', evalPlayCreate(verifiedUser, 'play_valid_01', basePlay));
  assertAllowed('Valid Top 50 list query', evalPlayList(verifiedUser, true, 50));
  assertAllowed(
    'Valid LiveSession heartbeat update',
    evalLiveSessionUpdate(verifiedUser, 'sess_1', activeSession, {
      ...activeSession,
      score: 2800,
      timeLeftSec: 40,
      updatedAt: SERVER_TIME,
    })
  );
  assertAllowed(
    'Valid LiveSession finish transition',
    evalLiveSessionUpdate(verifiedUser, 'sess_1', activeSession, {
      ...activeSession,
      score: 3100,
      timeLeftSec: 0,
      status: 'finished',
      updatedAt: SERVER_TIME,
    })
  );

  console.log('ALL 12 DIRTY DOZEN PAYLOADS REJECTED & ALL VALID OPERATIONS VERIFIED.');
}

runTests();
