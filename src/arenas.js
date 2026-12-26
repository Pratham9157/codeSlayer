// Where a fight scene takes place: every site has its own arena, painted pixel by pixel when it opens.
(function () {
  'use strict';
  const CS = globalThis.CS;
  const TAU = Math.PI * 2;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
  const css = (c) => `rgb(${c.map(Math.round).join(',')})`;
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // A gradient in a few flat steps, dithered where they meet.
  function sky(c, w, h, stops, steps = 15) {
    const img = c.createImageData(w, h), cols = stops.map(rgb), at = (p) => {
      const q = Math.min(0.9999, Math.max(0, p)) * (cols.length - 1), i = Math.floor(q);
      return mix(cols[i], cols[i + 1], q - i);
    };
    const ramp = Array.from({ length: steps + 2 }, (_, i) => at(i / steps));
    for (let y = 0; y < h; y++) {
      const v = (y / h) * steps, low = Math.floor(v);
      for (let x = 0; x < w; x++) {
        const col = ramp[low + (v - low > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0)], i = (y * w + x) * 4;
        img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }
  function disc(c, x, y, r, col, dark) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      c.fillStyle = dark && dy > r * 0.25 && (dy + r) % 3 === 0 ? dark : col;
      c.fillRect(Math.round(x - half), Math.round(y + dy), half * 2, 1);
    }
  }
  // A ragged ridge from the floor up (or from the ceiling down).
  function ridge(c, w, base, height, col, r, { down = false, step = 3, rough = 0.5 } = {}) {
    c.fillStyle = col;
    let hgt = height * 0.6;
    for (let x = 0; x < w; x += step) {
      hgt = Math.max(height * 0.15, Math.min(height, hgt + (r() - 0.5) * height * rough));
      if (down) c.fillRect(x, 0, step, Math.round(hgt)); else c.fillRect(x, Math.round(base - hgt), step, Math.round(hgt) + 1);
    }
  }
  function shard(c, x, base, h, lean, [dark, body, lit]) {
    for (let i = 0; i < h; i++) {
      const p = i / h, wide = Math.max(1, Math.round((p < 0.25 ? p * 4 : 1) * h * 0.13)), cx = Math.round(x + lean * (1 - p) * h);
      c.fillStyle = dark; c.fillRect(cx - wide, base - h + i, wide * 2, 1);
      c.fillStyle = body; c.fillRect(cx - wide, base - h + i, wide, 1);
      c.fillStyle = lit; c.fillRect(cx - wide, base - h + i, 1, 1);
    }
  }

  // sky: top to horizon. key: the light behind the monster. air: the light everywhere.
  // paint() fills the far and the near layer and returns the lamps standing in them. alive() gives whatever
  // moves there by itself.
  const ARENAS = {
    leetcode: { // a violet cave full of amber crystals
      sky: ['#05030c', '#170d2e', '#3d1d4f', '#7a3350'], key: '#ffb04a', air: '#6a4f9a', floor: '#120a22', weather: 'dust', dust: '#ffca7a',
      paint(far, near, w, floor, r) {
        ridge(far, w, floor, floor * 0.42, '#1c1038', r, { rough: 0.35 });
        ridge(far, w, 0, floor * 0.34, '#150b2c', r, { down: true });
        const lamps = [];
        for (let i = 0; i < 9; i++) {
          const x = (i + 0.2 + r() * 0.6) / 9 * w, big = r() < 0.4, h = floor * (big ? 0.34 : 0.17) * (0.8 + r() * 0.5);
          for (const k of [-1, 1, 0]) shard(far, x + k * h * 0.16, floor + 1, Math.round(h * (k ? 0.6 : 1)), k * 0.24 + (r() - 0.5) * 0.12, ['#6b3010', '#d97a1f', '#ffe3a0']);
          lamps.push({ x, y: floor - h * 0.45, r: h * 1.5, c: '#ff9a2e', deep: 0.3 });
        }
        ridge(near, w + 60, 0, floor * 0.2, '#080412', r, { down: true, rough: 0.8 });
        return lamps;
      },
    },
    codeforces: { // three towers in a storm: yellow, blue and red
      sky: ['#03060f', '#0b1836', '#1c3767', '#47699b'], key: '#8fc0ff', air: '#45609c', floor: '#070d1c', weather: 'rain',
      paint(far, near, w, floor, r) {
        ridge(far, w, floor, floor * 0.22, '#0c1732', r, { rough: 0.3 });
        const lamps = [];
        [['#ffd23f', 0.42, 0.2], ['#3f8cff', 0.66, 0.5], ['#ff4545', 0.54, 0.8]].forEach(([c, tall, x]) => {
          const h = Math.round(floor * tall), wide = Math.round(floor * 0.13), left = Math.round(w * x - wide / 2);
          far.fillStyle = '#0a1226'; far.fillRect(left, floor - h, wide, h + 1);
          far.fillStyle = '#16244a'; far.fillRect(left, floor - h, 2, h + 1);
          far.fillStyle = c;
          far.fillRect(left, floor - h, wide, 2); far.fillRect(left + wide - 1, floor - h, 1, h);
          for (let y = floor - h + 7; y < floor - 5; y += 6) for (let k = 4; k < wide - 3; k += 4) if (r() < 0.45) far.fillRect(left + k, y, 2, 3);
          lamps.push({ x: left + wide / 2, y: floor - h, r: floor * 0.5, c, deep: 0.3 });
        });
        ridge(near, w + 60, floor, floor * 0.07, '#04070f', r, { rough: 0.9 });
        return lamps;
      },
    },
    atcoder: { // a graveyard in a dead wood, and something enormous behind it that has just woken up
      sky: ['#010202', '#04090a', '#0d1f1a', '#3a6049'], key: '#c2f29a', air: '#4a6a5c', floor: '#030706', weather: 'ash',
      paint(far, near, w, floor, r) {
        const s = floor / 100, cx = w * 0.6;
        // the thing itself: a body like a hill, a horned head, and long hands on the ground
        const big = sheet(w, floor), c = big.getContext('2d'), blob = (x, y, rad) => { for (let i = -rad; i <= rad; i++) { const half = Math.sqrt(rad * rad - i * i); c.fillRect(Math.round(x - half), Math.round(y + i), Math.round(half * 2), 1); } };
        c.fillStyle = '#050c0a';
        for (let y = Math.round(44 * s); y < floor; y++) { const u = y / s, wide = (15 + Math.sqrt(u - 43) * 9.5 + (Math.floor(u / 3.4) % 2) * 2.5) * s; c.fillRect(Math.round(cx - wide), y, Math.round(wide * 2), 1); }
        for (let y = 15; y < 56; y += 0.5) { const p = (y - 15) / 41, wide = (p < 0.45 ? 17 * Math.sqrt(1 - ((0.45 - p) / 0.45) ** 2 * 0.8) : 17 * (1 - ((p - 0.45) / 0.55) ** 1.7 * 0.55)) * s; c.fillRect(Math.round(cx - wide), Math.round(y * s), Math.round(wide * 2), Math.ceil(s)); }
        for (const k of [-1, 1]) {
          for (let p = 0; p <= 1; p += 0.01) blob(cx + k * (13 + 25 * Math.sin(p * 2)) * s, (24 - 20 * p ** 1.5 + 7 * Math.sin(p * 3.1)) * s, (5.4 * (1 - p) + 0.4) * s); // horns
          for (let p = 0; p <= 1; p += 0.01) blob(cx + k * (54 + 38 * p - 6 * Math.sin(p * 3.1)) * s, (62 + 24 * p) * s, (8.5 - 3 * p) * s); // arms
          for (let f = 0; f < 4; f++) for (let p = 0; p <= 1; p += 0.02) blob(cx + k * (90 + (f - 1.4) * 9 * Math.sin(p * 1.7)) * s, (84 + 17 * p - 8 * Math.sin(p * 3.1)) * s, (2.8 * (1 - p) + 0.7) * s); // fingers
        }
        // a cold light falls on it from above
        const img = c.getImageData(0, 0, w, floor), on = (x, y) => y >= 0 && x >= 0 && x < w && img.data[(y * w + x) * 4 + 3] === 255 && img.data[(y * w + x) * 4 + 1] === 12;
        for (let y = 0; y < floor; y++) for (let x = 0; x < w; x++) if (on(x, y)) { if (!on(x, y - 1)) { c.fillStyle = '#4d7a5e'; c.fillRect(x, y, 1, 1); } else if (!on(x - 1, y) || !on(x + 1, y)) { c.fillStyle = '#2b4f40'; c.fillRect(x, y, 1, 1); } else if (!on(x, y - 3) && (x + y) % 2) { c.fillStyle = '#1b3329'; c.fillRect(x, y, 1, 1); } }
        // bare trees, splitting again and again
        const tree = (pen, x, y, a, len, col) => { pen.fillStyle = col; const fat = Math.max(1, Math.round(len * 0.16)); for (let i = 0; i < len; i++) { a += (r() - 0.5) * 0.16; x += Math.cos(a); y += Math.sin(a); pen.fillRect(Math.round(x - fat / 2), Math.round(y), fat, fat); } if (len > 4) for (const k of [-1, 1]) if (r() < 0.93) tree(pen, x, y, a + k * (0.3 + r() * 0.45), len * (0.6 + r() * 0.2), col); };
        far.drawImage(big, 0, 0);
        for (const [x, h, col] of [[0.04, 0.27, '#0b1713'], [0.15, 0.2, '#0f1f19'], [0.27, 0.23, '#0a1512'], [0.35, 0.13, '#12241d'], [0.88, 0.2, '#0f1f19'], [0.97, 0.26, '#0a1512']]) tree(far, w * x, floor + 1, -Math.PI / 2, floor * h, col);
        // crooked graves
        for (let i = 0; i < 13; i++) {
          const x = Math.round((i + 0.2 + r() * 0.6) / 13 * w), h = Math.round(floor * (0.07 + r() * 0.09)), wide = Math.round(h * 0.3), lean = (r() - 0.5) * 0.5, cross = r() < 0.45;
          for (let y = 0; y < h; y++) { const at = Math.round(x + lean * y), half = cross ? (Math.abs(y - h * 0.68) < 1.6 ? wide : 1) : y > h - wide ? Math.round(Math.sqrt(Math.max(0, wide ** 2 - (y - h + wide) ** 2))) : wide; far.fillStyle = '#16261f'; far.fillRect(at - half, floor - y, half * 2 + 1, 1); far.fillStyle = '#5f8a70'; far.fillRect(at - half, floor - y, 1, 1); }
        }
        for (const [x, a] of [[-8, -1.35], [w + 66, -1.8]]) tree(near, x, floor + 4, a, Math.min(floor * 0.42, w * 0.16), '#010302');
        return [];
      },
      // Its eyes open while you fight. Smaller ones watch from the trees, and fog creeps over the graves.
      alive(w, floor, r) {
        const s = floor / 100, cx = w * 0.6, watch = Array.from({ length: 11 }, (_, i) => ({ x: (i < 7 ? r() * 0.36 : 0.84 + r() * 0.15) * w, y: floor * (0.42 + r() * 0.5), at: r() * 5, gap: 2 + Math.round(r() * 2) }));
        return (g, glow, t, cam) => {
          const open = Math.min(1, Math.max(0, (t - 0.75) / 0.35)) * (Math.abs(t - 2.7) < 0.09 ? 0.15 : 1), x0 = cx + cam * 0.3, rise = Math.sin(t * 1.6) * 0.5;
          for (const k of [-1, 1]) {
            for (let i = 0; i < 9 * s; i++) { const u = i / (9 * s), tall = Math.round(Math.sin(u * Math.PI) ** 0.6 * 5 * s * open), x = Math.round(x0 + k * (4 * s + i)), y = Math.round((34 - u * 4.5 + rise) * s); g.fillStyle = '#ff2a14'; g.fillRect(x, y - (tall >> 1), 1, tall); if (tall > 4) { g.fillStyle = '#ffb27a'; g.fillRect(x, y - (tall >> 2), 1, tall >> 1); } }
            g.fillStyle = '#1a0202'; if (open > 0.5) g.fillRect(Math.round(x0 + k * 8 * s - cam * 0.25), Math.round((30 + rise) * s), Math.max(1, Math.round(s)), Math.round(5 * s));
            glow(x0 + k * 8.5 * s, (32 + rise) * s, 26 * s, '#ff2a14', 0.75 * open);
          }
          // a mouth full of teeth, lit from inside
          for (let i = -12 * s; i <= 12 * s; i++) {
            const u = i / (12 * s), deep = 8.5 * (1 - u * u) ** 0.6 * open, y = 42 - u * u * 3 + rise, x = Math.round(x0 + i), saw = (at) => Math.abs((i / s + at) % 4 - 2) / 2 * deep * 0.62;
            g.fillStyle = Math.abs(u) < 0.5 ? '#d9260e' : '#8f130a'; g.fillRect(x, Math.round((y + saw(40)) * s), 1, Math.max(0, Math.round((deep - saw(40) - saw(42)) * s)));
          }
          glow(x0, 44 * s, 22 * s, '#ff2a14', 0.3 * open);
          for (const e of watch) if ((t + e.at) % 3.1 > 0.16 && t > 0.5 + e.at * 0.2) { g.fillStyle = '#e2ff8a'; const x = Math.round(e.x + cam * 0.3), y = Math.round(e.y); g.fillRect(x, y, 2, 1); g.fillRect(x + 2 + e.gap, y, 2, 1); glow(x + 2 + e.gap / 2, y, 11, '#c6ff5a', 0.5); }
          g.fillStyle = '#8fb79c';
          for (let k = 0; k < 3; k++) { g.globalAlpha = 0.1; for (let x = 0; x < w; x += 3) { const h = floor * (0.09 + k * 0.035) + Math.sin(x * 0.028 + t * (0.5 + k * 0.3) + k * 2) * floor * 0.035 + Math.sin(x * 0.071 - t * 0.8) * floor * 0.018; g.fillRect(x, Math.round(floor - h), 3, Math.ceil(h)); } }
          g.globalAlpha = 1;
          for (let i = 0; i < 5; i++) glow(((i * 0.23 + t * 0.03) % 1.2 - 0.1) * w, floor * 0.95, floor * 0.42, '#7fae8a', 0.16);
        };
      },
    },
    cses: { // a red gate under a great moon, petals on the wind
      sky: ['#0c0310', '#3a0a2a', '#8c1f3f', '#d9574f'], key: '#ffd0b8', air: '#94456b', floor: '#1a0716', weather: 'petals', orb: { x: 0.66, y: 0.42, r: 0.25, c: '#ffe6d2', dark: '#f5c4ac', glow: '#ff7a6a' },
      paint(far, near, w, floor, r) {
        ridge(far, w, floor, floor * 0.2, '#4a1030', r, { step: 5, rough: 0.25 });
        const h = Math.round(floor * 0.74), top = floor - h, wide = Math.round(h * 0.94), x = Math.round(w * 0.6 - wide / 2), post = Math.max(4, Math.round(h * 0.075));
        const beam = (y, over, tall, col) => { far.fillStyle = col; far.fillRect(x - over, top + y, wide + over * 2, tall); };
        beam(0, post * 2, post, '#210814'); beam(post, post * 1.4, post * 0.7, '#7a1524'); beam(post * 3.6, post * 0.8, post * 0.7, '#7a1524');
        for (const px of [x + post, x + wide - post * 2]) { far.fillStyle = '#8f1a28'; far.fillRect(px, top + post, post, h - post + 1); far.fillStyle = '#4d0d1b'; far.fillRect(px + post * 0.6, top + post, post * 0.4, h - post + 1); }
        far.fillStyle = '#210814'; far.fillRect(x - post * 2.4, top - 1, 3, 3); far.fillRect(x + wide + post * 2.4 - 3, top - 1, 3, 3);
        near.fillStyle = '#12040f';
        for (const side of [0, 1]) for (let i = 0; i < 16; i++) { const a = r() * floor * 0.35, d = r() * w * 0.16; near.fillRect(Math.round(side ? w + 60 - d : 0), Math.round(a), Math.round(d), 2 + Math.floor(r() * 3)); }
        return [];
      },
    },
    codechef: { // the mouth of a furnace, metal running down the walls
      sky: ['#060202', '#120504', '#2b0b06', '#6e2208'], key: '#ff8a3c', air: '#8a4a34', floor: '#140603', weather: 'embers', orb: { x: 0.62, y: 0.5, r: 0.29, c: '#ffcf6b', dark: '#ff9a34', glow: '#ff5a14' },
      paint(far, near, w, floor, r) {
        const cx = w * 0.62, cy = floor * 0.64, rad = floor * 0.4;
        far.fillStyle = '#1a0a07';
        for (let i = 0; i < 5; i++) far.fillRect(Math.round(cx - rad + (i + 0.5) * rad / 2.5) - 2, Math.round(cy - rad), 5, Math.round(rad * 2));
        far.fillRect(Math.round(cx - rad), Math.round(cy - rad * 0.1), Math.round(rad * 2), 5);
        for (let a = 0; a < TAU; a += 0.008) for (let k = 0; k < 8; k++) { far.fillStyle = k < 2 ? '#7a3216' : Math.floor(a * 8) % 3 ? '#26100a' : '#32150c'; far.fillRect(Math.round(cx + Math.cos(a) * (rad + k)), Math.round(cy + Math.sin(a) * (rad + k)), 1, 1); }
        const lamps = [];
        for (const x of [0.07, 0.24, 0.95]) {
          const px = Math.round(w * x), wide = 4 + Math.floor(r() * 5);
          far.fillStyle = '#ff7a1c'; far.fillRect(px, 0, wide, floor + 1); far.fillStyle = '#ffd98a'; far.fillRect(px + 1, 0, Math.max(1, wide - 4), floor + 1);
          for (const y of [0.25, 0.75]) lamps.push({ x: px + wide / 2, y: floor * y, r: floor * 0.42, c: '#ff5a14', deep: 0.3 });
        }
        near.fillStyle = '#090302';
        for (let i = 0; i < 5; i++) { const x = Math.round(r() * (w + 60)), len = Math.round(floor * (0.15 + r() * 0.3)); for (let y = 0; y < len; y += 5) { near.fillRect(x, y, 3, 4); near.fillRect(x + 1, y + 3, 1, 3); } }
        return lamps;
      },
    },
  };

  const WEATHER = {
    dust: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: -3 + Math.random() * 6, vy: -4 - Math.random() * 7, s: 1, sway: 5 }),
    embers: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: 4 + Math.random() * 12, vy: -18 - Math.random() * 42, s: Math.random() < 0.3 ? 2 : 1, sway: 14 }),
    ash: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: -4 - Math.random() * 8, vy: 7 + Math.random() * 13, s: Math.random() < 0.2 ? 2 : 1, sway: 12 }),
    petals: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: -26 - Math.random() * 30, vy: 9 + Math.random() * 16, s: 2, sway: 20 }),
    rain: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: -70, vy: 330 + Math.random() * 120, s: 1, sway: 0 }),
  };
  const DROPS = { embers: ['#ffb347', '#ff6a1c', '#ffe2a0'], ash: ['#8a9a90', '#56665d', '#c9d6c0'], petals: ['#ffc4cf', '#ff8fa5', '#fff0ee'], rain: ['#7fa6dd', '#a9c8f2'] };

  // Builds the arena of a site for a scene of w x h pixels with its floor at `floor`.
  CS.arena = (id, w, h, floor) => {
    const a = ARENAS[id] || ARENAS.leetcode, r = CS.rng(CS.hash('arena' + id));
    const back = sheet(w, floor), far = sheet(w, floor), near = sheet(w + 60, floor);
    const bc = back.getContext('2d');
    sky(bc, w, floor, a.sky);
    const orb = a.orb && { ...a.orb, x: a.orb.x * w, y: a.orb.y * floor, r: Math.round(a.orb.r * floor) };
    if (orb) disc(bc, orb.x, orb.y, orb.r, orb.c, orb.dark);
    const lamps = a.paint(far.getContext('2d'), near.getContext('2d'), w, floor, r), alive = a.alive && a.alive(w, floor, r);
    const drops = Array.from({ length: a.weather === 'rain' ? 110 : a.weather === 'dust' ? 45 : 60 }, () => WEATHER[a.weather](w, h));
    const tones = a.dust ? [a.dust] : DROPS[a.weather];
    drops.forEach((d, i) => { d.c = tones[i % tones.length]; });
    return {
      key: a.key, air: a.air, floorColor: a.floor,
      sun: orb ? { x: orb.x, y: orb.y } : { x: w * 0.82, y: floor * 0.25 },
      behind(g, glow, t, cam) {
        g.drawImage(back, 0, 0);
        if (orb) glow(orb.x, orb.y, orb.r * 2.3, orb.glow, 0.5 + Math.sin(t * 2) * 0.04);
        g.drawImage(far, Math.round(cam * 0.3), 0);
        for (const l of lamps) glow(l.x + cam * 0.3, l.y, l.r, l.c, l.deep * (0.85 + 0.15 * Math.sin(t * 3 + l.x)));
        if (alive) alive(g, glow, t, cam);
      },
      before(g, glow, dt, t, cam) {
        g.drawImage(near, Math.round(cam * 1.6) - 30, 0);
        for (const d of drops) {
          d.x += (d.vx + Math.sin(t * 2 + d.y * 0.1) * d.sway) * dt; d.y += d.vy * dt;
          if (d.y > h) d.y = 0; if (d.y < 0) d.y = h; if (d.x < 0) d.x = w; if (d.x > w) d.x = 0;
          g.fillStyle = d.c;
          if (a.weather === 'rain') { g.globalAlpha = 0.45; g.fillRect(Math.round(d.x), Math.round(d.y), 1, 6); g.globalAlpha = 1; } else g.fillRect(Math.round(d.x), Math.round(d.y), d.s, d.s);
          if (a.weather === 'embers' || a.weather === 'dust') glow(d.x, d.y, 5, d.c, 0.5);
        }
      },
    };
  };
  CS.ARENAS = Object.keys(ARENAS);
})();
