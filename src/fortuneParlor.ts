/* Copyright (c) 2026 Unbroken Press LLC. All Rights Reserved. */

declare global {
  interface Window {
    __UNBROKEN_FORTUNE_PARLOR__?: boolean;
    openBrassSeerWaystation?: () => void;
    openCarnivalMidway?: (startBooth?: number, from?: string) => void;
  }
}

type FortuneTier = 'jackpot' | 'warm' | 'omen';
type FortuneTuple = readonly [FortuneTier, string];

interface FortuneCategory {
  label: string;
  fortunes: readonly FortuneTuple[];
}

interface FortuneSlip {
  cat: string;
  tier: FortuneTier;
  text: string;
  nums: string;
}

type SavedFortunesMap = Record<string, FortuneSlip>;

(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__UNBROKEN_FORTUNE_PARLOR__) return;
  window.__UNBROKEN_FORTUNE_PARLOR__ = true;

  const STORAGE_KEY = 'unbroken_brass_seer_slips_v1';
  const INJECTED_DOOR_ID = 'unbroken-waystation-footer-door';

  // 10 Categories x 20 Unique Fortunes = 200 Total
  // Exact per-category ratio: 4 Jackpot/Very Optimistic (20%), 14 Warm/Medium-Positive (70%), 2 Negative Omen (10%)
  const FORTUNE_DB: Record<string, FortuneCategory> = {
    romance: {
      label: 'Romance',
      fortunes: [
        // 4 Excessively Optimistic (20%)
        ['jackpot', 'A once-in-a-lifetime devotion is already walking toward your door; clear room at the table.'],
        ['jackpot', 'The person who makes quiet evenings feel like a festival is closer than you think.'],
        ['jackpot', 'Old doubts burn off like morning fog—expect a sweeping, unmistakable gesture of true love.'],
        ['jackpot', 'Two stubborn hearts lock into effortless rhythm; your happiest chapter together starts suddenly.'],
        // 14 Medium-to-Positive (70%)
        ['warm', 'An unhurried conversation over coffee sparks more warmth than a dozen grand speeches.'],
        ['warm', 'Someone remembers a small detail you mentioned weeks ago; take that as your sign.'],
        ['warm', 'Laughter over a minor kitchen disaster brings two people closer this week.'],
        ['warm', 'Patience rewards the steady heart; let silence do half the talking tonight.'],
        ['warm', 'A kind word offered without keeping score restores sweetness to an old bond.'],
        ['warm', 'Charm opens the door, but showing up on time keeps it unlocked.'],
        ['warm', 'An unexpected compliment carries genuine affection beneath its humor.'],
        ['warm', 'Shared plans for a simple weekend trip rekindle easy companionship.'],
        ['warm', 'Look up from your routine on Thursday; friendly eyes are hoping you notice.'],
        ['warm', 'Forgiving a small quirk makes room for a much deeper loyalty.'],
        ['warm', 'Honest affection beats polished perfection every day of the week.'],
        ['warm', 'A handwritten note or quick check-in lands at the exact right moment.'],
        ['warm', 'Warmth returns where pride steps aside first.'],
        ['warm', 'Your steadiness is more magnetic right now than you realize.'],
        // 2 Negative (10%)
        ['omen', 'Sweet promises spoken in a hurry will sour before the weekend—watch actions, not flattery.'],
        ['omen', 'An old misunderstanding resurfaces because neither side wanted to speak plainly; brace for frost.'],
      ],
    },
    family: {
      label: 'Family',
      fortunes: [
        ['jackpot', 'A long-hoped-for gathering fills your roof with the loudest, happiest laughter it has heard in years.'],
        ['jackpot', 'Generational grit pays off—good news from someone you love lifts the whole household at once.'],
        ['jackpot', 'An old family tension melts completely, replaced by fierce, unshakable loyalty.'],
        ['jackpot', 'Your home becomes the safe harbor everyone brags about for decades to come.'],
        ['warm', 'A shared meal cooked without fuss mends what long texts could not.'],
        ['warm', 'A younger relative is quietly copying your best habit; keep setting the pace.'],
        ['warm', 'An old story told around the table lands with fresh meaning this month.'],
        ['warm', 'Listening five minutes longer than usual saves five weeks of friction.'],
        ['warm', 'Practical help offered with a smile means twice as much as unsolicited advice.'],
        ['warm', 'A phone call to an elder brings surprising relief on both ends of the line.'],
        ['warm', 'Small traditions kept faithfully hold the rafters together.'],
        ['warm', 'Good humor defuses a stubborn debate before dessert hits the table.'],
        ['warm', 'A relative asks for your opinion because they trust your backbone.'],
        ['warm', 'Fixing one small thing around the house lifts everyone’s mood.'],
        ['warm', 'Patience with a noisy afternoon turns into a memory you will miss later.'],
        ['warm', 'Someone in your circle finally outgrows an old habit—give them credit.'],
        ['warm', 'Home feels lighter the moment you stop refereeing every small disagreement.'],
        ['warm', 'A surprise photo or keepsake reminds everyone what you have survived together.'],
        ['omen', 'Uninvited opinions at the next gathering will test your temper; bite your tongue or pay double.'],
        ['omen', 'Someone at home is hiding a mess behind closed doors that will soon land in your lap.'],
      ],
    },
    career: {
      label: 'Career',
      fortunes: [
        ['jackpot', 'Your quiet competence catches the exact right eye—a major leap in respect and reward is imminent.'],
        ['jackpot', 'A project others wrote off as impossible becomes the crowning triumph associated with your name.'],
        ['jackpot', 'Doors you used to knock on swing wide open; soon you will choose your terms.'],
        ['jackpot', 'Years of unglamorous mastery suddenly compound into runaway momentum.'],
        ['warm', 'Solving one bottleneck nobody else wanted to touch earns lasting allies.'],
        ['warm', 'Clear boundaries at quitting time sharpen your best work tomorrow morning.'],
        ['warm', 'A practical shortcut you invent saves hours of needless drudgery.'],
        ['warm', 'Someone higher up notices who stayed calm when the schedule went sideways.'],
        ['warm', 'Documenting your wins quietly today pays off at negotiation time.'],
        ['warm', 'A colleague’s offhand tip points straight to an easier workflow.'],
        ['warm', 'Steady craftsmanship outlasts every loud trend in the building.'],
        ['warm', 'Saying no to busywork clears space for the task that actually matters.'],
        ['warm', 'Your knack for explaining hard things plainly turns confusion into progress.'],
        ['warm', 'Finishing an overdue chore before noon unlocks a productive week.'],
        ['warm', 'Respect earned on the shop floor outranks praise in a meeting.'],
        ['warm', 'A fresh apprentice or teammate thrives under your straightforward guidance.'],
        ['warm', 'Momentum builds the minute you ship good work instead of chasing flawless work.'],
        ['warm', 'Next week rewards preparation over improvisation.'],
        ['omen', 'Someone eager for credit is eyeing your hard work—put your name on the ledger in ink.'],
        ['omen', 'A rushed deadline set by poor planning elsewhere is headed straight for your desk.'],
      ],
    },
    fortune: {
      label: 'Fortune',
      fortunes: [
        ['jackpot', 'An unexpected windfall clears an old burden and leaves golden breathing room to spare.'],
        ['jackpot', 'Seeds planted in lean seasons are ready to harvest at tenfold their weight.'],
        ['jackpot', 'A shrewd, well-timed move turns modest resources into lasting security.'],
        ['jackpot', 'Prosperity knocks twice this season—both your ledger and your peace of mind surge upward.'],
        ['warm', 'Skipping one flashy impulse purchase funds something ten times more satisfying.'],
        ['warm', 'A forgotten credit, refund, or bargain appears right when bills stack up.'],
        ['warm', 'Fixing what you already own beats financing something shiny and fragile.'],
        ['warm', 'Small automatic savings quietly build an ironclad cushion.'],
        ['warm', 'Reading the fine print for two extra minutes saves a costly headache.'],
        ['warm', 'Value hides in plain, durable tools rather than loud labels.'],
        ['warm', 'A fair trade leaves both pockets happier before the month ends.'],
        ['warm', 'Reviewing one recurring expense frees up easy cash with zero sacrifice.'],
        ['warm', 'Patience at the negotiating table trims the price in your favor.'],
        ['warm', 'Steady side effort begins covering real-world treats nicely.'],
        ['warm', 'Generosity within your means returns through an unexpected door.'],
        ['warm', 'Sleeping on a big purchase for twenty-four hours proves wise.'],
        ['warm', 'Your practical instincts protect your wallet while others chase hype.'],
        ['warm', 'Order in your accounts brings calm to your mornings.'],
        ['omen', 'A surprise repair bill is lurking in the machinery—keep reserve coin untouched this week.'],
        ['omen', 'An easy-money pitch dressed in urgency is bait; keep your purse strings knotted tight.'],
      ],
    },
    health: {
      label: 'Health',
      fortunes: [
        ['jackpot', 'A surge of clean, unstoppable vitality makes you feel ten years lighter on your feet.'],
        ['jackpot', 'Deep, restorative rest resets your body and mind—your stamina is entering peak form.'],
        ['jackpot', 'A nagging drain on your energy vanishes, leaving crisp focus from dawn till dusk.'],
        ['jackpot', 'Strength, posture, and clear spirits align; you are built to outlast the long haul.'],
        ['warm', 'Going to sleep thirty minutes earlier solves half of tomorrow’s stress.'],
        ['warm', 'A brisk walk in fresh air untangles what sitting at a screen knotted up.'],
        ['warm', 'Drinking plain water before your second cup works quiet wonders.'],
        ['warm', 'Stretching tight shoulders tonight spares you a cranky morning.'],
        ['warm', 'Simple homemade food fuels steadier energy than anything from a wrapper.'],
        ['warm', 'Stepping into morning sunlight sets your internal clock straight.'],
        ['warm', 'Pacing yourself on Tuesday leaves plenty in the tank for Friday.'],
        ['warm', 'Unclenching your jaw right now drops an inch of tension off your neck.'],
        ['warm', 'Consistency with small habits beats heroic bursts once a month.'],
        ['warm', 'Laughter with good company acts faster than any tonic on the shelf.'],
        ['warm', 'Protecting one quiet hour this weekend recharges your batteries fully.'],
        ['warm', 'Listening to mild fatigue early prevents a forced slowdown later.'],
        ['warm', 'Deep, slow breaths turn nervous static into steady power.'],
        ['warm', 'Your body rewards every small kindness you show it this week.'],
        ['omen', 'Burning the candle at both ends is catching up—rest voluntarily now or your calendar will force it.'],
        ['omen', 'Ignoring a minor ache out of stubbornness will turn a molehill into a limp by week’s end.'],
      ],
    },
    friendship: {
      label: 'Friendship',
      fortunes: [
        ['jackpot', 'You gain a ride-or-die ally whose loyalty stands firm through fire, flood, and triumph alike.'],
        ['jackpot', 'A reunion with a trusted comrade sparks the best stories and laughter of your year.'],
        ['jackpot', 'Your circle tightens into pure gold—every person at your table genuinely cheers your wins.'],
        ['jackpot', 'An unexpected act of fierce solidarity proves you never walk the hard road alone.'],
        ['warm', 'A two-sentence message to an old pal picks up right where you left off.'],
        ['warm', 'Sharing a joke with zero agenda brightens someone’s rough week.'],
        ['warm', 'Good friends need neither fancy venues nor long notice—just pull up chairs.'],
        ['warm', 'Keeping a confidence entrusted to you deepens lasting respect.'],
        ['warm', 'A new acquaintance reveals a refreshingly dry sense of humor.'],
        ['warm', 'Showing up with a cold drink and a hand to lend beats grand speeches.'],
        ['warm', 'An honest friend tells you what you needed to hear gently—thank them.'],
        ['warm', 'Trading stories over a game or deck of cards restores easy camaraderie.'],
        ['warm', 'Letting a small slight roll off your back preserves a decade of goodwill.'],
        ['warm', 'Someone remembers your favorite order without asking.'],
        ['warm', 'Real allies applaud just as loudly when you aren’t in the room.'],
        ['warm', 'An invitation you almost declined turns into the highlight of the week.'],
        ['warm', 'Dependability is the rarest currency—and your friends know you carry it.'],
        ['warm', 'Laughter shared in the trenches forges iron bonds.'],
        ['omen', 'A fair-weather acquaintance talks too freely behind backs; keep private plans off their tongue.'],
        ['omen', 'Someone who only calls when they need a heavy lift is dialing your number soon.'],
      ],
    },
    adventure: {
      label: 'Adventure',
      fortunes: [
        ['jackpot', 'Pack your bags—an unforgettable journey to breathtaking horizons is about to unfold seamlessly.'],
        ['jackpot', 'Every green light hits in rhythm; a bold expedition delivers wonder beyond the map’s edge.'],
        ['jackpot', 'You stumble upon a hidden gem of a place you will return to for the rest of your life.'],
        ['jackpot', 'The open road or open sea greets you like royalty—fair skies and legendary memories await.'],
        ['warm', 'Taking the scenic detour adds twenty minutes and a story worth keeping.'],
        ['warm', 'Checking tire pressure and gear early makes departure morning effortless.'],
        ['warm', 'A local spot three blocks off the main strip serves the best meal of the trip.'],
        ['warm', 'Traveling light leaves room for unexpected treasures on the way back.'],
        ['warm', 'Sunrise in an unfamiliar place resets your sense of scale.'],
        ['warm', 'A friendly stranger offers a tip no guidebook ever printed.'],
        ['warm', 'Even a short day-trip breaks the spell of stale routine.'],
        ['warm', 'Packing one extra layer proves brilliant after sundown.'],
        ['warm', 'Stepping through an unmarked doorway rewards your curiosity.'],
        ['warm', 'A minor schedule hiccup points you toward a better view.'],
        ['warm', 'Maps get you close, instinct finds the magic.'],
        ['warm', 'Fresh horizons sharpen your appetite for life back home.'],
        ['warm', 'Leave one afternoon unscheduled; it becomes your favorite part.'],
        ['warm', 'Good boots and good humor conquer any crooked trail.'],
        ['omen', 'Double-check reservations and departure gates—a careless assumption threatens a long delay.'],
        ['omen', 'Shortcuts down unlit roads cost twice the miles; stick to marked stone tonight.'],
      ],
    },
    wisdom: {
      label: 'Wisdom',
      fortunes: [
        ['jackpot', 'Sudden, crystal-clear insight cuts straight through a puzzle that baffled everyone else.'],
        ['jackpot', 'Your hard-won experience turns a looming crisis into a masterclass in calm leadership.'],
        ['jackpot', 'Truth clicks into place like tumblers in a vault—your next decision will be dead-center right.'],
        ['jackpot', 'People seek your counsel because you see three moves further down the board than the crowd.'],
        ['warm', 'Asking one plain question exposes what ten complicated charts hid.'],
        ['warm', 'Changing your mind when new facts arrive is strength, not weakness.'],
        ['warm', 'Sleeping on a heated reply saves your dignity every single time.'],
        ['warm', 'The loudest voice in the room rarely holds the keys.'],
        ['warm', 'Experience is recognizing the same trap wearing a newer coat.'],
        ['warm', 'Writing the problem on paper shrinks it to half its size.'],
        ['warm', 'Knowing what to ignore is nine-tenths of clarity.'],
        ['warm', 'A beginner’s honest question reveals a flaw experts overlooked.'],
        ['warm', 'Measure twice in calm weather so you only cut once in a storm.'],
        ['warm', 'Humility learns fast; pride pays full tuition twice.'],
        ['warm', 'Watch how someone treats people they don’t need—that is the whole truth.'],
        ['warm', 'Simplicity outlasts cleverness when pressure mounts.'],
        ['warm', 'Pausing three seconds before answering gives your words double weight.'],
        ['warm', 'Yesterday’s mistake just became tomorrow’s armor.'],
        ['omen', 'Stubbornly defending a sunk cost will dig the pit deeper—put down the shovel now.'],
        ['omen', 'Confusing noise with urgency this week will pull you into someone else’s folly.'],
      ],
    },
    craft: {
      label: 'Craft',
      fortunes: [
        ['jackpot', 'Sparks fly from the anvil—what you build next will captivate audiences far beyond your walls.'],
        ['jackpot', 'Creative lightning strikes twice; ideas pour out coherent, vivid, and unmistakably yours.'],
        ['jackpot', 'A work forged by your own hands earns fierce admiration and enduring life of its own.'],
        ['jackpot', 'Every piece clicks into place effortlessly—you are working at the height of your powers.'],
        ['warm', 'Rough drafts written boldly beat blank pages polished in your head.'],
        ['warm', 'One honest line carries more punch than three fancy paragraphs.'],
        ['warm', 'Stepping away for ten minutes lets your subconscious solve the snag.'],
        ['warm', 'Constraints sharpen invention; use what is already on the workbench.'],
        ['warm', 'A flaw repaired with gold becomes the strongest seam in the piece.'],
        ['warm', 'Finishing one small chapter today builds unstoppable rhythm by Friday.'],
        ['warm', 'Trust your ear when phrasing feels stiff—cut straight to the bone.'],
        ['warm', 'Organizing your tools tonight makes tomorrow’s work fly.'],
        ['warm', 'An old notebook scrap holds the exact hook you were hunting for.'],
        ['warm', 'Building something genuinely fun makes the craftsmanship shine brighter.'],
        ['warm', 'Show the work before pride talks you into endlessly tinkering.'],
        ['warm', 'Hands that keep practicing turn hard techniques into muscle memory.'],
        ['warm', 'Detail tucked into hidden corners delights the sharpest eyes.'],
        ['warm', 'Your unmistakable voice is your sharpest edge—never sand it flat.'],
        ['omen', 'Perfectionism is masquerading as standards right now and stalling your momentum cold.'],
        ['omen', 'Save backups twice today—careless haste threatens an afternoon’s honest labor.'],
      ],
    },
    destiny: {
      label: 'Destiny',
      fortunes: [
        ['jackpot', 'The stars, the gears, and sheer timing lock together—a rare golden break is yours to claim.'],
        ['jackpot', 'What looked like a closed gate was guarding a crown meant specifically for your reach.'],
        ['jackpot', 'Fortune favors your nerve right now; step forward and watch the path illuminate beneath you.'],
        ['jackpot', 'A remarkable twist of fate turns a humble Tuesday into a turning point you celebrate for years.'],
        ['warm', 'Being five minutes early puts you in the right room at the right second.'],
        ['warm', 'A coincidence this week is worth paying close attention to.'],
        ['warm', 'Luck loves a prepared satchel and a steady pulse.'],
        ['warm', 'An unexpected detour spares you trouble you never even saw coming.'],
        ['warm', 'When a small door clicks open easily, walk through and look around.'],
        ['warm', 'Good timing is half patience and half readiness to move.'],
        ['warm', 'A lost item turns up right beside something even better.'],
        ['warm', 'Keep a spare coin of kindness handy; fate trades in strange currencies.'],
        ['warm', 'The tide is shifting quietly in favor of those who stayed the course.'],
        ['warm', 'Say yes to the modest opportunity carrying unusual energy.'],
        ['warm', 'What didn’t work out last season saved you from the wrong cage.'],
        ['warm', 'Your next lucky break wears work boots, not glitter.'],
        ['warm', 'Trust the quiet hunch that tugs your sleeve twice.'],
        ['warm', 'Momentum tips toward you the moment you take the first concrete step.'],
        ['omen', 'Pressing your luck one turn too far invites a sudden reversal—bank your winnings early.'],
        ['omen', 'Crosswinds are rising at the crossroads; delay reckless gambles until the dust settles.'],
      ],
    },
  };

  function loadState(): SavedFortunesMap {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? (parsed as SavedFortunesMap) : {};
    } catch {
      return {};
    }
  }

  function saveState(data: SavedFortunesMap): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

  // Zero-file Web Audio mechanical sound effects
  let audioCtx: AudioContext | null = null;
  function playFX(type: 'coin' | 'click' | 'lever' | 'paper'): void {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') void audioCtx.resume();
      const now = audioCtx.currentTime;

      if (type === 'coin') {
        [980, 1480, 2120].forEach((freq, i) => {
          if (!audioCtx) return;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.055);
          gain.gain.setValueAtTime(0.14, now + i * 0.055);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + i * 0.055);
          osc.stop(now + i * 0.055 + 0.23);
        });
      } else if (type === 'click') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(320, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.07);
      } else if (type === 'lever') {
        [140, 185, 240, 310, 520, 680].forEach((freq, i) => {
          if (!audioCtx) return;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = i < 4 ? 'sawtooth' : 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.16);
          gain.gain.setValueAtTime(0.08, now + i * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.18);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + i * 0.16);
          osc.stop(now + i * 0.16 + 0.19);
        });
      } else if (type === 'paper') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      }
    } catch {
      // Ignore autoplay / Web Audio restrictions
    }
  }

  // Dynamic 2-Door Cross-Site Decoy Ring Routing
  function getConnectiveExits() {
    const host = (window.location.hostname || '').toLowerCase();
    const qs = new URLSearchParams(window.location.search);
    const upShards = qs.get('up_shards');
    const shardParam = upShards ? `&up_shards=${encodeURIComponent(upShards)}` : '';
    let bypassParam = '';
    try {
      const bpRaw = JSON.parse(localStorage.getItem('unbroken_midway_master_bypasses_v1') || '{}');
      const bpKeys = bpRaw && typeof bpRaw === 'object' ? Object.keys(bpRaw) : [];
      if (bpKeys.length) {
        bypassParam = `&up_bypass=${encodeURIComponent(bpKeys.join(','))}`;
      }
    } catch {
      // Ignore storage read issues
    }
    const extraParams = `${shardParam}${bypassParam}`;
    const ring = [
      { key: 'unbrokenpress', name: 'Unbroken Sanctum Outer Vault', url: `https://unbrokenpress.com/?room=waystation${extraParams}` },
      { key: 'brainsblaster', name: 'Station C105 Maintenance Deck', url: `https://brainsblaster.com/?room=waystation${extraParams}` },
      { key: 'evocrush', name: 'Biolab Sub-Basement Corridor', url: `https://evocrush.com/?room=waystation${extraParams}` },
      { key: 'living-arch', name: 'Under-Arch Boiler Catwalk', url: `https://living-arch.com/?room=waystation${extraParams}` },
    ];
    // On preview/localhost builds of brainsblaster.com, treat current site as brainsblaster so both exits bridge to OTHER domains
    const effectiveHost = ring.some((item) => host.includes(item.key)) ? host : 'brainsblaster.com';
    const others = ring.filter((item) => !effectiveHost.includes(item.key));
    return [others[0] || ring[0], others[1] || ring[2]] as const;
  }

  // Inject CSS
  const style = document.createElement('style');
  style.id = 'up-parlor-styles';
  style.textContent = `
    .up-parlor-backdrop {
      position: fixed; inset: 0; z-index: 10050;
      background: radial-gradient(circle at 50% 35%, #1d1427 0%, #090b10 78%);
      display: none; align-items: center; justify-content: center;
      padding: 16px; overflow-y: auto; font-family: Georgia, 'Times New Roman', serif;
      color: #f8fafc;
    }
    .up-parlor-backdrop.open { display: flex; }
    .up-parlor-stage {
      width: 100%; max-width: 1080px; max-height: calc(100dvh - 32px); overflow-y: auto;
      background: #0d1018;
      border: 2px solid #2e354b; border-radius: 18px;
      box-shadow: 0 24px 70px rgba(0,0,0,0.92), inset 0 0 60px rgba(0,0,0,0.8);
      padding: 20px; position: relative;
    }
    .up-parlor-topbar {
      display: flex; justify-content: space-between; align-items: center;
      border-bottom: 1px solid #23293a; padding-bottom: 12px; margin-bottom: 18px; gap: 10px; flex-wrap: wrap;
    }
    .up-parlor-title { font-size: 1.15rem; letter-spacing: 0.12em; text-transform: uppercase; color: #fbbf24; margin: 0; }
    .up-parlor-sub { font-size: 0.82rem; color: #94a3b8; font-family: system-ui, sans-serif; }
    .up-parlor-close {
      background: #171c29; color: #e2e8f0; border: 1px solid #384158; border-radius: 8px;
      padding: 8px 14px; cursor: pointer; font-family: system-ui, sans-serif; font-size: 0.85rem;
    }
    .up-parlor-close:hover { border-color: #fbbf24; color: #fbbf24; }
    .up-parlor-topbar-actions {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    .up-parlor-midway-btn {
      background: linear-gradient(180deg, #581c87 0%, #3b0764 100%);
      color: #fef08a; border: 1.5px solid #fbbf24; border-radius: 999px 999px 8px 8px;
      padding: 8px 15px; cursor: pointer; font-family: system-ui, sans-serif;
      font-size: 0.82rem; font-weight: 700; letter-spacing: 0.03em;
      box-shadow: 0 0 18px rgba(251, 191, 36, 0.35), inset 0 0 12px rgba(192, 132, 252, 0.25);
      transition: transform 0.14s ease, box-shadow 0.16s ease, filter 0.16s ease;
    }
    .up-parlor-midway-btn:hover,
    .up-parlor-midway-btn:focus-visible {
      transform: translateY(-2px);
      filter: brightness(1.08);
      box-shadow: 0 0 26px rgba(251, 191, 36, 0.6), inset 0 0 16px rgba(216, 180, 254, 0.4);
    }
    .up-parlor-grid {
      display: grid; grid-template-columns: 195px 1fr 195px; gap: 18px; align-items: stretch;
    }
    @media (max-width: 860px) {
      .up-parlor-grid { grid-template-columns: 1fr; }
    }
    .up-connect-col {
      display: flex; flex-direction: column; justify-content: center; gap: 10px;
      background: #090b11; border: 1px solid #1f2536; border-radius: 12px; padding: 14px; text-align: center;
    }
    .up-connect-door {
      text-decoration: none; display: flex; flex-direction: column; align-items: center; justify-content: center;
      min-height: 210px; padding: 16px 10px; background: linear-gradient(180deg, #141826, #090b10);
      border: 2px solid #2d3448;
      clip-path: polygon(12px 0%, calc(100% - 12px) 0%, 100% 12px, 100% 100%, 0% 100%, 0% 12px);
      transition: transform 0.16s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .up-connect-door.rift { color: #c4b5fd; }
    .up-connect-door.rift:hover { transform: translateY(-3px); border-color: #7c3aed; box-shadow: 0 0 22px rgba(124,58,237,0.35); }
    .up-connect-door.shaft { color: #bef264; }
    .up-connect-door.shaft:hover { transform: translateY(-3px); border-color: #65a30d; box-shadow: 0 0 22px rgba(101,163,13,0.32); }
    .up-connect-label { font-family: system-ui, sans-serif; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.1em; margin-top: 10px; color: #cbd5e1; }
    .up-connect-dest { font-size: 0.8rem; color: #94a3b8; margin-top: 4px; }

    /* Carnival Fortune Machine Cabinet */
    .up-cabinet-wrap {
      display: flex; gap: 14px; align-items: stretch; justify-content: center;
      background: linear-gradient(180deg, #3b170e 0%, #220c07 100%);
      border: 4px solid #b45309; border-radius: 18px 18px 10px 10px;
      box-shadow: inset 0 0 30px rgba(0,0,0,0.85), 0 12px 32px rgba(0,0,0,0.8);
      padding: 16px; position: relative;
    }
    .up-cabinet-main { flex: 1; max-width: 480px; display: flex; flex-direction: column; gap: 12px; }
    .up-marquee {
      background: linear-gradient(90deg, #78350f, #d97706, #78350f);
      border: 2px solid #fde68a; border-radius: 10px; padding: 6px 12px; text-align: center;
      color: #fffbeb; font-weight: bold; letter-spacing: 0.18em; font-size: 1rem;
      text-shadow: 0 2px 4px rgba(0,0,0,0.8);
    }
    .up-glass-booth {
      position: relative; height: 205px; border-radius: 12px;
      background: radial-gradient(circle at 50% 42%, #2c1018 0%, #090a10 85%);
      border: 3px solid #92400e; overflow: hidden;
      display: flex; align-items: center; justify-content: center;
      box-shadow: inset 0 0 35px rgba(0,0,0,0.95);
      transition: background 0.35s ease;
    }
    .up-glass-booth.powered {
      background: radial-gradient(circle at 50% 42%, #581c28 0%, #140d18 82%);
    }
    .up-seer-svg { width: 175px; height: 185px; transition: transform 0.35s ease; }
    .up-seer-svg.lean { transform: scale(1.07) translateY(4px); }
    .up-seer-eye { fill: #475569; transition: fill 0.12s ease, filter 0.12s ease; }
    .up-glass-booth.powered .up-seer-eye { fill: #f59e0b; }
    @keyframes seerEyeFlash {
      0%, 100% { fill: #fde047; filter: drop-shadow(0 0 10px #fef08a); }
      50% { fill: #34d399; filter: drop-shadow(0 0 14px #6ee7b7); }
    }
    .up-seer-svg.flashing .up-seer-eye { animation: seerEyeFlash 0.22s linear 6; }

    .up-status-banner {
      font-family: system-ui, sans-serif; font-size: 0.82rem; text-align: center;
      background: #120907; border: 1px solid #78350f; color: #fde68a;
      padding: 7px 10px; border-radius: 6px; min-height: 34px; display: flex; align-items: center; justify-content: center;
    }

    /* Coin Slot + 10 Category Pushbuttons */
    .up-controls-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
    .up-coin-btn {
      flex: 1; background: linear-gradient(180deg, #fbbf24, #b45309); color: #1c0a00;
      border: 2px solid #fef3c7; border-radius: 999px; padding: 8px 14px;
      font-family: system-ui, sans-serif; font-weight: 700; font-size: 0.82rem; cursor: pointer;
      box-shadow: 0 4px 12px rgba(245,158,11,0.35); transition: transform 0.12s ease;
    }
    .up-coin-btn:hover:not(:disabled) { transform: scale(1.03); }
    .up-coin-btn:disabled { opacity: 0.55; cursor: default; background: #475569; border-color: #64748b; color: #cbd5e1; box-shadow: none; }

    .up-cat-grid {
      display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px;
    }
    @media (max-width: 560px) { .up-cat-grid { grid-template-columns: repeat(2, 1fr); } }
    .up-cat-btn {
      background: linear-gradient(180deg, #fef3c7, #d6c39a); color: #291509;
      border: 2px solid #92400e; border-radius: 6px; padding: 7px 4px;
      font-family: system-ui, sans-serif; font-size: 0.73rem; font-weight: 700;
      cursor: pointer; position: relative; transition: all 0.12s ease;
    }
    .up-cat-btn.selected {
      background: linear-gradient(180deg, #fde047, #f59e0b);
      border-color: #ffffff; box-shadow: 0 0 12px rgba(251,191,36,0.75); transform: translateY(1px);
    }
    .up-cat-btn.spent {
      background: #1e293b; color: #64748b; border-color: #334155; cursor: not-allowed; text-decoration: line-through;
    }

    /* Right-Side Mechanical Pull Handle */
    .up-lever-rail {
      width: 68px; background: #160905; border: 2px solid #78350f; border-radius: 12px;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 12px 6px;
    }
    .up-lever-btn {
      width: 54px; height: 150px; background: transparent; border: none; cursor: pointer;
      position: relative; display: flex; flex-direction: column; align-items: center;
    }
    .up-lever-knob {
      width: 38px; height: 38px; border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #fb7185, #be123c 65%, #4c0519);
      border: 2px solid #fecdd3; box-shadow: 0 4px 10px rgba(0,0,0,0.8);
      transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); z-index: 2;
    }
    .up-lever-shaft {
      width: 8px; height: 90px; background: linear-gradient(90deg, #94a3b8, #f8fafc, #475569);
      border-radius: 4px; margin-top: -4px; transition: height 0.35s ease, margin-top 0.35s ease;
    }
    .up-lever-btn.pulled .up-lever-knob { transform: translateY(72px); }
    .up-lever-btn.pulled .up-lever-shaft { height: 28px; margin-top: 68px; }
    .up-lever-caption { font-family: system-ui, sans-serif; font-size: 0.66rem; text-transform: uppercase; color: #fcd34d; text-align: center; letter-spacing: 0.08em; }

    /* Ticket Dispense Chute & Pick-Up Slip */
    .up-chute {
      background: #090605; border: 3px inset #78350f; border-radius: 8px;
      min-height: 62px; display: flex; align-items: center; justify-content: center; padding: 8px; position: relative;
    }
    @keyframes slipDrop {
      0% { transform: translateY(-28px) rotate(-2deg); opacity: 0; }
      100% { transform: translateY(0) rotate(-1.5deg); opacity: 1; }
    }
    .up-dropped-slip {
      background: #fffbeb; color: #78350f; border: 2px dashed #b45309; border-radius: 4px;
      padding: 8px 16px; font-family: system-ui, sans-serif; font-weight: 700; font-size: 0.8rem;
      cursor: pointer; box-shadow: 0 6px 16px rgba(251,191,36,0.4);
      animation: slipDrop 0.35s ease forwards;
    }
    .up-dropped-slip:hover { background: #fef3c7; transform: scale(1.04); }

    /* Unfolded Fortune Card Display + Pocketed Drawer */
    .up-fortune-card {
      margin-top: 12px; background: #fffdf5; color: #1e1b18;
      border: 3px double #b91c1c; border-radius: 6px; padding: 14px 18px;
      box-shadow: 0 10px 28px rgba(0,0,0,0.75); display: none; text-align: center;
    }
    .up-fortune-card.visible { display: block; }
    .up-fortune-cat { font-family: system-ui, sans-serif; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.16em; color: #b91c1c; font-weight: 700; }
    .up-fortune-text { font-size: 1.08rem; line-height: 1.45; margin: 8px 0; font-style: italic; color: #111827; }
    .up-fortune-nums { font-family: monospace; font-size: 0.75rem; color: #6b7280; }
    .up-pocket-list {
      margin-top: 14px; border-top: 1px solid #23293a; padding-top: 10px;
      font-family: system-ui, sans-serif; font-size: 0.78rem; color: #94a3b8;
    }
    .up-pocket-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .up-pocket-chip {
      background: #161c2a; border: 1px solid #2f3952; color: #fde68a;
      border-radius: 999px; padding: 4px 10px; font-size: 0.72rem; cursor: pointer;
    }

    /* Subtle Auto-Injected Footer Decoy Door ("Unmarked Penny-Arcade Passage") */
    #${INJECTED_DOOR_ID}.sanctum-decoy-door {
      min-height: 0;
      padding: 4px 10px 5px;
      flex-direction: row;
      gap: 6px;
      border-width: 1.5px;
      pointer-events: auto;
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.3px;
      line-height: 1.2;
      white-space: nowrap;
      clip-path: polygon(7px 0%, calc(100% - 7px) 0%, 100% 7px, 100% 100%, 0% 100%, 0% 7px);
    }
    #${INJECTED_DOOR_ID}.sanctum-decoy-door::before,
    #${INJECTED_DOOR_ID}.sanctum-decoy-door::after {
      display: none;
    }
    #${INJECTED_DOOR_ID} .sanctum-decoy-icon {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }
  `;
  document.head.appendChild(style);

  // Build Modal DOM
  const [exitA, exitB] = getConnectiveExits();
  const backdrop = document.createElement('div');
  backdrop.className = 'up-parlor-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', "The Brass Seer's Waystation");

  backdrop.innerHTML = `
    <div class="up-parlor-stage">
      <div class="up-parlor-topbar">
        <div>
          <h2 class="up-parlor-title">The Brass Seer’s Waystation</h2>
          <div class="up-parlor-sub">Hidden Under-Arch Penny Arcade • Cross-Domain Decoy Junction (1 Fortune Issued Per Area)</div>
        </div>
        <div class="up-parlor-topbar-actions">
          <button type="button" class="up-parlor-midway-btn" id="upParlorToMidway">🎪 Enter the 6-Booth Rigged Midway →</button>
          <button type="button" class="up-parlor-close" id="upParlorClose">← Step Back to Current Realm</button>
        </div>
      </div>

      <div class="up-parlor-grid">
        <!-- Connective Spot 1: Amethyst Drift -->
        <div class="up-connect-col">
          <a class="up-connect-door rift" href="${exitA.url}" target="_blank" rel="noopener noreferrer">
            <svg width="50" height="50" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <polygon points="32,5 59,32 32,59 5,32" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="2"/>
              <path d="M32 46V33M32 33L22 24M32 33L42 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
              <polyline points="22,29 22,24 27,24" stroke="#DDD6FE" stroke-width="2"/>
              <polyline points="37,24 42,24 42,29" stroke="#DDD6FE" stroke-width="2"/>
            </svg>
            <div class="up-connect-label">Connective Spot I • Drift Passage</div>
            <div class="up-connect-dest">${exitA.name} →</div>
          </a>
        </div>

        <!-- Center Carnival Automaton -->
        <div>
          <div class="up-cabinet-wrap">
            <div class="up-cabinet-main">
              <div class="up-marquee">★ ZORVAK SPEAKS ★</div>
              <div class="up-glass-booth" id="upBooth">
                <svg class="up-seer-svg" id="upSeerSvg" viewBox="0 0 180 190" fill="none" aria-hidden="true">
                  <!-- Velvet Curtains -->
                  <path d="M0 0H42C34 55 24 95 10 190H0V0Z" fill="#7f1d1d" opacity="0.75"/>
                  <path d="M180 0H138C146 55 156 95 170 190H180V0Z" fill="#7f1d1d" opacity="0.75"/>
                  <!-- Shoulders & Brocade Robe -->
                  <path d="M36 185C42 142 62 126 90 126C118 126 138 142 144 185H36Z" fill="#4c1d95" stroke="#d97706" stroke-width="3"/>
                  <!-- Carved Head -->
                  <rect x="68" y="62" width="44" height="54" rx="18" fill="#d6a273" stroke="#78350f" stroke-width="2"/>
                  <!-- Crimson & Brass Turban -->
                  <path d="M56 68C54 36 74 22 90 22C106 22 126 36 124 68C112 60 68 60 56 68Z" fill="#be123c" stroke="#fbbf24" stroke-width="2.5"/>
                  <circle cx="90" cy="44" r="7" fill="#fde047" stroke="#78350f" stroke-width="2"/>
                  <!-- Brows, Flashing Eyes & Mustache -->
                  <path d="M74 79L85 82M106 79L95 82" stroke="#291509" stroke-width="2.6" stroke-linecap="round"/>
                  <circle class="up-seer-eye" cx="80" cy="87" r="4.3"/>
                  <circle class="up-seer-eye" cx="100" cy="87" r="4.3"/>
                  <path d="M75 104Q90 97 105 104Q97 110 90 106Q83 110 75 104Z" fill="#291509"/>
                  <!-- Glowing Crystal Orb -->
                  <circle cx="90" cy="158" r="20" fill="#0ea5e9" fill-opacity="0.28" stroke="#bae6fd" stroke-width="2"/>
                  <ellipse cx="90" cy="180" rx="22" ry="6" fill="#b45309"/>
                </svg>
              </div>

              <div class="up-status-banner" id="upStatusBanner">Step 1: Drop an imaginary coin into the brass slot.</div>

              <div class="up-controls-row">
                <button type="button" class="up-coin-btn" id="upCoinBtn">🪙 Insert Imaginary Coin</button>
              </div>

              <div class="up-cat-grid" id="upCatGrid"></div>

              <div class="up-chute" id="upChute">
                <span style="font-family:system-ui,sans-serif;font-size:0.74rem;color:#78716c;">Dispense Chute Empty</span>
              </div>
            </div>

            <div class="up-lever-rail">
              <div class="up-lever-caption">Pull<br>Handle</div>
              <button type="button" class="up-lever-btn" id="upLeverBtn" aria-label="Pull Fortune Machine Handle">
                <div class="up-lever-knob"></div>
                <div class="up-lever-shaft"></div>
              </button>
              <div class="up-lever-caption" id="upLeftCounter">10/10<br>Left</div>
            </div>
          </div>

          <div class="up-fortune-card" id="upFortuneCard">
            <div class="up-fortune-cat" id="upCardCat"></div>
            <div class="up-fortune-text" id="upCardText"></div>
            <div class="up-fortune-nums" id="upCardNums"></div>
          </div>

          <div class="up-pocket-list">
            <strong style="color:#cbd5e1;">Your Pocketed Fortune Slips:</strong>
            <div class="up-pocket-chips" id="upPocketChips"></div>
          </div>
        </div>

        <!-- Connective Spot 2: Iron Service Shaft -->
        <div class="up-connect-col">
          <a class="up-connect-door shaft" href="${exitB.url}" target="_blank" rel="noopener noreferrer">
            <svg width="50" height="50" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <polygon points="21,7 43,7 57,21 57,43 43,57 21,57 7,43 7,21" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="2"/>
              <path d="M24 18V46M32 16V48M40 18V46M19 26H45M19 38H45" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <rect x="28.5" y="28.5" width="7" height="7" rx="1" fill="#0B0D13" stroke="#ECFCCB" stroke-width="1.8"/>
            </svg>
            <div class="up-connect-label">Connective Spot II • Service Shaft</div>
            <div class="up-connect-dest">${exitB.name} →</div>
          </a>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  // Interactive Machine State
  let hasCoin = false;
  let selectedCat: string | null = null;
  let isDispensing = false;
  let pendingSlip: FortuneSlip | null = null;

  const boothEl = backdrop.querySelector('#upBooth') as HTMLElement;
  const seerSvg = backdrop.querySelector('#upSeerSvg') as SVGSVGElement;
  const statusEl = backdrop.querySelector('#upStatusBanner') as HTMLElement;
  const coinBtn = backdrop.querySelector('#upCoinBtn') as HTMLButtonElement;
  const catGrid = backdrop.querySelector('#upCatGrid') as HTMLElement;
  const leverBtn = backdrop.querySelector('#upLeverBtn') as HTMLButtonElement;
  const chuteEl = backdrop.querySelector('#upChute') as HTMLElement;
  const cardEl = backdrop.querySelector('#upFortuneCard') as HTMLElement;
  const cardCatEl = backdrop.querySelector('#upCardCat') as HTMLElement;
  const cardTextEl = backdrop.querySelector('#upCardText') as HTMLElement;
  const cardNumsEl = backdrop.querySelector('#upCardNums') as HTMLElement;
  const pocketChipsEl = backdrop.querySelector('#upPocketChips') as HTMLElement;
  const leftCounterEl = backdrop.querySelector('#upLeftCounter') as HTMLElement;

  function makeLuckyNumbers(): string {
    const nums = new Set<number>();
    while (nums.size < 5) nums.add(Math.floor(Math.random() * 69) + 1);
    return Array.from(nums)
      .sort((a, b) => a - b)
      .join(' · ');
  }

  function showCard(slip: FortuneSlip): void {
    const catMeta = FORTUNE_DB[slip.cat];
    cardCatEl.textContent = `${catMeta ? catMeta.label : slip.cat} Fortune`;
    cardTextEl.textContent = `“${slip.text}”`;
    cardNumsEl.textContent = `LUCKY NUMBERS: ${slip.nums}`;
    cardEl.classList.add('visible');
  }

  function renderButtonsAndPocket(): void {
    const saved = loadState();
    const keys = Object.keys(FORTUNE_DB);
    const remaining = keys.filter((k) => !saved[k]).length;
    leftCounterEl.innerHTML = `${remaining}/10<br>Left`;

    catGrid.innerHTML = '';
    keys.forEach((key) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSpent = Boolean(saved[key]);
      btn.className = 'up-cat-btn' + (isSpent ? ' spent' : '') + (selectedCat === key ? ' selected' : '');
      btn.textContent = FORTUNE_DB[key].label;
      btn.disabled = isSpent || isDispensing;
      btn.addEventListener('click', () => {
        if (pendingSlip) {
          statusEl.textContent = 'Pick up your dropped fortune slip in the chute first!';
          return;
        }
        playFX('click');
        selectedCat = key;
        renderButtonsAndPocket();
        statusEl.textContent = hasCoin
          ? `${FORTUNE_DB[key].label} locked in — pull the red handle!`
          : `${FORTUNE_DB[key].label} selected — insert an imaginary coin first, then pull the handle!`;
      });
      catGrid.appendChild(btn);
    });

    pocketChipsEl.innerHTML = '';
    const claimedKeys = keys.filter((k) => saved[k]);
    if (!claimedKeys.length) {
      pocketChipsEl.innerHTML = '<span>None drawn yet — choose wisely.</span>';
    } else {
      claimedKeys.forEach((k) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'up-pocket-chip';
        chip.textContent = `📜 ${FORTUNE_DB[k].label}`;
        chip.addEventListener('click', () => {
          playFX('paper');
          showCard(saved[k]);
        });
        pocketChipsEl.appendChild(chip);
      });
    }

    if (remaining === 0 && !pendingSlip) {
      coinBtn.disabled = true;
      statusEl.textContent =
        'All 10 areas have spoken! Click any Pocketed Slip below to re-read, or choose a doorway.';
    } else {
      coinBtn.disabled = hasCoin || isDispensing || Boolean(pendingSlip);
    }
  }

  coinBtn.addEventListener('click', () => {
    if (hasCoin || isDispensing || pendingSlip) return;
    hasCoin = true;
    playFX('coin');
    boothEl.classList.add('powered');
    statusEl.textContent = selectedCat
      ? `Coin accepted! Pull the handle for your ${FORTUNE_DB[selectedCat].label} fortune.`
      : 'Coin clinked home! Now press 1 of the 10 buttons and pull the handle.';
    renderButtonsAndPocket();
  });

  leverBtn.addEventListener('click', () => {
    if (isDispensing) return;
    if (pendingSlip) {
      statusEl.textContent = 'Pick up the fortune waiting in the dispense chute first!';
      return;
    }
    if (!hasCoin) {
      playFX('click');
      statusEl.textContent = 'Clunk! The handle is locked — insert an imaginary coin first.';
      return;
    }
    if (!selectedCat) {
      playFX('click');
      statusEl.textContent = 'Press 1 of the 10 category buttons before pulling the handle!';
      return;
    }
    const saved = loadState();
    if (saved[selectedCat]) {
      statusEl.textContent = 'That category has already issued its one fortune!';
      return;
    }

    const activeCat = selectedCat;
    isDispensing = true;
    leverBtn.classList.add('pulled');
    seerSvg.classList.add('lean', 'flashing');
    playFX('lever');
    statusEl.textContent = `Zorvak peers through the glass... his eyes flash upon your ${FORTUNE_DB[activeCat].label.toLowerCase()}...`;

    const pool = FORTUNE_DB[activeCat].fortunes;
    const [tier, text] = pool[Math.floor(Math.random() * pool.length)];
    const slip: FortuneSlip = { cat: activeCat, tier, text, nums: makeLuckyNumbers() };

    // Lock category immediately (1 fortune per area)
    saved[activeCat] = slip;
    saveState(saved);

    window.setTimeout(() => {
      leverBtn.classList.remove('pulled');
      seerSvg.classList.remove('lean', 'flashing');
      boothEl.classList.remove('powered');
      hasCoin = false;
      selectedCat = null;
      isDispensing = false;
      pendingSlip = slip;

      chuteEl.innerHTML = '';
      const ticketBtn = document.createElement('button');
      ticketBtn.type = 'button';
      ticketBtn.className = 'up-dropped-slip';
      ticketBtn.textContent = `🎟️ Pick Up Your ${FORTUNE_DB[slip.cat].label} Fortune`;
      ticketBtn.addEventListener('click', () => {
        playFX('paper');
        showCard(slip);
        pendingSlip = null;
        chuteEl.innerHTML =
          '<span style="font-family:system-ui,sans-serif;font-size:0.74rem;color:#78716c;">Fortune Pocketed</span>';
        statusEl.textContent =
          'Insert another imaginary coin to consult a different area, or take either passage.';
        renderButtonsAndPocket();
      });
      chuteEl.appendChild(ticketBtn);
      statusEl.textContent =
        'Ker-chunk! A paper fortune dropped into the tray — click it to pick it up!';
      renderButtonsAndPocket();
    }, 1150);
  });

  function openParlor(): void {
    backdrop.classList.add('open');
    renderButtonsAndPocket();
  }
  function closeParlor(): void {
    backdrop.classList.remove('open');
  }

  backdrop.querySelector('#upParlorClose')?.addEventListener('click', closeParlor);
  backdrop.querySelector('#upParlorToMidway')?.addEventListener('click', () => {
    closeParlor();
    if (window.openCarnivalMidway) {
      window.openCarnivalMidway(1, 'Zorvak’s Fortune Parlor');
    }
  });
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeParlor();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop.classList.contains('open')) {
      e.preventDefault();
      e.stopPropagation();
      closeParlor();
    }
  });

  // Subtle Auto-Injected Footer Decoy Door when no visible Decoy Door is on screen
  function ensureDiscoverableDecoyDoor(): void {
    if (document.getElementById(INJECTED_DOOR_ID)) return;
    const visibleDecoys = Array.from(
      document.querySelectorAll<HTMLElement>('.sanctum-decoy-door, [data-decoy-door]')
    ).filter((el) => !el.closest('.up-parlor-backdrop') && el.offsetParent !== null);
    if (visibleDecoys.length > 0) return;

    const hostContainer =
      document.querySelector('#copyright-footer .footer-action-cluster') ||
      document.getElementById('copyright-footer');
    if (!hostContainer) return;

    const doorBtn = document.createElement('button');
    doorBtn.type = 'button';
    doorBtn.id = INJECTED_DOOR_ID;
    doorBtn.className = 'sanctum-decoy-door sanctum-decoy-rift';
    doorBtn.setAttribute('data-decoy-door', 'waystation-entry');
    doorBtn.setAttribute('aria-label', "Open Unmarked Penny-Arcade Passage to The Brass Seer's Waystation");
    doorBtn.innerHTML = `
      <svg class="sanctum-decoy-icon" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <polygon points="32,5 59,32 32,59 5,32" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="32,11 53,32 32,53 11,32" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity="0.55"/>
        <path d="M32 46V33M32 33L22 24M32 33L42 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <polyline points="22,29 22,24 27,24" stroke="#DDD6FE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <polyline points="37,24 42,24 42,29" stroke="#DDD6FE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="32" cy="16" r="1.6" fill="currentColor"/>
        <circle cx="32" cy="48" r="1.6" fill="currentColor"/>
      </svg>
      <span>Unmarked Penny-Arcade Passage</span>
    `;
    hostContainer.appendChild(doorBtn);
  }

  // Bind to all Decoy Doors automatically (and watch for dynamically rendered React doors)
  function bindDecoyDoors(): void {
    ensureDiscoverableDecoyDoor();
    const decoys = document.querySelectorAll<HTMLElement>('.sanctum-decoy-door, [data-decoy-door]');
    decoys.forEach((el) => {
      if (el.dataset.parlorBound || el.classList.contains('sanctum-decoy-shaft')) return;
      el.dataset.parlorBound = '1';
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openParlor();
      });
    });
  }

  bindDecoyDoors();
  new MutationObserver(bindDecoyDoors).observe(document.body, { childList: true, subtree: true });

  // Auto-open when arriving via cross-domain Connective Doorway
  const checkUrlAutoOpen = () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('room') === 'waystation' || window.location.hash.includes('waystation')) {
      openParlor();
    }
  };
  checkUrlAutoOpen();
  window.addEventListener('hashchange', checkUrlAutoOpen);

  window.openBrassSeerWaystation = openParlor;
})();
