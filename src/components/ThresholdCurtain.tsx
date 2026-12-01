/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React from 'react';
import { DoorId } from '../data/doors';
import { GymQuestProgress, SANCTUM_URL } from '../data/gymQuest';
import {
  BasketballEngineIcon,
  BlasterIcon,
  DeckCardsIcon,
} from './GameIcons';
import { SanctumDoorwaySvg, SanctumEngineIcon } from './SanctumEmblems';

interface ThresholdCurtainProps {
  seriesTitle: string;
  moduleSubtitle: string;
  cardCount: number;
  questProgress: GymQuestProgress;
  onPlayNow: () => void;
  onOpenStudy: () => void;
  onEnterGym: () => void;
  onOpenSanctumDoor: (doorId: DoorId) => void;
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
      {/* Rotating telemetry track + orbiting photon node */}
      <g className="crest-orbit-ring">
        <circle
          cx="44"
          cy="44"
          r="32"
          fill="none"
          stroke="rgba(56, 189, 248, 0.52)"
          strokeWidth="1.4"
          strokeDasharray="6 5"
        />
        <circle cx="44" cy="12" r="2.6" fill="#fde047" />
        <circle cx="44" cy="76" r="2.1" fill="#38bdf8" />
      </g>
      {/* Counter-rotating fine inner arc */}
      <g className="crest-orbit-ring-reverse">
        <circle
          cx="44"
          cy="44"
          r="26.5"
          fill="none"
          stroke="rgba(251, 191, 36, 0.34)"
          strokeWidth="1.1"
          strokeDasharray="10 14"
        />
      </g>
      {/* Stylized DNA double helix inside orbital core */}
      <circle className="crest-core-glow" cx="44" cy="44" r="23" fill="url(#crestCoreGrad)" opacity="0.3" />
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
  onOpenSanctumDoor,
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
            <BlasterIcon className="ui-svg-icon neon-launch-icon icon-blaster" />
            <span>PLAY NOW — LAUNCH BRAIN BLASTER</span>
          </button>

          <div className="bulkhead-secondary-row">
            <button
              type="button"
              className="bulkhead-study-link ui-inline-btn"
              onClick={onOpenStudy}
            >
              <DeckCardsIcon className="ui-svg-icon-sm icon-cards" />
              <span>Open Study Flashcards ({cardCount})</span>
            </button>
          </div>
        </section>

        {/* BELOW CENTERPIECE: THE AUXILIARY BULKHEAD & THREE-ENGINE SANCTUM PORTALS */}
        <section className="aux-bulkhead-section" aria-label="The Three-Engine Sanctum Portals and Auxiliary Bulkhead">
          <div className="aux-bulkhead-label">Room C105 Docked Sanctum Portals · Three-Engine Gateway</div>
          <div className="curtain-portals-row" role="group" aria-label="Three-Engine Sanctum Doorways">
            <button
              type="button"
              className="curtain-portal-btn curtain-portal-heart"
              onClick={() => onOpenSanctumDoor('heart')}
            >
              <SanctumDoorwaySvg
                engine="heart"
                cleared={questProgress.clearedChambers.heart}
                className="curtain-portal-svg"
              />
              <span className="curtain-portal-meta">
                <span className="curtain-portal-kicker">ENGINE I</span>
                <span className="curtain-portal-name">HEART</span>
              </span>
            </button>
            <button
              type="button"
              className="curtain-portal-btn curtain-portal-hand"
              onClick={() => onOpenSanctumDoor('hand')}
            >
              <SanctumDoorwaySvg
                engine="hand"
                cleared={questProgress.clearedChambers.hand}
                className="curtain-portal-svg"
              />
              <span className="curtain-portal-meta">
                <span className="curtain-portal-kicker">ENGINE II</span>
                <span className="curtain-portal-name">HANDS</span>
              </span>
            </button>
            <button
              type="button"
              className="curtain-portal-btn curtain-portal-brain"
              onClick={() => onOpenSanctumDoor('brain')}
            >
              <SanctumDoorwaySvg
                engine="brain"
                cleared={questProgress.clearedChambers.brain}
                className="curtain-portal-svg"
              />
              <span className="curtain-portal-meta">
                <span className="curtain-portal-kicker">ENGINE III</span>
                <span className="curtain-portal-name">BRAIN</span>
              </span>
            </button>
          </div>

          <div className="aux-bulkhead-card">
            <div className="aux-bulkhead-main">
              <button
                type="button"
                id="enter-gym-quest-btn"
                className="aux-gym-launch-btn"
                onClick={onEnterGym}
              >
                <span className="aux-gym-title ui-inline-row">
                  <BasketballEngineIcon className="ui-svg-icon icon-hoop" />
                  <span>ENTER THE AFTER-HOURS GYMNASIUM (THE THREE ENGINES QUEST)</span>
                </span>
                <span className="aux-gym-sub">
                  {questProgress.hallwayUnlocked
                    ? 'North Wall Open — Inspect the Three-Door Hallway'
                    : 'Wade the beach ball floor pile to recover the 3 pure Engine spheres'}
                </span>
              </button>

              <div className="aux-bulkhead-meta">
                <div className="engine-socket-row" aria-label="Three Engines Quest Status">
                  <span className={`engine-socket engine-socket-heart ${heartLit ? 'engine-socket-heart-lit' : ''}`}>
                    <SanctumEngineIcon engine="heart" className="sanctum-socket-svg" />
                    <span>Heart {questProgress.clearedChambers.heart ? '✓' : heartLit ? '●' : '○'}</span>
                  </span>
                  <span className="engine-socket-sep" aria-hidden="true">·</span>
                  <span className={`engine-socket engine-socket-hand ${handLit ? 'engine-socket-hand-lit' : ''}`}>
                    <SanctumEngineIcon engine="hand" className="sanctum-socket-svg" />
                    <span>Hands {questProgress.clearedChambers.hand ? '✓' : handLit ? '●' : '○'}</span>
                  </span>
                  <span className="engine-socket-sep" aria-hidden="true">·</span>
                  <span className={`engine-socket engine-socket-brain ${brainLit ? 'engine-socket-brain-lit' : ''}`}>
                    <SanctumEngineIcon engine="brain" className="sanctum-socket-svg" />
                    <span>Brain {questProgress.clearedChambers.brain ? '✓' : brainLit ? '●' : '○'}</span>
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
