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

function OrbitalCrestSvg() {
  return (
    <svg
      viewBox="0 0 88 88"
      className="bulkhead-crest-svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="crestCoreGrad" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="55%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
        <linearGradient id="crestGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      {/* Outer orbital ring */}
      <circle
        cx="44"
        cy="44"
        r="39"
        fill="rgba(7, 15, 31, 0.85)"
        stroke="url(#crestGoldGrad)"
        strokeWidth="2.4"
      />
      <circle
        cx="44"
        cy="44"
        r="32"
        fill="none"
        stroke="rgba(56, 189, 248, 0.45)"
        strokeWidth="1.4"
        strokeDasharray="6 5"
      />
      {/* Stylized DNA double helix inside orbital core */}
      <circle cx="44" cy="44" r="23" fill="url(#crestCoreGrad)" opacity="0.28" />
      <path
        d="M32 24 C32 34, 56 34, 56 44 C56 54, 32 54, 32 64"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M56 24 C56 34, 32 34, 32 44 C32 54, 56 54, 56 64"
        fill="none"
        stroke="url(#crestGoldGrad)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Base-pair rungs */}
      <line x1="36" y1="30" x2="52" y2="30" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
      <line x1="38" y1="37" x2="50" y2="37" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
      <line x1="38" y1="51" x2="50" y2="51" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
      <line x1="36" y1="58" x2="52" y2="58" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
      {/* Cardinal targeting ticks */}
      <line x1="44" y1="2" x2="44" y2="9" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="44" y1="79" x2="44" y2="86" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="2" y1="44" x2="9" y2="44" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="79" y1="44" x2="86" y2="44" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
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
          <OrbitalCrestSvg />
          <div className="bulkhead-eyebrow">Room C105 · Science Arcade Terminal</div>
          <h1 id="threshold-series-title" className="bulkhead-title">
            {seriesTitle}
          </h1>
          <div className="bulkhead-subtitle">{moduleSubtitle}</div>
          <p className="bulkhead-specs">
            2:00 Gold Rush · 10-Second Shield · 25-Hit Life Bar · {cardCount} Flashcards
          </p>

          <button
            type="button"
            id="launch-mission-btn"
            className="neon-launch-btn"
            onClick={onPlayNow}
          >
            <span className="neon-launch-icon" aria-hidden="true">▶</span>
            <span>PLAY NOW — LAUNCH BRAIN BLASTER</span>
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
          <div className="aux-bulkhead-label">The Auxiliary Bulkhead</div>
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
                    Heart {questProgress.clearedChambers.heart ? '✓' : heartLit ? '●' : '○'}
                  </span>
                  <span className="engine-socket-sep" aria-hidden="true">·</span>
                  <span className={`engine-socket ${handLit ? 'engine-socket-hand-lit' : ''}`}>
                    Hand {questProgress.clearedChambers.hand ? '✓' : handLit ? '●' : '○'}
                  </span>
                  <span className="engine-socket-sep" aria-hidden="true">·</span>
                  <span className={`engine-socket ${brainLit ? 'engine-socket-brain-lit' : ''}`}>
                    Brain {questProgress.clearedChambers.brain ? '✓' : brainLit ? '●' : '○'}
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
