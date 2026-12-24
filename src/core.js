// Game rules and monster generation. No DOM or chrome.* here, so it runs in Node tests too.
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

  // ---- monsters ----
  const N1 = ['Glo', 'Mur', 'Zog', 'Bli', 'Kra', 'Wub', 'Pof', 'Gri', 'Sno', 'Vex', 'Tho', 'Quib', 'Dro', 'Fiz', 'Yar', 'Nub'];
  const N2 = ['bble', 'goth', 'zik', 'mok', 'rax', 'nip', 'dle', 'lump', 'wick', 'tor', 'gus', 'pox', 'fang', 'bert'];
  const EP = ['of Edge Cases', 'the Off-by-One', 'Eater of Pointers', 'the Unsorted', 'of the Hidden Test', 'the Quadratic', 'Lord of Overflow', 'the Unindexed', 'the Recursive', 'Hoarder of Heaps', 'the Null', 'of Infinite Loops'];
  const COLORS = [['#ff6b4a', '#c93f2b', '#ffd166'], ['#46c98b', '#24875b', '#f6f07a'], ['#4fb3e8', '#2a77ab', '#ff9f6b'], ['#f2b632', '#bd7d15', '#e8563f'], ['#e86fa3', '#a83f70', '#8ce0d0'], ['#9bc53d', '#658a1d', '#f26b8a'], ['#e0d3b8', '#a08e6c', '#e8563f'], ['#38b8a8', '#1d7a70', '#ffc857']];
  const SIZE = 14;

  // Grid values: 0 empty, 1 body, 2 shade, 3 accent, 4 eye white, 5 dark (outline, pupil, mouth), 6 tooth
  function monster(key, tier) {
    const r = rng(hash(key));
    const name = pick(r, N1) + pick(r, N2);
    const title = pick(r, EP);
    const shiny = r() < 1 / 12;
    const colors = shiny ? ['#ffe27a', '#d99a1c', '#ffffff'] : pick(r, COLORS);
    const H = SIZE / 2;
    const wide = 0.75 + r() * 0.7, tall = 0.7 + r() * 0.5, cyc = r() < 0.18;
    const half = Array.from({ length: SIZE }, () => Array(H).fill(0)); // column 6 is the centre
    const put = (y, x, v) => { if (y > 0 && y < SIZE - 1 && x > 0 && x < H) half[y][x] = v; };

    for (let y = 2; y < SIZE - 2; y++) {
      for (let x = 1; x < H; x++) {
        const cx = (H - 1 - x) / (H - 1), cy = (y - 6.5) / 5.5;
        if (cx * cx * wide + cy * cy * tall < 0.62 + r() * 0.38) put(y, x, r() < 0.14 || y > 9 ? 2 : 1);
      }
    }
    // horns, arms and feet grow from the body
    const horn = 2 + Math.floor(r() * 3);
    const hornTall = tier >= 3 ? 3 : 1 + Math.floor(r() * 2);
    for (let i = 0; i < hornTall; i++) put(3 - i, horn - (i === 2 ? 1 : 0), 3);
    put(4, horn, 1); put(4, horn + 1, 1); put(3, horn + 1, 1);
    if (r() < 0.6) { const ay = 6 + Math.floor(r() * 3); for (let x = 1; x < 4; x++) put(ay, x, x === 1 ? 3 : 1); }
    const foot = 3 + Math.floor(r() * 2);
    for (let y = 9; y < 12; y++) put(y, foot, 2);
    put(12, foot, 2); put(12, foot - 1, 3);
    if (tier >= 4) for (let y = 4; y < 10; y += 2) put(y, 1, 3);

    // face
    for (let y = 4; y < 10; y++) for (let x = 3; x < H; x++) if (!half[y][x]) half[y][x] = 1;
    if (cyc) { for (let y = 4; y < 7; y++) { put(y, 5, 4); put(y, 6, 4); } put(5, 6, 5); }
    else { put(4, 4, 4); put(5, 4, 4); put(5, 5, 4); put(4, 5, 4); put(5, 5, 5); if (tier >= 3) put(4, 5, 2); }
    const my = 8;
    for (let x = 4; x < H; x++) put(my, x, 5);
    put(my, r() < 0.5 ? 4 : 5, 6);
    if (r() < 0.4) put(my + 1, 6, 5);

    const grid = half.map((row) => row.concat([...row].reverse()));
    return { name, title, shiny, grid: outline(grid), palette: { 1: colors[0], 2: colors[1], 3: colors[2], 4: '#fffdf4', 5: '#0b1715', 6: '#fffdf4' } };
  }

  function outline(grid) {
    return grid.map((row, y) => row.map((v, x) => v
      || ([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => grid[y + a] && grid[y + a][x + b]) ? 5 : 0)));
  }

  function paint(canvas, m, opts = {}) {
    canvas.width = canvas.height = SIZE;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, SIZE, SIZE);
    m.grid.forEach((row, y) => row.forEach((v, x) => {
      if (!v) return;
      c.fillStyle = opts.flat || (opts.blink && v === 4 ? m.palette[2] : m.palette[v]);
      c.fillRect(x, y, 1, 1);
    }));
  }

  // ---- state ----
  function fresh(now = Date.now()) {
    return {
      v: 1, installed: now, xp: 0, bestCombo: 0,
      streak: { count: 0, last: '' }, days: {}, kills: {}, fights: {}, seen: [],
      gear: { owned: ['twig'], equipped: 'twig' }, pet: null, bounty: null, badges: {}, stats: { dares: 0, comebacks: 0 },
      settings: { sound: true, sparks: true, spark: 'embers', cards: true, widget: true },
    };
  }
  function hydrate(raw) {
    const f = fresh();
    if (!raw || raw.v !== 1) return f;
    return { ...f, ...raw, settings: { ...f.settings, ...raw.settings } };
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

  function newFight(now) {
    return { start: now, tries: 0, hearts: HEARTS, hp: 100, enraged: false, card: null, broken: false };
  }
  function getFight(s, key, now) {
    if (!s.fights[key]) {
      s.fights[key] = newFight(now);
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

  // Apply one final verdict. Mutates s and returns what happened, or null if already counted.
  // ev: { site, key, title, url, tier, id, verdict: ac|wa|tle|mle|re|ce, passed?, total?, at? }
  function resolve(s, ev, now = Date.now(), rand = Math.random) {
    const loot = root.CS;
    const id = `${ev.site}:${ev.id}`;
    if (s.seen.includes(id)) return null;
    s.seen.push(id);
    if (s.seen.length > 300) s.seen.splice(0, s.seen.length - 300);

    const at = ev.at || now;
    const f = getFight(s, ev.key, at);
    const m = monster(ev.key, ev.tier);
    if (ev.verdict === 'ce') return { kind: 'fizzle', taunt: pick(Math.random, TAUNTS.ce), fight: f };
    f.tries++;

    if (ev.verdict !== 'ac') {
      f.hearts--;
      // Health tracks the best run so far: 80 of 100 tests passed leaves it at 20.
      const frac = ev.total ? ev.passed / ev.total : ev.passed ? 1 - 1 / (1 + ev.passed / 8) : 0;
      f.hp = Math.min(f.hp, Math.max(3, Math.round(100 * (1 - frac))));
      if (f.card === 'oneshot' || (f.card === 'twoshot' && f.tries >= 2)) f.broken = true;
      const knockout = f.hearts <= 0;
      if (knockout) { f.hearts = HEARTS; f.hp = 100; f.enraged = true; }
      loot.checkBadges(s, now);
      return { kind: 'hit', knockout, taunt: pick(Math.random, TAUNTS[ev.verdict] || TAUNTS.wa), fight: f };
    }

    const today = dayKey(now);
    if (s.streak.last !== today) {
      s.streak = { count: s.streak.last === yesterday(now) ? s.streak.count + 1 : 1, last: today };
    }
    s.days[today] = (s.days[today] || 0) + 1;

    const rematch = !!s.kills[ev.key];
    const parts = [];
    let xp = TIERS[ev.tier].xp;
    const times = (mult, label) => { xp *= mult; parts.push(label); };
    const ctx = { tier: ev.tier, tries: f.tries, at, mins: (at - f.start) / 60000, dare: !rematch && cardHeld(f, ev.tier, at), streak: s.streak.count, rematch };
    if (rematch) times(0.2, 'Rematch ×0.2');
    else {
      if (f.tries === 1) times(1.25, 'First try ×1.25');
      if (ctx.dare) times(CARDS[f.card].mult, `${CARDS[f.card].name} ×${CARDS[f.card].mult}`);
      if (m.shiny) times(1.5, 'Shiny ×1.5');
      if (f.enraged) times(0.75, 'Enraged ×0.75');
      const sb = Math.min(0.3, (s.streak.count - 1) * 0.05);
      if (sb > 0) times(1 + sb, `${s.streak.count}-day streak ×${(1 + sb).toFixed(2)}`);
      const weapon = loot.WEAPONS[s.gear.equipped];
      if (weapon && weapon.mult > 1 && weapon.when(ctx)) times(weapon.mult, `${weapon.name} ×${weapon.mult}`);
      if (s.pet && s.kills[s.pet]) {
        const bond = loot.petMult(s);
        times(bond, `${monster(s.pet, s.kills[s.pet].tier).name} ×${bond.toFixed(2)}`);
        s.kills[s.pet].bond = (s.kills[s.pet].bond || 0) + 1;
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
    const drop = rematch ? null : loot.rollWeapon(s, ev.tier, rand);
    const bounties = loot.advance(s, now, {
      slay: !rematch, medium: !rematch && ev.tier >= 2, clean: !rematch && f.tries === 1, dare: ctx.dare,
      comeback: f.tries > 1, quick: !rematch && ctx.mins <= TIERS[ev.tier].par, rematch,
    });
    const badges = loot.checkBadges(s, now);
    const level = levelOf(s.xp);
    return {
      kind: 'kill', rematch, xp, parts, level, leveled: level > before, drop, bounties, badges, tries: f.tries,
      unlocked: SPARKS.filter((k) => k.level > before && k.level <= level).map((k) => k.name),
    };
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

  const api = { HEARTS, TIERS, CARDS, SPARKS, TAUNTS, LEET, SIZE, hash, rng, pick, outline, monster, paint, fresh, hydrate, xpFor, levelOf, dayKey, liveStreak, newFight, getFight, dealCards, cardHeld, resolve, ratingTier, leetHunt, csesHunt };
  root.CS = Object.assign(root.CS || {}, api);
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
