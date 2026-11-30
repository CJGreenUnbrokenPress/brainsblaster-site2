/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React from 'react';
import { GymQuestProgress, SANCTUM_URL } from '../data/gymQuest';

interface ThresholdCurtainProps {
  seriesTitle: string;
  moduleSubtitle: string;
  cardCount: number;
  questProgress: GymQuestProgress;
  onPlayNow: () => void;
  onOpenStudy: () => void;
  onEnterGym: () => void;
}

export default function ThresholdCurtain({
  seriesTitle,
  moduleSubtitle,
  cardCount,
  questProgress,
  onPlayNow,
  onOpenStudy,
  onEnterGym,
}: ThresholdCurtainProps) {
  const heartLit = questProgress.dunked.heart;
  const handLit = questProgress.dunked.hand;
  const brainLit = questProgress.dunked.brain;

  return (
    <div
      id="threshold-curtain"
      className="threshold-curtain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="threshold-series-title"
    >
      <div className="bulkhead-panel">
        <div className="bulkhead-rivets" aria-hidden="true">
          <span className="bulkhead-rivet" />
          <span className="bulkhead-rivet" />
        </div>

        {/* CENTERPIECE (75% VISUAL WEIGHT): ZERO-FRICTION CLASSROOM LAUNCH */}
        <section className="bulkhead-centerpiece" aria-label="Launch Brain Blaster">
          <div className="bulkhead-eyebrow">ROOM C105 • SCIENCE ARCADE TERMINAL</div>
          <h1 id="threshold-series-title" className="bulkhead-title">
            {seriesTitle}
          </h1>
          <div className="bulkhead-subtitle">{moduleSubtitle}</div>
          <p className="bulkhead-specs">
            2:00 Gold Rush • 10-Second Shield • 25-Hit Life Bar • {cardCount} Flashcards
          </p>

          <button
            type="button"
            id="launch-mission-btn"
            className="neon-launch-btn"
            onClick={onPlayNow}
          >
            ▶ PLAY NOW — LAUNCH BRAIN BLASTER
          </button>

          <div className="bulkhead-secondary-row">
            <button
              type="button"
              className="bulkhead-study-link"
              onClick={onOpenStudy}
            >
              Open Study Flashcards ({cardCount})
            </button>
          </div>
        </section>

        {/* BELOW CENTERPIECE: THE AUXILIARY BULKHEAD */}
        <section className="aux-bulkhead-section" aria-label="The Auxiliary Bulkhead">
          <div className="aux-bulkhead-label">THE AUXILIARY BULKHEAD</div>
          <div className="aux-bulkhead-card">
            <div className="aux-bulkhead-main">
              <button
                type="button"
                id="enter-gym-quest-btn"
                className="aux-gym-launch-btn"
                onClick={onEnterGym}
              >
                <span className="aux-gym-title">
                  🏀 ENTER THE AFTER-HOURS GYMNASIUM (THE THREE ENGINES QUEST)
                </span>
                <span className="aux-gym-sub">
                  {questProgress.hallwayUnlocked
                    ? 'North Wall Open — Inspect the Three-Door Hallway'
                    : 'Wade the beach ball floor pile to recover the 3 pure Engine spheres'}
                </span>
              </button>

              <div className="aux-bulkhead-meta">
                <div className="engine-socket-row" aria-label="Three Engines Quest Status">
                  <span className={`engine-socket ${heartLit ? 'engine-socket-heart-lit' : ''}`}>
                    [ ❤ Heart ]
                  </span>
                  <span className={`engine-socket ${handLit ? 'engine-socket-hand-lit' : ''}`}>
                    [ 🛠 Hand ]
                  </span>
                  <span className={`engine-socket ${brainLit ? 'engine-socket-brain-lit' : ''}`}>
                    [ 🧠 Brain ]
                  </span>
                </div>

                <a
                  href={SANCTUM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sanctum-link-badge"
                >
                  Inspect the Sealed Sanctum →
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="modal-copyright bulkhead-copyright">
          Mr. Green&apos;s Brain Blaster™ | © 2026 Unbroken Press LLC. All rights reserved.
        </div>
      </div>
    </div>
  );
}
