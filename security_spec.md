# Security Specification — Room C105 Genetics Asteroid Blaster

## 1. Data Invariants

1. **Default-Deny Catch-All**: All unspecified paths under `/databases/{database}/documents/{document=**}` are unconditionally denied (`allow read, write: if false;`).
2. **Authentication & Verified Email Gate**:
   - Every read (`get`, `list`) requires an authenticated Firebase user (`request.auth != null`).
   - Every write (`create`, `update`) requires both `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Path Variable Hardening (`isValidId`)**:
   - Single-document operations (`get`, `create`, `update`, `delete`) validate `{playId}` and `{sessionId}` against `^[a-zA-Z0-9_\-]+$` with `size() >= 1 && size() <= 128`.
   - `isValidId` is never placed inside `allow list`.
4. **PlayScore Immutability & Integrity (`/plays/{playId}`)**:
   - `PlayScore` documents are append-only (`allow update, delete: if false;`).
   - Required & allowed keys must be strictly `['initials', 'score', 'cardsCleared', 'bestStreak', 'authorUid', 'visibility', 'createdAt']`.
   - `initials` must be a 3-character uppercase ASCII string matching `^[A-Z]{3}$`.
   - `authorUid` must strictly match `request.auth.uid` (`1..128` chars matching `^[a-zA-Z0-9_\-]+$`).
   - `score` (`-50000..1000000`), `cardsCleared` (`0..1000`), and `bestStreak` (`0..2000`) must be bounded integers (`int`).
   - `visibility` must equal `'public'`.
   - `createdAt` must strictly equal server timestamp `request.time`.
   - Zero PII (no email, phone, full name, or address) is stored in `/plays/{playId}` or `/liveSessions/{sessionId}`.
5. **LiveSession Terminal State & Action-Based Updates (`/liveSessions/{sessionId}`)**:
   - Required & allowed keys must be strictly `['authorUid', 'initials', 'score', 'cardsCleared', 'streak', 'timeLeftSec', 'status', 'visibility', 'createdAt', 'updatedAt']`.
   - On `create`: `status` must be `'playing'`, `authorUid == request.auth.uid`, `createdAt == request.time`, and `updatedAt == request.time`.
   - On `update`: wrapped in `isValidLiveSession(incoming())`, requires `existing().authorUid == request.auth.uid`, `incoming().authorUid == existing().authorUid`, `incoming().createdAt == existing().createdAt`, `incoming().visibility == existing().visibility`, `incoming().updatedAt == request.time`, AND **Terminal State Locking** (`existing().status == 'playing'`) so once `status` transitions to `'finished'`, no further updates can ever occur.
   - Action-based `affectedKeys().hasOnly(...)` restricts updates strictly to:
     - Heartbeat action: `['initials', 'score', 'cardsCleared', 'streak', 'timeLeftSec', 'updatedAt']` while `incoming().status == 'playing'`, OR
     - Finish action: `['initials', 'score', 'cardsCleared', 'streak', 'timeLeftSec', 'status', 'updatedAt']` where `incoming().status == 'finished'` and `incoming().timeLeftSec == 0`.
6. **Secure List Queries (`allow list`)**:
   - `/plays`: `allow list: if isSignedIn() && existing().visibility == 'public' && request.query.limit <= 100;`
   - `/liveSessions`: `allow list: if isSignedIn() && existing().visibility == 'public' && existing().status == 'playing' && request.query.limit <= 50;`
   - No `get()` or `exists()` calls inside `allow list`.

---

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 — Unauthenticated Score Injection (`plays` create)**:
   `auth = null`, payload `{ initials: "ACE", score: 9900, cardsCleared: 12, bestStreak: 24, authorUid: "anon123", visibility: "public", createdAt: REQUEST_TIME }` -> `PERMISSION_DENIED`.
2. **Payload 2 — Unverified Email Spoof (`plays` create)**:
   `auth = { uid: "user_1", token: { email_verified: false } }`, valid `PlayScore` payload -> `PERMISSION_DENIED`.
3. **Payload 3 — Identity Spoofing (`authorUid` mismatch on `plays` create)**:
   `auth = { uid: "user_1", token: { email_verified: true } }`, payload with `authorUid: "user_2"` -> `PERMISSION_DENIED`.
4. **Payload 4 — Shadow / Ghost Field Injection (`plays` create)**:
   Valid `PlayScore` payload plus `{ isAdmin: true }` -> `PERMISSION_DENIED` via `hasOnly()`.
5. **Payload 5 — Invalid Initials Format / Length (`plays` create)**:
   `initials: "abcd"` or `"a1!"` or 10KB string -> `PERMISSION_DENIED` via `size() == 3 && matches('^[A-Z]{3}$')`.
6. **Payload 6 — Score Tampering / Post-Creation Mutation (`plays` update)**:
   Owner attempts `updateDoc` on `/plays/play_1` to raise `score` from `1200` to `999999` -> `PERMISSION_DENIED` (`allow update: if false`).
7. **Payload 7 — Client Timestamp Forgery (`plays` create)**:
   `createdAt` set to past/future timestamp `Timestamp.fromMillis(0)` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Payload 8 — ID Poisoning (`plays` create with illegal path ID)**:
   Document ID contains spaces/slashes/200 chars -> `PERMISSION_DENIED` via `isValidId(playId)`.
9. **Payload 9 — Out-of-Bounds / Wrong Type Value Poisoning (`plays` create)**:
   `score: "999999"` (string) or `score: 999999999` (> `1000000`) or `cardsCleared: -5` -> `PERMISSION_DENIED`.
10. **Payload 10 — Unbounded List Scraping (`plays` list without query limit or visibility filter)**:
    Authenticated user queries entire `plays` collection without `where('visibility', '==', 'public')` or with `limit(5000)` -> `PERMISSION_DENIED`.
11. **Payload 11 — Terminal State Re-Opening (`liveSessions` update after `finished`)**:
    Owner attempts to update `/liveSessions/sess_1` after `status` is already `'finished'` -> `PERMISSION_DENIED` via `existing().status == 'playing'`.
12. **Payload 12 — Immutable Field Mutation on `liveSessions` update**:
    Owner attempts to mutate `createdAt` or `authorUid` during heartbeat update -> `PERMISSION_DENIED` via `affectedKeys().hasOnly(...)` and equality guards.
