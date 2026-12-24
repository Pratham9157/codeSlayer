// Draws a unique monster for every problem: one of 16 hand-drawn creatures, dressed up with
// seeded eyes, mouth, markings, headgear and colours. Each type has a signature feature and power.
(function (root) {
  'use strict';
  if (typeof module !== 'undefined' && !root.CS) require('./core.js');
  const CS = root.CS;
  const N1 = ['Glo', 'Mur', 'Zog', 'Bli', 'Kra', 'Wub', 'Pof', 'Gri', 'Sno', 'Vex', 'Tho', 'Quib', 'Dro', 'Fiz', 'Yar', 'Nub'];
  const N2 = ['bble', 'goth', 'zik', 'mok', 'rax', 'nip', 'dle', 'lump', 'wick', 'tor', 'gus', 'pox', 'fang', 'bert'];
  const EP = ['of Edge Cases', 'the Off-by-One', 'Eater of Pointers', 'the Unsorted', 'of the Hidden Test', 'the Quadratic', 'Lord of Overflow', 'the Unindexed', 'the Recursive', 'Hoarder of Heaps', 'the Null', 'of Infinite Loops'];
  // [body, shade, accent]: rot, bone, bruise, dried blood and ash
  const COLORS = [
    ['#8f2f2a', '#541618', '#d9b26a'], ['#6f8a3c', '#3c4f22', '#c9d36a'], ['#4e6c80', '#2a3d4c', '#a8d0c8'], ['#a8812f', '#614617', '#7b1e1e'],
    ['#b07a72', '#6e3f42', '#e6d2a8'], ['#7d8f5a', '#46532f', '#8c3b52'], ['#cfc4a2', '#857a5c', '#8a2b22'], ['#3f7a6c', '#1f443d', '#d6a545'],
    ['#6d5586', '#3b2a50', '#a9c25a'], ['#57606e', '#2f3540', '#c4512d'], ['#74202b', '#3f0e17', '#cfc4a2'], ['#7a5236', '#432a1a', '#9db04a'],
    ['#9aa39c', '#555e58', '#7c2836'], ['#3d4a78', '#1f2747', '#c9a13b'], ['#a3562a', '#5c2b12', '#d8cfa8'], ['#5a4550', '#30222a', '#d06a2c'],
  ];
  const GLOW = ['#ff2b1f', '#ff2b1f', '#ffb01f', '#e8ff4a', '#f4f1e0'];
  const EYES = ['round', 'angry', 'cyclops', 'sleepy', 'triple', 'wide'];
  const MOUTHS = ['jagged', 'fangs', 'grin', 'gasp', 'jagged', 'stitched'];
  const MARKS = ['none', 'none', 'spots', 'stripes', 'belly', 'dipped'];

  // Left half of each creature, mirrored to 18x18. b body, s shade, a accent, w white, k dark.
  // eye and mouth are rows; eyes, mouths and marks narrow the choices where the shape needs it.
  const SPECIES = {
    slime: { ownMouth: true, eye: 9, mouth: 13, art: '......... ......... ......... ......... .......bb .......bb ......bbb .....bbbb ....bbbbb ...bbbbbb ..bbbbbbb ..bbbbbbb .bbbbbbbb .bbbbbbbb bbbbbbbbb bbbbbbbbb sssssssss .ss.sss.s' },
    ghost: { ownMouth: true, eye: 5, mouth: 10, art: '......... .....bbbb ...bbbbbb ..bbbbbbb ..bbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbbbbbb .bbbsbbbs .bb..bb.. .s...s...', bare: true },
    bat: { ownMouth: true, eye: 5, mouth: 9, marks: ['none', 'belly'], art: '......... .....b... a....bb.. aa...bbbb aaa..bbbb aaaabbbbb ssaabbbbb ssssbbbbb sasssbbbb s.sssbbbb s.s.sbbbb ..s..sbbb ......sbb .......ss ......a.. ......a.. ......... .........', bare: true },
    spider: { eye: 5, mouth: 10, eyes: ['eight'], marks: ['none'], mouths: ['fangs', 'jagged', 'flat'], art: '......... ......... ..ss..... .s..s.... s...s.bbb s..s.bbbb ...sbbbbb .ss.bbbbb s..sbbbbb s..sbbbbb ..s.bbbbb .s.sbbbbb s..s.bbbb s.s...sss ..s...... .s....... .s....... .........' },
    mushroom: { eye: 10, mouth: 15, eyes: ['apart', 'drowsy'], mouths: ['flat'], marks: ['none', 'dipped'], art: '......... .....aaaa ...aaaaaa ..aawwaaa .aaawwaaa aaaaaaaaw awwaaaaaw awwaaaaaa aaaaaaaaa .ssssssss ....bbbbb ....bbbbb ...bbbbbb ...bbbbbb ...bbbbbb ...bbbbbb ....bb.bb ...sss...', bare: true },
    octopus: { eye: 4, mouth: 8, ownMouth: true, art: '......... .....bbbb ...bbbbbb ..bbbbbbb ..bbbbbbb ..bbbbbbb ..bbbbbbb ..bbbbbbb ...bbbbbb ...bbbbbb ..bbbbbbb bbb.bb.bb b..bb..bb b..b..bb. .b.b..b.. ...bb..b. ....a..a. .........' },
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
    slime: (box) => { box(12, 4, 3, 5, 5); [[12, 4], [12, 6], [14, 5]].forEach(([y, x]) => box(y, x, 1, 1, 6)); box(13, 7, 5, 2, 8); box(13, 8, 4, 1, 7); box(10, 3, 1, 1, 4); box(15, 2, 1, 2, 4); }, // maw, long tongue, half-digested bones
    ghost: (box) => { box(9, 5, 6, 4, 5); box(8, 6, 1, 3, 5); [[8, 7], [9, 5], [14, 6], [14, 8]].forEach(([y, x]) => box(y, x, 1, 1, 6)); }, // screaming mouth
    bat: (box) => { box(9, 5, 2, 4, 5); box(9, 6, 4, 1, 6); box(13, 6, 1, 1, 7); box(9, 8, 1, 1, 6); }, // giant fangs
    mushroom: (box) => { box(12, 7, 3, 2, 3); box(13, 6, 1, 1, 3); box(14, 7, 1, 1, 5); box(15, 5, 1, 4, 5); }, // big rotten nose
    octopus: (box) => { box(7, 5, 4, 4, 5); box(7, 6, 1, 3, 3); box(8, 7, 1, 2, 3); box(10, 7, 1, 2, 3); [[7, 5], [10, 6]].forEach(([y, x]) => box(y, x, 1, 1, 6)); }, // snapping beak
    robot: (box) => { box(0, 7, 1, 2, 3); }, // warning light
    cactus: (box) => { [2, 7, 10, 12].forEach((y) => box(y, 3, 1, 1, 4)); box(5, 2, 1, 1, 4); box(9, 0, 1, 1, 4); }, // spines
    dragon: (box) => { box(6, 5, 2, 4, 1); box(6, 6, 1, 1, 5); box(8, 4, 2, 5, 5); [[8, 4], [8, 6], [8, 8], [9, 5], [9, 7]].forEach(([y, x]) => box(y, x, 1, 1, 6)); }, // snout full of teeth
    golem: (box) => { box(2, 5, 1, 4, 5); box(4, 6, 1, 1, 6); }, // one long eyebrow, tusks
    cat: (box) => { box(8, 0, 1, 3, 4); box(12, 0, 1, 3, 4); box(9, 8, 1, 1, 3); box(9, 3, 1, 1, 5); box(10, 3, 2, 6, 5); [[10, 4], [10, 6], [10, 8], [11, 5], [11, 7]].forEach(([y, x]) => box(y, x, 1, 1, 6)); }, // whiskers and a grin too wide for its face
    centipede: (box) => { box(6, 6, 3, 3, 5); box(6, 3, 2, 1, 3); box(8, 4, 1, 2, 3); box(9, 5, 1, 2, 3); [[6, 7], [8, 8]].forEach(([y, x]) => box(y, x, 1, 1, 6)); }, // huge pincers
    flame: (box) => { box(11, 3, 1, 1, 5); box(12, 3, 3, 6, 5); [[12, 4], [12, 6], [12, 8], [14, 5], [14, 7]].forEach(([y, x]) => box(y, x, 1, 1, 6)); }, // lantern grin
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

  // Grid values: 0 empty, 1 body, 2 shade, 3 accent, 4 bone, 5 dark, 6 tooth, 7 blood, 8 dark blood, 9 glowing eye, 10 eyeball
  function monster(key, tier) {
    const r = CS.rng(CS.hash(key)), pick = (a) => CS.pick(r, a);
    const name = pick(N1) + pick(N2);
    const title = pick(EP);
    const shiny = r() < 1 / 12;
    const species = pick(NAMES), sp = SPECIES[species];
    const colors = shiny ? ['#e0b040', '#8a6114', '#7df0e0'] : [...pick(COLORS)];
    const glow = shiny ? '#7df0e0' : pick(GLOW);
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
    if (eyes === 'round') { box(e, 5, 3, 2, 5); put(e + 1, 6, 9); }
    if (eyes === 'wide') { box(e, 4, 3, 3, 5); put(e + 1, 5, 9); }
    if (eyes === 'angry') { box(e, 4, 1, 2, 5); box(e + 1, 4, 1, 4, 5); box(e + 2, 5, 1, 3, 5); put(e + 1, 5, 9); put(e + 2, 6, 9); }
    if (eyes === 'sleepy') { box(e + 1, 4, 2, 4, 5); box(e + 2, 5, 1, 2, 9); }
    if (eyes === 'cyclops') { box(e, 5, 3, 1, 5); box(e, 6, 3, 3, 10); put(e, 6, 7); put(e + 2, 7, 7); box(e, 8, 3, 1, 5); }
    if (eyes === 'triple') { box(e + 1, 5, 3, 2, 5); put(e + 2, 6, 9); box(e - 1, 8, 2, 1, 5); put(e, 8, 9); }
    if (eyes === 'giant') { box(e - 2, 6, 7, 3, 10); box(e - 1, 5, 5, 1, 10); box(e, 7, 3, 2, 3); box(e - 1, 8, 5, 1, 5); [[-2, 6], [-1, 6], [1, 5], [3, 6], [4, 7]].forEach(([y, x]) => put(e + y, x, 7)); }
    if (eyes === 'hollow') { box(e, 4, 4, 3, 5); put(e + 2, 5, 9); }
    if (eyes === 'eight') [[4, 7], [5, 5], [7, 6], [8, 4]].forEach(([y, x]) => { put(y, x, 9); put(y + 1, x, 5); });
    if (eyes === 'lantern') { put(7, 4, 5); box(8, 4, 1, 2, 5); box(9, 4, 1, 3, 5); box(10, 4, 1, 4, 5); put(9, 5, 9); put(10, 5, 9); }
    if (eyes === 'apart') { box(e, 4, 2, 2, 5); put(e + 1, 5, 9); }
    if (eyes === 'drowsy') { box(e, 4, 2, 3, 5); box(e + 1, 4, 1, 2, 9); }
    if (eyes === 'small') { box(e + 1, 5, 1, 3, 5); put(e + 1, 6, 9); }
    if (eyes === 'stalk') { box(3, 6, 3, 2, 10); put(3, 6, 7); put(5, 7, 7); box(3, 7, 2, 1, 5); }

    const m = sp.mouth;
    if (m && !sp.ownMouth) {
      // Mouths only cut into the creature, never past its edge.
      const bite = (y, x, hh, ww, v) => { for (let a = 0; a < hh; a++) for (let b = 0; b < ww; b++) if (half[y + a] && half[y + a][x + b]) put(y + a, x + b, v); };
      const teeth = (...at) => at.forEach(([y, x]) => bite(m + y, x, 1, 1, 6));
      if (mouth === 'flat' || mouth === 'stitched') { bite(m, 4, 1, 5, 5); if (mouth === 'stitched') [5, 7].forEach((x) => { bite(m - 1, x, 3, 1, 5); }); else teeth([0, 6], [0, 8]); }
      if (mouth === 'fangs') { bite(m, 5, 2, 4, 5); teeth([0, 5], [1, 5], [0, 8]); }
      if (mouth === 'grin') { bite(m - 1, 4, 1, 1, 5); bite(m, 4, 2, 5, 5); teeth([0, 5], [0, 7], [1, 6], [1, 8]); }
      if (mouth === 'gasp') { bite(m - 1, 6, 4, 3, 5); teeth([-1, 6], [-1, 8], [2, 7]); }
      if (mouth === 'jagged') { bite(m, 4, 3, 5, 5); teeth([0, 4], [0, 6], [0, 8], [2, 5], [2, 7]); }
    }
    if (FEATURE[species]) FEATURE[species](box);

    const blank = Array(20).fill(0);
    const grid = [blank.slice(), ...half.map((row) => [0, ...row, ...[...row].reverse(), 0]), blank.slice()];
    roughen(grid, r);
    bleed(grid, r, sp.mouth || sp.eye);
    return { name, title, shiny, species, grid: CS.outline(grid), palette: { 1: colors[0], 2: colors[1], 3: colors[2], 4: '#d8cfae', 5: '#080506', 6: '#e8dcae', 7: '#c4101c', 8: '#6e0710', 9: glow, 10: '#d9d2bd' } };
  }

  const near = (g, y, x) => [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([a, b]) => g[y + a] && g[y + a][x + b]).length;
  // Break the clean mirror image: chipped edges, dithered shadow and grime.
  function roughen(g, r) {
    const chips = [];
    for (let y = 1; y < 19; y++) for (let x = 1; x < 19; x++) {
      if (g[y][x] !== 1 && g[y][x] !== 2) continue;
      if (near(g, y, x) === 3 && r() < 0.16) chips.push([y, x]);
      if (g[y][x] === 1 && (((x + y) % 2 === 0 && (y > 12 || x > 13)) || r() < 0.1)) g[y][x] = 2;
    }
    chips.forEach(([y, x]) => { if (near(g, y, x) === 3) g[y][x] = 0; });
  }
  // A run of blood down whatever solid flesh is below (y, x).
  function drip(g, y, x, n) {
    for (let i = 0; i < n && g[y + i] && [1, 2, 3, 7, 8].includes(g[y + i][x]); i++) g[y + i][x] = i === n - 1 ? 8 : 7;
  }
  function bleed(g, r, mouthRow) {
    // from the mouth
    for (let i = 0; i < 3; i++) {
      const x = 6 + Math.floor(r() * 8);
      let y = mouthRow + 1;
      while (y < 18 && ![5, 6].includes(g[y][x])) y++;
      while (y < 18 && [5, 6].includes(g[y][x])) y++;
      if (y < mouthRow + 7) drip(g, y, x, 2 + Math.floor(r() * 3));
    }
    // a few stained teeth
    g.forEach((row) => row.forEach((v, x) => { if (v === 6 && r() < 0.2) row[x] = 7; }));
    // one old wound, on one side only
    const wy = 3 + Math.floor(r() * 12), wx = r() < 0.5 ? 3 + Math.floor(r() * 3) : 14 + Math.floor(r() * 3);
    [[0, 0], [1, 0], [1, 1], [2, 1]].forEach(([a, b]) => { const row = g[wy + a]; if (row && [1, 2, 3].includes(row[wx + b])) row[wx + b] = b ? 8 : 7; });
  }
  // The same monster as it looks at the given health: the lower it is, the more it bleeds.
  function wounded(m, hp) {
    const g = m.grid.map((row) => row.slice()), r = CS.rng(CS.hash(m.name + m.species));
    const cuts = Math.round((100 - hp) / 9);
    for (let i = 0; i < cuts; i++) {
      for (let tries = 0; tries < 12; tries++) {
        const y = 2 + Math.floor(r() * 14), x = 2 + Math.floor(r() * 16);
        if (![1, 2, 3].includes(g[y][x])) continue;
        drip(g, y, x, 2 + Math.floor(r() * 4));
        break;
      }
    }
    return { ...m, grid: g };
  }

  Object.assign(CS, { monster, wounded, SPECIES: NAMES, TRAITS, traitOf, heartsOf });
  if (typeof module !== 'undefined') module.exports = CS;
})(globalThis);
