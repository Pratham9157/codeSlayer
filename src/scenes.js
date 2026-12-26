// The fight you see when a monster dies. Every weapon kills the way its algorithm works, every creature
// fights back in its own way, and every site is its own arena (arenas.js).
(function () {
  'use strict';
  const CS = globalThis.CS;
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const one = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  // The same colour, light enough to read on a dark picture.
  const readable = (hex) => { let c = rgb(hex); while (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 165) c = c.map((x) => x + (255 - x) * 0.12); return `rgb(${c.map(Math.round).join(',')})`; };
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
  const EASE = { line: (p) => p, in: (p) => p * p * p, out: (p) => 1 - (1 - p) ** 3, both: (p) => (p < 0.5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2), back: (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2 };
  const BIG = 80; // a monster's size in scene pixels

  // ---- sprites ----
  // Doubles a drawing the way old emulators did (EPX): finer edges, same picture.
  function finer(g) {
    const n = g.length, o = Array.from({ length: n * 2 }, () => Array(n * 2).fill(0)), at = (y, x) => (g[y] && g[y][x]) || 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const p = g[y][x], a = at(y - 1, x), b = at(y, x + 1), c = at(y, x - 1), d = at(y + 1, x);
      o[y * 2][x * 2] = c === a && c !== d && a !== b ? a : p; o[y * 2][x * 2 + 1] = a === b && a !== c && b !== d ? b : p;
      o[y * 2 + 1][x * 2] = d === c && d !== b && c !== a ? c : p; o[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== c ? d : p;
    }
    return o;
  }
  // A drawing with a surface, so that lamps can shine on it: it bulges towards the middle.
  function sprite(m, times) {
    let g = m.grid;
    for (let i = 0; i < times; i++) g = finer(g);
    const n = g.length, cv = sheet(n, n), c = cv.getContext('2d'), img = c.createImageData(n, n);
    const base = new Float32Array(n * n * 3), on = new Uint8Array(n * n), nx = new Float32Array(n * n), ny = new Float32Array(n * n), nz = new Float32Array(n * n), eyes = [];
    let deep = new Float32Array(n * n);
    g.forEach((row, y) => row.forEach((v, x) => {
      if (!v) return;
      const i = y * n + x;
      on[i] = v === 9 ? 2 : 1; deep[i] = 99;
      base.set(rgb(m.palette[!CS.blood && (v === 7 || v === 8) ? 2 : v]), i * 3);
      if (v === 9 && x % 3 === 0 && y % 3 === 0) eyes.push([x, y]);
    }));
    const h = (y, x) => (y < 0 || x < 0 || y >= n || x >= n ? 0 : deep[y * n + x]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on[y * n + x]) deep[y * n + x] = Math.min(deep[y * n + x], h(y - 1, x) + 1, h(y, x - 1) + 1);
    for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) if (on[y * n + x]) deep[y * n + x] = Math.min(deep[y * n + x], h(y + 1, x) + 1, h(y, x + 1) + 1);
    // Half of the outline is enough at this size.
    if (times) for (let i = 0; i < n * n; i++) if (g[Math.floor(i / n)][i % n] === 5 && deep[i] <= n / 40) { on[i] = 0; deep[i] = 0; }
    const round = n / 7;
    deep = deep.map((d) => Math.sqrt(1 - (1 - Math.min(d, round) / round) ** 2) * round * 0.9);
    deep = deep.map((d, i) => (on[i] ? (d * 2 + (deep[i - 1] || 0) + (deep[i + 1] || 0) + (deep[i - n] || 0) + (deep[i + n] || 0)) / 6 : 0));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, dx = h(y, x - 1) - h(y, x + 1), dy = h(y - 1, x) - h(y + 1, x), l = Math.hypot(dx, dy, 1.4);
      nx[i] = dx / l; ny[i] = dy / l; nz[i] = 1.4 / l;
    }
    const flat = sheet(n, n), fc = flat.getContext('2d');
    fc.fillStyle = '#fff'; on.forEach((v, i) => { if (v) fc.fillRect(i % n, Math.floor(i / n), 1, 1); });
    const tints = {};
    return {
      n, cv, base, on, eyes,
      // The whole shape in one colour.
      tint(col) {
        if (tints[col]) return tints[col];
        const t = tints[col] = sheet(n, n), x = t.getContext('2d');
        x.drawImage(flat, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, n, n);
        return t;
      },
      // lamps: { x, y, z, r, c: [r, g, b] } in the sprite's own pixels
      light(air, lamps, flash = 0) {
        const d = img.data;
        for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
          if (!on[i]) continue;
          let r = air[0], gr = air[1], b = air[2];
          if (on[i] === 2) r = gr = b = 1.5;
          else for (const l of lamps) {
            const dx = l.x - x, dy = l.y - y, far = dx * dx + dy * dy, dot = (nx[i] * dx + ny[i] * dy + nz[i] * l.z) / Math.sqrt(far + l.z * l.z);
            if (dot <= 0) continue;
            const k = Math.ceil(dot * 5 / (1 + far / (l.r * l.r))) / 5; // in steps, as if painted
            r += l.c[0] * k; gr += l.c[1] * k; b += l.c[2] * k;
          }
          r = 1.5 * r / (1 + r * 0.32); gr = 1.5 * gr / (1 + gr * 0.32); b = 1.5 * b / (1 + b * 0.32); // bright, never burnt out
          const q = i * 4, p = i * 3;
          d[q] = lerp(base[p] * r, 255, flash); d[q + 1] = lerp(base[p + 1] * gr, 255, flash); d[q + 2] = lerp(base[p + 2] * b, 255, flash); d[q + 3] = 255;
        }
        c.putImageData(img, 0, 0);
      },
    };
  }

  // ---- how each creature fights back: [attack, colour, ...] ----
  const FOES = {
    slime: ['lob', '#9bff4a', 4], octopus: ['lob', '#b06bff', 5], golem: ['lob', '#b9a88c', 9], skull: ['lob', '#fff3d0', 5],
    dragon: ['breath', '#ff8a2a'], flame: ['breath', '#ffb52e'], centipede: ['breath', '#a8ff3a'], mushroom: ['breath', '#e08bff'],
    robot: ['beam', '#ff3b30', 3], beholder: ['beam', '#ff4fd8', 9],
    cactus: ['spray', '#e8ffb0'], spider: ['spray', '#ffffff'],
    cat: ['claw', '#ff5d6c'], crab: ['claw', '#ffb08a'],
    bat: ['shriek', '#c08bff'], ghost: ['shriek', '#a8f0ff'],
  };
  const ATTACK = {
    lob(S, t, col, size) {
      for (let i = 0; i < 4; i++) S.at(t + 0.12 + i * 0.09, () => {
        const T = 0.34, g = 700, x = S.m.x - 22, y = S.m.y - 4;
        S.add({ x, y, vx: (S.home.x + 8 - x) / T, vy: (S.home.y + rnd(-14, 14) - y) / T - g * T / 2, g, c: col, s: size, glow: 14, foe: true, ttl: 2, trail: true });
        S.m.sx = 1.12; S.m.sy = 0.88;
      });
      S.cue(t + 0.12, 'spit'); S.cue(t + 0.3, 'spit');
    },
    breath(S, t, col) {
      S.during(t + 0.1, t + 0.55, () => {
        for (let i = 0; i < 4; i++) S.add({ x: S.m.x - 24, y: S.m.y + rnd(-4, 6), vx: rnd(-330, -230), vy: rnd(-46, 40), g: -30, c: one([col, col, '#fff2c4']), s: one([2, 3, 4]), glow: 13, foe: true, ttl: rnd(0.4, 0.8) });
        S.lamp(S.m.x - 40, S.m.y, col, 1.2, 0.08);
      });
      S.cue(t + 0.08, 'roar');
    },
    beam(S, t, col, wide) {
      const eye = () => { const e = S.m.art.eyes[0] || [BIG / 2, 28]; return [S.m.x - BIG / 2 + e[0], S.m.y - BIG / 2 + e[1]]; };
      S.during(t, t + 0.22, (p) => { const [x, y] = eye(); S.glow(x, y, 26 * p, col, 0.9); S.lamp(x, y, col, p, 0.05); });
      S.at(t + 0.22, () => { const [x, y] = eye(); S.beams.push({ x0: x, y0: y, x1: S.home.x + 10, y1: S.home.y, w: wide, c: col, age: 0, ttl: 0.36 }); });
      S.during(t + 0.24, t + 0.56, () => { S.block(S.home.x + 12, S.home.y, col); S.shake = Math.max(S.shake, 1.5); });
      S.cue(t + 0.2, 'beam');
    },
    spray(S, t, col) {
      for (let i = 0; i < 14; i++) S.at(t + 0.12 + i * 0.022, () => S.add({ x: S.m.x - 20, y: S.m.y + rnd(-24, 18), vx: rnd(-520, -420), vy: rnd(-40, 40), g: 0, c: col, s: 2, long: 7, glow: 7, foe: true, ttl: 1 }));
      S.cue(t + 0.12, 'darts');
    },
    claw(S, t, col) {
      S.tween(S.m, t + 0.08, 0.14, { x: S.home.x + 52 }, 'in');
      S.at(t + 0.2, () => { for (const k of [-9, 0, 9]) S.slash(S.home.x + 40 + k, S.home.y - 34, S.home.x + 4 + k, S.home.y + 26, col, 4, 0.3, 0.3); S.shake = 5; for (let i = 0; i < 4; i++) S.block(S.home.x + 14, S.home.y + rnd(-14, 14), col); });
      S.tween(S.m, t + 0.34, 0.26, { x: S.m.home }, 'out');
      S.cue(t + 0.14, 'claw');
    },
    shriek(S, t, col) {
      for (let i = 0; i < 4; i++) S.at(t + 0.1 + i * 0.09, () => S.waves.push({ x: S.m.x - 18, y: S.m.y - 2, r: 8, v: 300, c: col, age: 0, ttl: 0.36, side: true }));
      S.during(t + 0.3, t + 0.58, () => { if (Math.random() < 0.5) S.block(S.home.x + 12, S.home.y + rnd(-20, 20), col); });
      S.cue(t + 0.1, 'shriek');
    },
  };

  // ---- what each weapon is made of: what drifts off it all the time, and what it does when it kills ----
  const BITS = {
    leaf: [['..##', '.###', '###.', '#...'], ['.....', '.###.', '#####', '.....'], ['##..', '###.', '.###', '...#'], ['.##.', '.##.', '.##.', '.#..']], zero: [['###', '#.#', '#.#', '#.#', '###']], one: [['.#.', '##.', '.#.', '.#.', '###']],
    coin: [['.###.', '#####', '#####', '#####', '.###.'], ['.##.', '####', '####', '####', '.##.'], ['#', '#', '#', '#', '#'], ['.##.', '####', '####', '####', '.##.']],
    star: [['#'], ['.#.', '###', '.#.'], ['..#..', '..#..', '##.##', '..#..', '..#..'], ['.#.', '###', '.#.']], frame: [['#####', '#...#', '#...#', '#...#', '#####'], ['###', '#.#', '###'], ['#']],
  };
  const FIRE = ['#ff4a1c', '#ff8a2e', '#ffc145', '#fff0b0'];
  const ELEMENTS = {
    twig: { // leaves
      rate: 9, air: (S, x, y) => S.add({ x, y, vx: rnd(-40, 10), vy: rnd(-24, 6), g: 46, drag: 1, glyph: BITS.leaf, c: one(['#8fbf3a', '#d4ec8a', '#658a1d']), ttl: rnd(0.5, 1) }),
      kill(S) { for (let i = 0; i < 54; i++) { const a = rnd(0, TAU); S.add({ x: S.m.x, y: S.m.y, vx: Math.cos(a) * rnd(60, 230), vy: Math.sin(a) * rnd(60, 190), g: 20, drag: 0.8, spin: 4.5, glyph: BITS.leaf, c: one(['#8fbf3a', '#d4ec8a', '#658a1d', '#e8b04a']), ttl: rnd(0.6, 1.2) }); } },
      sound: 'leaves',
    },
    hammer: { // stone
      rate: 14, air: (S, x, y) => S.add({ x, y, vx: rnd(-24, 24), vy: rnd(-30, 10), g: 460, c: one(['#a79c8c', '#6d6357', '#e9e0d0', '#ff5d4a']), s: one([1, 2]), ttl: rnd(0.3, 0.6), floor: true }),
      kill(S, t) { const rocks = Array.from({ length: 9 }, (_, i) => ({ x: S.m.x + (i - 4) * 17 + rnd(-5, 5), h: rnd(26, 62) * (1 - Math.abs(i - 4) * 0.11), lean: (i - 4) * 0.09 })); S.during(t, t + 0.75, (p) => rocks.forEach((r) => S.rock(r.x, r.h * EASE.out(clamp(p * 5)) * (1 - EASE.in(clamp((p - 0.6) / 0.4))), r.lean))); },
    },
    spear: { // lightning, jumping from tip to tip
      rate: 16, air: (S, x, y, w) => { const u = rnd(-34, 20) * w.s, v = u + rnd(10, 24); S.bolt(w.x + Math.cos(w.a) * u, w.y + Math.sin(w.a) * u + rnd(-4, 4), w.x + Math.cos(w.a) * v, w.y + Math.sin(w.a) * v + rnd(-6, 6), 1, 0.07); },
      kill(S, t) { [0, 0.1, 0.22, 0.3].forEach((d, i) => S.at(t + d, () => { const x = S.m.x + [0, -34, 30, 6][i]; S.bolt(x + rnd(-40, 40), -4, x, S.floor, 3, 0.16); S.lamp(x, S.m.y, S.light, 2.6, 0.12); S.shake = Math.max(S.shake, 5); for (let k = 0; k < 9; k++) S.block(x, S.floor - 2, S.light); })); },
      sound: 'thunder',
    },
    scythe: { // shadow
      rate: 26, air: (S, x, y) => S.add({ x, y, vx: rnd(-14, 14), vy: rnd(-30, -6), g: -20, c: one(['#3d1230', '#5e1f45', '#2a0b22', '#ff5fa8']), s: one([2, 3, 4, 5]), soft: 0.75, ttl: rnd(0.35, 0.8) }),
      kill(S, t) { const arms = Array.from({ length: 8 }, (_, i) => ({ x: S.m.x + (i - 3.5) * 19, h: rnd(54, 104), q: rnd(0, TAU) })); S.during(t, t + 0.8, (p) => arms.forEach((r) => S.tendril(r.x, r.h * EASE.out(clamp(p * 4)) * (1 - EASE.in(clamp((p - 0.6) / 0.4))), r.q))); },
      sound: 'whisper',
    },
    blade: { // ones and noughts
      rate: 15, air: (S, x, y) => S.add({ x, y, vx: rnd(-10, 10), vy: rnd(-46, -14), glyph: one([BITS.zero, BITS.one]), c: one(['#4dff8a', '#b8ffd0', '#1f9e55']), soft: 1, glow: 8, ttl: rnd(0.35, 0.8) }),
      kill(S) { for (let i = 0; i < 84; i++) S.add({ x: S.m.x + Math.round(rnd(-11, 11)) * 7, y: S.m.y - rnd(10, 130), vy: rnd(120, 330), glyph: one([BITS.zero, BITS.one]), c: one(['#4dff8a', '#b8ffd0', '#1f9e55']), soft: 1, glow: 9, ttl: rnd(0.35, 0.85) }); },
      sound: 'bits',
    },
    axe: { // fire
      rate: 70, air: (S, x, y) => S.add({ x: x + rnd(-3, 3), y: y + rnd(-9, 5), vx: rnd(-14, 14), vy: rnd(-70, -20), g: -60, c: one(FIRE), s: one([1, 2, 3]), glow: 9, ttl: rnd(0.15, 0.45) }),
      kill(S, t) { S.during(t, t + 0.8, (p) => { for (let i = 0; i < 9; i++) { const d = rnd(-1, 1); S.add({ x: S.m.x + d * 60, y: S.floor + 1, vx: rnd(-10, 10), vy: -rnd(60, 230) * (1.1 - Math.abs(d)) * (1.15 - p), g: -40, c: one(FIRE), s: one([2, 3, 4]), glow: 13, ttl: rnd(0.2, 0.55) }); } S.lamp(S.m.x, S.floor, '#ff8a2e', 1.4 * (1 - p), 0.05); }); },
      sound: 'fire',
    },
    staff: { // echoes: every frame holds a smaller one
      rate: 11, air: (S, x, y) => S.add({ x, y, vx: rnd(-26, 26), vy: rnd(-34, 8), drag: 1, glyph: BITS.frame, once: true, c: one(['#c77dff', '#f2e2ff', '#8a55d9']), glow: 8, ttl: rnd(0.4, 0.7) }),
      kill(S) { for (const [r, v] of [[4, 90], [4, 170], [4, 270], [4, 400]]) S.waves.push({ x: S.m.x, y: S.m.y, r, v, c: S.light, age: 0, ttl: 0.75, square: true }); for (let i = 0; i < 26; i++) S.add({ x: S.m.x, y: S.m.y, vx: rnd(-200, 200), vy: rnd(-190, 120), drag: 1.5, glyph: BITS.frame, once: true, c: one(['#c77dff', '#f2e2ff']), glow: 9, ttl: rnd(0.6, 1.2) }); },
    },
    bow: { // gold
      rate: 9, air: (S, x, y) => S.add(Math.random() < 0.4 ? { x, y, vx: rnd(-20, 20), vy: rnd(-60, -10), g: 420, glyph: BITS.coin, c: '#ffd23f', glow: 6, ttl: 1, floor: true } : { x, y, vy: -6, glyph: BITS.star, c: '#fff3c9', glow: 8, ttl: 0.45 }),
      kill(S) { for (let i = 0; i < 64; i++) S.add({ x: S.m.x + rnd(-14, 14), y: S.m.y, vx: rnd(-190, 190), vy: rnd(-380, -110), g: 640, glyph: BITS.coin, c: one(['#ffd23f', '#ffe98a', '#e0a02a']), glow: 6, ttl: rnd(0.9, 1.6), floor: true }); },
      sound: 'coins',
    },
    dagger: { // water, which finds the shortest way down by itself
      rate: 34, air: (S, x, y) => S.add({ x, y, vx: rnd(-16, 16), vy: rnd(-20, 20), g: 380, c: one(['#2ee6c5', '#c6fff7', '#1f9aa0']), s: 1, long: 3, glow: 5, ttl: rnd(0.3, 0.7), floor: true }),
      kill(S, t) { for (let i = 0; i < 150; i++) { const d = rnd(-1, 1); S.add({ x: S.m.x + d * 34, y: S.floor - 2, vx: d * rnd(60, 170), vy: -rnd(120, 420) * (1.1 - Math.abs(d) * 0.6), g: 680, c: one(['#2ee6c5', '#c6fff7', '#1f9aa0', '#ffffff']), s: one([1, 2, 2]), long: 4, glow: 6, ttl: rnd(0.6, 1.1), floor: true }); } [0, 0.12, 0.26].forEach((d) => S.at(t + d, () => S.waves.push({ x: S.m.x, y: S.floor + 3, r: 8, v: 230, c: S.light, age: 0, ttl: 0.6 }))); },
      sound: 'splash',
    },
    katana: { // moonlight and stars
      rate: 12, air: (S, x, y) => S.add({ x: x + rnd(-6, 6), y: y + rnd(-8, 8), vy: rnd(-8, 2), glyph: BITS.star, c: one(['#dfe6ff', '#8f9bff', '#ffd98a']), glow: 9, ttl: rnd(0.35, 0.6) }),
      kill(S) { for (let i = 0; i < 40; i++) S.add({ x: S.m.x + rnd(-120, 120), y: S.m.y + rnd(-70, 20), vx: -14, vy: rnd(10, 46), glyph: BITS.star, turn: rnd(0, 4), c: one(['#dfe6ff', '#8f9bff', '#ffd98a']), glow: 9, ttl: rnd(0.5, 1.3) }); },
    },
    constant: { // light
      rate: 24, air: (S, x, y) => S.add({ x: x + rnd(-6, 6), y, vy: rnd(-70, -24), c: one(['#ffffff', '#fff0a0', '#ffd23f']), s: one([1, 1, 2]), glow: 11, ttl: rnd(0.3, 0.7) }),
      kill(S, t) { S.during(t, t + 0.8, (p) => S.rays(S.m.x, S.m.y, 1 - p)); },
    },
  };

  // ---- how each weapon kills. Each gets the start time and says when the killing blow lands ----
  const MOVES = {
    // print debugging: poke it, read what comes out, poke it again
    twig(S, t) {
      const words = ['here', 'here 2', 'x = 3', '???', 'x = 3', 'WHY', 'asdf', 'oh.'];
      words.forEach((word, i) => {
        const a = t + i * 0.13, y = rnd(-20, 18), tilt = rnd(-0.3, 0.3);
        S.tween(S.w, a, 0.05, { x: S.m.home - 50, y: S.m.ground + y, a: tilt }, 'out'); S.tween(S.w, a + 0.05, 0.03, { x: S.m.home - 26 }, 'in'); S.tween(S.w, a + 0.08, 0.05, { x: S.m.home - 58 }, 'out');
        S.at(a + 0.08, () => { S.hit(0.35, S.m.x - 10, S.m.ground + y); S.say(word, S.m.x + [-46, 40, -58, 54][i % 4], S.m.y - [36, 44, 20, 26][i % 4], { size: 8, ttl: 0.52 }); });
        S.cue(a + 0.07, 'poke', i);
      });
      const k = t + words.length * 0.13 + 0.3;
      S.during(k - 0.3, k, (p) => { S.m.sx = S.m.sy = 1 + 0.3 * p * p; S.m.jitter = p * 2; });
      return S.kill(k, () => S.burst(1.3));
    },
    // hashing: one slam, and every piece goes to its own bucket
    hammer(S, t) {
      S.tween(S.w, t, 0.34, { x: S.m.home - 62, y: S.m.ground - 30, s: 2, a: -1.75 }, 'back');
      S.during(t, t + 0.5, (p) => S.shade(S.m.x, 46 * p));
      S.tween(S.w, t + 0.5, 0.11, { x: S.m.home - 40, y: S.m.ground - 6, a: 0.12 }, 'in');
      S.tween(S.w, t + 0.76, 0.4, { x: S.m.home - 150, y: S.m.ground - 40, a: -1.2, o: 0 }, 'out');
      S.cue(t + 0.05, 'swish'); S.cue(t + 0.6, 'smash');
      const k = t + 0.61;
      S.at(k, () => { S.m.sx = 1.35; S.m.sy = 0.5; S.waves.push({ x: S.m.x, y: S.floor, r: 10, v: 420, c: S.light, age: 0, ttl: 0.5 }); S.crack(S.m.x, 7); S.dust(S.m.x, 26); });
      return S.kill(k, () => {
        S.m.sx = S.m.sy = 1;
        const third = BIG / 3, x = S.m.x, y = S.m.y;
        for (const o of [-13, 13]) { S.slash(x + o + 5, y - 52, x + o - 5, y + 40, S.light, 5, 0, 0.6); S.slash(x - 50, y + o, x + 50, y + o, S.light, 5, 0, 0.6); }
        S.cut([[1, 0, third], [1, 0, third * 2], [0, 1, third], [0, 1, third * 2]], (p) => ({ vx: Math.sign(Math.round((p.cx - BIG / 2) / 14)) * rnd(80, 130), vy: -rnd(120, 230) + p.cy, vr: rnd(-5, 5), g: 520 }));
      });
    },
    // two pointers: one from each end, a step at a time, until they meet
    spear(S, t) {
      S.w2 = { x: S.W + 40, y: S.m.ground, a: Math.PI, s: 1, o: 1 };
      S.tween(S.w, t, 0.2, { x: S.m.home - 100, y: S.m.ground, a: 0 }, 'out'); S.tween(S.w2, t, 0.2, { x: S.m.home + 100 }, 'out');
      for (let i = 0; i < 3; i++) {
        const a = t + 0.26 + i * 0.17;
        S.tween(S.w, a, 0.06, { x: S.m.home - 88 + i * 9 }, 'out'); S.tween(S.w2, a, 0.06, { x: S.m.home + 88 - i * 9 }, 'out');
        S.at(a, () => { S.say(i === 2 ? 'l + 1' : 'l++', S.w.x - 4, S.w.y - 22, { size: 8, ttl: 0.4 }); S.say('r--', S.w2.x + 4, S.w2.y - 22, { size: 8, ttl: 0.4 }); for (const y of [-7, 7]) S.bolt(S.w.x + 34, S.w.y, S.w2.x - 34, S.w2.y + y, 1, 0.12); });
        S.cue(a, 'meet', i);
      }
      const k = t + 0.98;
      S.tween(S.w, k - 0.2, 0.12, { x: S.m.home - 92 }, 'out'); S.tween(S.w2, k - 0.2, 0.12, { x: S.m.home + 92 }, 'out');
      S.tween(S.w, k - 0.06, 0.06, { x: S.m.home - 14 }, 'in'); S.tween(S.w2, k - 0.06, 0.06, { x: S.m.home + 14 }, 'in');
      S.cue(k - 0.17, 'meet', 3); S.cue(k, 'pin');
      return S.kill(k, () => { S.slash(0, S.m.y, S.W, S.m.y, S.light, 6, 0, 0.5); S.waves.push({ x: S.m.x, y: S.m.y, r: 6, v: 330, c: S.light, age: 0, ttl: 0.45, round: true }); S.burst(1.1, 0.25); });
    },
    // segments: the lights go out, one sweep, and it comes apart in ranges
    scythe(S, t) {
      S.tween(S, t, 0.2, { dark: 0.92 }, 'out');
      S.tween(S.w, t, 0.3, { x: S.m.home + 84, y: S.m.ground - 40, s: 2.3, a: -0.5 }, 'both');
      const k = t + 0.86;
      S.during(t + 0.3, k - 0.14, () => S.glow(S.w.x - 24, S.w.y - 30, 22, S.light, 0.7));
      S.tween(S.w, k - 0.13, 0.15, { x: S.m.home - 70, y: S.m.ground + 14, a: -3.1 }, 'in');
      S.at(k - 0.1, () => { S.slash(S.m.x + 96, S.m.y - 34, S.m.x - 96, S.m.y + 6, S.light, 15, -0.13, 0.55); });
      S.tween(S.w, k + 0.14, 0.35, { x: S.m.home - 170, o: 0 }, 'out');
      S.cue(t, 'dim'); S.cue(k - 0.42, 'sweep');
      return S.kill(k, () => {
        const q = BIG / 4;
        S.cut([[0, 1, q], [0, 1, q * 2], [0, 1, q * 3]], (p) => { const i = Math.floor(p.cy / q); S.say(`[${i}, ${i + 1})`, S.m.x + (i % 2 ? 52 : -52), S.m.y - 30 + i * q, { size: 7, ttl: 0.7 }); return { vx: (i % 2 ? 1 : -1) * 74, vy: 0, vr: 0, g: i === 3 ? 0 : 40 }; });
      });
    },
    // binary search: cut it in half, throw the wrong half away, repeat
    blade(S, t) {
      const h = BIG / 2, steps = [
        [[1, 0, h], -1, 'n / 2', [0, -58, 0, 52]], [[0, 1, h], 1, 'n / 4', [62, 0, -40, 0]], [[1, 0, h * 1.5], 1, 'n / 8', [20, -56, 20, 34]],
      ];
      steps.forEach(([line, side, word, [x0, y0, x1, y1]], i) => {
        const a = t + 0.06 + i * 0.3, along = Math.atan2(y1 - y0, x1 - x0);
        S.tween(S.w, a, 0.1, { x: S.m.home + x0 * 1.25, y: S.m.ground + y0 * 1.25, a: along }, 'out'); S.tween(S.w, a + 0.13, 0.05, { x: S.m.home + x1 * 1.25, y: S.m.ground + y1 * 1.25 }, 'line');
        S.at(a + 0.15, () => {
          S.slash(S.m.x + x0 * 1.3, S.m.y + y0 * 1.3, S.m.x + x1 * 1.3, S.m.y + y1 * 1.3, S.light, 7, 0.05, 0.34);
          S.cut([line], (p, sides) => (sides[0] === (side > 0) ? { vx: line[0] * side * 110, vy: line[1] * side * 50 - 70, vr: side * 2.5, g: 520, fade: 0.32 } : {}), true);
          S.shake = 4; S.lamp(S.m.x, S.m.y, S.light, 1.6, 0.14);
          S.say(word, S.m.x + 60, S.m.y - 30 + i * 13, { size: 9, ttl: 0.8 });
        });
        S.cue(a + 0.12, 'halve', i);
      });
      const k = t + 1.24;
      S.tween(S.w, k - 0.24, 0.14, { x: S.m.home - 70, y: S.m.ground - 18, a: 0 }, 'out'); S.tween(S.w, k - 0.06, 0.06, { x: S.m.home - 4 }, 'in');
      S.cue(k - 0.08, 'dash');
      return S.kill(k, () => { S.say('found', S.m.x + 60, S.m.y + 9, { size: 11, ttl: 0.9 }); S.burst(1.2); });
    },
    // backtracking: a dead end, so it turns round and comes back
    axe(S, t) {
      S.during(t, t + 1.2, () => { if (S.w.fly) S.w.a += S.w.fly * S.dt; });
      S.at(t + 0.08, () => { S.w.fly = 24; });
      S.tween(S.w, t + 0.08, 0.36, { x: S.W + 60, y: S.m.ground - 58 }, 'line');
      S.tween(S.m, t + 0.14, 0.1, { sy: 0.66, sx: 1.18 }, 'out'); S.tween(S.m, t + 0.42, 0.14, { sy: 1, sx: 1 }, 'back');
      S.at(t + 0.4, () => S.say('dead end', S.W - 48, S.m.ground - 36, { size: 9, ttl: 0.6 }));
      S.cue(t + 0.08, 'whirl'); S.cue(t + 0.62, 'back'); S.cue(t + 1.06, 'chop');
      const k = t + 1.06;
      S.at(t + 0.62, () => { S.w.fly = -30; S.say('backtrack', S.W - 52, S.m.ground - 56, { size: 11, ttl: 0.7 }); });
      S.tween(S.w, t + 0.62, 0.32, { x: S.m.home - 40, y: S.m.ground - 52, s: 1.7 }, 'both');
      S.at(k - 0.1, () => { S.w.fly = 0; S.w.a = -1.7; });
      S.tween(S.w, k - 0.09, 0.09, { x: S.m.home - 34, y: S.m.ground + 2, a: 0.3 }, 'in');
      S.tween(S.w, k + 0.18, 0.4, { x: S.m.home - 130, a: -0.6, o: 0 }, 'out');
      return S.kill(k, () => {
        S.slash(S.m.x + 4, S.m.y - 72, S.m.x - 4, S.m.y + 44, S.light, 12, 0.16, 0.5); S.crack(S.m.x, 4); S.dust(S.m.x, 14);
        S.cut([[1, 0.08, BIG / 2 + 3]], (p, sides) => ({ vx: sides[0] ? 62 : -62, vy: -46, vr: sides[0] ? 1.5 : -1.5, g: 300 }));
      });
    },
    // recursion: it is folded into itself until there is nothing left to divide, then it all returns
    staff(S, t) {
      S.tween(S.w, t, 0.3, { x: S.m.home - 88, y: S.m.ground - 22, a: -Math.PI / 2, s: 1.3 }, 'out');
      S.at(t, () => { S.m.hang = true; });
      const levels = 4, step = 0.2, from = t + 0.26, k = from + levels * step + 0.22;
      S.during(t + 0.1, k + 0.3, (p) => { S.rune(S.m.x, S.floor + 2, 58 * EASE.out(clamp(p * 4)), S.time * 1.6); S.glow(S.w.x, S.w.y - 34, 26, S.light, 0.8); });
      for (let i = 0; i < levels; i++) {
        const a = from + i * step, size = 0.58 ** (i + 1);
        S.at(a, () => { S.echoes.push({ s: S.m.sx, age: 0, ttl: k + 0.06 - a, dim: `rgb(${rgb(S.light).map((c) => Math.round(c * (0.08 + i * 0.09))).join(',')})` }); S.say(`f(${levels - 1 - i})`, S.m.x + 62, S.m.y - 34 + i * 15, { size: 9, ttl: k - a + 0.25 }); });
        S.tween(S.m, a, 0.15, { sx: size, sy: size }, 'both');
        S.cue(a, 'hum', i);
      }
      S.cue(k, 'blast');
      return S.kill(k, () => { S.m.sx = S.m.sy = 1; S.echoes = []; S.burst(1.7, 0, true); });
    },
    // greedy: whatever it has, it takes more: one arrow, two, four, eight
    bow(S, t) {
      S.tween(S.w, t, 0.16, { x: S.m.home - 104, y: S.m.ground - 6, a: 0 }, 'out');
      let a = t + 0.2;
      for (const [i, many] of [1, 2, 4, 8].entries()) {
        const when = a;
        S.at(when, () => { S.w.x -= 6; for (let j = 0; j < many; j++) S.shoot(S.w.x + 12, S.w.y, S.m.x + rnd(-14, 14), S.m.y + (many === 1 ? 0 : rnd(-26, 26)), 640); S.say(`+${many}`, S.m.x + 58, S.m.y + 24 - i * 18, { size: 9 + i * 2, ttl: 0.9 }); });
        S.tween(S.w, when + 0.02, 0.1, { x: S.m.home - 104 }, 'out');
        S.cue(when, 'twang', i); S.cue(when + 0.13, 'thud', i);
        a += 0.21 - i * 0.02;
      }
      const k = a + 0.36;
      S.tween(S.w, a, 0.2, { x: S.m.home - 116, s: 1.5 }, 'out');
      S.during(a, k - 0.08, (p) => { S.glow(S.w.x + 10, S.w.y, 40 * p, S.light, 0.9); S.lamp(S.w.x + 14, S.w.y, S.light, 1.5 * p, 0.05); S.w.x += rnd(-0.6, 0.6); });
      S.at(k - 0.07, () => { S.beams.push({ x0: S.w.x + 8, y0: S.w.y, x1: S.W + 40, y1: S.m.y + 4, w: 12, c: S.light, age: 0, ttl: 0.45 }); });
      S.cue(a, 'draw'); S.cue(k - 0.07, 'dash');
      return S.kill(k, () => S.burst(1.4, 0.6));
    },
    // Dijkstra: relax the edges, find the shortest path, run along it
    dagger(S, t) {
      const x = S.m.home, y = S.m.ground, dots = [[-96, 6, 0], [-46, -48, 2], [44, 38, 5], [78, -46, 7], [-44, 40, 9], [70, 8, 12]].map(([dx, dy, d]) => ({ x: x + dx, y: y + dy, d }));
      const extra = [[0, 4], [1, 3], [2, 5], [4, 2], [3, 5]], k = t + 1.32, last = dots.length - 1;
      S.during(t, k + 0.25, () => {
        for (const [i, j] of extra) S.wire(dots[i], dots[j], 0.16);
        dots.forEach((d, i) => { const seen = S.time > t + i * 0.07; if (seen) { S.glow(d.x, d.y, 9, S.light, 0.7); S.box(d.x - 2, d.y - 2, 4, 4, '#ffffff'); } if (i) S.wire(dots[i - 1], d, S.time > t + 0.5 + i * 0.05 ? 0.9 : 0.2); });
      });
      dots.forEach((d, i) => { S.at(t + i * 0.07, () => S.say(String(d.d), d.x + 9, d.y - 7, { size: 7, ttl: k - t, still: true })); S.cue(t + i * 0.07, 'ping', i); });
      S.tween(S.w, t, 0.3, { x: dots[0].x, y: dots[0].y, a: -0.9, s: 0.9 }, 'out');
      for (let i = 1; i <= last; i++) {
        const a = t + 0.78 + (i - 1) * 0.07, p = dots[i - 1], q = dots[i];
        S.at(a, () => { S.w.a = Math.atan2(q.y - p.y, q.x - p.x); S.slash(p.x, p.y, q.x, q.y, S.light, 5, 0.04, k - a + 0.2); if (i > 1) { S.m.flash = 0.7; S.shake = 3; } });
        S.tween(S.w, a, 0.06, { x: q.x, y: q.y }, 'line');
        S.cue(a, 'zip', i);
      }
      return S.kill(k, () => {
        const line = (p, q) => { const nx = -(q.y - p.y), ny = q.x - p.x, l = Math.hypot(nx, ny); return [nx / l, ny / l, ((p.x - S.m.x + BIG / 2) * nx + (p.y - S.m.y + BIG / 2) * ny) / l]; };
        S.cut([line(dots[1], dots[2]), line(dots[2], dots[3]), line(dots[3], dots[4])], (p) => ({ vx: (p.cx - BIG / 2) * 3.4, vy: (p.cy - BIG / 2) * 2.4 - 60, vr: rnd(-2.5, 2.5), g: 260 }));
      });
    },
    // midnight: everything stops, one line through the moon and all, and only then does it notice
    katana(S, t) {
      const slope = 0.27, x = S.m.home, y = S.m.ground - 3; // the line rises to the right, so what is above it slides down to the left
      S.tween(S, t, 0.22, { dark: 1 }, 'out');
      S.tween(S.w, t, 0.3, { x: x - 104, y: y + 104 * slope - 4, a: -Math.atan(slope) }, 'out');
      const draw = t + 0.66, k = draw + 0.44;
      S.during(t + 0.08, k + 0.8, (p) => S.moon(x, y, 56, slope, Math.max(0, S.time - k - 0.14) * 44, Math.min(clamp(p * 6), clamp((k + 0.8 - S.time) / 0.35))));
      S.during(t + 0.3, draw, (p) => S.glow(S.w.x + 16, S.w.y - 5, 18 * p, S.light, 0.8));
      S.at(draw, () => { S.w.x = x + 112; S.w.y = y - 112 * slope; S.slash(x - 150, y + 150 * slope, S.W + 20, y - (S.W + 20 - x) * slope, '#ffffff', 3, 0, 0.56); S.still = true; });
      S.cue(t, 'hold'); S.cue(draw - 0.03, 'dash'); S.cue(draw + 0.02, 'bell'); S.cue(k + 0.8, 'thud', 2);
      S.at(k - 0.02, () => { S.still = false; });
      return S.kill(k, () => {
        const l = Math.hypot(slope, 1), nx = slope / l, ny = 1 / l;
        S.cut([[nx, ny, nx * BIG / 2 + ny * (BIG / 2 - 3)]], (p, sides) => (sides[0] ? {} : { vx: 0, vy: 0, slip: 0.25, ax: -640 * ny, ay: 640 * nx, vr: -3.4, g: 820, low: 13 }));
      }, 0.98);
    },
    // O(1): one step, however big it is
    constant(S, t) {
      S.tween(S.w, t, 0.32, { y: -90, a: -Math.PI / 2 }, 'in');
      S.tween(S, t + 0.1, 0.3, { dark: 0.75 }, 'out');
      const k = t + 1.16;
      S.at(t + 0.36, () => { S.w.x = S.m.home; S.w.y = -190; S.w.a = Math.PI / 2; S.w.s = 4.2; S.say('O(1)', S.m.home - 84, S.m.ground + 2, { size: 22, ttl: 0.95 }); });
      S.during(t + 0.4, k, (p) => { S.pillar(S.m.home, 7 + 30 * p * p, S.light, 0.2 + 0.5 * p); S.lamp(S.m.home, 0, S.light, 1.6 * p, 0.05); S.m.jitter = p * 1.6; });
      S.tween(S.w, k - 0.13, 0.13, { y: S.m.ground - 66 }, 'in');
      S.cue(t, 'swish'); S.cue(t + 0.4, 'toll'); S.cue(k, 'smash'); S.cue(k, 'blast');
      return S.kill(k, () => {
        S.dark = 0; S.crack(S.m.x, 11); S.dust(S.m.x, 34); S.shake = 13;
        S.during(k + 0.09, k + 0.6, (p) => S.pillar(S.m.home, 60 * (1 - p), S.light, 1 - p));
        for (const v of [240, 420]) S.waves.push({ x: S.m.x, y: S.floor, r: 8, v, c: S.light, age: 0, ttl: 0.6 });
        S.burst(1.8);
      });
    },
  };

  // ---- the stage ----
  // o: { root, monster, weapon, pet, site, short, sound, onEnd(shards) }
  // Plays once and calls onEnd at the end, however it ends: with the monster's pixels, still in the air, or
  // with null when it was skipped. stop() ends it without that call.
  CS.scene = (o) => {
    const vw = innerWidth, vh = innerHeight;
    const px = Math.max(1, Math.min(Math.round(vh / 190), Math.floor(vw / 200))); // screen pixels per scene pixel
    const W = Math.ceil(vw / px), H = Math.ceil(vh / px), floor = Math.round(Math.min(H * 0.78, H / 2 + 74));
    const lo = sheet(W, H), g = lo.getContext('2d'), mirror = sheet(W, floor), mc = mirror.getContext('2d');
    const glo = sheet(Math.ceil(W / 2), Math.ceil(H / 2)), b = glo.getContext('2d');
    const view = sheet(vw, vh), v = view.getContext('2d');
    view.setAttribute('aria-hidden', 'true');
    view.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483645;cursor:pointer';
    const look = CS.WEAPONS[o.weapon] || CS.WEAPONS.twig, light = look.glow, element = ELEMENTS[o.weapon] || ELEMENTS.twig;
    const place = CS.arena(o.site, W, H, floor);
    const key = rgb(place.key).map((c) => c / 255), air = rgb(place.air).map((c) => c / 255);
    const blade = sprite(CS.weaponArt(o.weapon, true), 0);
    blade.light([0.42, 0.42, 0.42], [{ x: 6, y: 0, z: 12, r: 90, c: [0.55, 0.55, 0.55] }]);
    const foe = sprite(o.monster, 2), pal = o.pet && sprite(o.pet, 1);

    const halos = {};
    function halo(col) {
      if (halos[col]) return halos[col];
      const c = halos[col] = sheet(64, 64), x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32), [r, gr, bl] = rgb(col);
      for (const [at, a] of [[0, 1], [0.2, 0.55], [0.5, 0.17], [1, 0]]) f.addColorStop(at, `rgba(${r},${gr},${bl},${a})`);
      x.fillStyle = f; x.fillRect(0, 0, 64, 64);
      return c;
    }
    const spans = [], cues = [], parts = [], slashes = [], labels = [], lamps = [], cracks = [], arrows = [];
    let pieces = null, gone = false, moons = null, due = 0;
    const mx = Math.round(W * 0.6), my = floor - 37;

    const S = {
      W, H, floor, light, time: 0, dt: 0, dark: 1, shake: 0, slow: 1, invert: false, still: false,
      home: { x: Math.round(Math.max(26, mx - Math.max(96, W * 0.27))), y: floor - 40 },
      m: { art: foe, x: mx, y: my, home: mx, ground: my, sx: 1, sy: 1, flash: 0, jitter: 0, kick: 0 },
      w: { x: -60, y: floor - 40, a: -0.35, s: 1, o: 1 }, w2: null, beams: [], waves: [], echoes: [], bolts: [],
      // -- the script --
      at(t, fn) { spans.push({ from: t, to: t, fn }); },
      during(from, to, fn) { spans.push({ from, to, fn }); },
      tween(what, from, len, goal, ease = 'out') {
        let start = null;
        spans.push({ from, to: from + len, fn: (p) => { if (!start) start = Object.fromEntries(Object.keys(goal).map((k) => [k, what[k]])); for (const k in goal) what[k] = lerp(start[k], goal[k], EASE[ease](p)); } });
      },
      cue(t, name, n = 0) { cues.push([t, name, n]); },
      // -- what can happen --
      add(p) { if (parts.length < 2600) parts.push({ age: 0, g: 0, vx: 0, vy: 0, s: 1, ttl: 1, ...p }); },
      glow(x, y, r, col, a = 1) { if (r < 1) return; b.globalAlpha = clamp(a); b.drawImage(halo(col), (x - r) / 2, (y - r) / 2, r, r); },
      lamp(x, y, col, power, ttl) { lamps.push({ x, y, c: rgb(col).map((c) => c / 255), power, age: 0, ttl }); },
      box(x, y, w, h, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); },
      say(text, x, y, { size = 9, ttl = 0.8, still = false } = {}) { labels.push({ text, x, y, size, ttl, still, age: 0 }); },
      slash(x0, y0, x1, y1, col, w, bend = 0, ttl = 0.4) { slashes.push({ x0, y0, x1, y1, c: col, w, bend, ttl, age: 0 }); },
      shoot(x0, y0, x1, y1, speed) { const a = Math.atan2(y1 - y0, x1 - x0); arrows.push({ x: x0, y: y0, a, v: speed, left: Math.hypot(x1 - x0, y1 - y0) }); },
      // Lightning: a line that cannot keep straight.
      bolt(x0, y0, x1, y1, wide = 1, ttl = 0.1) {
        let line = [[x0, y0], [x1, y1]];
        for (let far = Math.hypot(x1 - x0, y1 - y0) * 0.2; far > 1.5; far *= 0.55) line = line.flatMap(([x, y], i) => { const q = line[i + 1]; return q ? [[x, y], [(x + q[0]) / 2 + rnd(-far, far), (y + q[1]) / 2 + rnd(-far, far)]] : [[x, y]]; });
        S.bolts.push({ line, wide, age: 0, ttl });
      },
      hit(power, x, y) {
        S.m.flash = Math.max(S.m.flash, power * 0.75); S.m.kick = 7 * power; S.shake = Math.max(S.shake, 5 * power);
        S.lamp(x, y, light, 1.5, 0.12); S.spill(x, y, Math.round(14 * power));
      },
      spill(x, y, n) { for (let i = 0; i < n; i++) S.add({ x, y, vx: rnd(-130, 130), vy: rnd(-190, 20), g: 620, c: CS.blood ? one(['#c4101c', '#8f0a14', '#ff3b3b']) : one([o.monster.palette[1], o.monster.palette[3]]), s: one([1, 2, 2, 3]), ttl: rnd(0.4, 0.9), floor: true }); },
      block(x, y, col) {
        for (let i = 0; i < 5; i++) S.add({ x, y, vx: rnd(-40, 190), vy: rnd(-190, 120), g: 420, c: one([col, '#ffffff', light]), s: 1, long: 3, ttl: rnd(0.15, 0.4), glow: 5 });
        S.lamp(x, y, col, 1.1, 0.1); S.glow(x, y, 26, col, 0.9);
      },
      dust(x, n) { for (let i = 0; i < n; i++) S.add({ x: x + rnd(-30, 30), y: floor, vx: rnd(-170, 170), vy: rnd(-90, -10), g: 130, c: one([place.air, '#cbb9b0', place.key]), s: one([1, 2, 3]), ttl: rnd(0.3, 0.9) }); },
      crack(x, n) { for (let i = 0; i < n; i++) { const a = (i + rnd(0.2, 0.8)) / n * Math.PI * 2, line = [[x, floor + 3]]; let d = 0; while (d < rnd(50, 100)) { d += rnd(8, 16); line.push([x + Math.cos(a) * d + rnd(-4, 4), floor + 3 + Math.abs(Math.sin(a)) * d * 0.34 + rnd(-2, 2)]); } cracks.push({ line, age: 0 }); } },
      shade(x, r) { g.fillStyle = '#000'; g.globalAlpha = 0.5; for (let i = -r; i < r; i++) { const tall = Math.round(Math.sqrt(r * r - i * i) * 0.16); g.fillRect(Math.round(x + i), floor + 3 - tall, 1, tall * 2); } g.globalAlpha = 1; },
      pillar(x, r, col, a) { g.globalCompositeOperation = 'lighter'; for (const [k, al] of [[1, 0.25], [0.6, 0.4], [0.25, 1]]) { g.globalAlpha = al * a; g.fillStyle = k < 0.3 ? '#ffffff' : col; g.fillRect(Math.round(x - r * k), 0, Math.round(r * k * 2), floor + 4); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; for (let y = 0; y < floor; y += 24) S.glow(x, y, r * 2.4, col, a * 0.5); },
      // A splinter of stone, pushed up through the floor.
      rock(x, h, lean) { for (let i = 0; i < h; i++) { const wide = Math.max(1, Math.round((1 - i / h) * h * 0.2)), cx = Math.round(x + lean * i); g.fillStyle = '#4b433a'; g.fillRect(cx - wide, floor + 2 - i, wide * 2, 1); g.fillStyle = '#a79c8c'; g.fillRect(cx - wide, floor + 2 - i, wide, 1); g.fillStyle = i % 9 < 2 ? light : '#e9e0d0'; g.fillRect(cx - wide, floor + 2 - i, 1, 1); } if (h > 4) S.glow(x, floor, h * 0.7, light, 0.35); },
      // An arm of shadow, feeling its way up.
      tendril(x, h, q) { for (let i = 0; i < h; i++) { const wide = Math.max(1, Math.round((1 - i / h) * 5)), cx = Math.round(x + Math.sin(i * 0.075 + q + S.time * 7) * i * 0.13); g.fillStyle = '#12040d'; g.fillRect(cx - wide, floor + 2 - i, wide * 2, 1); g.fillStyle = i > h - 5 ? '#ffd3e6' : light; g.fillRect(cx - wide, floor + 2 - i, 1, 1); if (i % 14 === 0) S.glow(cx, floor + 2 - i, 13, light, 0.4); } },
      // Broad beams of light, fanning out from one point.
      rays(x, y, a) { g.globalCompositeOperation = 'lighter'; g.fillStyle = light; for (let i = 0; i < 11; i++) { const at = i / 11 * TAU + S.time * 0.5; g.globalAlpha = 0.22 * a; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(at - 0.09) * W, y + Math.sin(at - 0.09) * W); g.lineTo(x + Math.cos(at + 0.09) * W, y + Math.sin(at + 0.09) * W); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; S.glow(x, y, 190, light, a * 0.8); },
      // A full moon, cut along a line of this slope, its upper half slipping down that line.
      moon(x, y, r, slope, slip, a) {
        if (a < 0.02) return;
        if (!moons) {
          moons = [sheet(r * 2 + 1, r * 2 + 1), sheet(r * 2 + 1, r * 2 + 1)];
          const pen = moons.map((m) => m.getContext('2d')), holes = [[-18, -20, 11], [14, -30, 6], [22, 2, 9], [-28, 12, 7], [4, 24, 13], [-4, -4, 5]];
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const far = Math.hypot(dx, dy); if (far > r) continue;
            const c = pen[dy < -dx * slope ? 0 : 1], dim = far + dx * 0.35 + ((dx + dy) % 2 ? 3 : 0);
            c.fillStyle = holes.some(([hx, hy, hr]) => Math.hypot(dx - hx, dy - hy) < hr) ? '#7781bd' : dim > r * 0.95 ? '#8d97d0' : '#c3cbf5';
            c.fillRect(dx + r, dy + r, 1, 1);
          }
        }
        g.globalAlpha = a; g.drawImage(moons[1], x - r, y - r); g.drawImage(moons[0], Math.round(x - r - slip), Math.round(y - r + slip * slope)); g.globalAlpha = 1;
        S.glow(x, y, r * 2.6, '#6f7cff', 0.28 * a);
      },
      wire(p, q, a) { const n = Math.hypot(q.x - p.x, q.y - p.y); g.globalAlpha = a; g.fillStyle = light; for (let i = 0; i < n; i += a > 0.5 ? 1 : 3) g.fillRect(Math.round(lerp(p.x, q.x, i / n)), Math.round(lerp(p.y, q.y, i / n)), 1, 1); g.globalAlpha = 1; },
      // A turning circle of signs, lying on the floor.
      rune(x, y, r, turn) {
        g.fillStyle = light;
        for (const [k, gap] of [[1, 0], [0.84, 0], [0.5, 0.5]]) for (let a = 0; a < TAU; a += 1.1 / Math.max(4, r * k)) if (!gap || Math.floor((a + turn) * 4) % 2) g.fillRect(Math.round(x + Math.cos(a) * r * k), Math.round(y + Math.sin(a) * r * k * 0.24), 1, 1);
        for (let i = 0; i < 12; i++) { const a = turn + i / 12 * TAU, bx = x + Math.cos(a) * r * 0.92, by = y + Math.sin(a) * r * 0.22; g.fillRect(Math.round(bx) - 1, Math.round(by) - (i % 3), 2, 1 + (i % 3)); }
        S.glow(x, y, r * 1.3, light, 0.45); S.lamp(x, y + 6, light, 0.7, 0.05);
      },
      // Cuts whatever is left of the monster along lines [nx, ny, c]. push(piece, sides) says where each
      // piece goes; with `keep`, pieces it says nothing about stay where they are.
      cut(lines, push, keep) {
        const all = [];
        if (!pieces) foe.light(air.map((c) => 0.33 + c * 0.35), [{ x: place.sun.x - S.m.x + BIG / 2, y: place.sun.y - S.m.y + BIG / 2, z: 7, r: 190, c: key.map((c) => c * 1.5) }, { x: -40, y: -20, z: 60, r: 150, c: air }]);
        for (const p of pieces || [{ on: foe.on, dx: 0, dy: 0, rot: 0 }]) {
          if (p.vx !== undefined && keep) { all.push(p); continue; }
          const groups = {};
          for (let i = 0; i < p.on.length; i++) if (p.on[i]) { const x = i % BIG, y = Math.floor(i / BIG), k = lines.map(([a, c, d]) => (x * a + y * c >= d ? 1 : 0)).join(''); (groups[k] = groups[k] || []).push(i); }
          for (const [k, list] of Object.entries(groups)) {
            const on = new Uint8Array(BIG * BIG); let sx = 0, sy = 0;
            for (const i of list) { on[i] = 1; sx += i % BIG; sy += Math.floor(i / BIG); }
            const q = { on, cx: sx / list.length, cy: sy / list.length, dx: p.dx, dy: p.dy, rot: p.rot, age: 0, cv: sheet(BIG, BIG) };
            const c = q.cv.getContext('2d'); c.drawImage(foe.cv, 0, 0); // cut out this piece, its fresh edge glowing
            const img = c.getImageData(0, 0, BIG, BIG), hot = rgb(CS.blood ? '#ff3b3b' : light);
            for (let i = 0; i < on.length; i++) {
              if (!on[i]) { img.data[i * 4 + 3] = 0; continue; }
              if ([i - 1, i + 1, i - BIG, i + BIG].some((j) => p.on[j] && !on[j])) hot.forEach((h, j) => { img.data[i * 4 + j] = h; });
            }
            c.putImageData(img, 0, 0);
            Object.assign(q, push(q, [...k].map((x) => x === '1')));
            all.push(q);
          }
        }
        pieces = all;
      },
      // Breaks it into its own pixels. up: how much of the push goes sideways to the right; ring: evenly outwards.
      burst(power = 1, right = 0, ring = false) {
        for (const p of pieces || [{ on: foe.on, dx: 0, dy: 0, rot: 0, cx: BIG / 2, cy: BIG / 2 }]) S.crumble(p, power, right, ring);
        if (!gone) S.spill(S.m.x, S.m.y, 60);
        gone = true; pieces = null; arrows.length = 0;
      },
      crumble(p, power, right, ring) {
        const cos = Math.cos(p.rot), sin = Math.sin(p.rot);
        for (let y = 0; y < BIG; y += 2) for (let x = 0; x < BIG; x += 2) {
          const i = y * BIG + x;
          if (!p.on[i]) continue;
          const ax = x - p.cx, ay = y - p.cy, wx = S.m.x - BIG / 2 + p.cx + p.dx + (ax * cos - ay * sin), wy = S.m.y - BIG / 2 + p.cy + p.dy + (ax * sin + ay * cos);
          const away = Math.atan2(wy - S.m.y, wx - S.m.x) + rnd(-0.4, 0.4), speed = (ring ? rnd(110, 190) : rnd(20, 170)) * power, j = i * 3;
          S.add({ x: wx, y: wy, vx: Math.cos(away) * speed + right * rnd(60, 260) + (p.vx || 0) * 0.5, vy: Math.sin(away) * speed - 50 * power + (p.vy || 0) * 0.3, g: 210, drag: 2.6, c: `rgb(${Math.min(255, foe.base[j] * 1.25) | 0},${Math.min(255, foe.base[j + 1] * 1.25) | 0},${Math.min(255, foe.base[j + 2] * 1.25) | 0})`, s: 2, ttl: 99, floor: true, bit: [x / BIG, y / BIG] });
        }
      },
      // The killing blow: the picture freezes in two colours, time crawls, and the monster comes apart.
      // rest: how long the pieces are left to fall before they break up as well.
      kill(t, how, rest = 0.66) {
        S.killAt = t;
        S.at(t, () => { S.slow = 0.03; S.invert = true; S.shake = Math.max(S.shake, 9); S.m.jitter = 0; });
        S.at(t + 0.09, () => { S.invert = false; S.tween(S, S.time, 0.25, { dark: 0 }, 'out'); how(); S.lamp(S.m.x, S.m.y, light, 3, 0.3); S.spill(S.m.x, S.m.y, 40); S.petJump = S.time; });
        S.at(t + 0.1, () => element.kill(S, t + 0.1)); if (element.sound) S.cue(t + 0.12, element.sound);
        S.during(t + 0.16, t + 0.42, (p) => { S.slow = lerp(0.1, 1, p); });
        S.at(t + rest, () => { if (!gone) S.burst(0.7); });
        S.during(t + rest + 0.04, t + rest + 0.44, (p) => { for (const q of parts) if (q.bit) { q.g = 0; q.drag = 5 * p; q.vy -= 60 * S.dt; } });
        S.cue(t, 'slain');
        S.end = t + rest + 0.39;
        return t;
      },
    };

    // ---- the script: a line of light opens the page, the monster wakes, attacks, and dies ----
    const wake = o.short ? 0.3 : 0.62;
    S.cue(0, 'open');
    if (!o.short) S.cue(wake, 'wake');
    S.tween(S, wake, 0.22, { dark: 0 }, 'out');
    S.at(wake, () => { S.lamp(mx, my - 50, place.key, 2, 0.35); if (!o.short) { S.shake = 4; S.m.sy = 1.12; S.m.sx = 0.92; S.dust(mx, 16); } });
    S.tween(S.w, wake, 0.32, { x: S.home.x, y: S.home.y }, 'back');
    let now = wake + (o.short ? 0.36 : 0.5);
    const [kind, ...how] = FOES[o.monster.species] || FOES.slime;
    if (!o.short) { // it gets one attack in, whatever its difficulty
      const a = now;
      S.tween(S.m, a - 0.04, 0.12, { sx: 1.1, sy: 0.9 }, 'out'); S.tween(S.m, a + 0.12, 0.2, { sx: 1, sy: 1 }, 'back');
      ATTACK[kind](S, a, ...how);
      S.during(a + 0.12, a + 0.66, () => { S.w.a += 26 * S.dt; }); // the weapon whirls in front of you and stops it
      S.tween(S.w, a + 0.67, 0.08, { a: -0.35 }, 'out');
      S.at(a + 0.66, () => { S.w.a = (S.w.a % TAU) - TAU; });
      S.cue(a + 0.4, 'clang');
      now += 0.76;
    }
    S.at(now, () => { S.named = now; });
    (MOVES[o.weapon] || MOVES.twig)(S, now);
    const out = S.end + 0.5;

    // ---- drawing ----
    // The script runs before anything is drawn; what it draws itself waits for the background.
    let live = false;
    const queue = [];
    for (const k of ['glow', 'box', 'shade', 'pillar', 'wire', 'rune', 'rock', 'tendril', 'rays', 'moon']) { const fn = S[k]; S[k] = (...a) => { if (live) fn(...a); else queue.push(() => fn(...a)); }; }
    const trail = [];
    function armed(c, w, what, a = 1) {
      c.save(); c.globalAlpha = a * w.o; c.translate(Math.round(w.x), Math.round(w.y)); c.rotate(w.a); c.scale(w.s, w.s); c.drawImage(what, -blade.n / 2, -blade.n / 2); c.restore();
    }
    function stroke(s, p, col, wide) { // a slash or a beam, thick in the middle, drawn dot by dot
      const n = Math.hypot(s.x1 - s.x0, s.y1 - s.y0), from = clamp((p - 0.3) / 0.7), to = clamp(p / 0.25);
      g.fillStyle = col;
      for (let i = from * n; i < to * n; i++) {
        const q = i / n, off = Math.sin(q * Math.PI) * s.bend * n, t = Math.max(1, Math.round(wide * Math.sin(q * Math.PI) ** 0.7 * (1 - p * 0.55)));
        g.fillRect(Math.round(lerp(s.x0, s.x1, q) - (s.y1 - s.y0) / n * off - t / 2), Math.round(lerp(s.y0, s.y1, q) + (s.x1 - s.x0) / n * off - t / 2), t, t);
      }
    }
    function shadow(cv) { const s = sheet(BIG, BIG), c = s.getContext('2d'); c.drawImage(cv, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#0a0408'; c.fillRect(0, 0, BIG, BIG); return s; }
    function put(p, cv, y) { g.save(); g.translate(Math.round(S.m.x - BIG / 2 + p.cx + p.dx), Math.round(y - BIG / 2 + p.cy + p.dy)); g.rotate(p.rot); g.drawImage(cv, -p.cx, -p.cy); g.restore(); }
    function drawMonster(t) {
      const m = S.m, jx = m.jitter ? rnd(-m.jitter, m.jitter) : 0, x = m.x + m.kick + jx, y = floor - 37 * (m.hang ? 1 : m.sy) + (S.still ? 0 : Math.sin(t * 5) * 0.8), left = x - BIG / 2 * m.sx, top = y - BIG / 2 * m.sy;
      m.y = y;
      if (S.invert) {
        if (pieces) for (const p of pieces) { p.dark = p.dark || shadow(p.cv); put(p, p.dark, y); } else g.drawImage(foe.tint('#0a0408'), Math.round(left), Math.round(top), BIG * m.sx, BIG * m.sy);
        return;
      }
      if (gone) return;
      const day = 1 - S.dark, local = (l, power, z, r) => ({ x: (l.x - left) / m.sx, y: (l.y - top) / m.sy, z, r, c: l.c.map((c) => c * power) });
      const on = [local({ ...place.sun, c: key }, 1.5 * day, 7, 190), local({ x: S.home.x, y: S.home.y - 60, c: air }, 0.9 * day, 60, 150), local({ x: S.w.x, y: S.w.y, c: rgb(light).map((c) => c / 255) }, 0.8, 16, 42)];
      for (const l of lamps) on.push(local(l, l.power * (1 - l.age / l.ttl), 20, 70));
      if (!pieces) {
        foe.light(air.map((c) => 0.05 + (c * 0.35 + 0.28) * day), on.slice(0, 8), m.flash);
        for (const e of S.echoes) { g.globalAlpha = 0.85; g.drawImage(foe.tint(light), Math.round(m.x - BIG / 2 * e.s), Math.round(y - BIG / 2 * e.s), BIG * e.s, BIG * e.s); g.globalAlpha = 1; g.drawImage(foe.tint(e.dim), Math.round(m.x - BIG / 2 * e.s) + 1, Math.round(y - BIG / 2 * e.s) + 1, BIG * e.s - 2, BIG * e.s - 2); }
        g.drawImage(foe.cv, Math.round(left), Math.round(top), Math.round(BIG * m.sx), Math.round(BIG * m.sy));
        for (const [ex, ey] of foe.eyes.slice(0, 14)) S.glow(left + ex * m.sx, top + ey * m.sy, 9 + 7 * S.dark, o.monster.palette[9], 0.3 + 0.3 * S.dark);
      } else for (const p of pieces) put(p, p.cv, y);
      for (const a of arrows) if (a.stuck) arrow(a, x, y);
    }
    function arrow(a, mx0 = 0, my0 = 0) {
      const x = a.stuck ? mx0 + a.dx : a.x, y = a.stuck ? my0 + a.dy : a.y;
      for (let i = 0; i < 18; i++) { g.fillStyle = i < 3 ? '#ffffff' : i > 14 ? look.a : '#c9a36a'; g.fillRect(Math.round(x - Math.cos(a.a) * i), Math.round(y - Math.sin(a.a) * i), i > 14 ? 2 : 1, i > 14 ? 2 : 1); }
      if (!a.stuck) S.glow(x, y, 12, light, 0.8);
    }

    function step(real) {
      const dt = S.dt = real * S.slow, m = S.m;
      m.flash = Math.max(0, m.flash - real * 7); m.kick *= Math.exp(-real * 14); S.shake *= Math.exp(-real * 9);
      if (!pieces && !gone && !S.invert) { m.sx = lerp(m.sx, S.echoes.length ? m.sx : 1, 1 - Math.exp(-real * 3)); m.sy = lerp(m.sy, S.echoes.length ? m.sy : 1, 1 - Math.exp(-real * 3)); }
      const old = (list, by) => { for (let i = list.length - 1; i >= 0; i--) if ((list[i].age += by) >= list[i].ttl) list.splice(i, 1); };
      old(lamps, real); old(labels, real); old(slashes, Math.max(dt, real * 0.35)); old(S.beams, Math.max(dt, real * 0.35)); old(S.waves, dt); old(S.echoes, real); old(S.bolts, real);
      for (const c of cracks) c.age += real;
      for (const c of S.waves) c.r += c.v * dt;
      for (const p of pieces || []) {
        p.age += dt; if (p.vx === undefined) continue;
        const slides = p.age < (p.slip || 0), low = floor - (p.low || 5); // first along the cut, then freely
        if (slides) p.vx += p.ax * dt; else p.rot += (p.vr || 0) * dt;
        p.vy += (slides ? p.ay : p.g || 0) * dt; p.dx += p.vx * dt; p.dy += p.vy * dt;
        if (S.m.y - BIG / 2 + p.cy + p.dy > low) { if (p.low && p.vy > 60) { S.dust(S.m.x + p.dx, 12); S.shake = Math.max(S.shake, 5); } p.dy = low - S.m.y + BIG / 2 - p.cy; p.vy *= -0.3; p.vx *= p.low ? 0.4 : 0.7; p.vr = (p.vr || 0) * (p.low ? 0.15 : 0.4); }
      }
      if (pieces) pieces = pieces.filter((p) => { if (!p.fade || p.age < p.fade) return true; S.crumble(p, 0.35, 0, false); return false; });
      for (const a of arrows) if (!a.stuck) { a.left -= a.v * dt; a.x += Math.cos(a.a) * a.v * dt; a.y += Math.sin(a.a) * a.v * dt; if (a.left <= 0) { a.stuck = true; a.dx = a.x - S.m.x; a.dy = a.y - S.m.y; S.hit(0.3, a.x, a.y); } }
      if (!S.invert && !S.still) for (const w of [S.w, S.w2]) if (w && w.o > 0.4) for (due += real * element.rate; due > 1; due--) { const u = rnd(-8, 34) * w.s; element.air(S, w.x + Math.cos(w.a) * u, w.y + Math.sin(w.a) * u, w); }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if ((p.age += dt) >= p.ttl) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
        if (p.spin) { const c = Math.cos(p.spin * dt), n = Math.sin(p.spin * dt), vx = p.vx; p.vx = vx * c - p.vy * n; p.vy = vx * n + p.vy * c; }
        const slow = p.drag ? Math.exp(-p.drag * dt) : 1;
        p.vx *= slow; p.vy = p.vy * slow + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.floor && p.y > floor + 2) { p.y = floor + 2; p.vy *= -0.35; p.vx *= 0.6; }
        if (p.foe && p.x < S.home.x + 20) { p.foe = false; if (p.s > 2 || Math.random() < 0.3) S.block(p.x, p.y, p.c); p.vx = rnd(20, 220); p.vy = rnd(-240, 60); p.g = 500; p.s = Math.max(1, p.s - 2); p.ttl = p.age + rnd(0.15, 0.4); }
        if (p.trail && Math.random() < 0.6) parts.push({ age: 0, ttl: 0.25, x: p.x, y: p.y, vx: 0, vy: 0, g: 60, s: 1, c: p.c });
      }
    }

    function draw(t, real) {
      live = false; queue.length = 0; run(t); live = true;
      const cam = Math.sin(t * 0.7) * 5 + (S.w.x - S.home.x) * -0.03;
      b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1; b.clearRect(0, 0, glo.width, glo.height); b.globalCompositeOperation = 'lighter';
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false;
      if (S.invert) { g.fillStyle = light; g.fillRect(0, 0, W, H); } else {
        g.fillStyle = place.floorColor; g.fillRect(0, floor, W, H - floor);
        place.behind(g, S.glow, t, cam);
        if (S.dark > 0.01) { g.globalAlpha = S.dark * 0.93; g.fillStyle = '#040106'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.globalAlpha = S.dark * 0.95; b.fillStyle = '#000'; b.fillRect(0, 0, glo.width, glo.height); b.globalCompositeOperation = 'lighter'; }
        S.shade(S.m.x, gone ? 0 : 34 * S.m.sx);
        for (const c of cracks) { g.fillStyle = light; g.globalAlpha = clamp(1.3 - c.age); for (let i = 1; i < c.line.length; i++) { const [x0, y0] = c.line[i - 1], [x1, y1] = c.line[i], n = Math.hypot(x1 - x0, y1 - y0); for (let k = 0; k < n; k++) g.fillRect(Math.round(lerp(x0, x1, k / n)), Math.round(lerp(y0, y1, k / n)), 1, 1); S.glow(x1, y1, 12, light, 0.5 * clamp(1.3 - c.age)); } g.globalAlpha = 1; }
      }
      if (!S.invert) for (const fn of queue) fn();
      drawMonster(t);
      if (pal && !S.invert) {
        const hop = S.petJump ? Math.abs(Math.sin(clamp((t - S.petJump) / 0.8) * TAU)) * 16 : Math.abs(Math.sin(t * 4)) * 2;
        const x = Math.max(16, S.home.x - 34), y = floor - 18 - hop, day = 1 - S.dark;
        pal.light(air.map((c) => 0.05 + (c * 0.4 + 0.3) * day), [{ x: place.sun.x - x + 20, y: place.sun.y - y + 20, z: 7, r: 190, c: key.map((c) => c * 1.3 * day) }, { x: S.w.x - x + 20, y: S.w.y - y + 20, z: 14, r: 34, c: rgb(light).map((c) => c / 300) }]);
        g.drawImage(pal.cv, Math.round(x - 20), Math.round(y - 20));
      }
      // weapons, with what is left of where they just were
      trail.push({ ...S.w, t }); while (trail.length && t - trail[0].t > 0.11) trail.shift();
      if (!S.invert) for (let i = 1; i < trail.length; i++) { const p = trail[i - 1], q = trail[i], n = Math.min(6, Math.ceil((Math.abs(q.x - p.x) + Math.abs(q.y - p.y)) / 9 + Math.abs(q.a - p.a) * 3)); if (Math.abs(q.x - p.x) > 90) continue; for (let k = 0; k < n; k++) armed(g, { x: lerp(p.x, q.x, k / n), y: lerp(p.y, q.y, k / n), a: lerp(p.a, q.a, k / n), s: q.s, o: q.o }, blade.tint(light), 0.3 * (1 - (t - p.t) / 0.11)); }
      for (const w of [S.w, S.w2]) if (w) { armed(g, w, S.invert ? blade.tint('#ffffff') : blade.cv); if (!S.invert) { S.glow(w.x, w.y, 40 * w.s, light, 0.22); S.glow(w.x + Math.cos(w.a) * 24 * w.s, w.y + Math.sin(w.a) * 24 * w.s, 18 * w.s, light, 0.34); } }
      for (const a of arrows) if (!a.stuck) arrow(a);
      for (const s of S.beams) { const p = s.age / s.ttl, w = s.w * (p < 0.2 ? p * 5 : 1 - (p - 0.2) / 0.8), n = Math.hypot(s.x1 - s.x0, s.y1 - s.y0); for (const [col, k] of [[s.c, 1], ['#ffffff', 0.45]]) { g.fillStyle = col; const z = Math.max(1, Math.round(w * k)); for (let i = 0; i < n; i++) g.fillRect(Math.round(lerp(s.x0, s.x1, i / n)), Math.round(lerp(s.y0, s.y1, i / n) - z / 2 + Math.sin(i * 0.5 + t * 60) * 0.6), 1, z); } for (let i = 0; i < n; i += 12) S.glow(lerp(s.x0, s.x1, i / n), lerp(s.y0, s.y1, i / n), w * 3 + 8, s.c, 0.5); }
      for (const s of slashes) { const p = s.age / s.ttl; if (!S.invert) stroke(s, p, s.c, s.w + 3); stroke(s, p, '#ffffff', s.w); for (let i = 0.1; i < 1; i += 0.16) { const n = Math.hypot(s.x1 - s.x0, s.y1 - s.y0), off = Math.sin(i * Math.PI) * s.bend * n; S.glow(lerp(s.x0, s.x1, i) - (s.y1 - s.y0) / n * off, lerp(s.y0, s.y1, i) + (s.x1 - s.x0) / n * off, s.w * 3 + 12, s.c, 0.6 * (1 - p)); } }
      if (!S.invert) for (const q of S.bolts) for (let i = 1; i < q.line.length; i++) { const [x0, y0] = q.line[i - 1], [x1, y1] = q.line[i], n = Math.max(1, Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k < n; k++) { const x = Math.round(lerp(x0, x1, k / n)), y = Math.round(lerp(y0, y1, k / n)); g.fillStyle = light; g.fillRect(x - 1, y, q.wide + 2, 1); g.fillStyle = '#ffffff'; g.fillRect(x, y, q.wide, 1); } if (i % 3 === 0 || q.line.length < 6) S.glow(x1, y1, 9 + q.wide * 7, light, 0.6); }
      for (const c of S.waves) { const p = c.age / c.ttl; g.fillStyle = c.c; g.globalAlpha = 1 - p; if (c.square) { const r = Math.round(c.r), x = Math.round(c.x), y = Math.round(c.y); for (const k of [-1, 1]) { g.fillRect(x - r, y + k * r, r * 2 + 2, 2); g.fillRect(x + k * r, y - r, 2, r * 2 + 2); } g.globalAlpha = 1; continue; } const lo0 = c.side ? Math.PI * 0.7 : 0, hi = c.side ? Math.PI * 1.3 : TAU, y = c.side || c.round ? 1 : 0.2; for (let a = lo0; a < hi; a += 0.8 / Math.max(4, c.r)) g.fillRect(Math.round(c.x + Math.cos(a) * c.r), Math.round(c.y + Math.sin(a) * c.r * y), p < 0.5 ? 2 : 1, p < 0.5 ? 2 : 1); g.globalAlpha = 1; }
      for (const p of parts) {
        g.fillStyle = p.c;
        if (p.soft) g.globalAlpha = p.soft * (1 - p.age / p.ttl);
        if (p.glyph) {
          const n = p.glyph.length, f = p.glyph[p.once ? Math.min(n - 1, Math.floor(p.age / p.ttl * n)) : Math.floor(p.age * 11 + (p.turn || 0)) % n], x = Math.round(p.x - f[0].length / 2), y = Math.round(p.y - f.length / 2);
          for (let i = 0; i < f.length; i++) for (let j = 0; j < f[i].length; j++) if (f[i][j] === '#') g.fillRect(x + j, y + i, 1, 1);
        } else if (p.long) { const l = Math.hypot(p.vx, p.vy) || 1; for (let i = 0; i < p.long; i++) g.fillRect(Math.round(p.x - p.vx / l * i), Math.round(p.y - p.vy / l * i), p.s, 1); } else g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        if (p.soft) g.globalAlpha = 1;
        if (p.glow) S.glow(p.x, p.y, p.glow, p.c, 0.6);
      }
      if (!S.invert) {
        // the floor is wet: everything above it shows again, upside down and trembling
        mc.clearRect(0, 0, W, floor); mc.drawImage(lo, 0, 0);
        for (let y = 0; y < H - floor && y < floor; y++) { g.globalAlpha = 0.42 * (1 - y / (H - floor)); g.drawImage(mirror, 0, floor - 1 - y, W, 1, Math.round(Math.sin(y * 0.8 + t * 6) * (0.6 + y * 0.07)), floor + y, W, 1); }
        g.globalAlpha = 1;
        place.before(g, S.glow, real, t, cam);
      }
      blit(t);
    }
    const edge = sheet(64, 64), ec = edge.getContext('2d'), eg = ec.createRadialGradient(32, 32, 18, 32, 32, 46);
    eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.72)'); ec.fillStyle = eg; ec.fillRect(0, 0, 64, 64);
    const FONT = '"Cascadia Mono","SF Mono",Consolas,ui-monospace,monospace';
    function text(str, x, y, size, col, align = 'center') {
      v.font = `800 ${Math.round(size)}px ${FONT}`; v.textAlign = align; v.textBaseline = 'middle'; v.lineJoin = 'round';
      v.lineWidth = Math.max(4, size * 0.22); v.strokeStyle = '#0a0408'; v.strokeText(str, x, y); v.fillStyle = col; v.fillText(str, x, y);
    }
    // Puts the small picture on the screen, seen through a cut across the page that opens and closes.
    function blit(t) {
      const open = t < S.end + 0.08 ? EASE.both(clamp((t - 0.14) / 0.36)) : 1 - EASE.both(clamp((t - S.end - 0.08) / 0.4)), long = Math.hypot(vw, vh), half = long * 0.62 * open;
      const tilt = -0.3;
      v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = 'source-over'; v.globalAlpha = 1; v.clearRect(0, 0, vw, vh);
      v.fillStyle = `rgba(5,2,6,${0.55 * clamp(t / 0.2) * (t > S.end ? open : 1)})`; v.fillRect(0, 0, vw, vh);
      v.save(); v.translate(vw / 2, vh / 2); v.rotate(tilt); v.beginPath(); v.rect(-long, -half, long * 2, half * 2); v.setTransform(1, 0, 0, 1, 0, 0); v.clip();
      const zoom = 1.03 + S.shake * 0.006 + (S.slow < 0.5 ? 0.05 : 0), fx = S.m.x * px, fy = S.m.y * px;
      v.setTransform(zoom, 0, 0, zoom, fx - fx * zoom + rnd(-S.shake, S.shake) * px * 0.35, fy - fy * zoom + rnd(-S.shake, S.shake) * px * 0.35);
      v.imageSmoothingEnabled = false; v.drawImage(lo, 0, 0, W * px, H * px);
      if (!S.invert) { v.globalCompositeOperation = 'lighter'; v.imageSmoothingEnabled = true; v.drawImage(glo, 0, 0, W * px, H * px); v.globalCompositeOperation = 'source-over'; }
      for (const l of labels) { const p = l.age / l.ttl; v.globalAlpha = clamp((1 - p) * 4); text(l.text, l.x * px, (l.y - (l.still ? 0 : 10 * EASE.out(p))) * px, l.size * px * (0.6 + 0.4 * EASE.back(clamp(l.age / 0.12))), readable(light)); }
      v.globalAlpha = 1; v.setTransform(1, 0, 0, 1, 0, 0);
      if (!S.invert) v.drawImage(edge, 0, 0, vw, vh);
      const bar = Math.round(vh * 0.085); v.fillStyle = '#050206'; v.fillRect(0, 0, vw, bar); v.fillRect(0, vh - bar, vw, bar);
      // names: whose turn it is
      const name = (from, big, small, col, y) => {
        const p = clamp((t - from) / 0.2), away = clamp((from + 1.25 - t) / 0.2), size = Math.min(px * (S.named ? 15 : 21), vw * 0.8 / Math.max(6, big.length) / 0.6);
        if (p <= 0 || away <= 0 || S.invert) return;
        const x = vw * 0.05 - (1 - EASE.out(p)) * vw * 0.12; v.globalAlpha = Math.min(p, away);
        text(big, x, y, size, col, 'left'); text(small, x + 2, y + size * 0.82, Math.max(12, size * 0.3), '#f2ead3', 'left'); v.globalAlpha = 1;
      };
      if (!o.short && !S.named) name(wake, o.monster.name, o.monster.title, readable(o.monster.palette[3]), vh * 0.24);
      if (S.named) name(S.named, look.name, o.short ? 'Rematch' : `${look.element} element`, readable(light), vh * 0.19);
      v.globalAlpha = 0.8; v.font = `13px ${FONT}`; v.textAlign = 'right'; v.fillStyle = '#c2aba6'; v.fillText('Click or press Esc to skip', vw - 24, vh - bar / 2); v.globalAlpha = 1;
      v.restore();
      // the edges of the cut
      if (open < 0.995 && t < out - 0.04) {
        v.save(); v.translate(vw / 2, vh / 2); v.rotate(tilt); v.shadowColor = light; v.shadowBlur = 24;
        const reach = EASE.out(clamp(t / 0.15)) * 2 - 1; v.fillStyle = '#fff';
        for (const y of [-half, half]) v.fillRect(-long, y - 2, long * (1 + reach), 4);
        v.restore();
      }
    }

    // ---- running ----
    let raf = 0, start = 0, last = 0, warm = 0, waiting = !!o.sound, over = false, shown = false, sound = null, guard = 0;
    function run(t) {
      for (const s of spans.filter((x) => !x.done && x.from <= t).sort((p, q) => p.from - q.from)) {
        s.fn(s.to > s.from ? clamp((t - s.from) / (s.to - s.from)) : 1);
        if (t >= s.to) s.done = true;
      }
    }
    // Hands the monster's pixels over, with where they are on the screen.
    function reveal(whole) {
      if (shown) return;
      shown = true;
      const bits = whole ? parts.filter((p) => p.bit).map((p) => ({ x: p.x * px, y: p.y * px, s: p.s * px, c: p.c, u: p.bit[0], v: p.bit[1] })) : null;
      if (whole) for (let i = parts.length - 1; i >= 0; i--) if (parts[i].bit) parts.splice(i, 1);
      o.onEnd(bits);
    }
    function stop() {
      if (over) return;
      over = true; cancelAnimationFrame(raf); clearTimeout(guard);
      document.removeEventListener('visibilitychange', away); removeEventListener('keydown', esc, true); view.remove();
    }
    function skip() {
      if (over) return;
      const early = S.time < S.killAt;
      stop();
      if (!shown && sound) { sound.stop(); if (early) CS.sound('slain'); }
      reveal(false);
    }
    const esc = (e) => { if (e.key === 'Escape') skip(); };
    const away = () => { if (document.hidden) skip(); };
    function frame(t) {
      if (over) return;
      // The first pictures are drawn unseen: they are slow, because the browser is still getting ready. Then
      // the sound says when to start, so that both run together.
      if (!start && warm > 3 && !waiting) { const into = sound ? sound.at() * 1000 : 0; if (into >= 0 || t - born > 1500) start = t - Math.max(0, into); }
      if (!start) {
        try { draw(0, 0); } catch (e) { return fail(e); }
        warm++;
        raf = requestAnimationFrame(frame);
        return;
      }
      if (!last) { last = start; view.style.opacity = ''; }
      const real = clamp((t - last) / 1000, 0, 0.05); last = t; S.time = (t - start) / 1000;
      try {
        step(real); draw(S.time, real);
        if (S.time >= S.end) reveal(true);
        if (S.time >= out) stop(); else raf = requestAnimationFrame(frame);
      } catch (e) { fail(e); }
    }
    function fail(e) { console.warn('codeSlayer: fight scene stopped', e); skip(); } // the result matters more than the show
    view.style.opacity = 0;
    o.root.append(view);
    view.addEventListener('pointerdown', (e) => { e.preventDefault(); skip(); });
    addEventListener('keydown', esc, true);
    document.addEventListener('visibilitychange', away);
    guard = setTimeout(skip, (out + 3) * 1000); // in case the browser stops drawing this page
    const born = performance.now();
    raf = requestAnimationFrame(frame);
    if (o.sound) CS.score(cues).then((s) => { sound = s; waiting = false; if (over && s) s.stop(); if (!s) CS.sound('kill'); });
    return { stop: () => { if (sound) sound.stop(); stop(); }, length: out };
  };
  CS.MOVES = Object.keys(MOVES);
})();
