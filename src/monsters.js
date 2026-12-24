// Draws a unique monster for every problem: one of 16 hand-drawn creatures, dressed up with
// seeded eyes, mouth, markings, headgear and colours. Each type has a signature feature and power.
(function (root) {
  'use strict';
  if (typeof module !== 'undefined' && !root.CS) require('./core.js');
  const CS = root.CS;
  const N1 = ['Glo', 'Mur', 'Zog', 'Bli', 'Kra', 'Wub', 'Pof', 'Gri', 'Sno', 'Vex', 'Tho', 'Quib', 'Dro', 'Fiz', 'Yar', 'Nub'];
  const N2 = ['bble', 'goth', 'zik', 'mok', 'rax', 'nip', 'dle', 'lump', 'wick', 'tor', 'gus', 'pox', 'fang', 'bert'];
  const EP = ['of Edge Cases', 'the Off-by-One', 'Eater of Pointers', 'the Unsorted', 'of the Hidden Test', 'the Quadratic', 'Lord of Overflow', 'the Unindexed', 'the Recursive', 'Hoarder of Heaps', 'the Null', 'of Infinite Loops'];
  // [body, shade, accent]
  const COLORS = [
    ['#ff6b4a', '#c0392b', '#ffd166'], ['#46c98b', '#1f7a50', '#f6f07a'], ['#4fb3e8', '#23689a', '#ff9f6b'], ['#f2b632', '#b06f10', '#e8563f'],
    ['#f08bb8', '#b04a7c', '#8ce0d0'], ['#a6d13a', '#5f8a18', '#f2557f'], ['#efe6cf', '#a8977a', '#e8563f'], ['#2fb5a5', '#166b63', '#ffc857'],
    ['#9a7be0', '#5d409e', '#b8f26b'], ['#5a6b8c', '#333f5c', '#5ff0e0'], ['#d8433f', '#8a1f2b', '#f7f3e3'], ['#b9774a', '#74431f', '#9fe06b'],
    ['#c9d6e2', '#7c8ea3', '#ff5d8f'], ['#3f6fe0', '#243f94', '#ffe14d'], ['#e07b2e', '#94440f', '#6fe3ff'], ['#6d5a6e', '#3f3044', '#ff9a3d'],
  ];
  const EYES = ['round', 'angry', 'cyclops', 'sleepy', 'triple', 'wide'];
  const MOUTHS = ['flat', 'fangs', 'grin', 'gasp', 'jagged', 'tongue'];
  const MARKS = ['none', 'none', 'spots', 'stripes', 'belly', 'dipped'];

  // Left half of each creature, mirrored to 18x18. b body, s shade, a accent, w white, k dark.
  // eye and mouth are rows; eyes, mouths and marks narrow the choices where the shape needs it.
  const SPECIES = {
    slime: { ownMouth: true, eye: 9, mouth: 13, art: '......... ......... ......... ......... .......bb .......bb ......bbb .....bbbb ....bbbbb ...bbbbbb ..bbbbbbb ..bbbbbbb .bbbbbbbb .bbbbbbbb bbbbbbbbb bbbbbbbbb sssssssss .ss.sss.s' },
    ghost: { ownMouth: true, eye: 5, mouth: 10, art: '......... .....bbbb ...bbbbbb ..bbbbbbb ..bbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbsbbbs .bb..bb.. .s...s...', bare: true },
    bat: { ownMouth: true, eye: 5, mouth: 9, marks: ['none', 'belly'], art: '......... .....b... a....bb.. aa...bbbb aaa..bbbb aaaabbbbb ssaabbbbb ssssbbbbb sasssbbbb s.sssbbbb s.s.sbbbb ..s..sbbb ......sbb .......ss ......a.. ......a.. ......... .........', bare: true },
    spider: { eye: 5, mouth: 10, eyes: ['eight'], marks: ['none'], mouths: ['fangs', 'jagged', 'flat'], art: '......... ......... ..ss..... .s..s.... s...s.bbb s..s.bbbb ...sbbbbb .ss.bbbbb s..sbbbbb s..sbbbbb ..s.bbbbb .s.sbbbbb s..s.bbbb s.s...sss ..s...... .s....... .s....... .........' },
    mushroom: { eye: 10, mouth: 15, eyes: ['apart', 'drowsy'], mouths: ['flat'], marks: ['none', 'dipped'], art: '......... .....aaaa ...aaaaaa ..aawwaaa .aaawwaaa aaaaaaaaw awwaaaaaw awwaaaaaa aaaaaaaaa .ssssssss ....bbbbb ....bbbbb ...bbbbbb ...bbbbbb ...bbbbbb ...bbbbbb ....bb.bb ...sss...', bare: true },
    octopus: { ownMouth: true, eye: 4, mouth: 8, art: '......... .....bbbb ...bbbbbb ..bbbbbbb ..bbbbbbb ..bbbbbbb ..bbbbbbb ..bbbbbbb ...bbbbbb ...bbbbbb ..bbbbbbb bbb.bb.bb b..bb..bb b..b..bb. .b.b..b.. ...bb..b. ....a..a. .........' },
    skull: { eye: 5, mouth: 0, eyes: ['hollow'], marks: ['none'], art: '...a....a ..aa.a.aa ..aaaaaaa ...bbbbbb ..bbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .sbbbbbbb ..sbbbbbk ...sbbbbk ....bbbbb ....bkbkb ....bkbkb .....bbbb ......... .........', bare: true },
    robot: { eye: 4, mouth: 7, mouths: ['jagged', 'flat'], marks: ['none'], art: '........a ........s ...bbbbbb ...bbbbbb .a.bbbbbb .a.bbbbbb .a.bbbbbb ...bbbbbb ...ssssss ......kkk .bbbbbbbb .s.bbbkkk .s.bbbkaw .s.bbbkkk .a.ssssss ....kk... ....bb... ...sss...', bare: true },
    beholder: { eye: 6, mouth: 13, eyes: ['giant'], art: '..w....w. ..a....a. w..s...s. a..s.bbbb .s.bbbbbb ..bbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb ..bbbbbbb ..bbbbbbb ...bbbbbb .....ssss ......... .........', bare: true },
    cactus: { eye: 5, mouth: 9, eyes: ['round', 'sleepy', 'cyclops', 'angry'], marks: ['none', 'spots'], art: '.......aa ......aaw ....bbbbb ....bbbbb ....bbbbb bb..bbbbb bb..bbbbb bb..bbbbb bbbbbbbbb .bbbbbbbb ....bbbbb ....bbbbb ....bbbbb ..aaaaaaa ..aaaaaaa ...ssssss ...ssssss ....sssss', bare: true },
    dragon: { ownMouth: true, eye: 4, mouth: 7, marks: ['none'], eyes: ['angry', 'round', 'sleepy'], art: '...a..... ...aa.... ....abbbb ....bbbbb ....bbbbb s...bbbbb ss..bbbbb sss.bbbbb ssss.bbbb sasssbbaa sasbbbaaa s.sbbbaaa s..bbbaaa ...bbbaaa ..bbbbaaa ..bbb.bbb ..bbb.... .aaa.....', bare: true },
    crab: { eye: 0, mouth: 10, eyes: ['stalk'], art: '......... ......... aa.a..... aa.aa.... aaaaa.... .aaa..... ..a...s.. ..a.bbbbb ..abbbbbb ..bbbbbbb ..bbbbbbb ..bbbbbbb .s.bbbbbb s.s.sssss s.s.s.... ..s.s.... ......... .........', bare: true },
    golem: { eye: 2, mouth: 5, eyes: ['small'], mouths: ['flat'], marks: ['spots', 'none'], art: '.....bbbb ....bbbbb ....bbbbb ....bbbbb ....bbbbb .bbbbbbbb bbbbbbbbb bbbbbbbbb bbbsbbbba bbbsbbbaa bbb.sbbba bb..sbbbb bb..sbbbb bbb.bbbbb bbb.bbbbb sss.bbb.. ....bbb.. ...ssss..', bare: true },
    cat: { ownMouth: true, eye: 6, mouth: 10, art: '......... .b....... .bb...... .bab..... .baabbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb ..bbbbbbb ....bbbbb ...bbbbbb ...bbbbaa ...bbbbaa ...bb.bbb ...aa.aa.', bare: true },
    centipede: { ownMouth: true, eye: 3, mouth: 7, marks: ['none', 'stripes'], art: '...a..... ....a.... ....bbbbb ....bbbbb ....bbbbb ....bbbbb ....bbbbb ....bbbbb .....ssss .a..bbbbb ..aabbbbb .....ssss .a..bbbbb ..aabbbbb .....ssss .a..bbbbb ..aabbbbb .....ssss', bare: true },
    flame: { ownMouth: true, eye: 8, mouth: 12, eyes: ['lantern'], marks: ['none'], art: '.......a. ...a...aa ...aa..aa a..aa.aaa a..aaaaab aa.aaaabb aaaaaabbb .aaaabbbb .aaabbbbb .aabbbbbb .aabbbbbb .aabbbbbb .aabbbbbb .aabbbbbb ..aabbbbb ...aabbbb .....aaaa .........', bare: true },
  };
  // Drawn last: the one thing you recognise each creature by. `box(row, col, height, width, colour)`.
  const FEATURE = {
    slime: (box) => { box(13, 4, 1, 5, 5); box(14, 7, 4, 2, 3); box(11, 3, 1, 1, 4); box(15, 2, 1, 1, 4); }, // huge drooling tongue
    ghost: (box) => { box(9, 6, 5, 3, 5); box(8, 7, 1, 2, 5); box(12, 7, 2, 2, 3); }, // screaming mouth
    bat: (box) => { box(9, 5, 1, 4, 5); box(10, 6, 4, 1, 6); }, // giant fangs
    mushroom: (box) => { box(12, 7, 3, 2, 3); box(13, 6, 1, 1, 3); box(12, 7, 1, 1, 4); }, // big round nose
    octopus: (box) => { box(8, 4, 1, 5, 5); box(7, 3, 1, 1, 5); box(9, 5, 1, 3, 5); box(10, 8, 1, 1, 3); }, // moustache
    robot: (box) => { box(0, 7, 1, 2, 3); }, // warning light
    cactus: (box) => { [2, 7, 10, 12].forEach((y) => box(y, 3, 1, 1, 4)); box(5, 2, 1, 1, 4); box(9, 0, 1, 1, 4); }, // spines
    dragon: (box) => { box(6, 5, 2, 4, 3); box(6, 6, 1, 1, 5); box(8, 5, 1, 4, 5); box(8, 6, 1, 1, 6); }, // snout and nostrils
    golem: (box) => { box(2, 5, 1, 4, 5); box(4, 6, 1, 1, 6); }, // one long eyebrow, tusks
    cat: (box) => { box(9, 0, 1, 4, 4); box(11, 0, 1, 4, 4); box(9, 8, 1, 1, 3); box(10, 8, 1, 1, 5); box(11, 6, 1, 2, 5); }, // whiskers
    centipede: (box) => { box(7, 5, 1, 4, 5); box(8, 6, 3, 2, 6); box(8, 8, 3, 1, 5); }, // buck teeth
    flame: (box) => { box(12, 4, 3, 5, 5); [[12, 5], [12, 7], [14, 6], [14, 8]].forEach(([y, x]) => box(y, x, 1, 1, 6)); }, // lantern grin
  };

  // What each creature does in a fight. `mult` applies to a first-time kill when `when` is true;
  // the other fields are read by the rules in core.js.
  const TRAITS = {
    slime: { type: 'Slime', name: 'Regrow', text: 'Heals 10 health after every miss. Pays ×1.1.', mult: 1.1, when: () => true, regrow: 10 },
    ghost: { type: 'Ghost', name: 'Haunt', text: 'Pays ×1.15 if you win after a miss.', mult: 1.15, when: (k) => k.tries > 1 },
    bat: { type: 'Bat', name: 'Night Hunter', text: 'Pays ×1.2 between 10 pm and 5 am.', mult: 1.2, when: (k) => { const h = new Date(k.at).getHours(); return h >= 22 || h < 5; } },
    spider: { type: 'Spider', name: 'Web of Dares', text: 'Pays ×1.2 extra if you win a dare.', mult: 1.2, when: (k) => k.dare },
    mushroom: { type: 'Mushroom', name: 'Respawn', text: 'Rematches pay 40% instead of 20%.', rematch: 0.4 },
    octopus: { type: 'Octopus', name: 'Many Hands', text: 'Your companion bonds twice as fast.', bond: 2 },
    skull: { type: 'Skull', name: 'Deadly', text: 'You only get 2 hearts. Pays ×1.25.', mult: 1.25, when: () => true, hearts: 2 },
    robot: { type: 'Robot', name: 'Clockwork', text: 'Pays ×1.2 within the speedrun time.', mult: 1.2, when: (k) => k.mins <= CS.TIERS[k.tier].par },
    beholder: { type: 'Beholder', name: 'All-Seeing', text: 'Pays ×1.15 if it never gets angry.', mult: 1.15, when: (k) => !k.enraged },
    cactus: { type: 'Cactus', name: 'Prickly', text: 'Your first miss costs 2 hearts. Pays ×1.2.', mult: 1.2, when: () => true, prickly: true },
    dragon: { type: 'Dragon', name: 'Hoarder', text: 'Always drops a weapon you don’t have yet.', hoard: true },
    crab: { type: 'Crab', name: 'Hard Shell', text: 'Pays ×1.15 if you crack it on the first try.', mult: 1.15, when: (k) => k.tries === 1 },
    golem: { type: 'Golem', name: 'Stone Skin', text: 'Takes half damage from failed runs. Pays ×1.1.', mult: 1.1, when: () => true, armor: true },
    cat: { type: 'Demon Cat', name: 'Nine Lives', text: 'It shares: you get 4 hearts.', hearts: 4 },
    centipede: { type: 'Centipede', name: 'Long Haul', text: 'Pays ×1.2 if the fight outlasts the speedrun time.', mult: 1.2, when: (k) => k.mins > CS.TIERS[k.tier].par },
    flame: { type: 'Flame', name: 'Kindling', text: 'Pays ×1.2 on a streak of 3 days or more.', mult: 1.2, when: (k) => k.streak >= 3 },
  };
  const traitOf = (key) => TRAITS[monster(key, 1).species];
  const heartsOf = (key) => traitOf(key).hearts || CS.HEARTS;

  const NAMES = Object.keys(SPECIES);
  const CODE = { '.': 0, b: 1, s: 2, a: 3, w: 4, k: 5 };

  // Grid values: 0 empty, 1 body, 2 shade, 3 accent, 4 white, 5 dark, 6 tooth
  function monster(key, tier) {
    const r = CS.rng(CS.hash(key)), pick = (a) => CS.pick(r, a);
    const name = pick(N1) + pick(N2);
    const title = pick(EP);
    const shiny = r() < 1 / 12;
    const species = pick(NAMES), sp = SPECIES[species];
    const colors = shiny ? ['#ffe27a', '#d99a1c', '#7df0e0'] : [...pick(COLORS)];
    if (!shiny && r() < 0.5) { const other = pick(COLORS)[2]; if (other !== colors[0]) colors[2] = other; }
    const eyes = pick(sp.eyes || EYES), mouth = pick(sp.mouths || MOUTHS), mark = pick(sp.marks || MARKS);
    const half = sp.art.split(' ').map((row) => [...row].map((c) => CODE[c]));
    const put = (y, x, v) => { if (y >= 0 && y < 18 && x >= 0 && x < 9) half[y][x] = v; };
    const skin = (y, x, v) => { if (half[y] && half[y][x] === 1) half[y][x] = v; };

    // markings only ever recolour skin
    const seed = Math.floor(r() * 5);
    for (let y = 0; y < 18; y++) for (let x = 0; x < 9; x++) {
      if (mark === 'spots' && (x * 3 + y * 2 + seed) % 7 === 0 && y % 2) skin(y, x, 3);
      if (mark === 'stripes' && (y + seed) % 4 === 0 && x < 7) skin(y, x, 2);
      if (mark === 'belly' && y >= sp.mouth && x > 5) skin(y, x, 3);
      if (mark === 'dipped' && y >= sp.mouth) skin(y, x, 2);
    }

    // headgear for creatures whose own shape leaves the head free; tougher ones always wear it
    if (!sp.bare) {
      const gear = tier >= 3 ? pick(['horns', 'spikes']) : pick(['none', 'none', 'horns', 'antenna', 'tuft']);
      const topAt = (x) => half.findIndex((row) => row[x] === 1 || row[x] === 3);
      const grow = (x, n, lean) => { const t = topAt(x); for (let i = 1; i <= n; i++) put(t - i, x - (lean && i > 1 ? 1 : 0), 3); };
      if (gear === 'horns') grow(6, 3, true);
      if (gear === 'antenna') { const t = topAt(7); put(t - 1, 7, 2); put(t - 2, 6, 2); put(t - 3, 6, 3); }
      if (gear === 'tuft') grow(8, 2);
      if (gear === 'spikes') { grow(8, 2); grow(6, 2); grow(4, 1); }
    }
    // Brutal monsters carry war paint wherever they have skin beside the face.
    if (tier >= 4) for (let y = 1; y < 17; y += 3) { const x = half[y].indexOf(1); if (x >= 0) put(y, x, 3); }

    const e = sp.eye;
    const box = (y, x, hh, ww, v) => { for (let a = 0; a < hh; a++) for (let b = 0; b < ww; b++) put(y + a, x + b, v); };
    if (eyes === 'round') { box(e, 5, 3, 2, 4); box(e + 1, 6, 2, 1, 5); }
    if (eyes === 'wide') { box(e, 4, 3, 3, 4); put(e + 1, 5, 5); }
    if (eyes === 'angry') { box(e + 1, 5, 2, 3, 4); put(e, 4, 5); put(e, 5, 5); put(e + 1, 6, 5); put(e + 1, 7, 5); put(e + 2, 6, 5); }
    if (eyes === 'sleepy') { box(e + 1, 5, 1, 3, 5); box(e + 2, 5, 1, 3, 4); put(e + 2, 6, 5); }
    if (eyes === 'cyclops') { box(e, 6, 3, 3, 4); box(e + 1, 8, 2, 1, 5); }
    if (eyes === 'triple') { box(e + 2, 5, 2, 2, 4); put(e + 3, 6, 5); box(e, 8, 2, 1, 4); put(e + 1, 8, 5); }
    if (eyes === 'giant') { box(e - 1, 6, 6, 3, 4); box(e, 5, 4, 1, 4); box(e, 7, 4, 2, 3); box(e + 1, 8, 2, 1, 5); }
    if (eyes === 'hollow') { box(e, 4, 4, 3, 5); box(e + 1, 5, 2, 1, 3); }
    if (eyes === 'eight') [[4, 7], [5, 5], [7, 6], [8, 4]].forEach(([y, x]) => { put(y, x, 4); put(y + 1, x, 5); });
    if (eyes === 'lantern') { put(8, 6, 5); box(9, 5, 1, 2, 5); box(10, 4, 1, 3, 5); put(10, 5, 3); }
    if (eyes === 'apart') { box(e, 4, 2, 2, 4); put(e + 1, 5, 5); }
    if (eyes === 'drowsy') { box(e, 4, 1, 2, 5); put(e + 1, 4, 4); put(e + 1, 5, 5); }
    if (eyes === 'small') { put(e + 1, 6, 4); put(e + 1, 7, 5); }
    if (eyes === 'stalk') { box(3, 6, 3, 2, 4); box(4, 7, 2, 1, 5); }

    const m = sp.mouth;
    if (m && !sp.ownMouth) {
      if (mouth === 'flat') box(m, 6, 1, 3, 5);
      if (mouth === 'fangs') { box(m, 5, 1, 4, 5); put(m + 1, 6, 6); }
      if (mouth === 'grin') { put(m - 1, 5, 5); box(m, 5, 1, 4, 5); box(m, 6, 1, 3, 6); box(m + 1, 6, 1, 3, 5); }
      if (mouth === 'gasp') box(m - 1, 8, 3, 1, 5);
      if (mouth === 'jagged') { box(m, 5, 1, 4, 5); put(m, 6, 6); put(m, 8, 6); }
      if (mouth === 'tongue') { box(m, 6, 1, 3, 5); box(m + 1, 8, 1, 1, 3); }
    }

    if (FEATURE[species]) FEATURE[species](box);

    const blank = Array(20).fill(0);
    const grid = [blank, ...half.map((row) => [0, ...row, ...[...row].reverse(), 0]), blank];
    return { name, title, shiny, species, grid: CS.outline(grid), palette: { 1: colors[0], 2: colors[1], 3: colors[2], 4: '#fffdf4', 5: '#0b1715', 6: '#fffdf4' } };
  }

  Object.assign(CS, { monster, SPECIES: NAMES, TRAITS, traitOf, heartsOf });
  if (typeof module !== 'undefined') module.exports = CS;
})(globalThis);
