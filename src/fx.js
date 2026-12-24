// Particles, sounds and the caret finder.
(function () {
  'use strict';
  const CS = globalThis.CS;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let cv, cx, parts = [], raf = 0, last = 0;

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
    if (parts.length) raf = requestAnimationFrame(tick);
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
  const LOUDEST = 3.2; // gain at 100% volume; the limiter below stops it from clipping
  let ac, out, grit;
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
    echo.buffer = room; wet.gain.value = 0.55;
    out.connect(limit); out.connect(echo).connect(wet).connect(limit);
    limit.connect(ac.destination);
    grit = ac.createWaveShaper();
    grit.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 5));
  }
  function swell(node, t, len, vol, attack) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(vol, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + len);
  }
  // A dark choir: many soft voices per note, each drifting on its own, slow to arrive.
  // Kept smooth on purpose. One buzzy, fluttering low note sounds like a fart, not a monster.
  function choir(at, len, notes, vol, bend = 1) {
    const t = ac.currentTime + at, g = ac.createGain(), soft = ac.createBiquadFilter();
    swell(g, t, len, vol, len * 0.35);
    soft.type = 'lowpass'; soft.frequency.setValueAtTime(350, t); soft.frequency.linearRampToValueAtTime(1100, t + len * 0.5); soft.frequency.linearRampToValueAtTime(250, t + len);
    for (const note of notes) for (let i = 0; i < 4; i++) {
      const o = ac.createOscillator(), drift = ac.createOscillator(), depth = ac.createGain(), f = note * rnd(0.992, 1.008);
      o.type = i % 2 ? 'triangle' : 'sawtooth';
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * bend, t + len);
      drift.frequency.value = rnd(3.5, 6); depth.gain.value = note * 0.012;
      drift.connect(depth).connect(o.frequency);
      o.connect(soft);
      for (const x of [o, drift]) { x.start(t); x.stop(t + len); }
    }
    soft.connect(g).connect(out);
  }
  // Breath shaped like a mouth: a whisper with no pitch at all. `open` glides the vowel.
  function breath(at, len, vol, attack, open = 1) {
    const t = ac.currentTime + at, g = ac.createGain(), src = noise(len);
    swell(g, t, len, vol, attack);
    for (const [freq, q, amount] of [[520, 4, 1], [1080, 6, 0.8], [2500, 7, 0.35]]) {
      const f = ac.createBiquadFilter(), level = ac.createGain();
      f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(freq * open, t + len);
      level.gain.value = amount;
      src.connect(f).connect(level).connect(g);
    }
    g.connect(out); src.start(t);
  }
  // Horror-film strings: neighbouring notes all played at once.
  function strings(at, len, base, vol, bend = 1) {
    const t = ac.currentTime + at, g = ac.createGain(), f = ac.createBiquadFilter();
    swell(g, t, len, vol, 0.03);
    f.type = 'bandpass'; f.frequency.value = base * 2.2; f.Q.value = 0.8;
    for (const tune of [1, 1.06, 1.122, 1.414, 1.5, 2.12]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(base * tune, t); o.frequency.exponentialRampToValueAtTime(base * tune * bend, t + len);
      o.connect(f); o.start(t); o.stop(t + len);
    }
    f.connect(g).connect(out);
  }
  // Struck iron: overtones that do not belong together.
  function clang(at, base, vol, len = 1.6) {
    [1, 2.76, 5.4, 8.93].forEach((n, i) => {
      const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = base * n; swell(g, t, len / (i + 1), vol / (i + 1), 0.004);
      o.connect(g).connect(out); o.start(t); o.stop(t + len);
    });
  }
  function noise(len) {
    const n = Math.floor(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0), src = ac.createBufferSource();
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    return src;
  }
  function thump(at, freq, vol) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq / 3, t + 0.22);
    swell(g, t, 0.25, vol, 0.008);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.26);
  }
  // Muffled impact noise.
  function splat(at, len, vol, bright = 1600) {
    const t = ac.currentTime + at, src = noise(len), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.Q.value = 1;
    f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(110, t + len);
    swell(g, t, len, vol, 0.01);
    src.connect(f).connect(g).connect(out); src.start(t);
  }
  // An inhuman shriek: high saws thrown around at random, falling as it goes.
  function scream(at, len, from, to, vol) {
    const t = ac.currentTime + at, g = ac.createGain(), f = ac.createBiquadFilter(), shaper = ac.createWaveShaper();
    swell(g, t, len, vol, len / 5);
    f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(from * 2, t); f.frequency.exponentialRampToValueAtTime(to * 2, t + len);
    shaper.curve = grit.curve;
    for (const tune of [1, 1.07, 1.43]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      for (let i = 0; i <= len * 40; i++) o.frequency.setValueAtTime(from * tune * (to / from) ** (i / (len * 40)) * rnd(0.86, 1.16), t + i / 40);
      o.connect(f); o.start(t); o.stop(t + len);
    }
    f.connect(shaper).connect(g).connect(out);
  }
  // Bones: a burst of dry clicks.
  function crack(at, vol) { for (let i = 0; i < 6; i++) splat(at + i * 0.035 + rnd(0, 0.02), 0.03, vol, 3200); }
  const DOOM = [98, 103.8, 138.6, 196]; // G with the notes that sour it
  const SOUNDS = {
    // timed to the blade landing: bones, blow, scream, and the choir as it dies
    kill: () => { crack(0.46, 0.22); splat(0.5, 0.16, 0.2); thump(0.5, 160, 0.2); clang(0.5, 210, 0.05); scream(0.56, 1.5, 820, 240, 0.05); breath(0.7, 2, 0.35, 0.3, 0.6); choir(0.8, 2.8, DOOM, 0.022, 0.94); thump(2.2, 95, 0.2); },
    // a blow, a stab of strings, and something laughing under its breath
    hit: () => { thump(0, 140, 0.24); splat(0, 0.1, 0.12); strings(0.02, 0.9, 440, 0.12, 0.96); [0.5, 0.74, 0.98, 1.24, 1.54].forEach((at, i) => breath(at, 0.2 + i * 0.03, 0.85 - i * 0.07, 0.03, 0.8)); choir(0.3, 2.2, [98, 103.8], 0.04); },
    // all hearts lost: everything climbs at once
    rage: () => { [0, 0.4, 0.75, 1.05, 1.3, 1.5].forEach((at) => thump(at, 125, 0.16)); choir(0, 2.4, DOOM, 0.028, 1.5); breath(0.2, 1.6, 0.4, 1.2, 1.6); scream(1.1, 1.3, 460, 980, 0.05); clang(1.7, 160, 0.09, 2.2); strings(1.7, 1.1, 554, 0.07); },
    fizzle: () => { clang(0, 130, 0.1, 1.2); breath(0.05, 1.1, 0.7, 0.25, 0.6); },
    // heartbeat, with breathing right behind you
    card: () => { [0, 0.26, 0.95, 1.21].forEach((at, i) => thump(at, i % 2 ? 95 : 120, i % 2 ? 0.16 : 0.22)); breath(0.3, 1.5, 0.3, 0.7, 1.3); },
    level: () => { [1.8, 2.8].forEach((at) => clang(at, 98, 0.09, 3)); choir(1.9, 3.4, [98, 116.5, 138.6, 196], 0.035); },
  };
  CS.volume = 50;
  CS.sound = (name) => {
    try {
      if (!ac) boot();
      if (ac.state === 'suspended') ac.resume();
      out.gain.value = LOUDEST * (CS.volume / 100) ** 1.5;
      SOUNDS[name]();
    } catch { /* audio blocked */ }
  };
})();
