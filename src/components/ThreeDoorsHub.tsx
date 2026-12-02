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

import { SanctumDoorwaySvg, SanctumEngineIcon } from './SanctumEmblems';

interface ThreeDoorsHubProps {
  activeDoorId: DoorId | null;
  onActiveDoorChange: (doorId: DoorId | null) => void;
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

  // Sync live unlocked state if a 1-in-10,000 Carnival Midway Master Key bypass fires
  useEffect(() => {
    const handleBypassSync = () => {
      setUnlockedDoors(loadUnlockedDoors());
    };
    window.addEventListener('unbroken:masterBypassUnlocked', handleBypassSync);
    return () => window.removeEventListener('unbroken:masterBypassUnlocked', handleBypassSync);
  }, []);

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
            const engineClass =
              door.id === 'heart'
                ? 'engine-heart'
                : door.id === 'hand'
                  ? 'engine-hands'
                  : 'engine-brain';
            return (
              <button
                key={door.id}
                type="button"
                id={`door-btn-${door.id}`}
                className={`sanctum-engine-door ${engineClass} door-card door-card-${door.id} ${isUnlocked ? 'door-card-unlocked' : ''}`}
                onClick={() => onActiveDoorChange(door.id)}
                aria-label={`${door.cardTitle}, ${door.subLabel}${isUnlocked ? ', Unlocked' : ''}`}
              >
                {isUnlocked && <span className="door-unlocked-badge">UNLOCKED</span>}
                <SanctumEngineIcon engine={door.id} />
                <div className="door-card-copy sanctum-door-copy">
                  <span className="door-card-title">{door.cardTitle}</span>
                  <span className="door-card-domain">{door.domainLabel}</span>
                  <span className="door-card-sub">{door.subLabel}</span>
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
                <SanctumDoorwaySvg
                  engine={activeDoor.id}
                  cleared={unlockedDoors[activeDoor.id]}
                  className="door-modal-emblem door-modal-portal"
                />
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
