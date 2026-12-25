// Game rules and drawing helpers. No DOM or chrome.* here, so it runs in Node tests too.
(function (root) {
  'use strict';

  const HEARTS = 3;
  const TIERS = {
    1: { label: 'Easy', xp: 40, par: 15 },
    2: { label: 'Medium', xp: 90, par: 30 },
    3: { label: 'Hard', xp: 180, par: 50 },
    4: { label: 'Brutal', xp: 320, par: 75 },
  };

  // `sites` limits a card to sites where we can actually check it.
  const EDITOR_SITES = ['leetcode', 'codechef'];
  const CARDS = {
    oneshot: { name: 'One Shot', mult: 1.6, text: () => 'First submission must be accepted.' },
    twoshot: { name: 'Two Bullets', mult: 1.25, text: () => 'Get accepted within two submissions.' },
    speedrun: { name: 'Speedrun', mult: 1.5, text: (t) => `Accepted within ${TIERS[t].par} minutes.` },
    purist: { name: 'Purist', mult: 1.3, sites: EDITOR_SITES, text: () => 'No pasting more than 60 characters into the editor.' },
    monk: { name: 'Monk', mult: 1.4, sites: EDITOR_SITES, text: () => 'Never leave this tab until it falls.' },
    fog: { name: 'Fog', mult: 1.4, sites: EDITOR_SITES, text: () => 'Your code blurs when you stop typing.' },
    blind: { name: 'Blindfold', mult: 1.5, sites: ['leetcode'], text: () => 'Submit without ever pressing Run.' },
  };

  const SPARKS = [
    { id: 'embers', name: 'Embers', level: 1 },
    { id: 'bits', name: 'Bits', level: 3 },
    { id: 'confetti', name: 'Confetti', level: 5 },
    { id: 'stars', name: 'Stars', level: 8 },
    { id: 'plasma', name: 'Plasma', level: 12 },
  ];

  const TAUNTS = {
    wa: ['Close. Not correct, but close.', 'That works on my machine. Nowhere else.', 'You forgot a case. I remember it.', 'Bold answer. Wrong, but bold.', 'Have you tried n = 1?'],
    tle: ['I napped through your nested loop.', 'I grew older. You did not finish.', 'O(n²)? In this economy?', 'Wake me when it returns.'],
    mle: ['You brought the whole heap. Adorable.', 'So many arrays. So little plan.'],
    re: ['You tripped over your own index.', 'Null says hello.', 'It crashed before I could.'],
    ce: ['The compiler got you first. No damage.', 'Missing something? A semicolon, perhaps. This one is free.'],
  };

  // Well-known free LeetCode problems, used by "Hunt".
  const LEET = {
    1: 'two-sum valid-parentheses merge-two-sorted-lists best-time-to-buy-and-sell-stock climbing-stairs linked-list-cycle min-stack majority-element house-robber reverse-linked-list invert-binary-tree move-zeroes missing-number single-number diameter-of-binary-tree binary-search flood-fill balanced-binary-tree happy-number last-stone-weight'
      .split(' ').filter((s) => !['min-stack', 'house-robber'].includes(s)),
    2: 'min-stack house-robber longest-substring-without-repeating-characters 3sum container-with-most-water group-anagrams merge-intervals coin-change number-of-islands course-schedule product-of-array-except-self top-k-frequent-elements kth-largest-element-in-an-array rotting-oranges daily-temperatures koko-eating-bananas word-break unique-paths longest-increasing-subsequence decode-ways lru-cache subarray-sum-equals-k jump-game combination-sum permutations word-search implement-trie-prefix-tree pacific-atlantic-water-flow gas-station partition-labels'.split(' '),
    3: 'trapping-rain-water median-of-two-sorted-arrays merge-k-sorted-lists minimum-window-substring largest-rectangle-in-histogram sliding-window-maximum word-ladder n-queens edit-distance burst-balloons regular-expression-matching binary-tree-maximum-path-sum find-median-from-data-stream reverse-nodes-in-k-group longest-valid-parentheses word-search-ii candy first-missing-positive'.split(' '),
  };

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ---- pixel art ----
  function outline(grid) {
    return grid.map((row, y) => row.map((v, x) => v
      || ([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => grid[y + a] && grid[y + a][x + b]) ? 5 : 0)));
  }

  function paint(canvas, m, opts = {}) {
    const size = canvas.width = canvas.height = m.grid.length;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, size, size);
    m.grid.forEach((row, y) => row.forEach((v, x) => {
      if (!v) return;
      c.fillStyle = opts.flat || (opts.blink && v > 8 ? m.palette[v === 9 ? 5 : 2] : m.palette[!root.CS.blood && (v === 7 || v === 8) ? 2 : v]);
      c.fillRect(x, y, 1, 1);
    }));
  }

  // ---- state ----
  function fresh(now = Date.now()) {
    return {
      v: 1, installed: now, xp: 0, bestCombo: 0,
      streak: { count: 0, last: '' }, days: {}, kills: {}, fights: {}, seen: [], pending: {},
      gear: { owned: ['twig'], equipped: 'twig' }, pet: null, bounty: null, badges: {}, stats: { dares: 0, broken: 0, comebacks: 0 },
      settings: { sound: true, volume: 50, sparks: true, spark: 'embers', cards: true, widget: true, blood: true },
    };
  }
  function hydrate(raw) {
    const f = fresh();
    if (!raw || raw.v !== 1) return f;
    return { ...f, ...raw, stats: { ...f.stats, ...raw.stats }, settings: { ...f.settings, ...raw.settings } };
  }

  const xpFor = (level) => 60 * (level - 1) ** 2;
  const levelOf = (xp) => Math.floor(Math.sqrt(xp / 60)) + 1;
  function dayKey(t) {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function yesterday(t) { const d = new Date(t); d.setDate(d.getDate() - 1); return dayKey(d); }
  function liveStreak(s, now) {
    return [dayKey(now), yesterday(now)].includes(s.streak.last) ? s.streak.count : 0;
  }

  function newFight(now, key) {
    return { start: now, tries: 0, hearts: root.CS.heartsOf(key), hp: 100, enraged: false, card: null, broken: false };
  }
  function getFight(s, key, now) {
    if (!s.fights[key]) {
      s.fights[key] = newFight(now, key);
      // Abandoned fights should not pile up in storage forever.
      const keys = Object.keys(s.fights);
      if (keys.length > 200) {
        keys.sort((a, b) => s.fights[a].start - s.fights[b].start);
        keys.slice(0, keys.length - 200).forEach((k) => delete s.fights[k]);
      }
    }
    return s.fights[key];
  }

  function dealCards(key, site, now) {
    const r = rng(hash(key + dayKey(now)));
    const pool = Object.keys(CARDS).filter((id) => !CARDS[id].sites || CARDS[id].sites.includes(site));
    const hand = [];
    while (hand.length < 3 && pool.length) hand.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    return hand;
  }

  function cardHeld(f, tier, at) {
    if (!f.card || f.broken) return false;
    if (f.card === 'oneshot') return f.tries === 1;
    if (f.card === 'twoshot') return f.tries <= 2;
    if (f.card === 'speedrun') return at - f.start <= TIERS[tier].par * 60000;
    return true;
  }

  // Marks a dare as lost. `why` is 'time' when the clock ran out: a submission sent before
  // that may still be waiting for its result.
  function breakDare(s, key, why = true) {
    const f = s.fights[key];
    if (!f || !f.card || f.broken) return false;
    f.broken = why;
    s.stats.broken++;
    return true;
  }

  // Apply one final verdict. Mutates s and returns what happened, or null if already counted.
  // ev: { site, key, title, url, tier, id, verdict: ac|wa|tle|mle|re|ce, passed?, total?, at? }
  function resolve(s, ev, now = Date.now(), rand = Math.random) {
    const loot = root.CS;
    const id = `${ev.site}:${ev.id}`;
    delete s.pending[id];
    if (s.seen.includes(id)) return null;
    s.seen.push(id);
    if (s.seen.length > 500) s.seen.splice(0, s.seen.length - 500);

    const at = ev.at || now;
    // A miss from before the win, heard about only now: that fight is over.
    if (ev.verdict !== 'ac' && s.kills[ev.key] && at < s.kills[ev.key].at) return null;
    const f = getFight(s, ev.key, at);
    // A late result from before this fight was opened: a dare taken since then does not apply.
    // The minute of slack allows for the judge's clock differing from ours.
    if (at < f.start - 60000) { f.start = at; f.card = null; f.broken = false; }
    if (f.broken === 'time' && at - f.start <= TIERS[ev.tier].par * 60000) { f.broken = false; s.stats.broken--; }
    const m = root.CS.monster(ev.key, ev.tier);
    if (ev.verdict === 'ce') return { kind: 'fizzle', taunt: pick(Math.random, TAUNTS.ce), fight: f };
    f.tries++;
    const trait = loot.TRAITS[m.species];

    if (ev.verdict !== 'ac') {
      f.hearts -= trait.prickly && f.tries === 1 ? 2 : 1;
      // Health tracks the best run so far: 80 of 100 tests passed leaves it at 20.
      const frac = ev.total ? ev.passed / ev.total : ev.passed ? 1 - 1 / (1 + ev.passed / 8) : 0;
      f.hp = Math.min(f.hp, Math.max(3, Math.round(100 * (1 - (trait.armor ? frac / 2 : frac)))));
      const lost = (f.card === 'oneshot' || (f.card === 'twoshot' && f.tries >= 2)) && breakDare(s, ev.key) ? CARDS[f.card].name : null;
      const knockout = f.hearts <= 0;
      if (knockout) { f.hearts = loot.heartsOf(ev.key); f.hp = 100; f.enraged = true; }
      else if (trait.regrow) f.hp = Math.min(100, f.hp + trait.regrow);
      loot.checkBadges(s, now);
      return { kind: 'hit', knockout, lost, taunt: pick(Math.random, TAUNTS[ev.verdict] || TAUNTS.wa), fight: f };
    }

    // Late results belong to the day they were submitted.
    const today = dayKey(at);
    if (s.streak.last < today) {
      s.streak = { count: s.streak.last === yesterday(at) ? s.streak.count + 1 : 1, last: today };
    }
    s.days[today] = (s.days[today] || 0) + 1;

    const rematch = !!s.kills[ev.key];
    const lost = !cardHeld(f, ev.tier, at) && breakDare(s, ev.key) ? CARDS[f.card].name : null;
    const parts = [];
    let xp = TIERS[ev.tier].xp;
    const times = (mult, label) => { xp *= mult; parts.push(label); };
    const ctx = { tier: ev.tier, tries: f.tries, at, mins: (at - f.start) / 60000, dare: !rematch && cardHeld(f, ev.tier, at), streak: s.streak.count, enraged: f.enraged, rematch };
    if (rematch) times(trait.rematch || 0.2, `Rematch ×${trait.rematch || 0.2}`);
    else {
      if (f.tries === 1) times(1.25, 'First try ×1.25');
      if (ctx.dare) times(CARDS[f.card].mult, `${CARDS[f.card].name} ×${CARDS[f.card].mult}`);
      if (m.shiny) times(1.5, 'Shiny ×1.5');
      if (trait.mult && trait.when(ctx)) times(trait.mult, `${trait.name} ×${trait.mult}`);
      if (f.enraged) times(0.75, 'Enraged ×0.75');
      const sb = Math.min(0.3, (s.streak.count - 1) * 0.05);
      if (sb > 0) times(1 + sb, `${s.streak.count}-day streak ×${(1 + sb).toFixed(2)}`);
      const weapon = loot.WEAPONS[s.gear.equipped];
      if (weapon && weapon.mult > 1 && weapon.when(ctx)) times(weapon.mult, `${weapon.name} ×${weapon.mult}`);
      if (s.pet && s.kills[s.pet]) {
        const bond = loot.petMult(s);
        times(bond, `${loot.monster(s.pet, s.kills[s.pet].tier).name} ×${bond.toFixed(2)}`);
        s.kills[s.pet].bond = (s.kills[s.pet].bond || 0) + (trait.bond || 1);
      }
    }
    xp = Math.round(xp);
    const before = levelOf(s.xp);
    if (!rematch) {
      s.kills[ev.key] = { title: ev.title, url: ev.url, site: ev.site, tier: ev.tier, at, tries: f.tries, mins: Math.max(1, Math.round((at - f.start) / 60000)) };
    }
    delete s.fights[ev.key];
    s.xp += xp;
    if (ctx.dare) s.stats.dares++;
    if (f.enraged) s.stats.comebacks++;
    const drop = rematch ? null : loot.rollWeapon(s, ev.tier, rand, trait.hoard);
    const bounties = loot.advance(s, now, {
      slay: !rematch, medium: !rematch && ev.tier >= 2, clean: !rematch && f.tries === 1, dare: ctx.dare,
      comeback: f.tries > 1, quick: !rematch && ctx.mins <= TIERS[ev.tier].par, rematch,
    });
    const badges = loot.checkBadges(s, now);
    const level = levelOf(s.xp);
    return {
      kind: 'kill', rematch, lost, xp, parts, level, leveled: level > before, drop, bounties, badges, tries: f.tries,
      unlocked: SPARKS.filter((k) => k.level > before && k.level <= level).map((k) => k.name),
    };
  }

  // Is version a newer than version b? Compares number by number, so 1.10 beats 1.9.
  function newer(a, b) {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  }

  const ratingTier = (n) => (n < 1200 ? 1 : n < 1700 ? 2 : n < 2300 ? 3 : 4);
  function csesHunt(s, tier) {
    const all = root.CS.CSES[tier], left = all.filter((x) => !s.kills['cses:' + x]);
    return `https://cses.fi/problemset/task/${pick(Math.random, left.length ? left : all)}/`;
  }
  function leetHunt(s, tier) {
    const all = LEET[tier];
    const left = all.filter((x) => !s.kills['leetcode:' + x]);
    return `https://leetcode.com/problems/${pick(Math.random, left.length ? left : all)}/`;
  }

  const api = { HEARTS, TIERS, CARDS, SPARKS, TAUNTS, LEET, hash, rng, pick, outline, paint, blood: true, fresh, hydrate, xpFor, levelOf, dayKey, liveStreak, newFight, getFight, dealCards, cardHeld, breakDare, resolve, newer, ratingTier, leetHunt, csesHunt };
  root.CS = Object.assign(root.CS || {}, api);
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
