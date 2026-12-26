// Particles, sounds and the caret finder.
(function () {
  'use strict';
  const CS = globalThis.CS;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let cv, cx, parts = [], flights = [], raf = 0, last = 0;

  CS.initFx = (root) => {
    cv = document.createElement('canvas');
    cv.className = 'fx';
    root.append(cv);
    cx = cv.getContext('2d');
    const fit = () => { cv.width = innerWidth; cv.height = innerHeight; };
    fit();
    addEventListener('resize', fit);
  };

  function add(p) {
    if (parts.length > 900) return;
    parts.push({ life: 1, rot: 0, vr: 0, g: 600, ...p });
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function tick(t) {
    const dt = Math.min(0.04, (t - last) / 1000);
    last = t;
    cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter((p) => (p.life -= dt / p.ttl) > 0);
    for (const p of parts) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      cx.globalAlpha = Math.min(1, p.life * 2);
      cx.fillStyle = p.color;
      if (p.char) { cx.font = `bold ${p.size}px monospace`; cx.fillText(p.char, p.x, p.y); continue; }
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot);
      cx.fillRect(-p.size / 2, -p.size / 2, p.size, p.flat ? p.size / 2 : p.size);
      cx.restore();
    }
    cx.globalAlpha = 1;
    flights = flights.filter((f) => f(t));
    if (parts.length || flights.length) raf = requestAnimationFrame(tick);
    else { cx.clearRect(0, 0, cv.width, cv.height); raf = 0; }
  }

  const rnd = (a, b) => a + Math.random() * (b - a);
  const one = (a) => a[Math.floor(Math.random() * a.length)];
  const STYLES = {
    embers: () => ({ color: one(['#ff6b4a', '#ffc145', '#ffe9a8']), size: rnd(2, 4), g: -60, ttl: 0.6 }),
    bits: () => ({ char: one(['0', '1']), color: '#59d499', size: 12, ttl: 0.6 }),
    confetti: () => ({ color: one(['#ff6b4a', '#46c98b', '#4fb3e8', '#ffc145', '#e86fa3']), size: rnd(4, 7), flat: true, vr: rnd(-12, 12), ttl: 0.8 }),
    stars: () => ({ char: one(['✦', '✧', '⋆']), color: one(['#ffe27a', '#fffdf4']), size: rnd(10, 16), g: 150, ttl: 0.8 }),
    plasma: () => ({ color: one(['#4fe3ff', '#38b8a8', '#ffffff']), size: rnd(2, 5), g: 0, vr: 20, ttl: 0.5 }),
  };
  CS.sparks = (x, y, style, combo) => {
    if (calm.matches) return;
    const n = Math.min(9, 2 + Math.floor(combo / 25));
    for (let i = 0; i < n; i++) add({ x, y, vx: rnd(-110, 110), vy: rnd(-190, -30), ...(STYLES[style] || STYLES.embers)() });
  };
  // Break a monster into its own pixels.
  CS.shatter = (m, rect) => {
    if (calm.matches) return;
    const px = rect.width / m.grid.length;
    m.grid.forEach((row, y) => row.forEach((v, x) => {
      if (!v) return;
      if (CS.blood && Math.random() < 0.45) add({ x: rect.left + (x + 0.5) * px, y: rect.top + (y + 0.5) * px, vx: rnd(-260, 260), vy: rnd(-380, 40), color: one(['#c4101c', '#8f0a14', '#6e0710']), size: px * one([0.5, 1, 1]), g: 900, ttl: rnd(0.7, 1.3) });
      const mid = (m.grid.length - 1) / 2, dx = x - mid, dy = y - mid;
      add({ x: rect.left + (x + 0.5) * px, y: rect.top + (y + 0.5) * px, vx: dx * rnd(25, 75), vy: dy * rnd(20, 60) - rnd(80, 260), vr: rnd(-8, 8), color: m.palette[!CS.blood && (v === 7 || v === 8) ? 2 : v], size: px, ttl: rnd(0.9, 1.7) });
    }));
  };

  // Flies a slain monster's pixels home: each to its own spot in the picture on `canvas`.
  // bits: { x, y, s, c } on the screen, { u, v } from 0 to 1 in the picture.
  CS.gather = (bits, canvas, done) => {
    const n = canvas.width, pen = canvas.getContext('2d');
    let left = bits.length, start = 0;
    for (const b of bits) { b.wait = Math.random() * 0.3; b.len = rnd(0.4, 0.65); b.bend = rnd(-0.5, 0.5); }
    const over = () => { fly = null; done(); };
    let fly = (t) => {
      if (!canvas.isConnected) return over();
      const r = canvas.getBoundingClientRect(), cell = r.width / n;
      start = start || t;
      for (const b of bits) {
        if (b.home) continue;
        const p = Math.max(0, ((t - start) / 1000 - b.wait) / b.len), q = Math.min(1, p) ** 2.2;
        const tx = r.left + b.u * r.width, ty = r.top + b.v * r.height, side = Math.sin(q * Math.PI) * b.bend, size = b.s + (cell / 2 - b.s) * q;
        cx.fillStyle = b.c;
        cx.fillRect(b.x + (tx - b.x) * q - (ty - b.y) * side, b.y + (ty - b.y) * q + (tx - b.x) * side, size, size);
        if (p >= 1) { b.home = true; left--; pen.fillStyle = b.c; pen.fillRect(Math.floor(b.u * n), Math.floor(b.v * n), 1, 1); }
      }
      if (!left) over();
    };
    flights.push((t) => { if (fly) fly(t); return !!fly; });
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };

  // LeetCode uses Monaco, Codeforces uses Ace, others use CodeMirror.
  const EDITORS = '.monaco-editor, .ace_editor, .CodeMirror, .cm-editor';
  CS.editorOf = (t) => (t && t.closest && t.closest(EDITORS)) || (t && t.matches && t.matches('textarea[name="source"], textarea[name="sourceCode"]') ? t : null);
  CS.caret = (ed) => {
    const c = ed.querySelector('.cursors-layer .cursor, .ace_cursor, .CodeMirror-cursor, .cm-cursor-primary');
    const r = c && c.getBoundingClientRect();
    if (!r || (!r.height && !r.width)) return null;
    return { x: r.left, y: r.top + r.height / 2 };
  };

  // ---- sound: everything is synthesised, no audio files ----
  const LOUDEST = 1.7; // gain at 100% volume; the limiter below stops it from clipping
  let ac, out;
  let bus, lead = 0; // where the notes go, and how much later than asked
  function boot() {
    ac = new AudioContext();
    out = ac.createGain();
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -10; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.2;
    // A long, dark echo, as if from the bottom of a dungeon.
    const len = Math.floor(ac.sampleRate * 2.4), room = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = room.getChannelData(c);
      let low = 0;
      for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * 0.18; d[i] = low * (1 - i / len) ** 3; }
    }
    const echo = ac.createConvolver(), wet = ac.createGain();
    echo.buffer = room; wet.gain.value = 0.3;
    out.connect(limit); out.connect(echo).connect(wet).connect(limit);
    const cap = ac.createWaveShaper(); // rounds off anything the limiter is too slow to catch
    cap.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.2) / 1.2);
    limit.connect(cap).connect(ac.destination);
  }
  function swell(node, t, len, vol, attack) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(vol, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + len);
  }
  // A large animal, low and close. Mostly rumbling breath, with a soft chest tone underneath.
  // The throat texture is random, never a steady flutter, and the pitch never slides down:
  // those two things are what turn a growl into a fart.
  function growl(at, len, vol, { pitch = 62, rise = 1, swellFor = 0.35 } = {}) {
    const t = ac.currentTime + lead + at, g = ac.createGain(), throat = ac.createGain(), dark = ac.createBiquadFilter();
    swell(g, t, len, vol, len * swellFor);
    const n = Math.floor(ac.sampleRate * len), wobble = ac.createBuffer(1, n, ac.sampleRate), d = wobble.getChannelData(0);
    const ease = 1 - Math.exp(-2 * Math.PI * 14 / ac.sampleRate);
    let target = 0, a = 0, b = 0, next = 0;
    for (let i = 0; i < n; i++) {
      if (i >= next) { target = rnd(-1, 1); next = i + ac.sampleRate * rnd(0.015, 0.11); }
      a += (target - a) * ease; b += (a - b) * ease; d[i] = b;
    }
    const texture = ac.createBufferSource(), depth = ac.createGain();
    texture.buffer = wobble; depth.gain.value = 0.55; throat.gain.value = 0.65;
    texture.connect(depth).connect(throat.gain); texture.start(t);

    const air = noise(len);
    for (const [freq, q, amount] of [[95, 1.2, 1.5], [180, 1.6, 1.5], [330, 2, 0.8]]) {
      const f = ac.createBiquadFilter(), level = ac.createGain();
      f.type = 'bandpass'; f.Q.value = q; level.gain.value = amount;
      f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(freq * (1 + (rise - 1) * 0.6), t + len);
      air.connect(f).connect(level).connect(throat);
    }
    air.start(t);
    for (const tune of [1, 1.015, 2.01, 3.02, 4.03]) {
      const o = ac.createOscillator(), level = ac.createGain();
      o.type = 'triangle'; level.gain.value = 0.16 / tune ** 0.5;
      for (let i = 0; i <= len * 5; i++) o.frequency.linearRampToValueAtTime(pitch * tune * rise ** (i / (len * 5)) * rnd(0.96, 1.04), t + i / 5);
      o.connect(level).connect(throat); o.start(t); o.stop(t + len);
    }
    dark.type = 'lowpass'; dark.frequency.value = 480;
    throat.connect(dark).connect(g).connect(bus);
  }
  // Many soft, low voices holding a sour chord.
  function choir(at, len, notes, vol) {
    const t = ac.currentTime + lead + at, g = ac.createGain(), soft = ac.createBiquadFilter();
    swell(g, t, len, vol, len * 0.4);
    soft.type = 'lowpass'; soft.frequency.value = 420;
    for (const note of notes) for (let i = 0; i < 4; i++) {
      const o = ac.createOscillator(), drift = ac.createOscillator(), depth = ac.createGain();
      o.type = 'triangle'; o.frequency.value = note * rnd(0.992, 1.008);
      drift.frequency.value = rnd(0.3, 1.2); depth.gain.value = note * 0.008;
      drift.connect(depth).connect(o.frequency); o.connect(soft);
      for (const x of [o, drift]) { x.start(t); x.stop(t + len); }
    }
    soft.connect(g).connect(bus);
  }
  function noise(len) {
    const n = Math.floor(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0), src = ac.createBufferSource();
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    return src;
  }
  function thump(at, freq, vol) {
    const t = ac.currentTime + lead + at, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.4);
    swell(g, t, 0.45, vol, 0.03);
    o.connect(g).connect(bus); o.start(t); o.stop(t + 0.46);
  }
  // Filtered noise whose colour slides: a hiss, a swish, a wet splat or a snap, depending on the numbers.
  function gust(at, len, vol, type, from, to, { q = 1, attack = 0.005 } = {}) {
    const t = ac.currentTime + lead + at, src = noise(len), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    swell(g, t, len, vol, attack);
    src.connect(f).connect(g).connect(bus); src.start(t);
  }
  // Struck metal or glass: overtones that do not line up, the high ones dying first.
  function ring(at, freq, len, vol, tones = [1, 2.01, 2.76, 5.4]) {
    const t = ac.currentTime + lead + at;
    tones.forEach((tone, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = freq * tone;
      swell(g, t, len / (1 + i * 0.6), vol / (1 + i), 0.004);
      o.connect(g).connect(bus); o.start(t); o.stop(t + len);
    });
  }
  // A short, round note that slides: a gulp.
  function blip(at, from, to, len, vol) {
    const t = ac.currentTime + lead + at, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    swell(g, t, len, vol, len * 0.4);
    o.connect(g).connect(bus); o.start(t); o.stop(t + len);
  }
  // One "ha" of a deep, mocking laugh: a puff of breath, then an open throat.
  function ha(at, pitch, len, vol) {
    const t = ac.currentTime + lead + at, g = ac.createGain();
    swell(g, t, len, vol, 0.03);
    gust(at, len * 0.6, vol * 0.5, 'bandpass', 1300, 900, { q: 1.5 });
    for (const [freq, q, amount] of [[620, 5, 1], [1080, 7, 0.7], [2400, 8, 0.25]]) {
      const f = ac.createBiquadFilter(), level = ac.createGain();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; level.gain.value = amount;
      for (const tune of [1, 1.01]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * tune * 1.12, t); o.frequency.linearRampToValueAtTime(pitch * tune, t + len);
        o.connect(f); o.start(t); o.stop(t + len);
      }
      f.connect(level).connect(g);
    }
    g.connect(bus);
  }
  // An inhuman shriek, buried in the echo. Only for the two biggest moments: a kill and a rage.
  function scream(at, len, from, to, vol) {
    const t = ac.currentTime + lead + at, g = ac.createGain(), f = ac.createBiquadFilter();
    swell(g, t, len, vol, len * 0.3);
    f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(from * 2, t); f.frequency.exponentialRampToValueAtTime(to * 2, t + len);
    for (const tune of [1, 1.07, 1.43]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      for (let i = 0; i <= len * 40; i++) o.frequency.setValueAtTime(from * tune * (to / from) ** (i / (len * 40)) * rnd(0.86, 1.16), t + i / 40);
      o.connect(f); o.start(t); o.stop(t + len);
    }
    f.connect(g).connect(bus);
  }

  // Low notes at least 45 Hz apart (or nearly touching), so they never beat in the fart range.
  const DOOM = [65.4, 130.8, 138.6, 196];
  // Each event has its own kind of sound, so you can tell them apart without looking.
  const SOUNDS = {
    // blade: a swish, steel, a wet splat and a dying scream, timed to the blade landing
    kill: () => { gust(0.22, 0.3, 0.5, 'bandpass', 900, 5200, { q: 2, attack: 0.2 }); ring(0.5, 1450, 0.7, 0.12); gust(0.52, 0.4, 1, 'lowpass', 1500, 160, { q: 4 }); thump(0.5, 110, 0.4); scream(0.6, 1.3, 720, 230, 0.2); },
    // laugh: it mocks you, never twice at quite the same pitch
    hit: () => { const p = rnd(112, 134); [0, 0.21, 0.42, 0.63, 0.88].forEach((at, i) => ha(at, p * (1 - i * 0.035), i === 4 ? 0.5 : 0.18, 0.55)); },
    // beast: all hearts lost, a long growl climbing into a scream. The only growl.
    rage: () => { growl(0, 3.2, 1, { pitch: 60, rise: 1.45, swellFor: 0.65 }); growl(0.4, 2.8, 0.6, { pitch: 88, rise: 1.4, swellFor: 0.6 }); scream(1.7, 1.3, 430, 820, 0.18); [0.3, 1, 1.6, 2.1].forEach((at) => thump(at, 90, 0.2)); },
    // glass: a dare lost, one sharp crack and the pieces falling
    broken: () => { gust(0, 0.12, 1, 'highpass', 2500, 1200, { attack: 0.002 }); for (let i = 0; i < 9; i++) ring(0.03 + i * rnd(0.05, 0.075), rnd(1700, 4200), rnd(0.15, 0.4), 0.16, [1, 1.52, 2.33]); },
    // jaws: three crunching bites, a gulp, and two falling bells
    eaten: () => { [0, 0.3, 0.6].forEach((at) => { gust(at, 0.2, 1.6, 'bandpass', 1900, 600, { q: 1.4, attack: 0.004 }); gust(at + 0.09, 0.08, 1, 'bandpass', 3200, 1500, { q: 1, attack: 0.003 }); }); blip(1.05, 260, 620, 0.16, 0.3); ring(1.45, 466, 1.4, 0.07, [1, 2.4, 3.9]); ring(1.95, 440, 2, 0.07, [1, 2.4, 3.9]); },
    // harp: a quick, warm run upwards, after whatever healed you
    heal: () => [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => ring(1.6 + i * 0.09, f, 1.4, 0.16, [1, 2, 3])),
    // flame: a spark going out
    fizzle: () => gust(0, 0.8, 0.6, 'bandpass', 5000, 700, { q: 0.8, attack: 0.03 }),
    // heartbeat: a card slides over, then two slow beats
    card: () => { gust(0, 0.12, 0.35, 'bandpass', 1800, 4200, { q: 1.2, attack: 0.06 }); [0.2, 0.48, 1.2, 1.48].forEach((at, i) => thump(at, i % 2 ? 80 : 95, i % 2 ? 0.45 : 0.6)); },
    // bells: three rising tolls over a low choir, after the kill has died away
    // the death on its own, after a fight scene has done the rest
    slain: () => { gust(0.02, 0.4, 1, 'lowpass', 1500, 160, { q: 4 }); thump(0, 110, 0.4); scream(0.1, 1.3, 720, 230, 0.2); },
    level: () => { [220, 261.6, 329.6].forEach((f, i) => ring(2.2 + i * 0.4, f, 2.6, 0.32)); choir(2.4, 3.2, DOOM, 0.07); },
  };
  // The sounds of a fight scene, n counting repeats of the same one.
  const PENTA = [1, 1.125, 1.26, 1.5, 1.68, 2, 2.25, 2.52];
  const CUES = {
    open: () => { gust(0, 0.4, 0.5, 'bandpass', 500, 4200, { q: 1.6, attack: 0.25 }); ring(0.14, 2100, 0.5, 0.04); },
    wake: () => { thump(0, 62, 0.8); gust(0, 0.5, 0.5, 'lowpass', 700, 90); choir(0, 1, [65.4, 130.8], 0.16); },
    swish: () => gust(0, 0.2, 0.6, 'bandpass', 1100, 5200, { q: 2, attack: 0.1 }),
    // thrown away and coming back: the blades beat slower and softer, then faster and louder
    whirl: () => [0, 0.09, 0.19, 0.3, 0.42].forEach((at, i) => { gust(at, 0.1, 0.8 - i * 0.14, 'lowpass', 900 - i * 120, 200, { q: 4, attack: 0.04 }); blip(at, 210 - i * 22, 150 - i * 15, 0.09, 0.22 - i * 0.035); }),
    back: () => [0, 0.12, 0.22, 0.31, 0.38, 0.44].forEach((at, i) => { gust(at, 0.1, 0.3 + i * 0.14, 'lowpass', 400 + i * 170, 200, { q: 4, attack: 0.04 }); blip(at, 110 + i * 26, 90 + i * 20, 0.09, 0.1 + i * 0.045); }),
    chop: () => { thump(0, 130, 0.9); thump(0.01, 210, 0.5); gust(0, 0.1, 1.2, 'lowpass', 2200, 300, { q: 2 }); [0.09, 0.14, 0.21, 0.3].forEach((at) => gust(at, 0.04, 0.5, 'bandpass', rnd(700, 1100), 500, { q: 6 })); },
    dash: () => gust(0, 0.12, 0.8, 'bandpass', 4200, 900, { q: 1, attack: 0.01 }),
    clang: () => { ring(0, 1450, 0.35, 0.09); ring(0.05, 1130, 0.3, 0.05); },
    // an octave lower with every halving
    halve: (n) => { gust(0, 0.1, 0.5, 'highpass', 3600, 1800, { attack: 0.004 }); ring(0, 2600 / 2 ** n, 0.8, 0.2, [1, 1.5, 2.01]); },
    // two notes, one from each end, closing in on the one in the middle
    meet: (n) => { ring(0, [220, 311, 392, 466][n], 0.2, 0.26, [1, 2]); ring(0.05, [990, 698, 554, 466][n], 0.2, 0.2, [1, 2]); },
    pin: () => { thump(0, 95, 0.8); ring(0, 466, 0.9, 0.2, [1, 2, 3]); ring(0, 1864, 0.4, 0.08); },
    ping: (n) => { ring(0, 880 * PENTA[n % 8], 0.5, 0.1, [1]); ring(0.12, 880 * PENTA[n % 8], 0.4, 0.035, [1]); },
    zip: (n) => blip(0, 700 * PENTA[n % 8], 2600 * PENTA[n % 8], 0.07, 0.3),
    poke: (n) => { blip(0, 380 * PENTA[n % 8], 560 * PENTA[n % 8], 0.07, 0.25); gust(0, 0.05, 0.4, 'lowpass', 1800, 500); },
    smash: () => { thump(0, 48, 1); thump(0.02, 90, 0.7); gust(0, 0.9, 1.2, 'lowpass', 1400, 60); for (let i = 0; i < 5; i++) gust(0.12 + i * rnd(0.06, 0.11), 0.06, 0.4, 'bandpass', rnd(500, 1300), 300); },
    dim: () => { choir(0, 1.1, [98, 103.8], 0.2); gust(0, 0.7, 0.25, 'lowpass', 900, 90, { attack: 0.3 }); },
    // a heart, twice, and then nothing
    hold: () => [0.02, 0.2, 0.42, 0.56].forEach((at, i) => thump(at, i % 2 ? 58 : 68, 0.75 - i * 0.12)),
    sweep: () => gust(0, 0.6, 1.1, 'bandpass', 240, 2400, { q: 3, attack: 0.36 }),
    bell: () => ring(0, 740, 2.4, 0.16, [1, 2.4, 3.9]),
    toll: () => { ring(0, 110, 2.6, 0.5, [1, 2, 2.4, 3, 4.5]); choir(0, 1.4, [130.8, 196, 261.6], 0.16); },
    hum: (n) => { ring(0, 196 * PENTA[(n * 2) % 8], 0.7, 0.16, [1, 1.005, 2]); blip(0, 500 / (n + 1), 900 / (n + 1), 0.18, 0.1); },
    blast: () => { gust(0, 1.1, 1, 'lowpass', 4200, 110, { attack: 0.01 }); [196, 294, 392].forEach((f, i) => ring(i * 0.05, f, 1.2, 0.13)); },
    twang: (n) => { blip(0, 330 + n * 40, 170, 0.16, 0.35); gust(0, 0.08, 0.3, 'highpass', 3000, 5000); },
    thud: (n) => { for (let i = 0; i <= n; i++) { thump(i * 0.025, 170, 0.18); gust(i * 0.025, 0.05, 0.35, 'lowpass', 1200, 300); } },
    draw: () => { for (let i = 0; i < 7; i++) gust(i * 0.045, 0.03, 0.2, 'bandpass', 700 + i * 90, 600, { q: 5 }); blip(0, 120, 420, 0.4, 0.12); },
    spit: () => { gust(0, 0.16, 0.6, 'lowpass', 1100, 200, { q: 3 }); blip(0, 320, 130, 0.12, 0.2); },
    roar: () => { gust(0, 0.62, 1.1, 'bandpass', 280, 900, { q: 0.7, attack: 0.15 }); gust(0.05, 0.5, 0.3, 'highpass', 2500, 4000, { attack: 0.2 }); },
    beam: () => { ring(0, 620, 0.55, 0.1, [1, 1.01, 1.5, 3]); gust(0, 0.4, 0.3, 'bandpass', 2400, 3600, { q: 6, attack: 0.02 }); },
    darts: () => { for (let i = 0; i < 9; i++) gust(i * 0.03, 0.04, 0.35, 'highpass', rnd(3500, 6000), 2500); },
    claw: () => [0, 0.05, 0.1].forEach((at) => gust(at, 0.12, 0.7, 'bandpass', 3400, 800, { q: 1.6, attack: 0.01 })),
    shriek: () => [0, 0.09, 0.18, 0.27].forEach((at) => blip(at, 2100, 1100, 0.11, 0.1)),
    // what the elements add to a kill
    leaves: () => { for (let i = 0; i < 12; i++) gust(i * rnd(0.03, 0.06), 0.07, 0.3, 'highpass', rnd(4200, 7000), 3500, { q: 0.8, attack: 0.03 }); },
    thunder: () => { gust(0, 0.09, 1.3, 'highpass', 1800, 900, { attack: 0.002 }); gust(0.05, 1.3, 1.3, 'lowpass', 420, 60, { q: 2, attack: 0.05 }); [0.22, 0.4, 0.62].forEach((at) => gust(at, 0.3, 0.7, 'lowpass', 260, 70, { q: 2, attack: 0.06 })); },
    whisper: () => { [0, 0.16, 0.34, 0.5].forEach((at, i) => gust(at, 0.26, 0.5, 'bandpass', 2300 - i * 330, 1500 - i * 200, { q: 7, attack: 0.12 })); choir(0, 1.1, [92.5, 98], 0.14); },
    bits: () => { for (let i = 0; i < 11; i++) { const f = Math.random() < 0.5 ? 1318 : 659; blip(i * 0.05, f, f, 0.04, 0.2); } },
    fire: () => { gust(0, 0.8, 0.8, 'bandpass', 900, 3400, { q: 1.2, attack: 0.3 }); for (let i = 0; i < 20; i++) gust(rnd(0, 0.9), 0.025, 0.9, 'bandpass', rnd(1800, 5200), 1500, { q: 3, attack: 0.002 }); },
    coins: () => { for (let i = 0; i < 10; i++) ring(0.05 + i * rnd(0.05, 0.075), rnd(2900, 4700), 0.24, 0.12, [1, 1.34, 2.1]); },
    splash: () => { gust(0, 0.7, 1.1, 'bandpass', 1500, 420, { q: 0.8, attack: 0.03 }); for (let i = 0; i < 9; i++) { const f = rnd(420, 900); blip(0.18 + i * rnd(0.05, 0.08), f, f * 1.9, 0.06, 0.2); } },
    slain: () => SOUNDS.slain(),
  };
  CS.volume = 50;
  function ready() {
    if (!ac) boot();
    if (ac.state === 'suspended') ac.resume();
    out.gain.value = LOUDEST * (CS.volume / 100) ** 1.5;
    bus = out; lead = 0;
  }
  function emit([name, wait]) {
    try { ready(); lead = wait; SOUNDS[name](); } catch { /* no audio device */ }
  }
  // Browsers hold sound back until the page is clicked, unless you trust the site with sound. Merely touching
  // audio before that is logged as an error, once per note, so ask first: an empty player is refused quietly.
  const touched = () => navigator.userActivation.hasBeenActive;
  const allowed = () => Promise.race([
    new Audio().play().then(() => true, (e) => e.name !== 'NotAllowedError'),
    new Promise((r) => setTimeout(r, 50, true)), // allowed, but with nothing to play it never answers
  ]);
  const TOUCHES = ['pointerdown', 'pointerup', 'keydown', 'keyup'];
  let held = [], heldAt = 0;
  function release() {
    if (!touched()) return; // Escape, for one, does not count
    for (const type of TOUCHES) removeEventListener(type, release, true);
    held.splice(0).forEach(emit);
  }
  // wait: seconds to play it later (or earlier, for sounds that leave room for another one first).
  CS.sound = async (name, wait = 0) => {
    if (touched() || await allowed()) { emit([name, wait]); return; }
    // Plays on the first click. Only the latest result: older ones would all sound at the same moment.
    if (Date.now() - heldAt > 1500) held = [];
    heldAt = Date.now();
    if (!held.some(([same]) => same === name)) held.push([name, wait]);
    for (const type of TOUCHES) addEventListener(type, release, true);
  };
  // Plays the cues [time, name, n] of a fight scene, in a moment. Resolves to null if the page may not make
  // sound yet, else to { at(), stop() }: at() says how many seconds into it the sound is right now.
  CS.score = async (cues) => {
    if (!touched() && !(await allowed())) return null;
    try {
      const first = !ac;
      ready();
      if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 400))]);
      ready();
      const ahead = first ? 0.3 : 0.08, zero = ac.currentTime + ahead, own = bus = ac.createGain(); // the first time takes a while
      own.connect(out);
      for (const [at, name, n] of cues) { lead = ahead + at; CUES[name](n); }
      bus = out; lead = 0;
      return { at: () => ac.currentTime - zero, stop: () => { own.gain.setTargetAtTime(0, ac.currentTime, 0.04); setTimeout(() => own.disconnect(), 400); } };
    } catch { return null; }
  };
})();
