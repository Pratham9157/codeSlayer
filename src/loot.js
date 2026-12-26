// Weapons, companions, daily bounties, badges and ranks. Pure logic, like core.js.
(function (root) {
  'use strict';
  if (typeof module !== 'undefined' && !(root.CS && root.CS.monster)) require('./monsters.js');
  const CS = root.CS;

  // Weapons are drawn by rule on a 26x26 grid, pointing to the top right. For each pixel, a runs along the
  // weapon (0 at the grip, 50 at the tip) and d across it (0 in the middle, positive on the lower side).
  // 1 metal, 2 grip, 3 accent, 4 light, 6 dark metal, 9 the element, glowing by itself
  const near = (a, d, a0, d0, r) => Math.hypot(a - a0, d - d0) <= r;
  const wrap = (a) => (Math.floor(a / 3) % 2 ? 2 : 6);
  const SHAPES = {
    // a crooked branch, still growing leaves
    twig(a, d) {
      const c = Math.round(2.4 * Math.sin(a / 6.5)), leaf = (a0, d0, lean) => { const u = (a - a0) + (d - d0) * lean, v = (d - d0) - (a - a0) * lean; return u * u / 42 + v * v / 11 < 1 ? (Math.abs(v) < 1 ? 9 : v < 0 ? 4 : 1) : 0; };
      return leaf(44, -2, -0.3) || leaf(37, 9, 0.7) || leaf(27, -10, -0.8) || leaf(17, 8, 0.8) || (a < 42 && Math.abs(d - c) <= (a < 14 ? 2 : 1) ? (d > c ? 6 : 2) : 0) || (a > 28 && a < 34 && Math.abs(d - (a - 27)) <= 1 ? 2 : 0) || (a > 19 && a < 25 && Math.abs(d + (a - 18)) <= 1 ? 2 : 0) || (a > 10 && a < 15 && Math.abs(d - (a - 9)) <= 1 ? 2 : 0);
    },
    // a block of stone with a # cut into it
    hammer(a, d) {
      const x = a - 34, ad = Math.abs(d), line = (v) => v === 3 || v === 4 || v === -3 || v === -4;
      if (Math.abs(x) <= 8 && ad <= 14 && Math.abs(x) + ad <= 20) {
        if ((line(x) && ad <= 9) || (line(d) && Math.abs(x) <= 6)) return 9;
        return ad >= 13 || x < -6 ? 6 : x > 6 || (a * 7 + d * 3) % 17 === 0 ? 4 : 1;
      }
      return a <= 27 && ad <= 1 ? wrap(a) : a <= 4 && ad <= 3 ? 3 : 0;
    },
    // a point at each end, one of steel and one of gold
    spear(a, d) {
      const ad = Math.abs(d), far = Math.abs(a - 25), tip = 25 - far;
      if (far > 11 && ad <= Math.min(tip * 0.62, (far - 11) * 1.9 + 0.5)) return ad < 1 && far < 22 ? 9 : a > 25 ? (d < 0 ? 4 : 1) : (d < 0 ? 4 : 3);
      return far <= 12 && ad <= 1 ? (far < 3 ? 3 : wrap(a)) : far <= 2 && ad <= 4 ? 3 : 0;
    },
    // one long blade, in pieces
    scythe(a, d) {
      const x = a - 27, y = d + 4, r = Math.hypot(x, y), inner = Math.hypot(x + 4, y + 0.5), turn = Math.atan2(x, -y); // 0 straight across, growing towards the tip of the shaft
      if (r <= 17.5 && inner >= 13.6 && turn > -1 && d < 1) return Math.floor((turn + 3) * 19) % 7 === 0 ? 9 : r > 15.8 ? 4 : inner < 15.4 ? 6 : 1;
      if (near(a, d, 45, 0, 2.6)) return 3;
      return a <= 45 && Math.abs(d) <= 1 ? (a > 6 && a < 20 ? wrap(a) : 6) : a <= 3 && Math.abs(d) <= 3 ? 3 : 0;
    },
    // split down the middle: one half is on, the other is off
    blade(a, d) {
      const ad = Math.abs(d);
      if (a >= 15 && ad <= 5 && ad <= (52 - a) * 0.9 + 1) {
        if (ad < 1) return a > 44 ? 0 : 9;
        if (a > 44 && ad < (a - 44) * 0.45) return 0;
        return d < 0 ? (ad >= 4 ? 4 : (a % 8 < 2 && ad < 4 ? 9 : 1)) : ad >= 4 ? 1 : (a % 8 >= 4 && a % 8 < 6 ? 9 : 6);
      }
      if (a >= 11 && a < 15 && ad <= 9) return ad > 7 ? 9 : 3;
      return a < 11 && ad <= 1 ? wrap(a) : a <= 2 && ad <= 3 ? 3 : 0;
    },
    // a wide burning edge, and a hook that turns back
    axe(a, d) {
      const x = a - 33, out = Math.hypot(x, d + 1), cut = Math.hypot(Math.abs(x) - 16, d + 3);
      if (d < 0 && out <= 16.5 && cut >= 11) return out > 14.6 ? 9 : out > 12.4 ? 4 : d < -4 ? 1 : 6;
      const hook = Math.hypot(a - 31, d - 5);
      if (d > 1 && hook <= 8.6 && hook >= 4.8 && !(a < 31 && d < 7)) return hook > 7.2 ? 4 : 1;
      if (near(a, d, 25, 9, 3.2) && a + d > 30) return 9;
      return a <= 43 && Math.abs(d) <= 1 ? (a > 41 ? 3 : wrap(a)) : a <= 3 && Math.abs(d) <= 3 ? 3 : 0;
    },
    // a frame in a frame in a frame, and the whole staff again at its foot
    staff(a, d) {
      const k = Math.abs(a - 39) + Math.abs(d), foot = Math.abs(a - 4) + Math.abs(d);
      if (k <= 11) return k <= 1 ? 4 : k <= 3 ? 9 : k <= 5 ? 6 : k <= 7 ? 1 : k <= 9 ? 6 : 9;
      if (Math.abs(d) > 9 && Math.abs(d) < 14 && Math.abs(a - 37 - (Math.abs(d) - 10) * 1.6) <= 2.2) return 3;
      if (foot <= 4) return foot <= 1 ? 9 : foot <= 2 ? 6 : 1;
      return a < 29 && Math.abs(d) <= 1 ? 2 : a < 27 && Math.abs(d - 3 * Math.sin(a / 2.6)) < 1 ? 3 : 0;
    },
    // all gold, with a coin for a grip and an arrow that is never the last
    bow(a, d) {
      const ad = Math.abs(d), limb = 33 - ad * ad / 26 + (ad > 18 ? (ad - 18) * 1.5 : 0);
      if (ad <= 24 && Math.abs(a - limb) <= (ad < 5 ? 3 : ad < 19 ? 2 : 1)) return near(a, d, 33, 0, 2.6) ? 9 : ad % 9 < 2 && ad > 5 ? 3 : a > limb ? 4 : 1;
      if (ad <= 22 && Math.abs(a - 17 - (22 - ad) * -0.1) < 1) return 9;
      if (ad <= 1 && a > 8 && a < 44) return a < 13 ? 3 : 2;
      return a >= 42 && a <= 50 && ad <= (50 - a) * 0.7 ? 4 : 0;
    },
    // a short wave of a blade, with a path running along its nodes
    dagger(a, d) {
      const c = 3 * Math.sin((a - 14) / 4.1), e = d - c, wide = Math.min(5.2, (49 - a) * 0.5 + 0.6);
      if (a >= 15 && a <= 49 && Math.abs(e) <= wide) return [19, 27, 35, 43].some((n) => near(a, e, n, 0, 1.8)) ? 4 : Math.abs(e) < 1 ? 9 : Math.abs(e) > wide - 1.6 ? (e < 0 ? 4 : 1) : e < 0 ? 1 : 6;
      const guard = 12 + Math.abs(d) * 0.42;
      if (Math.abs(d) <= 11 && Math.abs(a - guard) <= 2) return Math.abs(d) > 9 ? 9 : 3;
      return a < 12 && Math.abs(d) <= 1 ? wrap(a) : near(a, d, 2, 0, 3) ? 3 : 0;
    },
    // thin, long and curved, under a crescent moon
    katana(a, d) {
      const e = d + Math.round(3 - (a - 25) ** 2 / 95);
      if (a > 15 && a <= 50 && e >= -1 && e <= 2 - Math.max(0, a - 47)) return e < 0 ? 9 : e < 1 ? 4 : e < 2 ? 1 : 6;
      if (Math.hypot(a - 13.5, e) <= 5 && Math.hypot(a - 16.5, e) > 3.7) return 3;
      return a <= 13 && Math.abs(e) <= 1 ? ((a - e + 40) % 5 < 2 ? 4 : 6) : 0;
    },
    // O, (, 1, ): a ring and one straight line, far too big
    constant(a, d) {
      const ad = Math.abs(d), ring = Math.hypot(a - 21, d);
      if (ring <= 8.4 && ring >= 4.6) return ring < 5.8 ? 9 : 1;
      if (ring < 4.6) return ring < 1.6 ? 4 : 0;
      if (a >= 22 && ad <= 8 && ad <= (51 - a) * 1.1) return ad < 1.2 && a > 30 && a < 46 ? 9 : ad >= 7 || ad >= (51 - a) * 1.1 - 2 ? 4 : ad >= 5 ? 1 : ad >= 3 ? 3 : 1;
      if (Math.abs(a - 13 - ad * 0.28) <= 2 && ad <= 14) return ad > 11 ? 9 : 1;
      return a < 12 && ad <= 1 ? wrap(a) : near(a, d, 2, 0, 3.4) ? 3 : 0;
    },
  };
  const night = (at) => { const h = new Date(at).getHours(); return h >= 22 || h < 5; };
  // `when` decides whether the bonus applies to a kill.
  const WEAPONS = {
    twig: { name: 'Print Twig', element: 'Leaf', c: ['#8fbf3a', '#d4ec8a'], a: '#658a1d', glow: '#b6e34a', mult: 1, text: 'No bonus. Everyone starts somewhere.', when: () => false },
    hammer: { name: 'Hash Hammer', element: 'Stone', c: ['#a79c8c', '#e9e0d0'], a: '#c0412c', glow: '#ff5d4a', mult: 1.2, text: '×1.2 against Easy monsters.', when: (k) => k.tier === 1 },
    spear: { name: 'Two-Pointer Spear', element: 'Lightning', c: ['#3f86d6', '#d3ecff'], a: '#ffc145', glow: '#5cc8ff', mult: 1.15, text: '×1.15 against Medium monsters.', when: (k) => k.tier === 2 },
    scythe: { name: 'Segment Scythe', element: 'Shadow', c: ['#8d3f68', '#ffb3d6'], a: '#ffc145', glow: '#ff5fa8', mult: 1.2, text: '×1.2 against Hard and Brutal monsters.', when: (k) => k.tier >= 3 },
    blade: { name: 'Binary Blade', element: 'Binary', c: ['#c9d6d2', '#ffffff'], a: '#3f5a52', glow: '#4dff8a', mult: 1.2, text: '×1.2 when the first submission lands.', when: (k) => k.tries === 1 },
    axe: { name: 'Backtrack Axe', element: 'Fire', c: ['#d6452b', '#ffd166'], a: '#ffc145', glow: '#ff8a2e', mult: 1.2, text: '×1.2 when you win after a miss.', when: (k) => k.tries > 1 },
    staff: { name: 'Recursion Staff', element: 'Echo', c: ['#8a55d9', '#f2e2ff'], a: '#ffc145', glow: '#c77dff', mult: 1.2, text: '×1.2 when you win a dare.', when: (k) => k.dare },
    bow: { name: 'Greedy Bow', element: 'Gold', c: ['#e0a02a', '#fff3c9'], a: '#e8563f', glow: '#ffd23f', mult: 1.25, text: '×1.25 in under half the speedrun time.', when: (k) => k.mins <= CS.TIERS[k.tier].par / 2 },
    dagger: { name: 'Dijkstra’s Edge', element: 'Water', c: ['#1f9aa0', '#c6fff7'], a: '#e0d3b8', glow: '#2ee6c5', mult: 1.2, text: '×1.2 on a streak of 3 days or more.', when: (k) => k.streak >= 3 },
    katana: { name: 'Midnight Katana', element: 'Moon', c: ['#5b6bd6', '#dfe6ff'], a: '#ffd98a', glow: '#8f9bff', mult: 1.25, text: '×1.25 between 10 pm and 5 am.', when: (k) => night(k.at) },
    constant: { name: 'O(1) Greatsword', element: 'Light', c: ['#ffd23f', '#ffffff'], a: '#e0861f', glow: '#fff0a0', mult: 1.3, legendary: true, text: '×1.3 on everything. Legendary.', when: () => true },
  };
  // straight: lying on its side and larger, for scenes that turn it themselves.
  const drawn = {};
  function weaponArt(id, straight) {
    if (!SHAPES[id]) id = 'twig';
    const w = WEAPONS[id], n = straight ? 74 : 28, name = id + n;
    const rule = straight ? (y, x) => (x < 0 || x > 71 ? 0 : SHAPES[id](Math.round(x / 1.42), Math.round((y - 36) / 1.42)))
      : (y, x) => (x < 0 || y < 0 || x > 25 || y > 25 ? 0 : SHAPES[id](x + 25 - y, x + y - 25));
    drawn[name] = drawn[name] || CS.outline(Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => rule(y - 1, x - 1))));
    const dark = '#' + [1, 3, 5].map((i) => Math.round(parseInt(w.c[0].slice(i, i + 2), 16) * 0.5).toString(16).padStart(2, '0')).join('');
    return { grid: drawn[name], palette: { 1: w.c[0], 2: '#8a5a2b', 3: w.a, 4: w.c[1], 5: '#080506', 6: dark, 9: w.glow } };
  }
  // The first kill always drops a weapon; tougher monsters drop more. The legendary needs a
  // Hard kill or 25 monsters slain.
  function rollWeapon(s, tier, rand, sure) {
    const n = Object.keys(s.kills).length;
    const left = Object.keys(WEAPONS).filter((id) => !s.gear.owned.includes(id) && (!WEAPONS[id].legendary || tier >= 3 || n >= 25));
    if (!left.length || (n > 1 && !sure && rand() > [0, 0.3, 0.4, 0.55, 0.75][tier])) return null;
    const bag = left.flatMap((id) => Array(WEAPONS[id].legendary ? 1 : 4).fill(id));
    const id = CS.pick(rand, bag);
    s.gear.owned.push(id);
    if (s.gear.equipped === 'twig') s.gear.equipped = id;
    return id;
  }

  // A companion starts at ×1.05 and grows with every kill you make together.
  const petMult = (s) => Math.min(1.2, 1.05 + 0.01 * ((s.kills[s.pet] || {}).bond || 0));

  const COMBO_GOAL = 80;
  const BOUNTIES = {
    slay: { name: 'Double Kill', text: 'Slay 2 new monsters', goal: 2, xp: 50 },
    medium: { name: 'Big Game', text: 'Slay a Medium or tougher monster', goal: 1, xp: 50 },
    clean: { name: 'Clean Cut', text: 'Slay a monster on the first try', goal: 1, xp: 40 },
    dare: { name: 'Daredevil', text: 'Win a dare', goal: 1, xp: 50 },
    comeback: { name: 'Not Today', text: 'Slay a monster after a miss', goal: 1, xp: 40 },
    quick: { name: 'Quick Draw', text: 'Slay a new monster within its speedrun time', goal: 1, xp: 40 },
    combo: { name: 'Keyboard Fury', text: `Type an ${COMBO_GOAL} combo in the site’s editor`, goal: 1, xp: 30 },
    rematch: { name: 'Old Enemy', text: 'Solve a problem from your collection again', goal: 1, xp: 40 },
  };
  function today(s, now) {
    const day = CS.dayKey(now);
    if (!s.bounty || s.bounty.day !== day) {
      const r = CS.rng(CS.hash('bounty' + day));
      const pool = Object.keys(BOUNTIES).filter((id) => id !== 'rematch' || Object.keys(s.kills).length >= 3);
      const ids = [];
      while (ids.length < 3) ids.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      s.bounty = { day, ids, done: {} };
    }
    return s.bounty;
  }
  // facts: { bountyId: true } for whatever just happened. Pays out and returns finished bounties.
  function advance(s, now, facts) {
    const b = today(s, now), won = [];
    for (const id of b.ids) {
      const def = BOUNTIES[id], n = b.done[id] || 0;
      if (!facts[id] || n >= def.goal) continue;
      b.done[id] = n + 1;
      if (n + 1 === def.goal) { s.xp += def.xp; won.push(def); }
    }
    return won;
  }

  // ---- healing: after a monster has eaten you ----
  const HEALS = {
    meal: { text: 'Slay a new monster', goal: 1 },
    snack: { text: 'Slay a new Easy monster', goal: 1 },
    bandage: { text: 'Submit 2 solutions, right or wrong', goal: 2 },
    stretch: { text: 'Solve a problem from your collection again', goal: 1 },
  };
  // The same bite always gives the same tasks, so the popup and the page agree.
  function hurt(s, { key, at, title, url, tier }) {
    const r = CS.rng(CS.hash(`wound${key}${at}`));
    const ids = [CS.pick(r, ['meal', 'snack']), CS.pick(r, Object.keys(s.kills).length >= 3 ? ['bandage', 'stretch'] : ['bandage'])];
    return { by: key, at, title: title || '', url: url || '', tier: tier || 2, ids, done: {} };
  }
  // facts: { healId: true } for whatever just happened. True if that was the last thing you needed.
  function mend(s, at, facts) {
    const w = s.wound;
    if (!w || at < w.at) return false;
    for (const id of w.ids) if (facts[id]) w.done[id] = Math.min(HEALS[id].goal, (w.done[id] || 0) + 1);
    if (!w.ids.every((id) => w.done[id] >= HEALS[id].goal)) return false;
    s.wound = null;
    return true;
  }
  const healList = (w) => w.ids.map((id) => ({ text: HEALS[id].text, goal: HEALS[id].goal, n: w.done[id] || 0, done: (w.done[id] || 0) >= HEALS[id].goal }));

  const list = (s) => Object.entries(s.kills);
  const BADGES = {
    first: { name: 'First Blood', text: 'Slay a monster', test: (s) => list(s).length >= 1 },
    ten: { name: 'Pest Control', text: 'Slay 10', test: (s) => list(s).length >= 10 },
    fifty: { name: 'Exterminator', text: 'Slay 50', test: (s) => list(s).length >= 50 },
    hundred: { name: 'Extinction Event', text: 'Slay 100', test: (s) => list(s).length >= 100 },
    giant: { name: 'Giant Killer', text: 'Slay a Hard', test: (s) => list(s).some(([, k]) => k.tier >= 3) },
    brutal: { name: 'Touch Grass', text: 'Slay a Brutal', test: (s) => list(s).some(([, k]) => k.tier >= 4) },
    shiny: { name: 'Ooh, Shiny', text: 'Slay a shiny', test: (s) => list(s).some(([key, k]) => CS.monster(key, k.tier).shiny) },
    roam: { name: 'World Tour', text: 'Slay on 3 different sites', test: (s) => new Set(list(s).map(([, k]) => k.site)).size >= 3 },
    zoo: { name: 'Zoologist', text: 'Collect all 16 creature types', test: (s) => new Set(list(s).map(([key, k]) => CS.monster(key, k.tier).species)).size >= CS.SPECIES.length },
    week: { name: 'No Days Off', text: 'Reach a 7-day streak', test: (s) => s.streak.count >= 7 },
    month: { name: 'Send Help', text: 'Reach a 30-day streak', test: (s) => s.streak.count >= 30 },
    stubborn: { name: 'Stubborn', text: 'Slay an angry monster', test: (s) => s.stats.comebacks >= 1 },
    dares: { name: 'Hold My Coffee', text: 'Win 10 dares', test: (s) => s.stats.dares >= 10 },
    fury: { name: 'Keyboard Warrior', text: 'Reach a 300 combo', test: (s) => s.bestCombo >= 300 },
    bond: { name: 'Best Friends', text: 'Slay 15 with one companion', test: (s) => list(s).some(([, k]) => k.bond >= 15) },
    arsenal: { name: 'Fully Armed', text: 'Own every weapon', test: (s) => s.gear.owned.length >= Object.keys(WEAPONS).length },
  };
  function checkBadges(s, now) {
    const won = Object.keys(BADGES).filter((id) => !s.badges[id] && BADGES[id].test(s));
    won.forEach((id) => { s.badges[id] = now; });
    return won.map((id) => BADGES[id]);
  }

  const RANKS = [[30, 'codeSlayer'], [23, 'Segment Tree Paladin'], [17, 'DP Sorcerer'], [12, 'Graph Warden'], [8, 'Stack Knight'], [5, 'Array Ranger'], [3, 'Loop Squire'], [1, 'Print Peasant']];
  const rank = (level) => RANKS.find(([l]) => level >= l)[1];

  const api = { WEAPONS, weaponArt, rollWeapon, petMult, COMBO_GOAL, BOUNTIES, today, advance, HEALS, hurt, mend, healList, BADGES, checkBadges, rank };
  Object.assign(CS, api);
  if (typeof module !== 'undefined') module.exports = CS;
})(globalThis);
