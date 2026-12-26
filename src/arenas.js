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
  function pine(c, x, base, h, col) {
    c.fillStyle = col;
    for (let i = 0; i < h; i++) { const wide = Math.max(1, Math.round(((i % 9) / 9 * 0.35 + i / h * 0.65) * h * 0.24)); c.fillRect(x - wide, base - h + i, wide * 2 + 1, 1); }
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
  // paint() fills the far and the near layer and returns the lamps standing in them.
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
    atcoder: { // a red gate under a great moon, petals on the wind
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
    cses: { // northern lights over a pine forest
      sky: ['#01050b', '#04161f', '#0a2f38', '#1b5a5c'], key: '#8cffd8', air: '#3f7f86', floor: '#041016', weather: 'snow', aurora: ['#3dffb0', '#7a5cff'],
      paint(far, near, w, floor, r) {
        far.fillStyle = '#d8fff2';
        for (let i = 0; i < 70; i++) { far.globalAlpha = 0.25 + r() * 0.7; far.fillRect(Math.floor(r() * w), Math.floor(r() * floor * 0.7), 1, 1); }
        far.globalAlpha = 1;
        for (let i = 0; i < 34; i++) pine(far, Math.round(r() * w), floor + 1, Math.round(floor * (0.2 + r() * 0.16)), '#0a2c33');
        for (let i = 0; i < 20; i++) pine(far, Math.round(r() * w), floor + 1, Math.round(floor * (0.26 + r() * 0.24)), '#061d24');
        for (const x of [0, 0.05, 0.12, 0.9, 0.96, 1]) pine(near, Math.round(x * (w + 60)), floor + 8, Math.round(floor * (0.75 + r() * 0.3)), '#02090d');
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
    snow: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: -8 - Math.random() * 10, vy: 12 + Math.random() * 20, s: Math.random() < 0.3 ? 2 : 1, sway: 8 }),
    petals: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: -26 - Math.random() * 30, vy: 9 + Math.random() * 16, s: 2, sway: 20 }),
    rain: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, vx: -70, vy: 330 + Math.random() * 120, s: 1, sway: 0 }),
  };
  const DROPS = { embers: ['#ffb347', '#ff6a1c', '#ffe2a0'], snow: ['#ffffff', '#c9fff0', '#8fd8d0'], petals: ['#ffc4cf', '#ff8fa5', '#fff0ee'], rain: ['#7fa6dd', '#a9c8f2'] };

  // Builds the arena of a site for a scene of w x h pixels with its floor at `floor`.
  CS.arena = (id, w, h, floor) => {
    const a = ARENAS[id] || ARENAS.leetcode, r = CS.rng(CS.hash('arena' + id));
    const back = sheet(w, floor), far = sheet(w, floor), near = sheet(w + 60, floor);
    const bc = back.getContext('2d');
    sky(bc, w, floor, a.sky);
    const orb = a.orb && { ...a.orb, x: a.orb.x * w, y: a.orb.y * floor, r: Math.round(a.orb.r * floor) };
    if (orb) disc(bc, orb.x, orb.y, orb.r, orb.c, orb.dark);
    const lamps = a.paint(far.getContext('2d'), near.getContext('2d'), w, floor, r);
    const drops = Array.from({ length: a.weather === 'rain' ? 110 : a.weather === 'dust' ? 45 : 60 }, () => WEATHER[a.weather](w, h));
    const tones = a.dust ? [a.dust] : DROPS[a.weather];
    drops.forEach((d, i) => { d.c = tones[i % tones.length]; });
    return {
      key: a.key, air: a.air, floorColor: a.floor,
      sun: orb ? { x: orb.x, y: orb.y } : { x: w * 0.82, y: floor * 0.25 },
      behind(g, glow, t, cam) {
        g.drawImage(back, 0, 0);
        if (orb) glow(orb.x, orb.y, orb.r * 2.3, orb.glow, 0.5 + Math.sin(t * 2) * 0.04);
        if (a.aurora) {
          g.globalCompositeOperation = 'lighter';
          a.aurora.forEach((c, k) => {
            g.fillStyle = c;
            for (let x = 0; x < w; x += 2) {
              const y = floor * (0.3 + k * 0.14) + Math.sin(x * 0.021 + t * 0.7 + k * 2) * floor * 0.11 + Math.sin(x * 0.05 - t * 0.9) * floor * 0.04;
              const tall = floor * (0.26 + 0.1 * Math.sin(x * 0.09 + t * 1.7 + k));
              for (let i = 0; i < 6; i++) { g.globalAlpha = 0.05 + 0.028 * i; g.fillRect(x, Math.round(y - tall * (1 - i / 6)), 2, Math.ceil(tall / 6)); }
            }
          });
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
          for (let i = 0; i < 5; i++) glow(w * (i + 0.5) / 5, floor * (0.24 + 0.05 * Math.sin(t + i)), floor * 0.42, a.aurora[i % 2], 0.16);
        }
        g.drawImage(far, Math.round(cam * 0.3), 0);
        for (const l of lamps) glow(l.x + cam * 0.3, l.y, l.r, l.c, l.deep * (0.85 + 0.15 * Math.sin(t * 3 + l.x)));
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
