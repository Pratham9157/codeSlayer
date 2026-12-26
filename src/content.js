// The on-page widget: ties the site adapter, game rules and effects together.
(function () {
  'use strict';
  const CS = globalThis.CS;
  const site = CS.site;
  if (!site || window.top !== window) return;

  // ---- storage ----
  // Every change re-reads first, so two open tabs do not overwrite each other's progress.
  let state = CS.hydrate(null);
  async function update(fn) {
    const r = await CS.update(fn);
    if (r) state = r.state;
    return r && r.out;
  }

  // ---- DOM ----
  const host = document.createElement('div');
  host.id = 'codeslayer';
  const root = host.attachShadow({ mode: 'open' });
  const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const style = document.createElement('style');
  style.textContent = `
    :host{all:initial}
    *{box-sizing:border-box;margin:0}
    [hidden]{display:none!important}
    .fx{position:fixed;inset:0;z-index:2147483646;pointer-events:none}
    .w,.win{font:13px/1.4 "Cascadia Mono","SF Mono",Consolas,ui-monospace,monospace;color:#f2ead3}
    button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left;padding:0}
    button:focus-visible{outline:2px solid #ffc145;outline-offset:2px}
    .w{position:fixed;z-index:2147483645;width:236px;background:#171012;border:2px solid #553037;box-shadow:0 10px 30px #0007;user-select:none}
    .top{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;cursor:grab;color:#c2aba6;font-size:12px;touch-action:none}
    .top:active{cursor:grabbing}
    .min{width:24px;height:22px;text-align:center;}.min:hover{background:#3a2328}
    .arena{position:relative;height:138px;display:grid;place-items:center;background:radial-gradient(ellipse 66px 9px at 50% 126px,#4a070c 98%,#0000),#2a1a1d}
    .mon{width:120px;height:120px;image-rendering:pixelated;animation:bob 1.6s steps(2) infinite}
    .enraged .arena{background:radial-gradient(ellipse 66px 9px at 50% 126px,#4a070c 98%,#0000),#5c1414}
    .enraged .mon{animation-duration:.7s}
    .mon.lunge{animation:lunge .45s steps(5)}
    .say{position:absolute;right:-2px;width:236px;bottom:calc(100% + 8px);background:#f2ead3;color:#171012;padding:7px 10px;box-shadow:0 4px 14px #0006}
    .say.under{bottom:auto;top:calc(100% + 8px)}.say.left{right:auto;left:-2px}
    .pet{position:absolute;left:8px;bottom:8px;width:40px;height:40px;image-rendering:pixelated;animation:bob 1.1s steps(2) infinite}
    .pet.jump{animation:jump .4s ease-out 2}
    .stage{position:relative;width:140px;margin:0 auto}
    .win .slash{position:absolute;left:28px;top:-14px;width:84px;height:84px;transform-origin:20% 100%;animation:swing .55s ease-in both}
    .stage.done canvas{animation:shine .5s ease-out}
    .loot{display:flex;align-items:center;gap:10px;text-align:left;margin-top:10px;padding:8px 10px;background:#2a1a1d;}
    .win .loot canvas{width:56px;height:56px;flex:none}
    .combo{position:absolute;right:10px;bottom:6px;color:#ffc145;font-weight:700;font-size:16px}
    .body{padding:8px 10px 10px}
    .name{font-weight:700;font-size:14px}.shiny .name{color:#ffe27a}
    .sub{color:#c2aba6;font-size:12px}
    .hp{height:10px;background:#0b0607;margin:7px 0 6px;overflow:hidden}
    .hp i{display:block;height:100%;background:#c4101c;transition:width .5s steps(8)}
    .hp.low i{background:#ffb01f}
    .row{display:flex;justify-content:space-between}
    .hearts{color:#ff5d4a;letter-spacing:2px}
    .power{margin-top:7px;font-size:12px}
    .cards{margin-top:8px;display:grid;gap:5px}
    .card{width:100%;padding:6px 8px;border:1px solid #553037;background:#21151a;font-size:12px}
    .card:hover{border-color:#ffc145;background:#331d22}
    .card b{display:flex;justify-content:space-between;font-size:13px}.card em{font-style:normal;color:#ffc145}
    .held{margin-top:8px;padding:6px 8px;border-left:3px solid #ffc145;background:#21151a;font-size:12px}
    .held.broken{border-color:#ff5d4a;color:#c2aba6}
    .held .link{display:block;margin-top:4px}.task.done{color:#a9c25a}
    .link{color:#c2aba6;text-decoration:underline;font-size:12px}.link:hover{color:#f2ead3}
    .min-on{width:auto}.min-on .arena,.min-on .body{display:none}
    .win{position:fixed;z-index:2147483645;left:50%;top:50%;transform:translate(-50%,-50%);width:320px;background:#171012;border:2px solid #ffc145;padding:20px;text-align:center;box-shadow:0 20px 60px #000a;animation:pop .3s ease-out}
    .win.lost{border-color:#c4101c}.win.lost h2{color:#ff5d4a}.win.lost .held{text-align:left;margin-top:12px}
    .win.lost canvas{animation:lunge .45s steps(5) 3}
    .win canvas{width:140px;height:140px;image-rendering:pixelated}
    .win h2{font-size:18px;margin-top:6px}
    .xp{font-size:32px;font-weight:700;color:#ffc145;margin:6px 0}
    .win .lvl{color:#a9c25a;font-weight:700;margin-top:8px}
    .btns{display:flex;gap:8px;justify-content:center;margin-top:16px}
    .btn{padding:7px 14px;background:#ffc145;color:#171012;font-weight:700}
    .btn.alt{background:#3a2328;color:#f2ead3}
    @keyframes bob{50%{transform:translateY(-6px)}}
    @keyframes lunge{40%{transform:scale(1.5) translateY(8px)}}
    @keyframes jump{50%{transform:translate(12px,-22px)}}
    @keyframes swing{0%{transform:rotate(-70deg);opacity:0}30%{opacity:1}65%{transform:rotate(-80deg)}100%{transform:rotate(70deg)}}
    @keyframes shine{0%{filter:brightness(2.6) drop-shadow(0 0 18px #ffc145)}100%{filter:none}}
    @keyframes pop{from{opacity:0;transform:translate(-50%,-44%)}}
    @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
  `;
  const status = h('span'), min = h('button', 'min'), top = h('div', 'top', status, min);
  const mon = h('canvas', 'mon'), say = h('div', 'say'), combo = h('div', 'combo'), pet = h('canvas', 'pet');
  const arena = h('div', 'arena', mon, pet, combo);
  const name = h('div', 'name'), sub = h('div', 'sub');
  const hpBar = h('i'), hp = h('div', 'hp', hpBar);
  const hearts = h('span', 'hearts'), clock = h('span', 'sub'), power = h('div', 'power');
  const deck = h('div');
  const w = h('div', 'w', say, top, arena, h('div', 'body', name, sub, hp, h('div', 'row', hearts, clock), power, deck));
  w.hidden = say.hidden = combo.hidden = true;
  root.append(style, w);
  // Clicking the widget must not steal focus from the code editor.
  w.addEventListener('mousedown', (e) => e.preventDefault());

  // ---- current fight ----
  let cur = null, creature = null, shown = null, skipped = null;
  // A problem that was only just opened is not a fight yet: closed again within half a minute, it
  // was opened by mistake and nothing is kept.
  const GLANCE = 30000;
  let visit = null; // { key, start }
  const fightHere = () => cur && (state.fights[cur.key] || (visit && visit.key === cur.key && !state.kills[cur.key] ? CS.newFight(visit.start, cur.key) : null));

  function render() {
    w.hidden = !cur || !state.settings.widget;
    if (!cur) return;
    const f = fightHere() || CS.newFight(Date.now(), cur.key);
    const beaten = state.kills[cur.key];
    CS.blood = state.settings.blood;
    CS.volume = state.settings.volume;
    shown = CS.wounded(creature, f.hp);
    CS.paint(mon, shown);
    // Your companion stands beside you, unless it is the one being fought.
    const ally = state.pet !== cur.key && state.kills[state.pet];
    pet.hidden = !ally;
    if (ally) { const a = CS.monster(state.pet, ally.tier); CS.paint(pet, a); pet.title = `${a.name}, your companion`; }
    w.classList.toggle('shiny', creature.shiny);
    w.classList.toggle('enraged', f.enraged);
    const streak = CS.liveStreak(state, Date.now());
    status.title = CS.rank(CS.levelOf(state.xp));
    status.textContent = `Lv ${CS.levelOf(state.xp)}` + (state.wound ? ' · wounded' : streak ? ` · ${streak}-day streak` : '');
    name.textContent = creature.name + (creature.shiny ? ' ✦' : '');
    sub.textContent = `${creature.title} · ${CS.TIERS[cur.tier].label}`;
    hpBar.style.width = f.hp + '%';
    hp.classList.toggle('low', f.hp <= 30);
    hp.title = `${f.hp}% health`;
    hearts.textContent = '♥'.repeat(f.hearts) + '♡'.repeat(Math.max(0, CS.heartsOf(cur.key) - f.hearts));
    hearts.title = `${f.hearts} of ${CS.heartsOf(cur.key)} hearts`;
    const t = CS.TRAITS[creature.species];
    power.replaceChildren(h('b', '', `${t.type} power: ${t.name}`), h('div', 'sub', t.text));
    renderDeck(f, beaten);
    tickClock();
    place();
  }

  function renderDeck(f, beaten) {
    deck.replaceChildren();
    if (state.wound) deck.append(woundBox());
    if (beaten) return deck.append(h('div', 'held', `Already in your collection. A rematch pays ${(CS.TRAITS[creature.species].rematch || 0.2) * 100}% XP.`));
    if (f.eaten) {
      const box = h('div', 'held broken', h('b', '', 'Timer stopped'), h('div', '', `You left this one alone for ${HOURS} hours. ${state.wound ? 'Heal, then fight it again.' : 'It is waiting for you.'}`));
      if (!state.wound) {
        const again = h('button', 'link', 'Fight again'), key = cur.key;
        again.onclick = async () => { await update((s) => CS.fightAgain(s, key, Date.now())); play('card'); render(); };
        box.append(again);
      }
      return deck.append(box);
    }
    if (f.card) {
      const c = CS.CARDS[f.card];
      const box = h('div', 'held' + (f.broken ? ' broken' : ''), h('b', '', f.broken ? `${c.name}: broken` : `${c.name} ×${c.mult}`), h('div', '', f.broken ? 'No bonus this time. The monster still counts.' : c.text(cur.tier)));
      if (!f.broken) {
        const drop = h('button', 'link', 'Give up this dare');
        drop.onclick = () => breakCard(f.card);
        box.append(drop);
      }
      return deck.append(box);
    }
    if (state.wound || !state.settings.cards || f.tries || skipped === cur.key) return;
    const box = h('div', 'cards', h('div', 'sub', 'Pick a dare for bonus XP'));
    for (const id of CS.dealCards(cur.key, site.id, Date.now())) {
      const c = CS.CARDS[id];
      const b = h('button', 'card', h('b', '', c.name, h('em', '', '×' + c.mult)), c.text(cur.tier));
      b.onclick = () => take(id);
      box.append(b);
    }
    const no = h('button', 'link', 'No dare');
    no.onclick = () => { skipped = cur.key; render(); };
    box.append(no);
    deck.append(box);
  }

  const HOURS = CS.EATEN_AFTER / 36e5;
  const eater = (w) => CS.monster(w.by || w.key, w.tier || 2);
  const tasks = (w) => CS.healList(w).map((t) => h('div', 'task' + (t.done ? ' done' : ''), `${t.done ? '☑' : '☐'} ${t.text}${t.goal > 1 ? ` (${t.n}/${t.goal})` : ''}`));
  function woundBox() {
    const w = state.wound, name = eater(w).name, there = cur && cur.key === w.by;
    const box = h('div', 'held broken', h('b', '', `Wounded by ${name}`), h('div', '', 'No dares and ×0.75 XP until you heal:'), ...tasks(w), h('div', '', there ? 'Or slay it now to heal at once.' : `Or slay ${name} to heal at once.`));
    if (!there && w.url) { const back = h('button', 'link', `Go to ${name}`); back.onclick = () => { location.href = w.url; }; box.append(back); }
    return box;
  }

  async function take(id) {
    const key = cur.key, about = cur;
    await update((s) => { const f = CS.getFight(s, key, Date.now(), about); if (!f.card && !f.tries && !f.eaten) { f.card = id; f.start = Date.now(); } });
    play('card');
    render();
  }
  async function breakCard(id, why) {
    if (!holding(id)) return;
    const key = cur.key;
    state.fights[key].broken = why || true; // stop repeat triggers while the save is in flight
    clearFog();
    const first = await update((s) => CS.breakDare(s, key, why));
    if (first) { // false if another tab already reported it
      play('broken');
      speak(`${CS.CARDS[id].name} broken!`);
    }
    render();
  }
  const holding = (id) => { const f = cur && state.fights[cur.key]; return !!f && f.card === id && !f.broken; };

  let warned = null;
  function tickClock() {
    const f = fightHere();
    if (!f) { clock.textContent = ''; return; }
    if (f.eaten) { clock.textContent = 'stopped'; return; }
    const left = state.fights[cur.key] ? CS.deadline(state, cur.key) - Date.now() : Infinity;
    if (left > 0 && left < 15 * 60000 && warned !== cur.key && !document.hidden) {
      warned = cur.key;
      speak(`${creature.name} is getting hungry. It eats you in ${Math.ceil(left / 60000)} minutes.`, 15000);
    }
    let sec = Math.floor((Date.now() - f.start) / 1000);
    if (holding('speedrun')) {
      sec = CS.TIERS[cur.tier].par * 60 - sec;
      if (sec <= 0) { breakCard('speedrun', 'time'); return; }
    }
    const hrs = Math.floor(sec / 3600), pad = (n) => String(n).padStart(2, '0');
    clock.textContent = hrs >= 24 ? `${Math.floor(hrs / 24)}d` : (hrs ? hrs + ':' : '') + pad(Math.floor(sec / 60) % 60) + ':' + pad(sec % 60);
  }

  // Several results can land together; one sound is enough for the batch, unless a bigger one follows.
  const LOUD = ['card', 'fizzle', 'broken', 'hit', 'rage', 'eaten', 'kill'];
  let lastSound = { at: 0, rank: 0 };
  function play(sound) {
    if (!state.settings.sound) return;
    const rank = LOUD.indexOf(sound);
    if (Date.now() - lastSound.at < 1500 && rank <= lastSound.rank && sound !== 'card') return;
    lastSound = { at: Date.now(), rank };
    CS.volume = state.settings.volume;
    CS.sound(sound);
  }

  let sayTimer;
  function speak(text, ms = 6000) {
    say.textContent = text; say.hidden = false;
    place();
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { say.hidden = true; }, ms);
  }

  // Mention a new version once; the icon badge and popup keep reminding.
  async function announce() {
    const { update: u } = await chrome.storage.local.get('update');
    if (!u || u.told || !CS.newer(u.version, chrome.runtime.getManifest().version)) return;
    await chrome.storage.local.set({ update: { ...u, told: true } });
    speak(`codeSlayer ${u.version} is out. Click the codeSlayer icon to get it.`, 15000);
  }

  // These sites swap problems without a page load, so watch the address.
  let path = '', since = 0, visitUntil = 0;
  async function locate() {
    if (!CS.alive()) { // the extension was reloaded or updated: this page can no longer save anything
      clearInterval(loop); clearFog();
      if (w.hidden) return host.remove();
      ui.min = min.hidden = true; status.textContent = 'codeSlayer';
      speak('codeSlayer was updated. Refresh this page to keep fighting.', 864e5);
      return;
    }
    if (site.contest()) { // leave contest pages exactly as the site made them
      cur = visit = null; clearFog(); if (closeWin) closeWin(); w.hidden = true; host.remove();
      return;
    }
    if (!host.isConnected) document.documentElement.append(host);
    if (location.pathname !== path) { path = location.pathname; since = Date.now(); }
    if (document.title === 'Just a moment...') { since = Date.now(); return; } // Cloudflare check, not a problem page
    await starve();
    const p = site.current();
    if (!p) { visit = null; if (cur && Date.now() > visitUntil) { cur = null; clearFog(); render(); } return; }
    // Wait a few seconds for the difficulty to appear before settling on a default.
    if (!p.sure && Date.now() - since < 6000 && (!cur || cur.key !== p.key)) return;
    if (cur && cur.key === p.key && cur.tier === p.tier) { await begin(); return tickClock(); }
    const isNew = !cur || cur.key !== p.key;
    cur = p; creature = CS.monster(p.key, p.tier);
    CS.paint(mon, creature);
    if (isNew) { say.hidden = true; clearFog(); }
    await begin();
    render();
    if (!w.hidden) announce();
  }

  // Turns a visit into a fight once it has lasted. The clock starts when the page is first seen, so
  // tabs restored or opened in the background do not count.
  async function begin() {
    const p = cur, now = Date.now();
    if (state.kills[p.key] || state.fights[p.key]) { visit = null; return; }
    // Asleep or stored away by the browser in between? Then this is a new visit.
    if (!visit || visit.key !== p.key || now - visit.start > GLANCE + 60000) {
      if (document.hidden) return;
      visit = { key: p.key, start: now };
    }
    const { start } = visit;
    if (now - start >= GLANCE) await update((s) => { if (!s.kills[p.key]) CS.getFight(s, p.key, start, p); });
  }
  // Ends the fights that were left for too long, on whichever tab is being looked at.
  async function starve() {
    if (document.hidden || !CS.overdue(state, Date.now()).length) return;
    const lost = await update((s) => CS.settle(s, Date.now()));
    if (!lost || !lost.length) return; // another tab was first, or only rematches
    clearFog(); say.hidden = true;
    play('eaten');
    devoured(lost);
    render();
  }

  // ---- verdicts ----
  async function onVerdict(ev) {
    const out = await update((s) => CS.resolve(s, ev));
    if (!out) return;
    if (site.contest()) return; // counted, but silent
    const here = cur && cur.key === ev.key;
    if (out.kind === 'kill') {
      say.hidden = true;
      clearFog();
      victory(ev, out);
    } else {
      play(out.knockout ? 'rage' : out.kind);
      if (!here) { // e.g. the Codeforces "My submissions" page: bring the monster along
        visitUntil = Date.now() + 30000;
        cur = ev; creature = CS.monster(ev.key, ev.tier); CS.paint(mon, creature);
      }
      speak((out.knockout ? 'Knocked out! It healed, and now it is angry.' : out.taunt) + (out.lost ? ` ${out.lost} broken!` : '') + (out.healed ? ' But you are healed!' : ''));
      if (out.healed && state.settings.sound) CS.sound('heal');
      if (out.kind === 'hit') { mon.classList.remove('lunge'); void mon.offsetWidth; mon.classList.add('lunge'); pet.classList.add('jump'); }
    }
    render();
  }
  pet.addEventListener('animationend', () => pet.classList.remove('jump'));
  mon.addEventListener('animationend', () => mon.classList.remove('lunge'));

  let closeWin = null;
  // Puts a box in the middle of the page, with a Close button after the given ones.
  function present(box, ...buttons) {
    if (closeWin) closeWin();
    const ok = h('button', 'btn alt', 'Close');
    box.setAttribute('role', 'status');
    box.append(h('div', 'btns', ...buttons, ok)); root.append(box);
    const esc = (e) => { if (e.key === 'Escape') close(); };
    // Stay up until someone has actually seen it: the tab may be in the background.
    let timer;
    const seen = () => { if (!document.hidden && !timer) timer = setTimeout(close, 12000); };
    document.addEventListener('visibilitychange', seen); seen();
    function close() { clearTimeout(timer); document.removeEventListener('visibilitychange', seen); removeEventListener('keydown', esc, true); box.remove(); closeWin = null; }
    closeWin = close; ok.onclick = close;
    addEventListener('keydown', esc, true);
  }

  function devoured(lost) {
    const last = lost[lost.length - 1], m = eater(last), c = h('canvas'), others = lost.length - 1;
    CS.paint(c, m);
    const box = h('div', 'win lost', h('div', 'stage', c), h('h2', '', `${m.name} ate you`), h('div', 'sub', last.title || ''), h('div', 'sub', `You left it alone for ${HOURS} hours.` + (others ? ` ${others} more had a bite too.` : '')));
    if (state.wound) box.append(woundBox());
    present(box);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function victory(ev, out) {
    const whole = CS.monster(ev.key, ev.tier), m = CS.wounded(whole, 10);
    const c = h('canvas'), xp = h('div', 'xp', `+${out.xp} XP`), stage = h('div', 'stage', c);
    const btns = [];
    // A drop replaces the twig at once, but this kill was still the twig's.
    const weapon = out.drop && out.drop === state.gear.equipped ? 'twig' : state.gear.equipped;
    const box = h('div', 'win', stage, h('h2', '', `${m.name} slain`), h('div', 'sub', ev.title), xp, h('div', 'sub', out.parts.join(' · ')));
    if (out.lost) box.append(h('div', 'sub', `${out.lost} was lost: no dare bonus`));
    if (out.healed) box.append(h('div', 'lvl', out.revenge ? 'Revenge! You are healed.' : 'You are healed!'));
    if (out.leveled) box.append(h('div', 'lvl', `Level ${out.level}!` + (out.unlocked.length ? ` New sparks: ${out.unlocked.join(', ')}` : '')));
    if (out.drop) {
      const d = CS.WEAPONS[out.drop], art = h('canvas'); CS.paint(art, CS.weaponArt(out.drop));
      box.append(h('div', 'loot', art, h('div', '', h('b', '', `${d.name} found!`), h('div', 'sub', `${d.element} element. ${d.text}`))));
    }
    for (const b of out.bounties) box.append(h('div', 'lvl', `Bounty: ${b.name} +${b.xp} XP`));
    for (const b of out.badges) box.append(h('div', 'lvl', `Badge earned: ${b.name}`));
    if (site.id === 'leetcode' || site.id === 'cses') {
      const next = h('button', 'btn', 'Hunt another');
      next.onclick = () => { location.href = site.id === 'cses' ? CS.csesHunt(state, ev.tier) : CS.leetHunt(state, Math.min(3, ev.tier)); };
      btns.push(next);
    }
    const extra = (wait) => { if ((out.leveled || out.healed) && state.settings.sound) CS.sound(out.leveled ? 'level' : 'heal', wait); };
    const scene = state.settings.scenes && !calm.matches;
    if (!scene || document.hidden) { play('kill'); extra(0); }
    // The monster always ends up in the window, however it got there.
    const trophy = () => { CS.paint(c, whole); stage.classList.add('done'); };
    if (!scene) {
      if (calm.matches) { trophy(); return present(box, ...btns); }
      const blade = h('canvas', 'slash');
      CS.paint(blade, CS.weaponArt(weapon)); CS.paint(c, m); stage.append(blade);
      present(box, ...btns);
      setTimeout(() => { if (!box.isConnected) return; CS.shatter(m, c.getBoundingClientRect()); CS.paint(c, m, { flat: '#3a2328' }); blade.remove(); }, 550);
      setTimeout(trophy, 1500);
      return;
    }
    // The fight first, once someone is looking. Then its pixels fly together again as your trophy.
    if (closeWin) closeWin();
    const heard = document.hidden, ally = state.pet !== ev.key && state.kills[state.pet];
    let running = null;
    const cancel = () => { document.removeEventListener('visibilitychange', roll); if (running) running.stop(); if (closeWin === cancel) closeWin = null; };
    function roll() {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', roll);
      if (state.settings.sound) lastSound = { at: Date.now(), rank: LOUD.length };
      CS.volume = state.settings.volume; CS.blood = state.settings.blood;
      running = CS.scene({
        root, monster: m, weapon, pet: ally ? CS.monster(state.pet, ally.tier) : null, site: site.id, short: out.rematch, sound: state.settings.sound,
        onEnd(bits) {
          running = null; closeWin = null;
          CS.paint(c, whole, bits ? { flat: '#3a2328' } : {});
          present(box, ...btns);
          if (!heard) extra(out.leveled ? -1.9 : -1.4); // the kill they wait for is over
          if (!bits) return;
          xp.textContent = '+0 XP';
          const from = performance.now(), count = () => { const p = Math.min(1, (performance.now() - from) / 900); xp.textContent = `+${Math.round(out.xp * (1 - (1 - p) ** 2))} XP`; if (p < 1 && box.isConnected) requestAnimationFrame(count); };
          count();
          const home = () => { trophy(); xp.textContent = `+${out.xp} XP`; };
          CS.gather(bits, c, home);
          setTimeout(home, 2500); // whatever holds the pixels up, the monster is there
        },
      });
    }
    closeWin = cancel;
    document.addEventListener('visibilitychange', roll); roll();
  }

  // ---- typing: combo, sparks, fog ----
  let hits = 0, comboTimer, fogTimer, fogged = null;
  function clearFog() { clearTimeout(fogTimer); if (fogged) { fogged.style.filter = ''; fogged = null; } }
  function armFog(ed) {
    clearFog();
    if (!holding('fog')) return;
    fogTimer = setTimeout(() => { if (holding('fog')) { fogged = ed; ed.style.filter = 'blur(5px)'; } }, 8000);
  }
  async function endCombo() {
    const best = hits; hits = 0; combo.hidden = true;
    if (best <= state.bestCombo && best < CS.COMBO_GOAL) return;
    const won = await update((s) => {
      s.bestCombo = Math.max(s.bestCombo, best);
      return [...CS.advance(s, Date.now(), { combo: best >= CS.COMBO_GOAL }).map((b) => `Bounty: ${b.name} +${b.xp} XP`), ...CS.checkBadges(s, Date.now()).map((b) => `Badge earned: ${b.name}`)];
    });
    if (won && won.length) speak(won.join(' · '));
  }
  addEventListener('keydown', (e) => {
    if (!cur || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length !== 1 && !['Enter', 'Backspace', 'Tab'].includes(e.key)) return;
    const ed = CS.editorOf(e.target);
    if (!ed) return;
    armFog(ed);
    if (e.key === 'Backspace') return;
    hits++;
    combo.textContent = `${hits} combo`; combo.hidden = hits < 10;
    clearTimeout(comboTimer); comboTimer = setTimeout(endCombo, 3000);
    if (state.settings.sparks) requestAnimationFrame(() => { const p = CS.caret(ed); if (p) CS.sparks(p.x, p.y, state.settings.spark, hits); });
  }, true);
  addEventListener('paste', (e) => {
    if (holding('purist') && CS.editorOf(e.target) && e.clipboardData && e.clipboardData.getData('text').length > 60) breakCard('purist');
  }, true);
  // Reloading also hides the page; only a real tab switch should break Monk.
  let leaving = false;
  addEventListener('pagehide', () => { leaving = true; });
  addEventListener('pageshow', () => { leaving = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !leaving) breakCard('monk'); });

  // ---- drag and minimise (remembered per site) ----
  const ui = { r: 24, b: 72, min: false };
  try {
    const old = JSON.parse(localStorage.getItem('codeslayer-ui')) || {};
    for (const k of ['r', 'b']) if (Number.isFinite(old[k])) ui[k] = old[k];
    ui.min = !!old.min;
  } catch { /* blocked or damaged: use the defaults */ }
  const saveUi = () => { try { localStorage.setItem('codeslayer-ui', JSON.stringify(ui)); } catch { /* blocked */ } };
  function place() {
    w.classList.toggle('min-on', !!ui.min);
    // Keep all of it on screen, whatever its size right now, without forgetting where it was put.
    const right = Math.max(0, Math.min(innerWidth - w.offsetWidth, ui.r)), bottom = Math.max(0, Math.min(innerHeight - w.offsetHeight, ui.b));
    w.style.right = right + 'px'; w.style.bottom = bottom + 'px';
    say.classList.toggle('under', innerHeight - bottom - w.offsetHeight < say.offsetHeight + 8);
    say.classList.toggle('left', innerWidth - right < 236);
    min.textContent = ui.min ? '+' : '–';
    min.setAttribute('aria-label', ui.min ? 'Expand codeSlayer' : 'Minimise codeSlayer');
  }
  min.onclick = () => { ui.min = !ui.min; saveUi(); place(); };
  top.addEventListener('pointerdown', (e) => {
    if (e.target === min) return;
    const sx = e.clientX + parseFloat(w.style.right), sy = e.clientY + parseFloat(w.style.bottom);
    top.setPointerCapture(e.pointerId);
    const move = (m) => { ui.r = sx - m.clientX; ui.b = sy - m.clientY; place(); };
    const up = () => { top.removeEventListener('pointermove', move); saveUi(); };
    top.addEventListener('pointermove', move);
    top.addEventListener('pointerup', up, { once: true });
    top.addEventListener('pointercancel', up, { once: true });
  });
  addEventListener('resize', place);

  // ---- go ----
  let loop;
  (async () => {
    // Save the install time on first run so older submissions are ignored.
    await update(() => {});
    CS.initFx(root);
    chrome.storage.onChanged.addListener((ch) => { if (ch.codeslayer) { state = CS.hydrate(ch.codeslayer.newValue); render(); } });
    site.watch(onVerdict, () => breakCard('blind'), CS.load);
    loop = setInterval(locate, 1000);
    locate();
    setInterval(() => { if (!w.hidden) { CS.paint(mon, shown, { blink: true }); setTimeout(() => CS.paint(mon, shown), 140); } }, 4200);
  })();
})();
