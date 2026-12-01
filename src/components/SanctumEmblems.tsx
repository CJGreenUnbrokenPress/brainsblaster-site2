/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React, { useId } from 'react';

export type SanctumEngineId = 'heart' | 'hand' | 'brain';

interface SanctumEngineIconProps {
  engine: SanctumEngineId;
  className?: string;
}

/**
 * Canonical Unbroken Press Three-Engine Sanctum inline SVG icons.
 * Uses `currentColor` paired with `.sanctum-icon-heart`, `.sanctum-icon-hands`,
 * and `.sanctum-icon-brain` tokens for consistent cross-network iconography.
 */
export function SanctumEngineIcon({ engine, className = '' }: SanctumEngineIconProps) {
  if (engine === 'heart') {
    return (
      <svg
        className={`sanctum-icon sanctum-icon-heart ${className}`.trim()}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          cx="32"
          cy="32"
          r="28"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          opacity="0.55"
        />
        <circle cx="32" cy="32" r="23.5" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
        <polygon points="32,7 34.5,11.5 32,16 29.5,11.5" fill="currentColor" />
        <path
          d="M32 50C32 50 14 37.5 14 24.5C14 18.5 18.8 14 24.5 14C28.1 14 30.8 16.1 32 18.8C33.2 16.1 35.9 14 39.5 14C45.2 14 50 18.5 50 24.5C50 37.5 32 50 32 50Z"
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M18 30H25L28 23L32 37L36 26L39 30H46"
          stroke="#FFE4E6"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (engine === 'hand') {
    return (
      <svg
        className={`sanctum-icon sanctum-icon-hands ${className}`.trim()}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          cx="32"
          cy="32"
          r="27.5"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeDasharray="6 4"
          opacity="0.7"
        />
        <circle cx="32" cy="32" r="23" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
        <path
          d="M23 35V22.5C23 21.1 24.1 20 25.5 20C26.9 20 28 21.1 28 22.5V30M28 29V18.5C28 17.1 29.1 16 30.5 16C31.9 16 33 17.1 33 18.5V29M33 29V19.5C33 18.1 34.1 17 35.5 17C36.9 17 38 18.1 38 19.5V30M38 30V23.5C38 22.1 39.1 21 40.5 21C41.9 21 43 22.1 43 23.5V36.5C43 43.4 38.2 48 31.5 48C25.5 48 21 44 19.5 38.5L17.5 31.5C17.1 30.1 18 28.7 19.4 28.4C20.8 28.1 22.1 29 22.6 30.4L23 32"
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon points="26,37 38,37 36,41 40,44 24,44 28,41" fill="#FEF3C7" opacity="0.92" />
      </svg>
    );
  }

  return (
    <svg
      className={`sanctum-icon sanctum-icon-brain ${className}`.trim()}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="32"
        cy="32"
        r="28"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="3 4"
        opacity="0.6"
      />
      <circle cx="32" cy="32" r="23.5" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
      <circle cx="32" cy="10.5" r="2.2" fill="#CFFAFE" />
      <circle cx="21" cy="14" r="1.8" fill="currentColor" />
      <circle cx="43" cy="14" r="1.8" fill="currentColor" />
      <path
        d="M30.5 18C25 18 21 21 20.5 25.5C17.5 26.8 16 30 16.5 33.5C17 37 19.5 39.5 22 40.5C22.5 44.5 26 47 30.5 47V18Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M33.5 18C39 18 43 21 43.5 25.5C46.5 26.8 48 30 47.5 33.5C47 37 44.5 39.5 42 40.5C41.5 44.5 38 47 33.5 47V18Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M23.5 32Q32 25.5 40.5 32Q32 38.5 23.5 32Z" fill="#082F49" stroke="#CFFAFE" strokeWidth="1.8" />
      <polygon points="32,28.8 34.6,32 32,35.2 29.4,32" fill="#67E8F9" />
    </svg>
  );
}

export type SanctumDecoyVariant = 'rift' | 'shaft';

interface SanctumDecoyIconProps {
  variant: SanctumDecoyVariant;
  className?: string;
}

/**
 * Canonical Unbroken Press Networked Decoy / Detour inline SVG icons.
 * - 'rift'  (Route A — Drift Passage): Diamond Labyrinth SVG
 * - 'shaft' (Route B — Service Shaft): Octagon Service-Grate SVG
 */
export function SanctumDecoyIcon({ variant, className = '' }: SanctumDecoyIconProps) {
  if (variant === 'rift') {
    return (
      <svg
        className={`sanctum-decoy-icon ${className}`.trim()}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <polygon
          points="32,5 59,32 32,59 5,32"
          fill="currentColor"
          fillOpacity="0.1"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon
          points="32,11 53,32 32,53 11,32"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.55"
        />
        <path
          d="M32 46V33M32 33L22 24M32 33L42 24"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points="22,29 22,24 27,24"
          stroke="#DDD6FE"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points="37,24 42,24 42,29"
          stroke="#DDD6FE"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="16" r="1.6" fill="currentColor" />
        <circle cx="32" cy="48" r="1.6" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg
      className={`sanctum-decoy-icon ${className}`.trim()}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <polygon
        points="21,7 43,7 57,21 57,43 43,57 21,57 7,43 7,21"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon
        points="23,12 41,12 52,23 52,41 41,52 23,52 12,41 12,23"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.45"
      />
      <path
        d="M24 18V46M32 16V48M40 18V46M19 26H45M19 38H45"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.85"
      />
      <rect x="28.5" y="28.5" width="7" height="7" rx="1" fill="#0B0D13" stroke="#ECFCCB" strokeWidth="1.8" />
    </svg>
  );
}

interface SanctumDoorwaySvgProps {
  engine: SanctumEngineId;
  cleared?: boolean;
  className?: string;
}

const ENGINE_PALETTE: Record<
  SanctumEngineId,
  { core: string; glow: string; deep: string; spark: string; rim: string; cls: string }
> = {
  heart: {
    core: '#E11D48',
    glow: '#FB7185',
    deep: '#4C0519',
    spark: '#FFE4E6',
    rim: '#F43F5E',
    cls: 'sanctum-doorway-heart',
  },
  hand: {
    core: '#D97706',
    glow: '#FBBF24',
    deep: '#451A03',
    spark: '#FEF3C7',
    rim: '#F59E0B',
    cls: 'sanctum-doorway-hands',
  },
  brain: {
    core: '#0284C7',
    glow: '#22D3EE',
    deep: '#082F49',
    spark: '#CFFAFE',
    rim: '#38BDF8',
    cls: 'sanctum-doorway-brain',
  },
};

/**
 * Full Obsidian Sanctum Archway Doorway inline SVG matching the official
 * Three-Engine Sanctum reference plates:
 * - Segmented obsidian stone voussoir arch & gothic columns
 * - Riveted apex Keystone Crest with mini Engine emblem
 * - Vaulted double iron-bound doors with bolted center seam
 * - Glowing 4-quadrant branching energy fissures (arterial / forge / neural)
 * - Central bolted Sanctum Medallion housing the canonical Engine glyph
 */
export function SanctumDoorwaySvg({
  engine,
  cleared = false,
  className = '',
}: SanctumDoorwaySvgProps) {
  const uid = useId().replace(/:/g, '');
  const pal = ENGINE_PALETTE[engine];

  return (
    <svg
      viewBox="0 0 180 228"
      className={`sanctum-doorway-svg ${pal.cls} ${cleared ? 'sanctum-doorway-cleared' : ''} ${className}`.trim()}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-stone`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2A3042" />
          <stop offset="48%" stopColor="#161925" />
          <stop offset="100%" stopColor="#0B0D13" />
        </linearGradient>
        <linearGradient id={`${uid}-door`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1B2030" />
          <stop offset="50%" stopColor="#111420" />
          <stop offset="100%" stopColor="#0B0D13" />
        </linearGradient>
        <radialGradient id={`${uid}-aura`} cx="50%" cy="58%" r="44%">
          <stop offset="0%" stopColor={pal.glow} stopOpacity="0.6" />
          <stop offset="55%" stopColor={pal.core} stopOpacity="0.24" />
          <stop offset="100%" stopColor={pal.deep} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-medallion`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor={pal.deep} />
          <stop offset="72%" stopColor="#0B0D13" />
          <stop offset="100%" stopColor="#161925" />
        </radialGradient>
      </defs>

      {/* OUTER OBSIDIAN ARCHWAY & COLUMNS */}
      <path
        d="M22 216 V100 C22 50 52 22 90 22 C128 22 158 50 158 100 V216 H22 Z"
        fill={`url(#${uid}-stone)`}
        stroke={cleared ? '#FBBF24' : pal.rim}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Arch Voussoir Stone Seams */}
      <g stroke="#0B0D13" strokeWidth="2" opacity="0.88">
        <line x1="40" y1="62" x2="54" y2="74" />
        <line x1="56" y1="40" x2="66" y2="55" />
        <line x1="124" y1="40" x2="114" y2="55" />
        <line x1="140" y1="62" x2="126" y2="74" />
      </g>

      {/* Left & Right Carved Stone Pillars with Capitals & Bases */}
      <rect x="14" y="94" width="28" height="10" rx="2" fill="#2A3042" stroke={pal.glow} strokeWidth="1.2" />
      <rect x="18" y="104" width="22" height="92" fill={`url(#${uid}-stone)`} stroke="#2A3042" strokeWidth="1.4" />
      <rect x="14" y="196" width="28" height="20" rx="2" fill="#161925" stroke={pal.rim} strokeWidth="1.4" />

      <rect x="138" y="94" width="28" height="10" rx="2" fill="#2A3042" stroke={pal.glow} strokeWidth="1.2" />
      <rect x="140" y="104" width="22" height="92" fill={`url(#${uid}-stone)`} stroke="#2A3042" strokeWidth="1.4" />
      <rect x="138" y="196" width="28" height="20" rx="2" fill="#161925" stroke={pal.rim} strokeWidth="1.4" />

      {/* Subtle Runic / Forged Column Accents */}
      <g stroke={pal.glow} strokeWidth="1.4" strokeLinecap="round" opacity={engine === 'brain' ? '0.92' : '0.58'}>
        <path d="M26 118 L31 124 L26 130 M26 144 H32 M27 160 L32 168 L26 174" />
        <path d="M154 118 L149 124 L154 130 M148 144 H154 M153 160 L148 168 L154 174" />
        {engine === 'brain' && (
          <>
            <path d="M40 76 L45 70 L48 76 M52 58 L57 53 M128 58 L123 53 M140 76 L135 70 L132 76" />
          </>
        )}
      </g>

      {/* VAULTED DOUBLE IRON-BOUND DOOR RECESS */}
      <path
        d="M44 212 V102 C44 65 64 46 90 46 C116 46 136 65 136 102 V212 H44 Z"
        fill={`url(#${uid}-door)`}
        stroke="#2A3042"
        strokeWidth="2.2"
      />

      {/* Ambient Engine Core Glow behind Fissures */}
      <path
        d="M46 210 V102 C46 67 65 48 90 48 C115 48 134 67 134 102 V210 H46 Z"
        fill={`url(#${uid}-aura)`}
      />

      {/* Pointed Gothic Inner Iron Panel Moldings (Left & Right Leaves) */}
      <path
        d="M52 204 V104 C52 78 66 62 84 58 V204 H52 Z"
        fill="none"
        stroke="#2A3042"
        strokeWidth="1.6"
      />
      <path
        d="M128 204 V104 C128 78 114 62 96 58 V204 H128 Z"
        fill="none"
        stroke="#2A3042"
        strokeWidth="1.6"
      />

      {/* Bolted Center Vertical Seam + Crossbar */}
      <rect x="85.5" y="48" width="9" height="164" fill="#161925" stroke="#2A3042" strokeWidth="1.2" />
      <rect x="45" y="128" width="90" height="8" fill="#161925" stroke="#2A3042" strokeWidth="1.2" />
      <g fill={pal.glow} opacity="0.65">
        <circle cx="90" cy="60" r="1.4" />
        <circle cx="90" cy="74" r="1.4" />
        <circle cx="90" cy="88" r="1.4" />
        <circle cx="90" cy="176" r="1.4" />
        <circle cx="90" cy="190" r="1.4" />
        <circle cx="90" cy="204" r="1.4" />
      </g>

      {/* LUMINOUS 4-QUADRANT BRANCHING FISSURES (Arterial / Forge / Neural) */}
      <g className="sanctum-door-fissures" strokeLinecap="round" strokeLinejoin="round">
        {/* Soft wide outer glow pass */}
        <g stroke={pal.core} strokeWidth="3.6" opacity="0.52">
          <path d="M74 114 Q65 98 62 76 M66 96 L56 90 M68 88 L76 74" />
          <path d="M106 114 Q115 98 118 76 M114 96 L124 90 M112 88 L104 74" />
          <path d="M74 150 Q64 168 60 192 M66 168 L56 174 M69 178 L76 194" />
          <path d="M106 150 Q116 168 120 192 M114 168 L124 174 M111 178 L104 194" />
        </g>
        {/* Crisp incandescent vein core */}
        <g stroke={pal.glow} strokeWidth="1.6">
          <path d="M74 114 Q65 98 62 76 M66 96 L56 90 M68 88 L76 74" />
          <path d="M106 114 Q115 98 118 76 M114 96 L124 90 M112 88 L104 74" />
          <path d="M74 150 Q64 168 60 192 M66 168 L56 174 M69 178 L76 194" />
          <path d="M106 150 Q116 168 120 192 M114 168 L124 174 M111 178 L104 194" />
        </g>
      </g>

      {/* FLOATING EMBER / SPARK / SYNAPSE MOTES */}
      <g className="sanctum-door-sparks" fill={pal.spark}>
        <circle cx="58" cy="108" r="1.5" opacity="0.85" />
        <circle cx="122" cy="106" r="1.4" opacity="0.8" />
        <circle cx="64" cy="162" r="1.3" opacity="0.75" />
        <circle cx="118" cy="166" r="1.6" opacity="0.88" />
        <circle cx="123" cy="186" r="1.2" opacity="0.7" />
        <circle cx="57" cy="182" r="1.1" opacity="0.65" />
      </g>

      {/* APEX KEYSTONE CREST WITH MINI ENGINE EMBLEM */}
      <path
        d="M68 10 H112 L105 46 H75 L68 10 Z"
        fill="#161925"
        stroke={cleared ? '#FBBF24' : pal.glow}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M73 14 H107 L101.5 42 H78.5 L73 14 Z"
        fill={pal.deep}
        stroke="#2A3042"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Keystone Mini Emblem */}
      {engine === 'heart' && (
        <path
          d="M90 36 C90 36 80 30 80 23.5 C80 20 82.8 18 85.8 18 C87.8 18 89.2 19.2 90 20.6 C90.8 19.2 92.2 18 94.2 18 C97.2 18 100 20 100 23.5 C100 30 90 36 90 36 Z"
          fill={pal.core}
          stroke={pal.spark}
          strokeWidth="1.3"
        />
      )}
      {engine === 'hand' && (
        <g>
          <circle cx="90" cy="27" r="9" stroke={pal.glow} strokeWidth="1.4" strokeDasharray="3 2" />
          <polygon points="82,27 98,27 95,31 98,34 82,34 85,31" fill={pal.spark} opacity="0.92" />
          <rect x="86" y="19" width="8" height="8" rx="2" fill={pal.core} stroke={pal.spark} strokeWidth="1.1" />
        </g>
      )}
      {engine === 'brain' && (
        <g>
          <circle cx="90" cy="18.5" r="1.6" fill={pal.spark} />
          <circle cx="84.5" cy="20.5" r="1.2" fill={pal.glow} />
          <circle cx="95.5" cy="20.5" r="1.2" fill={pal.glow} />
          <path
            d="M89.2 22 C85 22 82 24.5 82 28.5 C82 32.5 85 35 89.2 35 Z"
            fill={pal.core}
            stroke={pal.spark}
            strokeWidth="1.1"
          />
          <path
            d="M90.8 22 C95 22 98 24.5 98 28.5 C98 32.5 95 35 90.8 35 Z"
            fill={pal.core}
            stroke={pal.spark}
            strokeWidth="1.1"
          />
        </g>
      )}

      {/* CENTRAL BOLTED SANCTUM MEDALLION */}
      <circle
        cx="90"
        cy="132"
        r="34"
        fill="#161925"
        stroke={cleared ? '#FBBF24' : pal.glow}
        strokeWidth="2.6"
      />
      <circle
        cx="90"
        cy="132"
        r="29"
        fill={`url(#${uid}-medallion)`}
        stroke={pal.core}
        strokeWidth="1.6"
      />

      {/* Canonical Engine Glyph Embedded Inside Medallion (scaled cleanly to 56x56 at 62,104) */}
      <g transform="translate(62 104) scale(0.875)" color={pal.glow}>
        {engine === 'heart' && (
          <>
            <circle
              cx="32"
              cy="32"
              r="28"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              opacity="0.6"
            />
            <circle cx="32" cy="32" r="23.5" stroke="currentColor" strokeWidth="1.2" opacity="0.38" />
            <polygon points="32,7 34.5,11.5 32,16 29.5,11.5" fill="currentColor" />
            <path
              d="M32 50C32 50 14 37.5 14 24.5C14 18.5 18.8 14 24.5 14C28.1 14 30.8 16.1 32 18.8C33.2 16.1 35.9 14 39.5 14C45.2 14 50 18.5 50 24.5C50 37.5 32 50 32 50Z"
              fill={pal.core}
              fillOpacity="0.45"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M18 30H25L28 23L32 37L36 26L39 30H46"
              stroke="#FFE4E6"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {engine === 'hand' && (
          <>
            <circle
              cx="32"
              cy="32"
              r="27.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeDasharray="6 4"
              opacity="0.78"
            />
            <circle cx="32" cy="32" r="23" stroke="currentColor" strokeWidth="1.2" opacity="0.38" />
            <path
              d="M23 35V22.5C23 21.1 24.1 20 25.5 20C26.9 20 28 21.1 28 22.5V30M28 29V18.5C28 17.1 29.1 16 30.5 16C31.9 16 33 17.1 33 18.5V29M33 29V19.5C33 18.1 34.1 17 35.5 17C36.9 17 38 18.1 38 19.5V30M38 30V23.5C38 22.1 39.1 21 40.5 21C41.9 21 43 22.1 43 23.5V36.5C43 43.4 38.2 48 31.5 48C25.5 48 21 44 19.5 38.5L17.5 31.5C17.1 30.1 18 28.7 19.4 28.4C20.8 28.1 22.1 29 22.6 30.4L23 32"
              fill={pal.core}
              fillOpacity="0.4"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polygon points="26,37 38,37 36,41 40,44 24,44 28,41" fill="#FEF3C7" opacity="0.95" />
          </>
        )}
        {engine === 'brain' && (
          <>
            <circle
              cx="32"
              cy="32"
              r="28"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="3 4"
              opacity="0.65"
            />
            <circle cx="32" cy="32" r="23.5" stroke="currentColor" strokeWidth="1.2" opacity="0.38" />
            <circle cx="32" cy="10.5" r="2.2" fill="#CFFAFE" />
            <circle cx="21" cy="14" r="1.8" fill="currentColor" />
            <circle cx="43" cy="14" r="1.8" fill="currentColor" />
            <path
              d="M30.5 18C25 18 21 21 20.5 25.5C17.5 26.8 16 30 16.5 33.5C17 37 19.5 39.5 22 40.5C22.5 44.5 26 47 30.5 47V18Z"
              fill={pal.core}
              fillOpacity="0.4"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M33.5 18C39 18 43 21 43.5 25.5C46.5 26.8 48 30 47.5 33.5C47 37 44.5 39.5 42 40.5C41.5 44.5 38 47 33.5 47V18Z"
              fill={pal.core}
              fillOpacity="0.4"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M23.5 32Q32 25.5 40.5 32Q32 38.5 23.5 32Z" fill="#082F49" stroke="#CFFAFE" strokeWidth="1.8" />
            <polygon points="32,28.8 34.6,32 32,35.2 29.4,32" fill="#67E8F9" />
          </>
        )}
      </g>

      {/* Obsidian Base Threshold Step */}
      <rect x="12" y="212" width="156" height="8" rx="2" fill="#0B0D13" stroke="#2A3042" strokeWidth="1.5" />
    </svg>
  );
}
