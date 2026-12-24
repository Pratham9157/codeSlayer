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
  // A deep throat: detuned low saws, a rattle, two resonances that shape the vowel, and a chest.
  function voice(at, len, from, to, vowel, vol) {
    const t = ac.currentTime + at, body = ac.createGain(), rattle = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    swell(body, t, len, vol, Math.min(0.08, len / 4));
    rattle.gain.value = 0.6; depth.gain.value = 0.4;
    lfo.type = 'triangle'; lfo.frequency.setValueAtTime(27, t); lfo.frequency.linearRampToValueAtTime(15, t + len);
    lfo.connect(depth).connect(rattle.gain); lfo.start(t); lfo.stop(t + len);
    for (const tune of [1, 1.06, 0.5, 0.707]) { // a semitone and a tritone apart, so it never sounds right
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(from * tune, t); o.frequency.exponentialRampToValueAtTime(to * tune, t + len);
      o.connect(rattle); o.start(t); o.stop(t + len);
    }
    for (const [freq, q] of [[vowel[0], 3], [vowel[1], 5]]) {
      const f = ac.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(freq * 0.7, t + len); f.Q.value = q;
      const shaper = ac.createWaveShaper(); shaper.curve = grit.curve;
      rattle.connect(f).connect(shaper).connect(body);
    }
    const chest = ac.createBiquadFilter();
    chest.type = 'lowpass'; chest.frequency.value = 190;
    rattle.connect(chest).connect(body);
    body.connect(out);
  }
  function thump(at, freq, vol) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq / 3, t + 0.22);
    swell(g, t, 0.25, vol, 0.008);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.26);
  }
  // Wet, muffled noise.
  function splat(at, len, vol, bright = 700) {
    const t = ac.currentTime + at, n = Math.floor(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.Q.value = 4;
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
  const AH = [420, 780], OH = [320, 620], UH = [260, 520];
  const SOUNDS = {
    // timed to the blade landing: blow, bones, roar and scream, body hits the floor
    kill: () => { crack(0.48, 0.2); splat(0.5, 0.5, 0.2); thump(0.5, 160, 0.22); voice(0.55, 2, 92, 30, AH, 0.09); scream(0.6, 1.3, 760, 210, 0.028); thump(2.1, 90, 0.2); splat(2.12, 0.3, 0.1); },
    // a blow, then a laugh that slows and sinks into a growl
    hit: () => { thump(0, 130, 0.18); splat(0, 0.2, 0.12); [0.18, 0.4, 0.64, 0.92].forEach((at, i) => voice(at, 0.22, 80 - i * 7, 56 - i * 5, OH, 0.1)); voice(1.24, 1.2, 52, 30, AH, 0.1); },
    // all hearts lost: it heals, and it is furious
    rage: () => { voice(0, 2.2, 48, 104, AH, 0.11); scream(0.7, 1.5, 420, 880, 0.03); thump(0, 120, 0.2); thump(0.35, 120, 0.2); thump(0.7, 140, 0.24); },
    fizzle: () => { voice(0, 0.7, 62, 40, UH, 0.09); splat(0.1, 0.6, 0.05, 2400); },
    // heartbeat over a rising, sour drone
    card: () => { [0, 0.26, 0.95, 1.21].forEach((at, i) => thump(at, i % 2 ? 95 : 120, i % 2 ? 0.14 : 0.2)); voice(0.1, 1.7, 41, 46, UH, 0.035); },
    level: () => { [0, 0.9].forEach((d) => [98, 233, 277, 415].forEach((f, i) => thump(1.8 + d, f * 1.5, 0.06 - i * 0.01))); [41, 58, 61.5, 87].forEach((f, i) => voice(1.8 + i * 0.15, 2.6, f, f * 0.94, OH, 0.05)); },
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
