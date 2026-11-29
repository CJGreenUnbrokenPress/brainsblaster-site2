/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

// Verbatim validation constants & regex patterns synced with firebase-blueprint.json & firestore.rules
export const INITIALS_MIN_LEN = 3;
export const INITIALS_MAX_LEN = 3;
export const INITIALS_PATTERN = /^[A-Z]{3}$/;

export const AUTHOR_UID_MIN_LEN = 1;
export const AUTHOR_UID_MAX_LEN = 128;
export const AUTHOR_UID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const SCORE_MIN = -50000;
export const SCORE_MAX = 1000000;
export const CARDS_MIN = 0;
export const CARDS_MAX = 1000;
export const STREAK_MIN = 0;
export const STREAK_MAX = 2000;
export const TIME_LEFT_MIN = 0;
export const TIME_LEFT_MAX = 120;

export interface PlayScoreEntry {
  id: string;
  initials: string;
  score: number;
  cardsCleared: number;
  bestStreak: number;
  authorUid: string;
  createdAtMs: number;
}

export interface LiveSessionEntry {
  id: string;
  authorUid: string;
  initials: string;
  score: number;
  cardsCleared: number;
  streak: number;
  timeLeftSec: number;
  status: 'playing' | 'finished';
  updatedAtMs: number;
}

export function sanitizeInitialsInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, INITIALS_MAX_LEN);
}

export function isValidInitials(initials: string): boolean {
  return (
    initials.length >= INITIALS_MIN_LEN &&
    initials.length <= INITIALS_MAX_LEN &&
    INITIALS_PATTERN.test(initials)
  );
}

function clampInt(val: number, min: number, max: number): number {
  const rounded = Math.round(Number.isFinite(val) ? val : 0);
  return Math.max(min, Math.min(max, rounded));
}

function makeSafeDocId(prefix: string, uid: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'pilot';
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8);
  return `${prefix}_${safeUid}_${Date.now()}_${rand}`.slice(0, 120);
}

export async function recordPlayScore(params: {
  initials: string;
  score: number;
  cardsCleared: number;
  bestStreak: number;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Must be signed in to record a global score.');
  }

  const cleanInitials = sanitizeInitialsInput(params.initials);
  if (!isValidInitials(cleanInitials)) {
    throw new Error('Please enter exactly 3 letters (A-Z) for your initials.');
  }

  const authorUid = user.uid.slice(0, AUTHOR_UID_MAX_LEN);
  if (authorUid.length < AUTHOR_UID_MIN_LEN || !AUTHOR_UID_PATTERN.test(authorUid)) {
    throw new Error('Invalid user identifier format.');
  }

  const playId = makeSafeDocId('play', authorUid);
  const path = `plays/${playId}`;

  const payload = {
    initials: cleanInitials,
    score: clampInt(params.score, SCORE_MIN, SCORE_MAX),
    cardsCleared: clampInt(params.cardsCleared, CARDS_MIN, CARDS_MAX),
    bestStreak: clampInt(params.bestStreak, STREAK_MIN, STREAK_MAX),
    authorUid,
    visibility: 'public' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'plays', playId), payload);
    return playId;
  } catch (error) {
    return handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeTop50Scores(
  onUpdate: (scores: PlayScoreEntry[]) => void,
  onErrorCallback?: (message: string) => void
): Unsubscribe {
  const path = 'plays';
  const q = query(
    collection(db, 'plays'),
    where('score', '>=', SCORE_MIN),
    where('score', '<=', SCORE_MAX),
    orderBy('score', 'desc'),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: PlayScoreEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
        return {
          id: d.id,
          initials: typeof data.initials === 'string' ? data.initials : 'AAA',
          score: typeof data.score === 'number' ? data.score : 0,
          cardsCleared: typeof data.cardsCleared === 'number' ? data.cardsCleared : 0,
          bestStreak: typeof data.bestStreak === 'number' ? data.bestStreak : 0,
          authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
          createdAtMs: ts,
        };
      });
      onUpdate(entries);
    },
    (error) => {
      if (onErrorCallback) {
        onErrorCallback(error instanceof Error ? error.message : String(error));
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createLiveSession(params: {
  initials: string;
  score: number;
  cardsCleared: number;
  streak: number;
  timeLeftSec: number;
}): Promise<string | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const authorUid = user.uid.slice(0, AUTHOR_UID_MAX_LEN);
  if (!AUTHOR_UID_PATTERN.test(authorUid)) return null;

  const cleanInitials = isValidInitials(sanitizeInitialsInput(params.initials))
    ? sanitizeInitialsInput(params.initials)
    : 'PLT';

  const sessionId = makeSafeDocId('live', authorUid);
  const path = `liveSessions/${sessionId}`;

  try {
    await setDoc(doc(db, 'liveSessions', sessionId), {
      authorUid,
      initials: cleanInitials,
      score: clampInt(params.score, SCORE_MIN, SCORE_MAX),
      cardsCleared: clampInt(params.cardsCleared, CARDS_MIN, CARDS_MAX),
      streak: clampInt(params.streak, STREAK_MIN, STREAK_MAX),
      timeLeftSec: clampInt(params.timeLeftSec, TIME_LEFT_MIN, TIME_LEFT_MAX),
      status: 'playing',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sessionId;
  } catch (error) {
    return handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLiveSessionHeartbeat(
  sessionId: string,
  params: {
    initials: string;
    score: number;
    cardsCleared: number;
    streak: number;
    timeLeftSec: number;
  }
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !sessionId) return;

  const cleanInitials = isValidInitials(sanitizeInitialsInput(params.initials))
    ? sanitizeInitialsInput(params.initials)
    : 'PLT';
  const path = `liveSessions/${sessionId}`;

  try {
    await updateDoc(doc(db, 'liveSessions', sessionId), {
      initials: cleanInitials,
      score: clampInt(params.score, SCORE_MIN, SCORE_MAX),
      cardsCleared: clampInt(params.cardsCleared, CARDS_MIN, CARDS_MAX),
      streak: clampInt(params.streak, STREAK_MIN, STREAK_MAX),
      timeLeftSec: clampInt(params.timeLeftSec, TIME_LEFT_MIN, TIME_LEFT_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function finishLiveSession(
  sessionId: string,
  params: {
    initials: string;
    score: number;
    cardsCleared: number;
    streak: number;
  }
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !sessionId) return;

  const cleanInitials = isValidInitials(sanitizeInitialsInput(params.initials))
    ? sanitizeInitialsInput(params.initials)
    : 'PLT';
  const path = `liveSessions/${sessionId}`;

  try {
    await updateDoc(doc(db, 'liveSessions', sessionId), {
      initials: cleanInitials,
      score: clampInt(params.score, SCORE_MIN, SCORE_MAX),
      cardsCleared: clampInt(params.cardsCleared, CARDS_MIN, CARDS_MAX),
      streak: clampInt(params.streak, STREAK_MIN, STREAK_MAX),
      timeLeftSec: 0,
      status: 'finished',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeLiveSessions(
  onUpdate: (sessions: LiveSessionEntry[]) => void
): Unsubscribe {
  const path = 'liveSessions';
  const q = query(collection(db, 'liveSessions'), where('status', '==', 'playing'), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const cutoff = Date.now() - 3 * 60 * 1000; // Hide abandoned tabs older than 3 minutes
      const active: LiveSessionEntry[] = [];
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const updatedAtMs =
          data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();
        if (updatedAtMs >= cutoff) {
          active.push({
            id: d.id,
            authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
            initials: typeof data.initials === 'string' ? data.initials : 'PLT',
            score: typeof data.score === 'number' ? data.score : 0,
            cardsCleared: typeof data.cardsCleared === 'number' ? data.cardsCleared : 0,
            streak: typeof data.streak === 'number' ? data.streak : 0,
            timeLeftSec: typeof data.timeLeftSec === 'number' ? data.timeLeftSec : 0,
            status: data.status === 'finished' ? 'finished' : 'playing',
            updatedAtMs,
          });
        }
      });
      active.sort((a, b) => b.score - a.score);
      onUpdate(active);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
