// Weapons, companions, daily bounties, badges and ranks. Pure logic, like core.js.
(function (root) {
  'use strict';
  if (typeof module !== 'undefined' && !(root.CS && root.CS.monster)) require('./monsters.js');
  const CS = root.CS;

  // b blade, l light, g grip, a accent. 12x12, outlined automatically.
  const SHAPES = {
    sword: ['..........bl', '.........blb', '........blb.', '.......blb..', '......blb...', '.a...blb....', '.aa.blb.....', '..aabb......', '...aa.......', '..gaaa......', '.gg..a......', 'gg..........'],
    axe: ['....bbb.....', '...bbbbb....', '..lbbbbgg...', '..lbbbgg....', '..lbbggbb...', '...lgg.bb...', '...gg.......', '..gg........', '..gg........', '.gg.........', '.gg.........', 'aa..........'],
    hammer: ['.....bb.....', '....bbbb....', '...bbbbbb...', '..lbbbbbbb..', '...lbbbbbb..', '....lbbbb...', '....ggbb....', '...gg.......', '..gg........', '..gg........', '.gg.........', 'aa..........'],
    spear: ['.........lbb', '........lbbb', '.......lbbb.', '........bb..', '.......ga...', '......gg....', '.....gg.....', '....gg......', '...gg.......', '..gg........', '.gg.........', 'aa..........'],
    staff: ['.......bbb..', '......blbbb.', '......bbbbb.', '......bbbbb.', '.....aabbb..', '.....gga....', '....gg......', '....gg......', '...gg.......', '..gg........', '..gg........', '.aa.........'],
    bow: ['..gggg......', '..l..ggg....', '...l...gg...', '....l...gg..', '.....l...g..', '......l..gg.', '.......l.gg.', '........l.g.', '.........lg.', '..........ga', '...........a', '............'],
    scythe: ['..bbbbbb....', '.bbllllbbg..', 'bbl....ggg..', 'bl.....gg...', 'b.....gg....', '......gg....', '.....gg.....', '.....gg.....', '....gg......', '....gg......', '...gg.......', '...aa.......'],
  };
  const night = (at) => { const h = new Date(at).getHours(); return h >= 22 || h < 5; };
  const steel = ['#c9d6d2', '#ffffff'];
  // `when` decides whether the bonus applies to a kill.
  const WEAPONS = {
    twig: { name: 'Print Twig', shape: 'spear', c: ['#9bc53d', '#d4ec8a'], a: '#658a1d', mult: 1, text: 'No bonus. Everyone starts somewhere.', when: () => false },
    hammer: { name: 'Hash Hammer', shape: 'hammer', c: ['#e0d3b8', '#ffffff'], a: '#e8563f', mult: 1.2, text: '×1.2 against Easy monsters.', when: (k) => k.tier === 1 },
    spear: { name: 'Two-Pointer Spear', shape: 'spear', c: ['#4fb3e8', '#c8ecff'], a: '#ffc145', mult: 1.15, text: '×1.15 against Medium monsters.', when: (k) => k.tier === 2 },
    scythe: { name: 'Segment Scythe', shape: 'scythe', c: ['#e86fa3', '#ffd3e6'], a: '#ffc145', mult: 1.2, text: '×1.2 against Hard and Brutal monsters.', when: (k) => k.tier >= 3 },
    blade: { name: 'Binary Blade', shape: 'sword', c: steel, a: '#ffc145', mult: 1.2, text: '×1.2 when the first submission lands.', when: (k) => k.tries === 1 },
    axe: { name: 'Backtrack Axe', shape: 'axe', c: ['#ff6b4a', '#ffd166'], a: '#ffc145', mult: 1.2, text: '×1.2 when you win after a miss.', when: (k) => k.tries > 1 },
    staff: { name: 'Recursion Staff', shape: 'staff', c: ['#46c98b', '#d5ffe9'], a: '#ffc145', mult: 1.2, text: '×1.2 when you win a dare.', when: (k) => k.dare },
    bow: { name: 'Greedy Bow', shape: 'bow', c: ['#ffc145', '#fff3c9'], a: '#ff6b4a', mult: 1.25, text: '×1.25 in under half the speedrun time.', when: (k) => k.mins <= CS.TIERS[k.tier].par / 2 },
    dagger: { name: 'Dijkstra’s Edge', shape: 'sword', c: ['#38b8a8', '#c6fff7'], a: '#e0d3b8', mult: 1.2, text: '×1.2 on a streak of 3 days or more.', when: (k) => k.streak >= 3 },
    katana: { name: 'Midnight Katana', shape: 'sword', c: ['#2a77ab', '#8fd4ff'], a: '#ff6b4a', mult: 1.25, text: '×1.25 between 10 pm and 5 am.', when: (k) => night(k.at) },
    constant: { name: 'O(1) Greatsword', shape: 'sword', c: ['#ffe27a', '#ffffff'], a: '#ff5d4a', mult: 1.3, legendary: true, text: '×1.3 on everything. Legendary.', when: () => true },
  };
  function weaponArt(id) {
    const w = WEAPONS[id] || WEAPONS.twig;
    const code = { '.': 0, b: 1, g: 2, a: 3, l: 4 };
    const blank = Array(14).fill(0);
    const grid = [blank, ...SHAPES[w.shape].map((r) => [0, ...[...r].map((c) => code[c]), 0]), blank];
    return { grid: CS.outline(grid), palette: { 1: w.c[0], 2: '#a0692f', 3: w.a, 4: w.c[1], 5: '#080506' } };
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
