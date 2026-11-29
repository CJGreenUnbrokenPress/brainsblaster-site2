/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import React from 'react';

export interface FlashcardData {
  id: string;
  word: string;
  cue: string;
  def: string;
  pos: string;
  syllables: string;
  pron: string;
  example: string;
  nonExample: string;
  renderSvg: () => React.ReactNode;
}

export interface ModuleConfig {
  seriesTitle: string;
  moduleNumber: string;
  moduleTitle: string;
  moduleId: string;
  themeAccent: string;
  questions: FlashcardData[];
}

// === MODULE CARTRIDGE START ===
export const MODULE_CONFIG: ModuleConfig = {
  seriesTitle: "Mr. Green's Brain Blaster™",
  moduleNumber: 'Module 1',
  moduleTitle: 'Genetics & Reproduction',
  moduleId: 'mgbb_8sci_mod01',
  themeAccent: '#00e5ff',
  questions: [
  {
    id: 'allele',
    word: 'ALLELE',
    cue: 'Two different-colored stripes on a gene strip.',
    def: 'One version of a gene that can help produce a specific trait.',
    pos: 'Noun',
    syllables: 'al-lele (2)',
    pron: 'uh-LEEL',
    example: 'Example: A plant has an allele for purple flowers and an allele for white flowers.',
    nonExample: 'A whole chromosome is an allele.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <rect x="18" y="20" width="124" height="26" rx="10" fill="#334155" stroke="#94a3b8" strokeWidth="3" />
        <rect x="62" y="20" width="28" height="26" fill="#a855f7" />
        <text x="76" y="37" fontSize="11" fill="#fff" textAnchor="middle" fontWeight="bold">P</text>
        <rect x="18" y="64" width="124" height="26" rx="10" fill="#334155" stroke="#94a3b8" strokeWidth="3" />
        <rect x="62" y="64" width="28" height="26" fill="#f8fafc" />
        <text x="76" y="81" fontSize="11" fill="#0f172a" textAnchor="middle" fontWeight="bold">p</text>
      </svg>
    ),
  },
  {
    id: 'asexual',
    word: 'ASEXUAL REPRODUCTION',
    cue: 'One parent cell splitting into two matching cells.',
    def: 'Making offspring with one parent; offspring are genetically identical to the parent.',
    pos: 'Noun phrase',
    syllables: 'a-sex-u-al re-pro-duc-tion (8)',
    pron: 'ay-SEK-shoo-uhl ree-pruh-DUK-shun',
    example: 'Example: One bacterium splitting into two matching cells.',
    nonExample: 'A sperm and egg joining together.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <circle cx="34" cy="55" r="24" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="3" />
        <circle cx="34" cy="55" r="8" fill="#fde047" />
        <path d="M64 55 L90 55" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
        <polygon points="90,48 102,55 90,62" fill="#fbbf24" />
        <circle cx="126" cy="30" r="19" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="3" />
        <circle cx="126" cy="30" r="6" fill="#fde047" />
        <circle cx="126" cy="80" r="19" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="3" />
        <circle cx="126" cy="80" r="6" fill="#fde047" />
      </svg>
    ),
  },
  {
    id: 'sexual',
    word: 'SEXUAL REPRODUCTION',
    cue: 'An egg and sperm combining to form a new cell.',
    def: 'Making offspring using sex cells from two parents; offspring get DNA from both.',
    pos: 'Noun phrase',
    syllables: 'sex-u-al re-pro-duc-tion (7)',
    pron: 'SEK-shoo-uhl ree-pruh-DUK-shun',
    example: 'Example: A sperm cell fertilizing an egg cell.',
    nonExample: 'One bacterium splitting into two identical cells.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <path d="M12 36 Q24 28 34 36" stroke="#38bdf8" strokeWidth="3" fill="none" />
        <ellipse cx="42" cy="36" rx="9" ry="6" fill="#38bdf8" />
        <circle cx="46" cy="76" r="16" fill="#f472b6" stroke="#fbcfe8" strokeWidth="3" />
        <path d="M68 55 L94 55" stroke="#fbbf24" strokeWidth="4" />
        <polygon points="94,48 106,55 94,62" fill="#fbbf24" />
        <circle cx="130" cy="55" r="22" fill="#a855f7" stroke="#fde047" strokeWidth="3" />
        <circle cx="130" cy="55" r="8" fill="#fde047" />
      </svg>
    ),
  },
  {
    id: 'chromosome',
    word: 'CHROMOSOME',
    cue: 'An X-shaped coiled structure inside a cell nucleus.',
    def: 'A structure made of DNA and proteins that carries many genes.',
    pos: 'Noun',
    syllables: 'chro-mo-some (3)',
    pron: 'KROH-muh-sohm',
    example: 'Example: X-shaped structures in human cells carrying genetic info.',
    nonExample: 'The outer cell membrane is a chromosome.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <circle cx="80" cy="55" r="46" fill="rgba(56,189,248,0.15)" stroke="#38bdf8" strokeDasharray="5,4" strokeWidth="2.5" />
        <path d="M58 24 L102 86 M102 24 L58 86" stroke="#c084fc" strokeWidth="15" strokeLinecap="round" />
        <circle cx="80" cy="55" r="8" fill="#fbbf24" />
      </svg>
    ),
  },
  {
    id: 'gene',
    word: 'GENE',
    cue: 'One highlighted band on a chromosome.',
    def: 'A section of DNA with instructions that affect a trait or body function.',
    pos: 'Noun',
    syllables: 'gene (1)',
    pron: 'JEEN',
    example: 'Example: A specific DNA section that controls plant flower color.',
    nonExample: 'An entire living cell is a gene.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <rect x="58" y="12" width="44" height="86" rx="20" fill="#475569" stroke="#cbd5e1" strokeWidth="3" />
        <rect x="56" y="40" width="48" height="18" rx="4" fill="#4ade80" stroke="#fef08a" strokeWidth="2.5" />
        <line x1="106" y1="49" x2="138" y2="49" stroke="#fde047" strokeWidth="3" />
        <text x="142" y="53" fontSize="12" fill="#fde047" fontWeight="bold">DNA</text>
      </svg>
    ),
  },
  {
    id: 'genotype',
    word: 'GENOTYPE',
    cue: 'Letter pairs such as RR, Rr, and rr.',
    def: 'The combination of alleles an organism has for a gene or trait.',
    pos: 'Noun',
    syllables: 'gen-o-type (3)',
    pron: 'JEE-nuh-type',
    example: 'Example: Allele letter pairs such as RR, Rr, or rr.',
    nonExample: 'Visible purple flower petals are a genotype.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <rect x="8" y="34" width="42" height="42" rx="8" fill="#1e293b" stroke="#38bdf8" strokeWidth="3" />
        <text x="29" y="62" fontSize="20" fill="#38bdf8" textAnchor="middle" fontWeight="900">RR</text>
        <rect x="59" y="34" width="42" height="42" rx="8" fill="#1e293b" stroke="#fbbf24" strokeWidth="3" />
        <text x="80" y="62" fontSize="20" fill="#fbbf24" textAnchor="middle" fontWeight="900">Rr</text>
        <rect x="110" y="34" width="42" height="42" rx="8" fill="#1e293b" stroke="#f472b6" strokeWidth="3" />
        <text x="131" y="62" fontSize="20" fill="#f472b6" textAnchor="middle" fontWeight="900">rr</text>
      </svg>
    ),
  },
  {
    id: 'phenotype',
    word: 'PHENOTYPE',
    cue: 'Two organisms showing different visible traits.',
    def: 'An observable, visible trait or characteristic of an organism.',
    pos: 'Noun',
    syllables: 'phe-no-type (3)',
    pron: 'FEE-nuh-type',
    example: 'Example: A plant visibly growing bright purple flowers.',
    nonExample: 'The hidden letter code Rr is a phenotype.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <line x1="46" y1="52" x2="46" y2="98" stroke="#22c55e" strokeWidth="5" />
        <circle cx="46" cy="32" r="11" fill="#a855f7" />
        <circle cx="34" cy="44" r="11" fill="#a855f7" />
        <circle cx="58" cy="44" r="11" fill="#a855f7" />
        <circle cx="46" cy="56" r="11" fill="#a855f7" />
        <circle cx="46" cy="44" r="7" fill="#fde047" />
        <line x1="114" y1="52" x2="114" y2="98" stroke="#22c55e" strokeWidth="5" />
        <circle cx="114" cy="32" r="11" fill="#f8fafc" />
        <circle cx="102" cy="44" r="11" fill="#f8fafc" />
        <circle cx="126" cy="44" r="11" fill="#f8fafc" />
        <circle cx="114" cy="56" r="11" fill="#f8fafc" />
        <circle cx="114" cy="44" r="7" fill="#fde047" />
      </svg>
    ),
  },
  {
    id: 'gamete',
    word: 'GAMETE',
    cue: 'A sperm and egg, each carrying half the genetic information.',
    def: 'A reproductive cell (sperm or egg) carrying one single set (half) of chromosomes.',
    pos: 'Noun',
    syllables: 'gam-ete (2)',
    pron: 'GAM-eet',
    example: 'Example: A sperm cell or egg cell carrying half the genetic info.',
    nonExample: 'A regular skin cell is a gamete.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <circle cx="48" cy="55" r="26" fill="#ec4899" stroke="#fbcfe8" strokeWidth="3" />
        <text x="48" y="60" fontSize="15" fill="#fff" textAnchor="middle" fontWeight="bold">½ DNA</text>
        <path d="M88 55 Q98 43 108 55" stroke="#38bdf8" strokeWidth="4" fill="none" />
        <ellipse cx="124" cy="55" rx="18" ry="12" fill="#0284c7" stroke="#bae6fd" strokeWidth="3" />
        <text x="124" y="59" fontSize="11" fill="#fff" textAnchor="middle" fontWeight="bold">½</text>
      </svg>
    ),
  },
  {
    id: 'pollination',
    word: 'POLLINATION',
    cue: 'A bee moving pollen between flowers.',
    def: 'Transfer of pollen from a male flower part to a female flower structure.',
    pos: 'Noun',
    syllables: 'pol-li-na-tion (4)',
    pron: 'pol-uh-NAY-shun',
    example: 'Example: A honeybee carrying yellow pollen from flower to flower.',
    nonExample: 'Plant roots soaking up water from dirt.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <circle cx="28" cy="76" r="16" fill="#f43f5e" />
        <circle cx="28" cy="76" r="6" fill="#fde047" />
        <circle cx="132" cy="76" r="16" fill="#f43f5e" />
        <circle cx="132" cy="76" r="6" fill="#fde047" />
        <path d="M36 58 Q80 14 124 58" stroke="#fde047" strokeWidth="2.5" strokeDasharray="4,4" fill="none" />
        <ellipse cx="80" cy="34" rx="14" ry="9" fill="#fbbf24" stroke="#0f172a" strokeWidth="2" />
        <line x1="76" y1="25" x2="76" y2="43" stroke="#0f172a" strokeWidth="3" />
        <line x1="84" y1="25" x2="84" y2="43" stroke="#0f172a" strokeWidth="3" />
        <ellipse cx="78" cy="22" rx="7" ry="5" fill="#bae6fd" />
      </svg>
    ),
  },
  {
    id: 'reproductive_success',
    word: 'REPRODUCTIVE SUCCESS',
    cue: 'A parent bird feeding healthy chicks in a nest.',
    def: 'How successfully an organism produces healthy offspring that survive and pass on genes.',
    pos: 'Noun phrase',
    syllables: 're-pro-duc-tive suc-cess (6)',
    pron: 'ree-pruh-DUK-tiv suk-SESS',
    example: 'Example: A bird raising healthy chicks that grow up to reproduce.',
    nonExample: 'Living 100 years while having zero offspring.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <path d="M34 68 Q80 104 126 68 Z" fill="#92400e" stroke="#f59e0b" strokeWidth="3" />
        <circle cx="68" cy="60" r="10" fill="#fde047" />
        <polygon points="68,50 63,42 73,42" fill="#f97316" />
        <circle cx="94" cy="60" r="10" fill="#fde047" />
        <polygon points="94,50 89,42 99,42" fill="#f97316" />
        <circle cx="42" cy="44" r="14" fill="#38bdf8" />
        <polygon points="55,44 65,48 55,51" fill="#fbbf24" />
      </svg>
    ),
  },
  {
    id: 'compare_contrast',
    word: 'COMPARE AND CONTRAST',
    cue: 'Compare genotype vs. phenotype or asexual vs. sexual reproduction.',
    def: 'Tell how two things are alike and how they are different.',
    pos: 'Academic verb phrase',
    syllables: 'com-pare and con-trast (5)',
    pron: 'kum-PAIR and kun-TRAST',
    example: 'Example: Explaining how asexual and sexual reproduction are alike and different.',
    nonExample: 'Giving only one definition without similarities or differences.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <circle cx="60" cy="55" r="34" fill="rgba(56,189,248,0.45)" stroke="#38bdf8" strokeWidth="3" />
        <circle cx="100" cy="55" r="34" fill="rgba(251,191,36,0.45)" stroke="#fbbf24" strokeWidth="3" />
        <text x="41" y="59" fontSize="11" fill="#fff" textAnchor="middle" fontWeight="bold">DIFF</text>
        <text x="80" y="59" fontSize="11" fill="#fff" textAnchor="middle" fontWeight="bold">ALIKE</text>
        <text x="119" y="59" fontSize="11" fill="#fff" textAnchor="middle" fontWeight="bold">DIFF</text>
      </svg>
    ),
  },
  {
    id: 'cause_effect',
    word: 'CAUSE AND EFFECT',
    cue: 'Connect pollination (cause) to reproductive success (effect).',
    def: 'Explain why something happens (cause) and what happens because of it (effect).',
    pos: 'Academic noun phrase',
    syllables: 'cause and ef-fect (4)',
    pron: 'KAWZ and ih-FEKT',
    example: 'Example: Pollination (cause) leads to seeds and reproductive success (effect).',
    nonExample: 'Listing two random events without connecting them.',
    renderSvg: () => (
      <svg viewBox="0 0 160 110">
        <rect x="8" y="34" width="54" height="42" rx="8" fill="#0284c7" stroke="#bae6fd" strokeWidth="2.5" />
        <text x="35" y="59" fontSize="12" fill="#fff" textAnchor="middle" fontWeight="900">CAUSE</text>
        <path d="M66 55 L90 55" stroke="#fde047" strokeWidth="5" />
        <polygon points="88,46 100,55 88,64" fill="#fde047" />
        <rect x="102" y="34" width="52" height="42" rx="8" fill="#16a34a" stroke="#bbf7d0" strokeWidth="2.5" />
        <text x="128" y="59" fontSize="12" fill="#fff" textAnchor="middle" fontWeight="900">EFFECT</text>
      </svg>
    ),
  },
  ],
};
// === MODULE CARTRIDGE END ===

export const CARDS: FlashcardData[] = MODULE_CONFIG.questions;

