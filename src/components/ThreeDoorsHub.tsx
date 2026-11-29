/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useEffect, useRef, useState } from 'react';
import {
  areAllDoorsUnlocked,
  buildChamberDestinationUrl,
  DoorDefinition,
  DoorId,
  DOORS,
  loadUnlockedDoors,
  saveUnlockedDoors,
  UnlockedDoorsState,
  verifyDoorKey,
} from '../data/doors';

interface ThreeDoorsHubProps {
  activeDoorId: DoorId | null;
  onActiveDoorChange: (doorId: DoorId | null) => void;
}

function DoorEmblem({ doorId, className = 'door-emblem-svg' }: { doorId: DoorId; className?: string }) {
  if (doorId === 'heart') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="heartBrass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="50%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
          <radialGradient id="heartCore" cx="50%" cy="46%" r="48%">
            <stop offset="0%" stopColor="#fda4af" />
            <stop offset="55%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#881337" />
          </radialGradient>
        </defs>
        {/* Outer iron frame plate */}
        <circle cx="32" cy="32" r="29" fill="#0f172a" stroke="url(#heartBrass)" strokeWidth="2.4" />
        {/* Top brass exhaust valves */}
        <rect x="22" y="8" width="5" height="9" rx="1.5" fill="url(#heartBrass)" />
        <rect x="37" y="8" width="5" height="9" rx="1.5" fill="url(#heartBrass)" />
        {/* Stylized mechanical heart shell */}
        <path
          d="M32 52 C22 44 13 36 13 26 C13 19 18.5 14.5 24.5 15.5 C28 16 30.6 18.2 32 20.6 C33.4 18.2 36 16 39.5 15.5 C45.5 14.5 51 19 51 26 C51 36 42 44 32 52 Z"
          fill="url(#heartCore)"
          stroke="url(#heartBrass)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Armored plate seam & brass gear */}
        <line x1="32" y1="21" x2="32" y2="50" stroke="#fde68a" strokeWidth="1.2" opacity="0.65" />
        <circle cx="32" cy="32" r="7.5" fill="#1e293b" stroke="#fcd34d" strokeWidth="2" />
        <circle cx="32" cy="32" r="3" fill="#fb7185" />
        {/* Gear teeth */}
        <g stroke="#fcd34d" strokeWidth="2" strokeLinecap="round">
          <line x1="32" y1="22" x2="32" y2="24.5" />
          <line x1="32" y1="39.5" x2="32" y2="42" />
          <line x1="22" y1="32" x2="24.5" y2="32" />
          <line x1="39.5" y1="32" x2="42" y2="32" />
        </g>
        {/* Forged rivets */}
        <circle cx="21" cy="25" r="1.4" fill="#fef08a" />
        <circle cx="43" cy="25" r="1.4" fill="#fef08a" />
      </svg>
    );
  }

  if (doorId === 'hand') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="handBrass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="55%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#9a3412" />
          </linearGradient>
          <linearGradient id="ironPlate" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="55%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        {/* Outer iron frame plate */}
        <circle cx="32" cy="32" r="29" fill="#0f172a" stroke="url(#handBrass)" strokeWidth="2.4" />
        {/* Anvil base beneath gauntlet */}
        <path
          d="M15 47 H49 L45 53 H19 Z M22 43 H42 L44 47 H20 Z"
          fill="url(#handBrass)"
          stroke="#451a03"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Articulated forged iron gauntlet */}
        <rect x="21" y="27" width="22" height="16" rx="4" fill="url(#ironPlate)" stroke="#fbbf24" strokeWidth="2" />
        {/* Armored finger plates */}
        <rect x="21" y="15" width="4.4" height="13" rx="2" fill="url(#ironPlate)" stroke="#fcd34d" strokeWidth="1.5" />
        <rect x="26.8" y="12" width="4.6" height="16" rx="2" fill="url(#ironPlate)" stroke="#fcd34d" strokeWidth="1.5" />
        <rect x="32.8" y="13" width="4.6" height="15" rx="2" fill="url(#ironPlate)" stroke="#fcd34d" strokeWidth="1.5" />
        <rect x="38.6" y="17" width="4.4" height="11" rx="2" fill="url(#ironPlate)" stroke="#fcd34d" strokeWidth="1.5" />
        {/* Forged thumb guard */}
        <path
          d="M21 31 L14 26 L16 22 L22 26 Z"
          fill="url(#ironPlate)"
          stroke="#fcd34d"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Glowing forge ember crest in palm */}
        <polygon points="32,29 36.5,35 32,40.5 27.5,35" fill="#fb923c" stroke="#fef08a" strokeWidth="1.4" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="brainBrass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="50%" stopColor="#00e5ff" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <radialGradient id="brainGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Outer iron & cyan frame */}
      <circle cx="32" cy="32" r="29" fill="#0f172a" stroke="#d97706" strokeWidth="2.4" />
      <circle cx="32" cy="32" r="24" fill="url(#brainGlow)" />
      {/* Left & Right Brain Hemisphere Casing */}
      <path
        d="M31 16 C22 15 15 21 15 29 C15 33 17 36 19 38 C18 43 22 48 28 48 H31 Z"
        fill="#16233a"
        stroke="url(#brainBrass)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M33 16 C42 15 49 21 49 29 C49 33 47 36 45 38 C46 43 42 48 36 48 H33 Z"
        fill="#16233a"
        stroke="url(#brainBrass)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Glowing circuit traces on left hemisphere */}
      <path d="M21 25 H26 V32 H22" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M23 40 H28 V36" fill="none" stroke="#67e8f9" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="21" cy="25" r="2" fill="#e0f2fe" />
      <circle cx="22" cy="40" r="2" fill="#e0f2fe" />
      {/* Precision brass gear on right hemisphere */}
      <circle cx="40" cy="31" r="6" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />
      <circle cx="40" cy="31" r="2.2" fill="#00e5ff" />
      <g stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round">
        <line x1="40" y1="22.5" x2="40" y2="25" />
        <line x1="40" y1="37" x2="40" y2="39.5" />
        <line x1="33.5" y1="31" x2="35" y2="31" />
        <line x1="45" y1="31" x2="47.5" y2="31" />
      </g>
      {/* Neural bridge stem */}
      <line x1="32" y1="48" x2="32" y2="54" stroke="#00e5ff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32" cy="54" r="2.2" fill="#fbbf24" />
    </svg>
  );
}

export default function ThreeDoorsHub({ activeDoorId, onActiveDoorChange }: ThreeDoorsHubProps) {
  const [unlockedDoors, setUnlockedDoors] = useState<UnlockedDoorsState>(() => loadUnlockedDoors());
  const [verifiedUrls, setVerifiedUrls] = useState<Partial<Record<DoorId, string>>>({});
  const [keyInput, setKeyInput] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [feedbackError, setFeedbackError] = useState<string>('');
  const [justUnlocked, setJustUnlocked] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeDoor: DoorDefinition | null = activeDoorId
    ? DOORS.find((d) => d.id === activeDoorId) ?? null
    : null;
  const allAligned = areAllDoorsUnlocked(unlockedDoors);

  // Reset modal form fields whenever a new door is opened
  useEffect(() => {
    if (activeDoorId) {
      setKeyInput('');
      setShowHint(false);
      setFeedbackError('');
      setJustUnlocked(false);
    }
  }, [activeDoorId]);

  // Focus key phrase input when opening a locked door
  useEffect(() => {
    if (activeDoor && !unlockedDoors[activeDoor.id] && inputRef.current) {
      inputRef.current.focus();
    }
  }, [activeDoor, unlockedDoors]);

  // Escape-key dismissal for the Door Modal
  useEffect(() => {
    if (!activeDoorId) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onActiveDoorChange(null);
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [activeDoorId, onActiveDoorChange]);

  const handleSubmitKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoor) return;

    const isValid = await verifyDoorKey(activeDoor.id, keyInput);
    if (isValid) {
      const updated: UnlockedDoorsState = {
        ...unlockedDoors,
        [activeDoor.id]: true,
      };
      setUnlockedDoors(updated);
      saveUnlockedDoors(updated);
      setVerifiedUrls((prev) => ({
        ...prev,
        [activeDoor.id]: buildChamberDestinationUrl(keyInput),
      }));
      setFeedbackError('');
      setJustUnlocked(true);
    } else {
      setFeedbackError('That key phrase did not turn the lock. Check your clue or tap "Reveal Clue".');
    }
  };

  return (
    <>
      <section className="three-doors-section" aria-label="The Three Doors Puzzle Hunt">
        <div className="three-doors-header">
          <span className="three-doors-divider" aria-hidden="true" />
          <h2 className="three-doors-title">THE THREE DOORS — CHOOSE YOUR ENGINE</h2>
          <span className="three-doors-divider" aria-hidden="true" />
        </div>

        {allAligned && (
          <div className="doors-aligned-banner" role="status">
            ALL THREE ENGINES ALIGNED — EVERY CHAMBER OF THE UNBROKEN MARK IS OPEN
          </div>
        )}

        <div className="doors-grid">
          {DOORS.map((door) => {
            const isUnlocked = unlockedDoors[door.id];
            return (
              <button
                key={door.id}
                type="button"
                id={`door-btn-${door.id}`}
                className={`door-card door-card-${door.id} ${isUnlocked ? 'door-card-unlocked' : ''}`}
                onClick={() => onActiveDoorChange(door.id)}
                aria-label={`${door.cardTitle}, ${door.subLabel}${isUnlocked ? ', Unlocked' : ''}`}
              >
                {isUnlocked && <span className="door-unlocked-badge">UNLOCKED</span>}
                <div className="door-card-top">
                  <DoorEmblem doorId={door.id} className="door-emblem-svg" />
                  <div className="door-card-copy">
                    <span className="door-card-title">{door.cardTitle}</span>
                    <span className="door-card-domain">{door.domainLabel}</span>
                    <span className="door-card-sub">{door.subLabel}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* INTERACTIVE DOOR ENGINE MODAL */}
      {activeDoor && (
        <div
          id="door-engine-modal"
          className="modal door-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="door-modal-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onActiveDoorChange(null);
            }
          }}
        >
          <div className={`door-modal-card door-modal-${activeDoor.id}`}>
            <div className="door-modal-top">
              <div className="door-modal-title-group">
                <DoorEmblem doorId={activeDoor.id} className="door-modal-emblem" />
                <div>
                  <div className="door-modal-eyebrow">{activeDoor.subLabel} • {activeDoor.domainLabel}</div>
                  <h2 id="door-modal-heading" className="door-modal-heading">
                    {activeDoor.engineTitle}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                className="door-close-btn"
                onClick={() => onActiveDoorChange(null)}
              >
                Close / Back to Game
              </button>
            </div>

            {allAligned && (
              <div className="doors-aligned-banner door-modal-aligned" role="status">
                ALL THREE ENGINES ALIGNED — THE HEART, HAND, AND BRAIN ARE UNSEALED
              </div>
            )}

            {unlockedDoors[activeDoor.id] ? (
              <div className="door-unlocked-panel">
                <div className="door-unlocked-seal">UNLOCKED</div>
                <h3 className="door-unlocked-headline">
                  {justUnlocked ? activeDoor.unlockHeadline : `${activeDoor.engineTitle} Unlocked`}
                </h3>
                <p className="door-unlocked-copy">{activeDoor.unlockMessage}</p>
                <div className="door-unlocked-actions">
                  <a
                    href={verifiedUrls[activeDoor.id] ?? activeDoor.destinationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="door-chamber-link"
                  >
                    Enter the Chamber →
                  </a>
                  <button
                    type="button"
                    className="door-secondary-btn"
                    onClick={() => onActiveDoorChange(null)}
                  >
                    Close / Back to Game
                  </button>
                </div>
              </div>
            ) : (
              <div className="door-locked-panel">
                <p className="door-riddle-text">{activeDoor.riddle}</p>

                <form className="door-key-form" onSubmit={handleSubmitKey}>
                  <label htmlFor="door-key-input" className="sr-only">
                    Enter Key Phrase
                  </label>
                  <input
                    ref={inputRef}
                    id="door-key-input"
                    type="text"
                    className="door-key-input"
                    placeholder="Enter Key Phrase..."
                    value={keyInput}
                    onChange={(e) => {
                      setKeyInput(e.target.value);
                      if (feedbackError) setFeedbackError('');
                    }}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button type="submit" className="door-unlock-btn">
                    Unlock Door
                  </button>
                </form>

                {feedbackError && (
                  <div className="door-error-msg" role="alert">
                    {feedbackError}
                  </div>
                )}

                <div className="door-hint-row">
                  <button
                    type="button"
                    className="door-hint-toggle"
                    aria-expanded={showHint}
                    onClick={() => setShowHint((prev) => !prev)}
                  >
                    {showHint ? 'Hide Clue' : 'Reveal Clue'}
                  </button>
                </div>

                {showHint && (
                  <div className="door-hint-box">
                    <strong>Door Clue:</strong> {activeDoor.hint}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
