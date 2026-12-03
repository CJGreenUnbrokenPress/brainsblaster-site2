/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import { DoorId, loadUnlockedDoors, saveUnlockedDoors } from './data/doors';
import {
  loadGymQuestProgress,
  mintBrainShardToken,
  mintHandShardToken,
  mintHeartShardToken,
  saveGymQuestProgress,
} from './data/gymQuest';

type MidwayEngineId = 'heart' | 'hands' | 'brain';

interface BypassRecord {
  unlockedAt: number;
  odds: string;
}

type BypassMap = Partial<Record<MidwayEngineId, BypassRecord>>;

interface MazeDoorDef {
  type: 'booth' | 'crossA' | 'crossB' | 'sanctum';
  target?: number;
  style: 'rift' | 'shaft';
  name: string;
}

interface BoothDef {
  id: number;
  title: string;
  actionLabel: string;
  bypassEngine: MidwayEngineId;
  bypassLabel: string;
  barkIdle: string;
  barkRigged: readonly string[];
  barkWin: string;
  doors: readonly MazeDoorDef[];
}

declare global {
  interface Window {
    __UNBROKEN_CARNIVAL_MIDWAY__?: boolean;
    openCarnivalMidway?: (startBooth?: number, from?: string) => void;
  }
}

(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__UNBROKEN_CARNIVAL_MIDWAY__) return;
  window.__UNBROKEN_CARNIVAL_MIDWAY__ = true;

  const BYPASS_STORAGE_KEY = 'unbroken_midway_master_bypasses_v1';

  // Clear any orphaned localStorage or URL auto-open triggers from removed local fortune modals
  (function clearOrphanedLocalModalTriggers() {
    try {
      const legacyPrefixes = [
        'unbroken_brass_seer',
        'unbroken_fortune',
        'unbroken_waystation',
        'up_fortune',
      ];
      for (let i = localStorage.length - 1; i >= 0; i -= 1) {
        const key = localStorage.key(i);
        if (key && legacyPrefixes.some((prefix) => key.startsWith(prefix))) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore storage access errors
    }

    try {
      const url = new URL(window.location.href);
      let urlChanged = false;
      if (url.searchParams.get('room') === 'waystation') {
        url.searchParams.delete('room');
        urlChanged = true;
      }
      if (url.hash === '#waystation') {
        url.hash = '';
        urlChanged = true;
      }
      if (urlChanged) {
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    } catch {
      // Ignore history API errors
    }
  })();

  // Cryptographically unbiased 1-in-10,000 roll (returns true ONLY when roll === 7777 out of 0..9999)
  function rollOneInTenThousand(): boolean {
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      const limit = Math.floor(0x100000000 / 10000) * 10000;
      let val: number;
      do {
        window.crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % 10000 === 7777;
    }
    return Math.floor(Math.random() * 10000) === 7777;
  }

  function loadBypasses(): BypassMap {
    try {
      const parsed = JSON.parse(localStorage.getItem(BYPASS_STORAGE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? (parsed as BypassMap) : {};
    } catch {
      return {};
    }
  }

  function mapEngineToDoorId(engine: MidwayEngineId): DoorId {
    if (engine === 'hands') return 'hand';
    return engine;
  }

  function grantMasterKeyBypass(engine: MidwayEngineId): void {
    try {
      const current = loadBypasses();
      current[engine] = { unlockedAt: Date.now(), odds: '1-in-10,000 Midway Miracle' };
      localStorage.setItem(BYPASS_STORAGE_KEY, JSON.stringify(current));

      // Broad compatibility flags across the 4-site network
      localStorage.setItem(`unbroken_master_key_${engine}`, 'true');
      if (engine === 'hands') {
        localStorage.setItem('unbroken_master_key_hand', 'true');
      }
      ['brainsblaster', 'evocrush', 'livingarch'].forEach((domain) => {
        localStorage.setItem(`shard_${domain}_${engine}`, 'true');
      });

      // Hook directly into Brain Blaster's existing Three Doors (`unbroken_hunt_doors`)
      const doorId = mapEngineToDoorId(engine);
      const unlockedDoors = loadUnlockedDoors();
      if (!unlockedDoors[doorId]) {
        saveUnlockedDoors({
          ...unlockedDoors,
          [doorId]: true,
        });
      }

      // Hook directly into Room C105 After-Hours Gym quest & shard storage (`unbroken_bb_quest_v1`)
      const quest = loadGymQuestProgress();
      const nextDunked = { ...quest.dunked, [doorId]: true };
      const nextCleared = { ...quest.clearedChambers, [doorId]: true };
      const allDunked = nextDunked.heart && nextDunked.hand && nextDunked.brain;
      const updatedQuest = {
        ...quest,
        dunked: nextDunked,
        hallwayUnlocked: quest.hallwayUnlocked || allDunked,
        clearedChambers: nextCleared,
      };
      saveGymQuestProgress(updatedQuest);

      window.dispatchEvent(
        new CustomEvent('unbroken:masterBypassUnlocked', { detail: { engine, doorId } })
      );

      // Dynamically mint the cryptographic Shard I token if not yet minted (zero static secrets)
      const mintShardAsync = async () => {
        const latest = loadGymQuestProgress();
        if (doorId === 'heart' && !latest.heartShard) {
          const token = await mintHeartShardToken([2, 4, 5], 64);
          saveGymQuestProgress({ ...latest, heartShard: token });
        } else if (doorId === 'hand' && !latest.handShard) {
          const token = await mintHandShardToken(45, 30, 45);
          saveGymQuestProgress({ ...latest, handShard: token });
        } else if (doorId === 'brain' && !latest.brainShard) {
          const token = await mintBrainShardToken(31, 12);
          saveGymQuestProgress({ ...latest, brainShard: token });
        } else {
          return;
        }
        window.dispatchEvent(
          new CustomEvent('unbroken:masterBypassUnlocked', { detail: { engine, doorId } })
        );
      };
      void mintShardAsync();
    } catch {
      // Gracefully ignore restricted storage environments
    }
  }

  // Import cross-domain bypass if carried in URL (?up_bypass=heart,hands,brain)
  (function syncInboundBypass() {
    const params = new URLSearchParams(window.location.search);
    const incoming = params.get('up_bypass');
    if (incoming) {
      incoming.split(',').forEach((raw) => {
        const eng = raw.trim().toLowerCase();
        if (eng === 'heart' || eng === 'hands' || eng === 'brain') {
          grantMasterKeyBypass(eng);
        } else if (eng === 'hand') {
          grantMasterKeyBypass('hands');
        }
      });
    }
  })();

  function getCrossSiteLinks() {
    const host = (window.location.hostname || '').toLowerCase();
    const qs = new URLSearchParams(window.location.search);
    const bypasses = Object.keys(loadBypasses());
    const bpQuery = bypasses.length ? `&up_bypass=${encodeURIComponent(bypasses.join(','))}` : '';
    const shardVal = qs.get('up_shards');
    const shardQuery = shardVal ? `&up_shards=${encodeURIComponent(shardVal)}` : '';
    const extraQuery = `${bpQuery}${shardQuery}`;

    const sites = [
      { key: 'unbrokenpress', label: 'Unbroken Sanctum Vault', url: `https://unbrokenpress.com/?midway=1${extraQuery}#sanctum` },
      { key: 'brainsblaster', label: 'Station C105 Midway Wing', url: `https://brainsblaster.com/?midway=3${extraQuery}` },
      { key: 'evocrush', label: 'Biolab Midway Wing', url: `https://evocrush.com/?midway=4${extraQuery}` },
      { key: 'living-arch', label: 'Under-Arch Midway Wing', url: `https://living-arch.com/?midway=5${extraQuery}` },
    ];
    const effectiveHost = sites.some((s) => host.includes(s.key)) ? host : 'brainsblaster.com';
    const others = sites.filter((s) => !effectiveHost.includes(s.key));
    return [others[0] || sites[0], others[1] || sites[2]] as const;
  }

  // 6 Rigged Classic Carnival Rooms — 1 Entrance -> 3 Outbound Maze Doors Each
  const BOOTHS: Record<number, BoothDef> = {
    1: {
      id: 1,
      title: 'Booth I: Blunt-Tip Balloon Bust',
      actionLabel: '🎯 Click Target Board to Throw 3 Darts',
      bypassEngine: 'heart',
      bypassLabel: 'HEART Master Key (Engine I Full Bypass)',
      barkIdle:
        '“Step right up! One imaginary buck—three brass darts! Pop a single balloon and skip straight to the Heart Master Key!”',
      barkRigged: [
        'BOING! All three darts bounced square off the slack, under-inflated rubber! Filed tips strike again—try another buck or pick one of the 3 doors!',
        'THUD! Dead-center throw, zero pop! Those thick carnival balloons just dimpled and laughed at the point!',
        'CLANG! Two bounced off the limp latex and the third hit a hidden knot! Classic midway gaff!',
      ],
      barkWin:
        '💥 SNAP-BOOM! A 1-in-10,000 factory seam split tore all three balloons wide open! HEART MASTER KEY BYPASS UNLOCKED!',
      doors: [
        { type: 'booth', target: 2, style: 'rift', name: 'Left Passage: Red Star Shooting Gallery' },
        { type: 'booth', target: 4, style: 'shaft', name: 'Center Passage: 5-Disc Red Spot Table' },
        { type: 'crossA', style: 'rift', name: 'Right Passage: Cross-Realm Drift Tunnel' },
      ],
    },
    2: {
      id: 2,
      title: 'Booth II: Shoot Out the Red Star',
      actionLabel: '🔫 Hold & Click Star to Fire BB Burst',
      bypassEngine: 'heart',
      bypassLabel: 'HEART Master Key (Engine I Full Bypass)',
      barkIdle:
        '“One imaginary dollar loads the air-tommy! Shoot away 100% of the red paper star—not a speck of crimson left—to win!”',
      barkRigged: [
        'BRRRRT! 99.4% of the star is gone—wait! The carny pulls out a magnifying glass: ONE 0.5mm red paper fiber is still hanging on!',
        'PFFT-PFFT! Low air compressor pressure curved the last three BBs wide, leaving a tiny red point dangling!',
        'RATTLE! You chewed a halo right around the center, leaving a stubborn red island hanging by a soggy paper thread!',
      ],
      barkWin:
        '🌟 CLEAN PUNCH! Every single microscopic fiber of the red star tore clean off the card! 1-in-10,000 HEART MASTER KEY UNLOCKED!',
      doors: [
        { type: 'booth', target: 3, style: 'shaft', name: 'Left Passage: Soda-Bottle Ring Toss' },
        { type: 'booth', target: 5, style: 'rift', name: 'Center Passage: Lead Milk-Bottle Stack' },
        { type: 'sanctum', style: 'shaft', name: 'Right Passage: Visit the Sanctum Fortune Seer' },
      ],
    },
    3: {
      id: 3,
      title: 'Booth III: Glass Bottle-Neck Ring Toss',
      actionLabel: '⭕ Click Crate to Toss 3 Hard Rings',
      bypassEngine: 'hands',
      bypassLabel: 'HANDS Master Key (Engine II Full Bypass)',
      barkIdle:
        '“A buck gets you three rings! Settle just ONE ring flat around a glass soda neck to claim the Hands Master Key!”',
      barkRigged: [
        'CLINK-CLATTER! The hard plastic ring kissed the bottle lip—only 1mm wider than the cap—and ricocheted three feet in the air!',
        'TING-TING-POP! It spun four times right around the glass neck and kicked off at the last millisecond!',
        'BOUNCE! High-rebound carnival plastic hit glass at 2 degrees off vertical and vaulted straight into the sawdust!',
      ],
      barkWin:
        '🔔 DEAD DROP! Zero spin, zero bounce—the ring dropped 90.00° plumb onto the center bottle! 1-in-10,000 HANDS MASTER KEY UNLOCKED!',
      doors: [
        { type: 'booth', target: 4, style: 'rift', name: 'Left Passage: 5-Disc Red Spot Table' },
        { type: 'booth', target: 6, style: 'shaft', name: 'Center Passage: Angled Bushel Tub Toss' },
        { type: 'crossB', style: 'shaft', name: 'Right Passage: Cross-Realm Service Shaft' },
      ],
    },
    4: {
      id: 4,
      title: 'Booth IV: Cover the Red Spot (5-Disc Blackout)',
      actionLabel: '🔴 Click Red Circle to Drop All 5 Zinc Discs',
      bypassEngine: 'hands',
      bypassLabel: 'HANDS Master Key (Engine II Full Bypass)',
      barkIdle:
        '“Looks easy, folks! Drop five metal discs from your hand—cover 100% of the red spot with no sliding allowed!”',
      barkRigged: [
        'SLIIIDE! Discs 1 through 4 looked dead-on, then Disc #5 skated 0.8mm across the waxed table—exposing a razor-thin crescent of red!',
        'SO CLOSE! Two discs touched rims and nudged apart, leaving a pinhole speck of red shining right in the middle!',
        'AHA! The carny squats down at eye level—a hair-thin sliver of crimson peeks out at 4 o’clock!',
      ],
      barkWin:
        '🛡️ PERFECT PENTAGON ECLIPSE! Not a photon of red paint shows beneath the five discs! 1-in-10,000 HANDS MASTER KEY UNLOCKED!',
      doors: [
        { type: 'booth', target: 5, style: 'shaft', name: 'Left Passage: Lead Milk-Bottle Stack' },
        { type: 'booth', target: 1, style: 'rift', name: 'Center Passage: Blunt-Tip Balloon Bust' },
        { type: 'sanctum', style: 'rift', name: 'Right Passage: Visit the Sanctum Fortune Seer' },
      ],
    },
    5: {
      id: 5,
      title: 'Booth V: Heavy Milk-Bottle Pyramid',
      actionLabel: '⚾ Click Pyramid to Hurl the Yarn Baseball',
      bypassEngine: 'brain',
      bypassLabel: 'BRAIN Master Key (Engine III Full Bypass)',
      barkIdle:
        '“One dollar, one heater! Knock all three iron milk bottles completely off the pedestal to claim the Brain Master Key!”',
      barkRigged: [
        'CLANG! The top bottle flew, but the bottom two lead-weighted jugs rocked to 43 degrees and slammed right back flat on the block!',
        'THWACK! Featherlight cork-yarn ball hit dead-center seam—two bottles spun in place on the tiny table without falling!',
        'CLUNK! Top two crashed into the canvas, while one heavy lead-bottom bottle teetered on the edge and stayed up!',
      ],
      barkWin:
        '🎳 CLEAN SWEEP! Hit the exact 1-in-10,000 harmonic sweet spot and cleared the whole iron block! BRAIN MASTER KEY UNLOCKED!',
      doors: [
        { type: 'booth', target: 6, style: 'rift', name: 'Left Passage: Angled Bushel Tub Toss' },
        { type: 'booth', target: 2, style: 'shaft', name: 'Center Passage: Red Star Shooting Gallery' },
        { type: 'crossA', style: 'rift', name: 'Right Passage: Cross-Realm Drift Tunnel' },
      ],
    },
    6: {
      id: 6,
      title: 'Booth VI: Spring-Back Bushel Tub Toss',
      actionLabel: '🏀 Click Bushel Rim to Arc the Softball',
      bypassEngine: 'brain',
      bypassLabel: 'BRAIN Master Key (Engine III Full Bypass)',
      barkIdle:
        '“Toss the ball into the tilted wooden bushel so it STAYS inside! Looks wide as a barn door—step up for a buck!”',
      barkRigged: [
        'THUMP-SPROING! Went straight inside the tub, hit the drum-tight 45° oak bottom, and rocketed right back out into your hands!',
        'BONK-BOUNCE! Kissed the lower rim, rattled twice inside the bucket, and hopped over the lip onto the floor!',
        'ker-BOING! Dead-center drop—and that springboard wooden base kicked it four feet clear of the tub!',
      ],
      barkWin:
        '🧺 DEADENED SPIN MIRACLE! Caught the top-stave friction seam and rolled dead still inside the tub! 1-in-10,000 BRAIN MASTER KEY UNLOCKED!',
      doors: [
        { type: 'booth', target: 1, style: 'shaft', name: 'Left Passage: Blunt-Tip Balloon Bust' },
        { type: 'booth', target: 3, style: 'rift', name: 'Center Passage: Soda-Bottle Ring Toss' },
        { type: 'crossB', style: 'shaft', name: 'Right Passage: Cross-Realm Service Shaft' },
      ],
    },
  };

  // Zero-file Web Audio effects
  let audioCtx: AudioContext | null = null;
  function playMidwayFX(kind: 'buck' | 'rigged' | 'jackpot'): void {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') void audioCtx.resume();
      const t = audioCtx.currentTime;
      const tone = (
        f1: number,
        f2: number,
        dur: number,
        wave: OscillatorType,
        vol: number,
        delay = 0
      ) => {
        if (!audioCtx) return;
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = wave;
        o.frequency.setValueAtTime(f1, t + delay);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + delay + dur);
        g.gain.setValueAtTime(vol, t + delay);
        g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(t + delay);
        o.stop(t + delay + dur + 0.02);
      };
      if (kind === 'buck') {
        tone(880, 1320, 0.14, 'triangle', 0.12);
        tone(1320, 1760, 0.18, 'triangle', 0.1, 0.07);
      } else if (kind === 'rigged') {
        tone(360, 140, 0.22, 'sawtooth', 0.09);
        tone(210, 110, 0.28, 'triangle', 0.09, 0.16);
      } else if (kind === 'jackpot') {
        [523, 659, 784, 1046, 1318, 1568].forEach((f, i) =>
          tone(f, f * 1.02, 0.26, 'triangle', 0.13, i * 0.09)
        );
      }
    } catch {
      // Ignore autoplay restrictions
    }
  }

  // Inject CSS
  const style = document.createElement('style');
  style.id = 'up-midway-styles';
  style.textContent = `
    .up-midway-modal {
      position: fixed; inset: 0; z-index: 10060;
      background: radial-gradient(circle at 50% 25%, #29131e 0%, #080a10 80%);
      display: none; align-items: center; justify-content: center; padding: 14px; overflow-y: auto;
      font-family: system-ui, -apple-system, sans-serif; color: #f8fafc;
    }
    .up-midway-modal.open { display: flex; }
    .up-midway-shell {
      width: 100%; max-width: 980px; max-height: calc(100dvh - 28px); overflow-y: auto;
      background: #0c0f18;
      border: 2px solid #3b2d4a; border-radius: 18px; padding: 18px;
      box-shadow: 0 24px 70px rgba(0,0,0,0.92), inset 0 0 45px rgba(0,0,0,0.85);
    }
    .up-midway-header {
      display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;
      border-bottom: 1px solid #242b3d; padding-bottom: 10px; margin-bottom: 14px;
    }
    .up-midway-crumb { font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.1em; color: #fbbf24; }
    .up-midway-h2 { margin: 2px 0 0; font-family: Georgia, serif; font-size: 1.25rem; color: #fef3c7; }
    .up-midway-exitbtn {
      background: #171c2b; color: #e2e8f0; border: 1px solid #384158; border-radius: 8px;
      padding: 7px 12px; font-size: 0.8rem; cursor: pointer;
    }
    .up-midway-exitbtn:hover { border-color: #fbbf24; color: #fbbf24; }

    /* Striped Carnival Awning + Interactive Canvas Stage */
    .up-awning {
      height: 18px; border-radius: 10px 10px 0 0;
      background: repeating-linear-gradient(90deg, #be123c 0 28px, #fffbeb 28px 56px);
      border: 2px solid #9f1239; border-bottom: none;
    }
    .up-booth-stage {
      background: radial-gradient(circle at 50% 45%, #1e1b2e 0%, #090b12 90%);
      border: 2px solid #473659; border-radius: 0 0 12px 12px; padding: 14px; text-align: center;
    }
    .up-booth-canvas {
      width: 100%; max-width: 560px; height: 220px; background: #07090f;
      border: 2px solid #334155; border-radius: 10px; cursor: crosshair; display: block; margin: 0 auto;
    }
    .up-carny-bark {
      margin: 10px auto; max-width: 680px; background: #14101c; border: 1px solid #4c3763;
      border-radius: 8px; padding: 9px 14px; font-size: 0.86rem; color: #fde68a; min-height: 40px;
      display: flex; align-items: center; justify-content: center; line-height: 1.4;
    }
    .up-midway-controls {
      display: flex; gap: 10px; justify-content: center; align-items: center; flex-wrap: wrap; margin-top: 8px;
    }
    .up-buck-btn {
      background: linear-gradient(180deg, #34d399, #059669); color: #022c22;
      border: 2px solid #a7f3d0; border-radius: 999px; padding: 9px 18px;
      font-weight: 800; font-size: 0.85rem; cursor: pointer; box-shadow: 0 4px 14px rgba(16,185,129,0.35);
    }
    .up-buck-btn:disabled { opacity: 0.5; cursor: default; background: #334155; border-color: #475569; color: #cbd5e1; box-shadow: none; }
    .up-odds-pill {
      font-size: 0.74rem; color: #94a3b8; background: #111624; border: 1px solid #28324a;
      padding: 6px 12px; border-radius: 999px;
    }

    /* 3 Outbound Maze Doors Section */
    .up-doors-heading {
      margin: 16px 0 8px; font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.14em;
      color: #cbd5e1; text-align: center;
    }
    .up-three-doors {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;
    }
    @media (max-width: 720px) { .up-three-doors { grid-template-columns: 1fr; } }
    .up-maze-door {
      background: linear-gradient(180deg, #151928, #090b11); border: 2px solid #2d364d;
      clip-path: polygon(12px 0%, calc(100% - 12px) 0%, 100% 12px, 100% 100%, 0% 100%, 0% 12px);
      padding: 12px 10px; color: #e2e8f0; cursor: pointer; text-align: center;
      display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none;
      transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.16s ease;
    }
    .up-maze-door.rift:hover { transform: translateY(-3px); border-color: #8b5cf6; box-shadow: 0 6px 18px rgba(139,92,246,0.28); }
    .up-maze-door.shaft:hover { transform: translateY(-3px); border-color: #84cc16; box-shadow: 0 6px 18px rgba(132,204,22,0.25); }
    .up-maze-door-tag { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.1em; color: #94a3b8; }
    .up-maze-door-name { font-size: 0.82rem; font-weight: 700; color: #f8fafc; }
  `;
  document.head.appendChild(style);

  // Build Modal
  const modal = document.createElement('div');
  modal.className = 'up-midway-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'The 6-Room Rigged Carnival Midway');
  modal.innerHTML = `
    <div class="up-midway-shell">
      <div class="up-midway-header">
        <div>
          <div class="up-midway-crumb" id="upMidwayCrumb">Entered via: Decoy Passage • Booth 1 of 6</div>
          <h2 class="up-midway-h2" id="upMidwayTitle"></h2>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a class="up-midway-exitbtn" id="upToSanctumLink" href="https://unbrokenpress.com/#sanctum" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;">Visit the Sanctum Fortune Seer →</a>
          <button type="button" class="up-midway-exitbtn" id="upMidwayClose">← Leave Midway</button>
        </div>
      </div>

      <div class="up-awning"></div>
      <div class="up-booth-stage">
        <canvas class="up-booth-canvas" id="upBoothCanvas" width="560" height="220"></canvas>
        <div class="up-carny-bark" id="upCarnyBark"></div>
        <div class="up-midway-controls">
          <button type="button" class="up-buck-btn" id="upPayBuckBtn">💵 Drop $1 Imaginary Buck to Play</button>
          <span class="up-odds-pill" id="upBoothMeta"></span>
        </div>
      </div>

      <div class="up-doors-heading">Choose 1 of 3 Outbound Maze Doors Anytime (Even After a Rigged Miss)</div>
      <div class="up-three-doors" id="upThreeDoors"></div>
    </div>
  `;
  document.body.appendChild(modal);

  const canvas = modal.querySelector('#upBoothCanvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const crumbEl = modal.querySelector('#upMidwayCrumb') as HTMLElement;
  const titleEl = modal.querySelector('#upMidwayTitle') as HTMLElement;
  const barkEl = modal.querySelector('#upCarnyBark') as HTMLElement;
  const payBtn = modal.querySelector('#upPayBuckBtn') as HTMLButtonElement;
  const metaEl = modal.querySelector('#upBoothMeta') as HTMLElement;
  const doorsEl = modal.querySelector('#upThreeDoors') as HTMLElement;

  let currentBoothId = 1;
  let enteredFromLabel = 'Secret Decoy Door';
  let paidDollar = false;
  let animating = false;
  const attemptsByBooth: Record<number, number> = {};

  function drawBoothScene(state: 'idle' | 'rigged' | 'win', clickPt?: { x: number; y: number }): void {
    if (!ctx) return;
    ctx.clearRect(0, 0, 560, 220);
    ctx.fillStyle = '#0b0f19';
    ctx.fillRect(0, 0, 560, 220);

    const b = currentBoothId;
    const cx = clickPt ? clickPt.x : 280;
    const cy = clickPt ? clickPt.y : 110;

    if (b === 1) {
      // 3 Balloons on wooden board
      [150, 280, 410].forEach((bx, idx) => {
        ctx.fillStyle = state === 'win' ? '#fbbf24' : ['#e11d48', '#fb7185', '#f43f5e'][idx];
        if (state === 'win') {
          ctx.font = 'bold 26px sans-serif';
          ctx.fillText('💥 POP!', bx - 38, 115);
        } else {
          const squish = state === 'rigged' && Math.abs(cx - bx) < 75 ? 8 : 0;
          ctx.beginPath();
          ctx.ellipse(bx, 105, 32 + squish, 42 - squish, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      if (state === 'rigged') {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.strokeText('↩ DART BOUNCED OFF!', cx - 60, Math.max(30, cy - 25));
      }
    } else if (b === 2) {
      // Paper card + Red Star
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(215, 35, 130, 150);
      if (state === 'idle') {
        ctx.fillStyle = '#dc2626';
        ctx.font = '92px serif';
        ctx.fillText('★', 242, 138);
      } else if (state === 'rigged') {
        ctx.fillStyle = '#0b0f19';
        ctx.beginPath();
        ctx.arc(280, 108, 38, 0, Math.PI * 2);
        ctx.fill();
        // Rigged 1mm red sliver hanging on!
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(316, 104, 5, 11);
        ctx.fillStyle = '#fde047';
        ctx.font = '12px sans-serif';
        ctx.fillText('← 1mm Red Thread Still Attached!', 328, 114);
      } else if (state === 'win') {
        ctx.fillStyle = '#0b0f19';
        ctx.beginPath();
        ctx.arc(280, 108, 48, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b === 3) {
      // Glass Soda Bottles + Ring Toss
      [160, 280, 400].forEach((bx) => {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx - 16, 115, 32, 75);
        ctx.fillRect(bx - 7, 72, 14, 45);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx - 9, 66, 18, 7);
      });
      ctx.strokeStyle = state === 'win' ? '#fde047' : '#f59e0b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (state === 'win') ctx.ellipse(280, 88, 16, 6, 0, 0, Math.PI * 2);
      else if (state === 'rigged') ctx.ellipse(cx + 34, 42, 16, 9, 0.55, 0, Math.PI * 2);
      else ctx.ellipse(280, 198, 18, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (b === 4) {
      // Big Red Spot + 5 Metal Discs
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(280, 110, 52, 0, Math.PI * 2);
      ctx.fill();
      if (state !== 'idle') {
        const offsets: Array<[number, number]> =
          state === 'win'
            ? [
                [0, -28],
                [27, -9],
                [17, 23],
                [-17, 23],
                [-27, -9],
                [0, 0],
              ]
            : [
                [0, -28],
                [27, -9],
                [17, 23],
                [-17, 23],
                [-33, -4],
              ]; // Rigged gap!
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        offsets.slice(0, 5).forEach(([dx, dy]) => {
          ctx.beginPath();
          ctx.arc(280 + dx, 110 + dy, 31, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
    } else if (b === 5) {
      // Milk Bottle Pyramid on Pedestal
      ctx.fillStyle = '#78350f';
      ctx.fillRect(225, 165, 110, 40);
      const drawJug = (x: number, y: number, rot = 0) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-14, -42, 28, 42);
        ctx.fillRect(-8, -56, 16, 15);
        ctx.restore();
      };
      if (state === 'idle') {
        drawJug(258, 165);
        drawJug(302, 165);
        drawJug(280, 108);
      } else if (state === 'rigged') {
        drawJug(256, 165, -0.12);
        drawJug(306, 165, 0.18); // Lead bases stayed on pedestal!
        drawJug(445, 195, 1.45);
      }
    } else if (b === 6) {
      // 45-Degree Angled Wooden Bushel Tub
      ctx.save();
      ctx.translate(310, 125);
      ctx.rotate(-0.55);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      ctx.strokeRect(-45, -38, 90, 76);
      ctx.restore();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      if (state === 'idle') ctx.arc(140, 165, 15, 0, Math.PI * 2);
      else if (state === 'rigged') {
        ctx.arc(165, 58, 15, 0, Math.PI * 2); // Sprung right back out!
        ctx.fillStyle = '#fde047';
        ctx.font = '13px sans-serif';
        ctx.fillText('↶ BOUNCED RIGHT BACK OUT!', 110, 34);
        ctx.fillStyle = '#f8fafc';
      } else if (state === 'win') ctx.arc(312, 132, 15, 0, Math.PI * 2);
      ctx.fill();
    }

    if (paidDollar && !animating) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.92)';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(BOOTHS[b].actionLabel, 145, 22);
    }
  }

  function renderBooth(id: number, fromName?: string): void {
    const safeId = BOOTHS[id] ? id : 1;
    currentBoothId = safeId;
    if (fromName) enteredFromLabel = fromName;
    paidDollar = false;
    animating = false;

    const booth = BOOTHS[safeId];
    const bypasses = loadBypasses();
    const isUnlocked = Boolean(bypasses[booth.bypassEngine]);
    const tries = attemptsByBooth[safeId] || 0;

    crumbEl.textContent = `1 Entrance Behind You: ${enteredFromLabel} • Midway Room ${safeId} of 6`;
    titleEl.textContent = booth.title;
    barkEl.textContent = isUnlocked
      ? `🏆 MIRACLE RECORDED! ${booth.bypassLabel} is already unlocked! Play for fun or take any of the 3 doors.`
      : booth.barkIdle;
    payBtn.disabled = false;
    payBtn.textContent =
      tries > 0 ? '💵 Drop Another $1 Imaginary Buck (Try Again)' : '💵 Drop $1 Imaginary Buck to Play';
    metaEl.textContent = `Miracle Reward: ${booth.bypassLabel} • True Physics Odds: 1 in 10,000 • Tries Here: ${tries}`;

    // Render 3 Outbound Maze Doors
    const [crossA, crossB] = getCrossSiteLinks();
    doorsEl.innerHTML = '';
    booth.doors.forEach((d, idx) => {
      const slotNames = ['Door I', 'Door II', 'Door III'];
      if (d.type === 'crossA' || d.type === 'crossB' || d.type === 'sanctum') {
        const dest =
          d.type === 'sanctum'
            ? {
                url: (() => {
                  const carry = new URLSearchParams();
                  const bypasses = Object.keys(loadBypasses());
                  if (bypasses.length) carry.set('up_bypass', bypasses.join(','));
                  const existingShards = new URLSearchParams(window.location.search).get('up_shards');
                  if (existingShards) carry.set('up_shards', existingShards);
                  const q = carry.toString();
                  return `https://unbrokenpress.com/${q ? '?' + q : ''}#sanctum`;
                })(),
                label: 'Visit the Sanctum Fortune Seer',
              }
            : d.type === 'crossA'
              ? crossA
              : crossB;
        const a = document.createElement('a');
        a.className = `up-maze-door ${d.style}`;
        a.href = dest.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.innerHTML = `<span class="up-maze-door-tag">${slotNames[idx]} • Cross-Domain</span><span class="up-maze-door-name">${dest.label} →</span>`;
        doorsEl.appendChild(a);
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `up-maze-door ${d.style}`;
        btn.innerHTML = `<span class="up-maze-door-tag">${slotNames[idx]} • Maze Tunnel</span><span class="up-maze-door-name">${d.name} →</span>`;
        btn.addEventListener('click', () => {
          renderBooth(d.target || 1, booth.title);
        });
        doorsEl.appendChild(btn);
      }
    });

    const sanctumTopLink = modal.querySelector('#upToSanctumLink') as HTMLAnchorElement | null;
    if (sanctumTopLink) {
      const carry = new URLSearchParams();
      const bypasses = Object.keys(loadBypasses());
      if (bypasses.length) carry.set('up_bypass', bypasses.join(','));
      const existingShards = new URLSearchParams(window.location.search).get('up_shards');
      if (existingShards) carry.set('up_shards', existingShards);
      const q = carry.toString();
      sanctumTopLink.href = `https://unbrokenpress.com/${q ? '?' + q : ''}#sanctum`;
    }

    drawBoothScene('idle');
  }

  payBtn.addEventListener('click', () => {
    if (paidDollar || animating) return;
    paidDollar = true;
    playMidwayFX('buck');
    payBtn.disabled = true;
    payBtn.textContent = '🎯 Buck Paid — Click Inside the Game Window!';
    barkEl.textContent = BOOTHS[currentBoothId].actionLabel + ' — give it your best shot!';
    drawBoothScene('idle');
  });

  canvas.addEventListener('click', (e) => {
    if (!paidDollar || animating) {
      if (!paidDollar) {
        barkEl.textContent = 'Tap “Drop $1 Imaginary Buck” right below the booth first!';
      }
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const clickPt = {
      x: ((e.clientX - rect.left) / rect.width) * 560,
      y: ((e.clientY - rect.top) / rect.height) * 220,
    };

    animating = true;
    paidDollar = false;
    attemptsByBooth[currentBoothId] = (attemptsByBooth[currentBoothId] || 0) + 1;

    const booth = BOOTHS[currentBoothId];
    const wonMiracle = rollOneInTenThousand();

    window.setTimeout(() => {
      animating = false;
      if (wonMiracle) {
        playMidwayFX('jackpot');
        grantMasterKeyBypass(booth.bypassEngine);
        barkEl.textContent = booth.barkWin;
        drawBoothScene('win', clickPt);
      } else {
        playMidwayFX('rigged');
        const quips = booth.barkRigged;
        barkEl.textContent = quips[Math.floor(Math.random() * quips.length)];
        drawBoothScene('rigged', clickPt);
      }
      payBtn.disabled = false;
      payBtn.textContent = '💵 Drop Another $1 Imaginary Buck (Try Again)';
      metaEl.textContent = `Miracle Reward: ${booth.bypassLabel} • True Physics Odds: 1 in 10,000 • Tries Here: ${attemptsByBooth[currentBoothId]}`;
    }, 320);
  });

  function openMidway(startBooth = 1, from = 'Secret Decoy Door'): void {
    modal.classList.add('open');
    renderBooth(Number(startBooth) || 1, from);
  }

  modal.querySelector('#upMidwayClose')?.addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) {
      e.preventDefault();
      e.stopPropagation();
      modal.classList.remove('open');
    }
  });

  // Bind Route B Service Shaft Decoy Doors directly into the 6-Room Carnival Midway
  function bindMidwayShaftDoors(): void {
    const shaftDoors = document.querySelectorAll<HTMLElement>(
      '.sanctum-decoy-shaft, [data-midway-door]'
    );
    shaftDoors.forEach((el) => {
      if (el.dataset.midwayBound || el.closest('.barnyard-overlay')) return;
      el.dataset.midwayBound = '1';
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const boothAttr = Number(el.getAttribute('data-midway-door')) || 1;
        openMidway(boothAttr, 'Service Shaft Decoy Door');
      });
    });
  }
  bindMidwayShaftDoors();
  new MutationObserver(bindMidwayShaftDoors).observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Auto-open if arriving via cross-domain ?midway=1..6
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('midway')) {
    openMidway(Number(qs.get('midway')) || 1, 'Cross-Realm Midway Tunnel');
  }

  window.openCarnivalMidway = openMidway;
})();
