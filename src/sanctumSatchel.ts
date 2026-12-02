/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */
import { DoorId, loadUnlockedDoors, saveUnlockedDoors } from './data/doors';
import {
  loadGymQuestProgress,
  mintBrainShardToken,
  mintHandShardToken,
  mintHeartShardToken,
  saveGymQuestProgress,
} from './data/gymQuest';

type SatchelEngineId = 'heart' | 'hands' | 'brain';

interface EngineState {
  bypass: boolean;
  shard: boolean;
}

declare global {
  interface Window {
    __UNBROKEN_SANCTUM_SATCHEL__?: boolean;
  }
}

(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__UNBROKEN_SANCTUM_SATCHEL__) return;
  window.__UNBROKEN_SANCTUM_SATCHEL__ = true;

  const BYPASS_KEY = 'unbroken_midway_master_bypasses_v1';
  const SHARDS_KEY = 'unbroken_sanctum_shards_v1';
  const ENGINES: readonly SatchelEngineId[] = ['heart', 'hands', 'brain'];

  function mapEngineToDoorId(eng: SatchelEngineId): DoorId {
    return eng === 'hands' ? 'hand' : eng;
  }

  function readJSON<T extends Record<string, unknown>>(key: string): T {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '{}');
      return (parsed && typeof parsed === 'object' ? parsed : {}) as T;
    } catch {
      return {} as T;
    }
  }

  function writeJSON(key: string, val: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage errors in restricted school-iframe environments
    }
  }

  // Detect standard shards + Brain Blaster Room C105 shards/doors + 1-in-10,000 Midway Master Key Bypasses
  function getEngineStates(): Record<SatchelEngineId, EngineState> {
    const bypassMap = readJSON<Record<string, unknown>>(BYPASS_KEY);
    const shardMap = readJSON<Record<string, unknown>>(SHARDS_KEY);
    const unlockedDoors = loadUnlockedDoors();
    const gymQuest = loadGymQuestProgress();

    const states = {} as Record<SatchelEngineId, EngineState>;

    ENGINES.forEach((eng) => {
      const doorId = mapEngineToDoorId(eng);
      const hasBypass = Boolean(
        bypassMap[eng] ||
          (eng === 'hands' && bypassMap['hand']) ||
          localStorage.getItem(`unbroken_master_key_${eng}`) === 'true' ||
          (eng === 'hands' && localStorage.getItem('unbroken_master_key_hand') === 'true')
      );

      const questShardToken =
        doorId === 'heart'
          ? gymQuest.heartShard
          : doorId === 'hand'
            ? gymQuest.handShard
            : gymQuest.brainShard;

      let hasShard = Boolean(
        shardMap[eng] ||
          unlockedDoors[doorId] ||
          gymQuest.clearedChambers[doorId] ||
          questShardToken
      );

      // Scan existing site localStorage keys for earned Engine shards
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const rawKey = localStorage.key(i);
          const k = (rawKey || '').toLowerCase();
          const matchesEngine = k.includes(eng) || (eng === 'hands' && k.includes('hand'));
          if (
            rawKey &&
            (k.includes('shard') || k.includes('engine') || k.includes('sanctum')) &&
            matchesEngine
          ) {
            const v = localStorage.getItem(rawKey);
            if (v && v !== 'false' && v !== '0' && v !== 'null' && v !== '{}') {
              hasShard = true;
            }
          }
        }
      } catch {
        // Ignore storage enumeration errors
      }

      states[eng] = {
        bypass: hasBypass,
        shard: hasShard || hasBypass,
      };
    });

    return states;
  }

  // Encode current progress into URL query string for cross-domain jumps
  function buildCarryQuery(): string {
    const states = getEngineStates();
    const shards = ENGINES.filter((e) => states[e].shard);
    const bypasses = ENGINES.filter((e) => states[e].bypass);
    const params = new URLSearchParams();
    if (shards.length) {
      params.set(
        'up_shards',
        btoa(JSON.stringify({ s: shards, t: Date.now() }))
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/, '')
      );
    }
    if (bypasses.length) {
      params.set('up_bypass', bypasses.join(','));
    }
    return params.toString();
  }

  // Sync an inbound Master Key Bypass directly into Brain Blaster's doors & Room C105 quest storage
  function syncBypassToBrainBlasterVault(eng: SatchelEngineId): void {
    const doorId = mapEngineToDoorId(eng);
    try {
      const doors = loadUnlockedDoors();
      if (!doors[doorId]) {
        saveUnlockedDoors({ ...doors, [doorId]: true });
      }

      const quest = loadGymQuestProgress();
      const nextDunked = { ...quest.dunked, [doorId]: true };
      const nextCleared = { ...quest.clearedChambers, [doorId]: true };
      const allDunked = nextDunked.heart && nextDunked.hand && nextDunked.brain;
      saveGymQuestProgress({
        ...quest,
        dunked: nextDunked,
        hallwayUnlocked: quest.hallwayUnlocked || allDunked,
        clearedChambers: nextCleared,
      });

      window.dispatchEvent(
        new CustomEvent('unbroken:masterBypassUnlocked', {
          detail: { engine: eng, doorId, source: 'satchel-inbound' },
        })
      );

      const mintMissingShard = async () => {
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
          new CustomEvent('unbroken:masterBypassUnlocked', {
            detail: { engine: eng, doorId, source: 'satchel-inbound' },
          })
        );
      };
      void mintMissingShard();
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  let lastToastAt = 0;

  function showSyncToast(hasCrown: boolean): void {
    const now = Date.now();
    if (now - lastToastAt < 1200) return;
    lastToastAt = now;

    document.querySelectorAll('.up-sync-toast').forEach((el) => el.remove());

    const toast = document.createElement('div');
    toast.className = 'up-sync-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = hasCrown
      ? '👑 Golden Master Key Bypass Synced Across the Arch!'
      : '🗝️ Sanctum Satchel Synced — Shards Carried Across the Arch!';
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-8px)';
      setTimeout(() => toast.remove(), 350);
    }, 3400);
  }

  // Import inbound ?up_shards= and ?up_bypass= on page load
  function importInboundCarry(): void {
    const searchParams = new URLSearchParams(window.location.search);
    const hashQueryIdx = window.location.hash.indexOf('?');
    const hashParams =
      hashQueryIdx !== -1
        ? new URLSearchParams(window.location.hash.slice(hashQueryIdx + 1))
        : new URLSearchParams();

    const rawShards = searchParams.get('up_shards') || hashParams.get('up_shards');
    const rawBypass = searchParams.get('up_bypass') || hashParams.get('up_bypass');
    let importedAny = false;
    let importedCrown = false;

    if (rawShards) {
      try {
        const b64 = rawShards.replace(/-/g, '+').replace(/_/g, '/');
        const parsed = JSON.parse(atob(b64)) as { s?: unknown };
        if (parsed && Array.isArray(parsed.s)) {
          const current = readJSON<Record<string, boolean>>(SHARDS_KEY);
          parsed.s.forEach((rawEng) => {
            if (typeof rawEng !== 'string') return;
            const clean = rawEng.trim().toLowerCase() === 'hand' ? 'hands' : rawEng.trim().toLowerCase();
            if (clean === 'heart' || clean === 'hands' || clean === 'brain') {
              current[clean] = true;
              importedAny = true;
            }
          });
          writeJSON(SHARDS_KEY, current);
        }
      } catch {
        // Ignore malformed carry payloads
      }
    }

    if (rawBypass) {
      const currentBp = readJSON<Record<string, { unlockedAt: number; odds: string }>>(BYPASS_KEY);
      rawBypass.split(',').forEach((eng) => {
        const normalized = eng.trim().toLowerCase();
        const clean: SatchelEngineId | null =
          normalized === 'heart' || normalized === 'hands' || normalized === 'brain'
            ? normalized
            : normalized === 'hand'
              ? 'hands'
              : null;
        if (clean) {
          currentBp[clean] = { unlockedAt: Date.now(), odds: '1-in-10,000 Midway Miracle' };
          try {
            localStorage.setItem(`unbroken_master_key_${clean}`, 'true');
            if (clean === 'hands') {
              localStorage.setItem('unbroken_master_key_hand', 'true');
            }
            ['brainsblaster', 'evocrush', 'livingarch'].forEach((d) =>
              localStorage.setItem(`shard_${d}_${clean}`, 'true')
            );
          } catch {
            // Ignore storage errors
          }
          syncBypassToBrainBlasterVault(clean);
          importedAny = true;
          importedCrown = true;
        }
      });
      writeJSON(BYPASS_KEY, currentBp);
    }

    if (importedAny) {
      // Clean URL without reloading page
      searchParams.delete('up_shards');
      searchParams.delete('up_bypass');
      const cleanSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
      const cleanHash =
        hashQueryIdx !== -1 ? window.location.hash.slice(0, hashQueryIdx) : window.location.hash;
      try {
        window.history.replaceState(
          {},
          document.title,
          `${window.location.pathname}${cleanSearch}${cleanHash}`
        );
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
      setTimeout(() => showSyncToast(importedCrown), 350);
    }
  }

  // Inject CSS for Satchel, Golden Crown Badges, Toast & World Bridge
  const style = document.createElement('style');
  style.textContent = `
    @keyframes crownFloat {
      0%, 100% { transform: translate(-50%, 0) scale(1); filter: drop-shadow(0 0 5px #f59e0b); }
      50% { transform: translate(-50%, -2.5px) scale(1.08); filter: drop-shadow(0 0 9px #fde047); }
    }
    @keyframes crownRingShimmer {
      0%, 100% { box-shadow: 0 0 10px rgba(251,191,36,0.55), inset 0 0 8px rgba(253,224,71,0.35); }
      50% { box-shadow: 0 0 18px rgba(253,224,71,0.9), inset 0 0 12px rgba(251,191,36,0.6); }
    }
    .up-satchel-wrap {
      position: fixed; bottom: 16px; right: 16px; z-index: 9995;
      font-family: system-ui, -apple-system, sans-serif;
      display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
    }
    .up-satchel-pill {
      display: flex; align-items: center; gap: 10px;
      background: linear-gradient(180deg, #131724 0%, #090b12 100%);
      border: 1.5px solid #2e364f; border-radius: 999px;
      padding: 7px 12px 7px 10px;
      box-shadow: 0 10px 28px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,255,255,0.07);
      color: #f8fafc;
    }
    .up-satchel-toggle {
      background: none; border: none; color: #94a3b8; font-size: 0.72rem;
      font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      cursor: pointer; padding: 2px 4px;
    }
    .up-satchel-toggle:hover { color: #fde68a; }
    .up-satchel-sockets { display: flex; align-items: center; gap: 9px; padding-top: 4px; }
    .up-socket {
      position: relative; width: 32px; height: 32px; border-radius: 50%;
      background: #0f131f; border: 1.5px solid #283147;
      display: flex; align-items: center; justify-content: center;
      color: #475569; transition: all 0.22s ease;
    }
    .up-socket svg.up-mini-icon { width: 18px; height: 18px; }
    /* Standard Shard States */
    .up-socket.earned-heart { color: #fb7185; border-color: #e11d48; background: #3b0714; box-shadow: 0 0 10px rgba(225,29,72,0.5); }
    .up-socket.earned-hands { color: #fbbf24; border-color: #d97706; background: #361503; box-shadow: 0 0 10px rgba(217,119,6,0.5); }
    .up-socket.earned-brain { color: #22d3ee; border-color: #0284c7; background: #07263d; box-shadow: 0 0 10px rgba(34,211,238,0.5); }

    /* Master Key Bypass Golden Crown State */
    .up-socket.crowned {
      border: 2px solid #fde047 !important;
      animation: crownRingShimmer 2.4s ease-in-out infinite;
    }
    .up-crown-badge {
      position: absolute; top: -11px; left: 50%; transform: translateX(-50%);
      width: 18px; height: 14px; pointer-events: none;
      animation: crownFloat 2.2s ease-in-out infinite;
    }

    .up-satchel-cta {
      text-decoration: none; background: linear-gradient(180deg, #f59e0b, #b45309);
      color: #1c0a00; border: 1px solid #fde68a; border-radius: 999px;
      padding: 6px 12px; font-size: 0.75rem; font-weight: 800; letter-spacing: 0.03em;
      cursor: pointer; white-space: nowrap; transition: transform 0.14s ease, filter 0.14s ease;
    }
    .up-satchel-cta:hover { transform: translateY(-1px); filter: brightness(1.08); }

    .up-satchel-drawer {
      display: none; background: #0d111c; border: 1.5px solid #333d59;
      border-radius: 14px; padding: 12px; width: 255px;
      box-shadow: 0 16px 38px rgba(0,0,0,0.9);
    }
    .up-satchel-drawer.open { display: block; }
    .up-drawer-link {
      display: flex; justify-content: space-between; align-items: center;
      text-decoration: none; color: #e2e8f0; background: #151b2b;
      border: 1px solid #26304a; border-radius: 8px; padding: 7px 10px;
      font-size: 0.78rem; font-weight: 600; margin-top: 6px;
      transition: border-color 0.15s ease, color 0.15s ease;
    }
    .up-drawer-link:hover { border-color: #fbbf24; color: #fde68a; }

    .up-satchel-wrap.collapsed .up-satchel-sockets,
    .up-satchel-wrap.collapsed .up-satchel-cta,
    .up-satchel-wrap.collapsed .up-satchel-drawer { display: none; }

    .up-sync-toast {
      position: fixed; top: 18px; right: 18px; z-index: 10090;
      background: linear-gradient(90deg, #1e1607, #0f131f);
      border: 1.5px solid #fbbf24; color: #fef3c7; border-radius: 10px;
      padding: 10px 16px; font-family: system-ui, sans-serif; font-size: 0.82rem;
      font-weight: 700; box-shadow: 0 12px 30px rgba(0,0,0,0.85);
      transition: opacity 0.3s ease, transform 0.3s ease;
    }
  `;
  document.head.appendChild(style);

  const CROWN_SVG = `
    <svg class="up-crown-badge" viewBox="0 0 24 18" fill="none" aria-hidden="true">
      <path d="M2 15L4.5 5L9.5 10L12 2L14.5 10L19.5 5L22 15H2Z" fill="#FDE047" stroke="#92400E" stroke-width="1.5" stroke-linejoin="round"/>
      <rect x="2" y="15" width="20" height="2.4" rx="1" fill="#F59E0B"/>
      <circle cx="12" cy="2" r="1.5" fill="#FFFBEB"/>
    </svg>`;

  const MINI_ICONS: Record<SatchelEngineId, string> = {
    heart: `<svg class="up-mini-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7-4.6-9.3-9C.9 8.5 3.2 4.5 7.2 4.5c2.2 0 3.8 1.2 4.8 2.7 1-1.5 2.6-2.7 4.8-2.7 4 0 6.3 4 4.5 7.5-2.3 4.4-9.3 9-9.3 9z"/></svg>`,
    hands: `<svg class="up-mini-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V12m0-4a1.5 1.5 0 0 1 3 0v6.5a6.5 6.5 0 0 1-13 0V11a1.5 1.5 0 0 1 3 0v2z"/></svg>`,
    brain: `<svg class="up-mini-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9.5 4A3.5 3.5 0 0 0 6 7.5c-1.7.6-2.5 2.4-2 4.1.4 1.4 1.4 2.3 2.5 2.7A3.5 3.5 0 0 0 10 18h1V4H9.5zm5 0A3.5 3.5 0 0 1 18 7.5c1.7.6 2.5 2.4 2 4.1-.4 1.4-1.4 2.3-2.5 2.7A3.5 3.5 0 0 1 14 18h-1V4h1.5z"/></svg>`,
  };

  // Build Floating Satchel DOM
  const isHub = (window.location.hostname || '').toLowerCase().includes('unbrokenpress');
  const wrap = document.createElement('div');
  wrap.className = 'up-satchel-wrap';
  wrap.innerHTML = `
    <div class="up-satchel-drawer" id="upQuestDrawer">
      <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.1em;color:#fbbf24;font-weight:800;">
        3-World Sanctum Quest Map
      </div>
      <div style="font-size:0.72rem;color:#94a3b8;margin-top:2px;">Shards &amp; Golden Crowns travel with you:</div>
      <a class="up-drawer-link" data-dest="https://brainsblaster.com/" href="https://brainsblaster.com/"><span>🚀 Brain Blaster</span><span>→</span></a>
      <a class="up-drawer-link" data-dest="https://evocrush.com/" href="https://evocrush.com/"><span>🧬 Evo Crush</span><span>→</span></a>
      <a class="up-drawer-link" data-dest="https://living-arch.com/" href="https://living-arch.com/"><span>⚔️ The Living Arch</span><span>→</span></a>
    </div>
    <div class="up-satchel-pill">
      <button type="button" class="up-satchel-toggle" id="upSatchelCollapseBtn" title="Minimize or Expand Satchel">Satchel</button>
      <div class="up-satchel-sockets" id="upSatchelSockets"></div>
      ${
        isHub
          ? `<button type="button" class="up-satchel-cta" id="upQuestMapBtn">Quest Map ▾</button>`
          : `<a class="up-satchel-cta" id="upEnterSanctumLink" href="https://unbrokenpress.com/#sanctum">Enter Sanctum →</a>`
      }
    </div>
  `;
  document.body.appendChild(wrap);

  const socketsEl = wrap.querySelector('#upSatchelSockets') as HTMLElement;
  const drawerEl = wrap.querySelector('#upQuestDrawer') as HTMLElement;

  function renderSatchel(): void {
    const states = getEngineStates();
    const carry = buildCarryQuery();
    const labels: Record<SatchelEngineId, string> = {
      heart: 'Engine I: Heart',
      hands: 'Engine II: Hands',
      brain: 'Engine III: Brain',
    };

    socketsEl.innerHTML = ENGINES.map((eng) => {
      const st = states[eng];
      const classes = ['up-socket'];
      if (st.shard) classes.push(`earned-${eng}`);
      if (st.bypass) classes.push('crowned');
      const statusText = st.bypass
        ? `${labels[eng]} — 👑 1-in-10,000 MASTER KEY BYPASS UNLOCKED!`
        : st.shard
          ? `${labels[eng]} — Shard Forged`
          : `${labels[eng]} — Locked`;
      return `
        <div class="${classes.join(' ')}" title="${statusText}" aria-label="${statusText}">
          ${st.bypass ? CROWN_SVG : ''}
          ${MINI_ICONS[eng]}
        </div>`;
    }).join('');

    const sanctumLink = wrap.querySelector('#upEnterSanctumLink') as HTMLAnchorElement | null;
    if (sanctumLink) {
      sanctumLink.href = `https://unbrokenpress.com/${carry ? '?' + carry : ''}#sanctum`;
    }

    wrap.querySelectorAll<HTMLAnchorElement>('.up-drawer-link').forEach((a) => {
      const base = a.getAttribute('data-dest') || 'https://unbrokenpress.com/';
      a.href = `${base}${carry ? '?' + carry : ''}`;
    });
  }

  const collapseBtn = wrap.querySelector('#upSatchelCollapseBtn');
  if (collapseBtn) {
    collapseBtn.addEventListener('click', () => {
      wrap.classList.toggle('collapsed');
    });
  }

  const mapBtn = wrap.querySelector('#upQuestMapBtn');
  if (mapBtn) {
    mapBtn.addEventListener('click', () => drawerEl.classList.toggle('open'));
  }

  importInboundCarry();
  renderSatchel();

  // Instant reactivity when Midway Master Bypass or Barrier Shards unlock
  window.addEventListener('unbroken:masterBypassUnlocked', (ev: Event) => {
    renderSatchel();
    const customEv = ev as CustomEvent<{ source?: string }>;
    if (customEv.detail?.source !== 'satchel-inbound') {
      showSyncToast(true);
    }
  });
  window.addEventListener('storage', renderSatchel);
  window.setInterval(renderSatchel, 2000);
})();
