/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useId } from 'react';
import { SanctumEngineIcon } from './SanctumEmblems';

interface IconProps {
  className?: string;
}

export function BlasterIcon({ className = 'ui-svg-icon icon-blaster' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id={`${id}-flame`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="55%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#fef9c3" />
        </linearGradient>
      </defs>
      {/* Thruster plume */}
      <path d="M4.2 19.8 C4.6 16.8, 6.2 15.2, 8.6 15.4 C8.8 17.8, 7.2 19.4, 4.2 19.8 Z" fill={`url(#${id}-flame)`} />
      {/* Stabilizer fins */}
      <path d="M8.5 11.2 L4.5 12.4 L6.4 15.4 L10.2 14.2 Z" fill="#0369a1" stroke="#7dd3fc" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M12.8 15.5 L11.6 19.5 L8.6 17.6 L9.8 13.8 Z" fill="#0369a1" stroke="#7dd3fc" strokeWidth="0.9" strokeLinejoin="round" />
      {/* Fuselage */}
      <path
        d="M20.2 3.8 C15.8 4.2, 12.1 6.4, 8.6 10.6 L13.4 15.4 C17.6 11.9, 19.8 8.2, 20.2 3.8 Z"
        fill={`url(#${id}-body)`}
        stroke="#bae6fd"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Cockpit viewport */}
      <circle cx="15" cy="9" r="2.1" fill="#082f49" stroke="#fde047" strokeWidth="1.2" />
      <circle cx="14.5" cy="8.4" r="0.65" fill="#fef9c3" />
    </svg>
  );
}

export function DeckCardsIcon({ className = 'ui-svg-icon icon-cards' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-front`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      {/* Back card */}
      <rect
        x="3.2"
        y="4.6"
        width="12.2"
        height="15.2"
        rx="2.4"
        transform="rotate(-10 9.3 12.2)"
        fill="#0f172a"
        stroke="#38bdf8"
        strokeWidth="1.35"
        opacity="0.82"
      />
      {/* Front card */}
      <rect
        x="8.2"
        y="3.6"
        width="12.4"
        height="16"
        rx="2.4"
        fill={`url(#${id}-front)`}
        stroke="#fbbf24"
        strokeWidth="1.5"
      />
      {/* Stylized DNA double-arc glyph on front card */}
      <path d="M11.6 7.4 C11.6 10.2, 17.2 10.2, 17.2 12.4 C17.2 14.6, 11.6 14.6, 11.6 16.8" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M17.2 7.4 C17.2 10.2, 11.6 10.2, 11.6 12.4 C11.6 14.6, 17.2 14.6, 17.2 16.8" fill="none" stroke="#fde047" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function TrophyIcon({ className = 'ui-svg-icon icon-trophy' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="48%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Left & right handles */}
      <path d="M6.8 6 H4.2 C3.8 9.8, 5.2 12.2, 8.2 12.2" fill="none" stroke="#f59e0b" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M17.2 6 H19.8 C20.2 9.8, 18.8 12.2, 15.8 12.2" fill="none" stroke="#f59e0b" strokeWidth="1.75" strokeLinecap="round" />
      {/* Cup bowl */}
      <path
        d="M6.5 4.2 H17.5 V9.5 C17.5 13, 15 15.3, 12 15.3 C9 15.3, 6.5 13, 6.5 9.5 Z"
        fill={`url(#${id}-gold)`}
        stroke="#fef08a"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Stem & base */}
      <path d="M12 15.3 V18.5 M8.4 18.5 H15.6 L16.8 20.8 H7.2 Z" fill={`url(#${id}-gold)`} stroke="#fde047" strokeWidth="1.1" strokeLinejoin="round" />
      {/* Star glint */}
      <path d="M12 6.8 L12.7 8.4 L14.4 8.6 L13.1 9.7 L13.5 11.4 L12 10.5 L10.5 11.4 L10.9 9.7 L9.6 8.6 L11.3 8.4 Z" fill="#fffbeb" opacity="0.92" />
    </svg>
  );
}

export function HeartShieldIcon({ className = 'ui-svg-icon icon-heart' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-heart`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fda4af" />
          <stop offset="45%" stopColor="#f43f5e" />
          <stop offset="100%" stopColor="#9f1239" />
        </linearGradient>
      </defs>
      <path
        d="M12 20.6 C12 20.6, 3.6 15.4, 3.6 9.2 C3.6 6.1, 6.0 3.8, 8.8 3.8 C10.4 3.8, 11.4 4.6, 12 5.7 C12.6 4.6, 13.6 3.8, 15.2 3.8 C18.0 3.8, 20.4 6.1, 20.4 9.2 C20.4 15.4, 12 20.6, 12 20.6 Z"
        fill={`url(#${id}-heart)`}
        stroke="#fecdd3"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M7.2 7.5 C7.8 6.4, 9.0 6.0, 9.8 6.4" fill="none" stroke="#fff1f2" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

export function FlameStreakIcon({ className = 'ui-svg-icon-sm icon-flame' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-flame`} x1="0%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#ea580c" />
          <stop offset="55%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#fef08a" />
        </linearGradient>
      </defs>
      <path
        d="M12.4 2.6 C14.8 5.8, 18.6 8.6, 18.6 13.8 C18.6 17.8, 15.7 20.8, 12 20.8 C8.3 20.8, 5.4 17.8, 5.4 13.8 C5.4 11.2, 6.8 9.2, 8.2 7.8 C8.2 9.6, 9.2 10.6, 10.2 10.6 C9.6 7.4, 10.8 4.8, 12.4 2.6 Z"
        fill={`url(#${id}-flame)`}
        stroke="#fef08a"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      <path
        d="M12 11.4 C13.6 13.1, 14.8 14.5, 14.8 16.4 C14.8 18.1, 13.5 19.3, 12 19.3 C10.5 19.3, 9.2 18.1, 9.2 16.4 C9.2 14.8, 10.4 13.2, 12 11.4 Z"
        fill="#fffbeb"
        opacity="0.88"
      />
    </svg>
  );
}

export function CheckNodeIcon({ className = 'ui-svg-icon-sm icon-check' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <polygon
        points="12,2.4 20.2,7.2 20.2,16.8 12,21.6 3.8,16.8 3.8,7.2"
        fill="rgba(22, 101, 52, 0.55)"
        stroke="#4ade80"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8.2 12.2 L10.9 14.9 L16.2 9.4"
        fill="none"
        stroke="#dcfce7"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ResetOrbitIcon({ className = 'ui-svg-icon icon-reset' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path
        d="M19.2 12 A7.2 7.2 0 1 1 16.8 6.6"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <polyline
        points="14.2,3.4 17.6,6.8 13.5,8.6"
        fill="none"
        stroke="#fde047"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CompassClueIcon({ className = 'ui-svg-icon icon-clue' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.6" fill="rgba(15, 23, 42, 0.7)" stroke="#fbbf24" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="5.2" fill="none" stroke="rgba(56, 189, 248, 0.55)" strokeWidth="1" strokeDasharray="2.5 2.5" />
      <polygon points="15.8,8.2 13.3,13.3 8.2,15.8 10.7,10.7" fill="#fde047" stroke="#0f172a" strokeWidth="0.7" />
      <circle cx="12" cy="12" r="1.3" fill="#0f172a" />
    </svg>
  );
}

export function KeyBulkheadIcon({ className = 'ui-svg-icon-sm icon-key' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-key`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle cx="8" cy="12" r="4.6" fill="none" stroke={`url(#${id}-key)`} strokeWidth="2.2" />
      <circle cx="8" cy="12" r="1.4" fill="#38bdf8" />
      <path d="M12.6 12 H20.8 M16.6 12 V15.2 M19.6 12 V14.6" stroke={`url(#${id}-key)`} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function BasketballEngineIcon({ className = 'ui-svg-icon icon-hoop' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-ball`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="48%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="9.2" fill={`url(#${id}-ball)`} stroke="#fef08a" strokeWidth="1.2" />
      <line x1="2.8" y1="12" x2="21.2" y2="12" stroke="#451a03" strokeWidth="1.2" />
      <line x1="12" y1="2.8" x2="12" y2="21.2" stroke="#451a03" strokeWidth="1.2" />
      <path d="M5.6 5.6 C9.2 9.2, 9.2 14.8, 5.6 18.4" fill="none" stroke="#451a03" strokeWidth="1.2" />
      <path d="M18.4 5.6 C14.8 9.2, 14.8 14.8, 18.4 18.4" fill="none" stroke="#451a03" strokeWidth="1.2" />
    </svg>
  );
}

export function ChronoAwardIcon({ className = 'ui-svg-icon-lg icon-chrono' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <rect x="19" y="4" width="10" height="3.8" rx="1.6" fill="#fbbf24" />
      <line x1="24" y1="7.8" x2="24" y2="11" stroke="#fbbf24" strokeWidth="3" />
      <line x1="36.5" y1="12.5" x2="40" y2="9" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="27" r="16.5" fill="rgba(7, 15, 31, 0.9)" stroke={`url(#${id}-rim)`} strokeWidth="3" />
      <circle cx="24" cy="27" r="12.5" fill="none" stroke="rgba(251, 191, 36, 0.35)" strokeWidth="1.4" strokeDasharray="3 4" />
      <path d="M24 27 L24 16.5 M24 27 L32.2 27" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="24" cy="27" r="2.6" fill="#38bdf8" />
    </svg>
  );
}

export function EngineEmblemIcon({
  engine,
  className = 'ui-svg-icon-xs',
}: {
  engine: 'heart' | 'hand' | 'brain';
  className?: string;
}) {
  return <SanctumEngineIcon engine={engine} className={className} />;
}

export function LockShieldIcon({ className = 'ui-svg-icon-sm icon-lock' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="55%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
      <path
        d="M7.5 10.5 V7.8 C7.5 5.2 9.5 3.2 12 3.2 C14.5 3.2 16.5 5.2 16.5 7.8 V10.5"
        fill="none"
        stroke="#fde047"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <rect
        x="4.5"
        y="10.2"
        width="15"
        height="10.8"
        rx="3"
        fill={`url(#${id}-body)`}
        stroke="#bae6fd"
        strokeWidth="1.4"
      />
      <circle cx="12" cy="14.6" r="1.7" fill="#fef08a" />
      <path d="M12 16.1 V18.4" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PauseClockIcon({ className = 'ui-svg-icon-sm icon-pause' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9.4" fill="rgba(8, 47, 73, 0.78)" stroke="#38bdf8" strokeWidth="1.8" />
      <rect x="8.2" y="7.6" width="2.7" height="8.8" rx="1.1" fill="#fde047" />
      <rect x="13.1" y="7.6" width="2.7" height="8.8" rx="1.1" fill="#fde047" />
    </svg>
  );
}

export function CrossHazardIcon({ className = 'ui-svg-icon-sm icon-hazard' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9.2" fill="rgba(127, 29, 29, 0.55)" stroke="#fb7185" strokeWidth="1.7" />
      <path
        d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5"
        stroke="#ffe4e6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MedalRankIcon({
  tier = 'gold',
  className = 'ui-svg-icon-sm icon-medal',
}: {
  tier?: 'gold' | 'silver' | 'bronze';
  className?: string;
}) {
  const id = useId();
  const stops =
    tier === 'gold'
      ? ['#fef08a', '#fbbf24', '#b45309']
      : tier === 'silver'
        ? ['#f8fafc', '#cbd5e1', '#64748b']
        : ['#fed7aa', '#ea580c', '#7c2d12'];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-disc`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="55%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
      </defs>
      <path d="M8 2.5 L10.5 9 H7 L4.5 2.5 Z" fill="#0ea5e9" />
      <path d="M16 2.5 L13.5 9 H17 L19.5 2.5 Z" fill="#38bdf8" />
      <circle cx="12" cy="14.5" r="7" fill={`url(#${id}-disc)`} stroke="#ffffff" strokeWidth="1.2" />
      <polygon
        points="12,10.4 13.1,13 15.9,13.2 13.7,15 14.4,17.7 12,16.2 9.6,17.7 10.3,15 8.1,13.2 10.9,13"
        fill="#0f172a"
        opacity="0.72"
      />
    </svg>
  );
}

export function ScrollBoardIcon({ className = 'ui-svg-icon-sm icon-scroll' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <rect
        x="4.5"
        y="3.5"
        width="15"
        height="17"
        rx="2.6"
        fill="rgba(15, 23, 42, 0.85)"
        stroke="#38bdf8"
        strokeWidth="1.7"
      />
      <line x1="8" y1="8.5" x2="16" y2="8.5" stroke="#fde047" strokeWidth="1.9" strokeLinecap="round" />
      <line x1="8" y1="12.5" x2="16" y2="12.5" stroke="#bae6fd" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="8" y1="16.5" x2="13.5" y2="16.5" stroke="#38bdf8" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function PortalGatewayIcon({ className = 'ui-svg-icon icon-portal' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path
        d="M4.5 21 V11 C4.5 6.3 7.8 3.2 12 3.2 C16.2 3.2 19.5 6.3 19.5 11 V21 Z"
        fill="#161925"
        stroke="#22D3EE"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 20.2 V11.4 C7.5 8.2 9.4 6.2 12 6.2 C14.6 6.2 16.5 8.2 16.5 11.4 V20.2"
        fill="#0B0D13"
        stroke="#FBBF24"
        strokeWidth="1.2"
      />
      <circle cx="12" cy="13.2" r="3" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.1" />
      <polygon points="10.2,2.2 13.8,2.2 13,5.2 11,5.2" fill="#FBBF24" />
    </svg>
  );
}

export function VintageCrtTvIcon({ className = 'ui-svg-icon icon-vintage-tv' }: IconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-cab`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#4b453f" />
          <stop offset="50%" stopColor="#292524" />
          <stop offset="100%" stopColor="#141210" />
        </linearGradient>
        <linearGradient id={`${id}-bezel`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="50%" stopColor="#64748b" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <radialGradient id={`${id}-glass`} cx="38%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="48%" stopColor="#475569" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
        <linearGradient id={`${id}-glare`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Angled chrome dipole antennas + pivot dome */}
      <line x1="13.5" y1="8.2" x2="7.2" y2="2.6" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="16.5" y1="8.2" x2="23.2" y2="2.4" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="7" cy="2.5" r="1.2" fill="#f8fafc" />
      <circle cx="23.4" cy="2.3" r="1.2" fill="#f8fafc" />
      <path d="M11.6 8.6 A3.6 2.2 0 0 1 18.4 8.6 Z" fill="#64748b" stroke="#94a3b8" strokeWidth="0.7" />
      {/* Retro cabinet shell with brushed metal bezel */}
      <rect x="2.4" y="8.4" width="27.2" height="19.6" rx="3.4" fill={`url(#${id}-cab)`} stroke={`url(#${id}-bezel)`} strokeWidth="1.4" />
      {/* Cabinet legs */}
      <rect x="5.4" y="28" width="3.4" height="1.8" rx="0.7" fill="#475569" />
      <rect x="23.2" y="28" width="3.4" height="1.8" rx="0.7" fill="#475569" />
      {/* Curved CRT phosphor glass viewport */}
      <rect x="4.8" y="10.8" width="16.8" height="14.6" rx="3.2" fill="#090d16" stroke="#94a3b8" strokeWidth="0.9" />
      <rect x="5.6" y="11.6" width="15.2" height="13" rx="2.6" fill={`url(#${id}-glass)`} />
      {/* Subtle SMPTE accent chroma glint + curved glass reflection */}
      <path d="M6.4 12.6 H16.5 Q10.6 15.2 6.4 20.4 Z" fill={`url(#${id}-glare)`} />
      <line x1="6.2" y1="15.4" x2="20.2" y2="15.4" stroke="#0f172a" strokeOpacity="0.28" strokeWidth="0.7" />
      <line x1="6.2" y1="18.6" x2="20.2" y2="18.6" stroke="#0f172a" strokeOpacity="0.28" strokeWidth="0.7" />
      <line x1="6.2" y1="21.8" x2="20.2" y2="21.8" stroke="#0f172a" strokeOpacity="0.28" strokeWidth="0.7" />
      {/* Right-side brushed control panel: twin VHF/UHF rotary knobs + speaker grille + amber pilot lamp */}
      <rect x="22.8" y="10.8" width="4.8" height="14.6" rx="1.2" fill="#181c25" stroke="#475569" strokeWidth="0.6" />
      <circle cx="25.2" cy="13.4" r="1.55" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.6" />
      <line x1="25.2" y1="13.4" x2="26.1" y2="12.5" stroke="#f8fafc" strokeWidth="0.7" strokeLinecap="round" />
      <circle cx="25.2" cy="17.2" r="1.55" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.6" />
      <line x1="25.2" y1="17.2" x2="24.3" y2="16.4" stroke="#f8fafc" strokeWidth="0.7" strokeLinecap="round" />
      {/* Speaker grille slots */}
      <line x1="23.6" y1="20.4" x2="26.8" y2="20.4" stroke="#64748b" strokeWidth="0.85" strokeLinecap="round" />
      <line x1="23.6" y1="22.0" x2="26.8" y2="22.0" stroke="#64748b" strokeWidth="0.85" strokeLinecap="round" />
      <line x1="23.6" y1="23.6" x2="26.8" y2="23.6" stroke="#64748b" strokeWidth="0.85" strokeLinecap="round" />
      {/* Warm amber pilot LED */}
      <circle cx="25.2" cy="24.9" r="0.65" fill="#fbbf24" />
    </svg>
  );
}
