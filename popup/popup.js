'use strict';
const $ = (q) => document.querySelector(q);
const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const art = (thing, opts) => { const c = document.createElement('canvas'); CS.paint(c, thing, opts); return c; };
const load = CS.load, save = CS.update;
const go = (url) => chrome.tabs.create({ url });
let chosen = null;

function showTab(id) {
  document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === id));
  document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== id; });
}

async function render() {
  const s = await load();
  const lvl = CS.levelOf(s.xp), lo = CS.xpFor(lvl), hi = CS.xpFor(lvl + 1);
  const streak = CS.liveStreak(s, Date.now());
  $('#rank').textContent = CS.rank(lvl);
  $('#streak').textContent = streak ? `${streak}-day streak` : 'No streak yet';
  $('#xpbar').style.width = `${(100 * (s.xp - lo)) / (hi - lo)}%`;
  $('#xptext').textContent = `Level ${lvl} · ${hi - s.xp} XP to go`;
  const { dares, broken } = s.stats;
  $('#combo').textContent = [s.bestCombo && `Best combo ${s.bestCombo}`, (dares || broken) && `Dares ${dares} won, ${broken} lost`].filter(Boolean).join(' · ');

  CS.settle(s, Date.now()); // only on this copy: the next problem page saves and announces it
  const w = s.wound;
  $('#wound').hidden = !w;
  if (w) {
    const name = CS.monster(w.by, w.tier).name, back = h('button', '', `Go to ${name}`);
    back.onclick = () => go(w.url);
    $('#wound').replaceChildren(h('b', '', `${name} ate you`), h('p', '', 'No dares and ×0.75 XP until you heal:'), ...CS.healList(w).map((t) => h('div', t.done ? 'done' : '', `${t.done ? '☑' : '☐'} ${t.text}${t.goal > 1 ? ` (${t.n}/${t.goal})` : ''}`)), h('p', '', `Or slay ${name} to heal at once.`), ...(w.url ? [h('div', 'acts', back)] : []));
  }

  const today = CS.today(s, Date.now());
  $('#bounties').replaceChildren(...today.ids.map((id) => {
    const b = CS.BOUNTIES[id], n = today.done[id] || 0, done = n >= b.goal;
    return h('div', 'bounty' + (done ? ' done' : ''), h('div', 'row', h('b', '', b.name), h('span', 'gold', done ? 'Paid' : `+${b.xp} XP`)), h('small', '', b.text + (b.goal > 1 ? ` (${n}/${b.goal})` : '')));
  }));

  CS.blood = s.settings.blood;
  renderZoo(s);

  $('#arms').replaceChildren(...Object.entries(CS.WEAPONS).map(([id, w]) => {
    const own = s.gear.owned.includes(id), on = s.gear.equipped === id;
    const b = h('button', 'item', art(CS.weaponArt(id), own ? {} : { flat: '#0b0607' }), h('span', '', h('b', '', own ? w.name : '???'), h('small', '', own ? `${w.element} element. ${w.text}` : 'Not found yet. Monsters drop these.'), ...(on ? [h('small', 'gold', 'Equipped')] : [])));
    b.disabled = !own;
    b.setAttribute('aria-pressed', on);
    b.onclick = async () => { await save((x) => { x.gear.equipped = id; }); render(); };
    return b;
  }));

  $('#badges').replaceChildren(...Object.entries(CS.BADGES).map(([id, b]) => h('div', 'badge' + (s.badges[id] ? ' won' : ''), h('b', '', b.name), h('small', '', b.text))));

  document.querySelectorAll('[data-s]').forEach((i) => { i.checked = s.settings[i.dataset.s]; });
  $('#spark').replaceChildren(...CS.SPARKS.map((k) => {
    const o = new Option(k.level > lvl ? `${k.name} (level ${k.level})` : k.name, k.id);
    o.disabled = k.level > lvl;
    return o;
  }));
  $('#spark').value = s.settings.spark;
  $('#volume').value = s.settings.volume;
  $('#loud').textContent = `${s.settings.volume}%`;
}

function renderZoo(s) {
  const kills = Object.entries(s.kills).sort((a, b) => b[1].at - a[1].at);
  if (!kills.length) {
    $('#detail').replaceChildren(h('p', 'dim', 'Empty for now. Solve any problem and its monster moves in here.'));
    return $('#grid').replaceChildren();
  }
  if (!s.kills[chosen]) chosen = s.kills[s.pet] ? s.pet : kills[0][0];
  const k = s.kills[chosen], m = CS.monster(chosen, k.tier), isPet = s.pet === chosen;
  const open = h('button', '', 'Open'), befriend = h('button', '', isPet ? 'Dismiss' : 'Make companion');
  open.onclick = () => go(k.url);
  befriend.onclick = async () => { await save((x) => { x.pet = isPet ? null : chosen; }); render(); };
  const facts = `${CS.TIERS[k.tier].label}, ${k.tries} ${k.tries === 1 ? 'try' : 'tries'}, ${k.mins} min`;
  $('#detail').replaceChildren(art(m), h('div', '', h('p', '', h('b', '', m.name + (m.shiny ? ' ✦' : ''))), h('p', 'dim', k.title), h('p', 'dim', `${CS.TRAITS[m.species].type}: ${CS.TRAITS[m.species].name}`), h('p', 'dim', isPet ? `Companion: ×${CS.petMult(s).toFixed(2)} XP, ${k.bond || 0} kills together` : facts), h('div', 'acts', befriend, open)));
  $('#grid').replaceChildren(...kills.map(([key, v]) => {
    const c = CS.monster(key, v.tier), b = h('button', c.shiny ? 'shiny' : '', art(c));
    b.setAttribute('aria-label', `${c.name}, ${v.title}`);
    b.setAttribute('aria-pressed', key === chosen);
    b.onclick = () => { chosen = key; renderZoo(s); };
    return b;
  }));
}

document.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => showTab(b.dataset.tab); });
document.querySelectorAll('[data-s]').forEach((i) => { i.onchange = () => save((s) => { s.settings[i.dataset.s] = i.checked; }).then(render); });
$('#volume').oninput = (e) => { $('#loud').textContent = `${e.target.value}%`; };
$('#volume').onchange = (e) => save((s) => { s.settings.volume = Number(e.target.value); });
$('#spark').onchange = (e) => save((s) => { s.settings.spark = e.target.value; });
$('#leet').onclick = async (e) => { if (e.target.dataset.t) go(CS.leetHunt(await load(), e.target.dataset.t)); };
$('#cses').onclick = async (e) => { if (e.target.dataset.t) go(CS.csesHunt(await load(), e.target.dataset.t)); };
$('#cf').onsubmit = async (e) => {
  e.preventDefault();
  const want = Math.round(Number($('#rating').value) / 100) * 100;
  $('#msg').textContent = 'Tracking a monster…';
  try {
    const j = await (await fetch('https://codeforces.com/api/problemset.problems')).json();
    const s = await load();
    const pool = j.result.problems.filter((p) => p.rating === want && !s.kills[`codeforces:${p.contestId}${p.index}`]);
    if (!pool.length) { $('#msg').textContent = `Nothing rated ${want}. Try 800 to 3500.`; return; }
    const p = CS.pick(Math.random, pool);
    go(`https://codeforces.com/problemset/problem/${p.contestId}/${p.index}`);
  } catch {
    $('#msg').textContent = 'Codeforces did not answer. Try again in a moment.';
  }
};
// ---- backup ----
const day = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const sum = (s) => { const n = Object.keys(s.kills).length; return `level ${CS.levelOf(s.xp)} with ${n} ${n === 1 ? 'monster' : 'monsters'}`; };
const note = (text) => { $('#note').textContent = text; };
let ready = null;
function ask(backup) {
  ready = backup;
  $('#confirm').hidden = !backup;
}
$('#export').onclick = async () => {
  ask(null);
  const url = URL.createObjectURL(new Blob([await CS.toBackup(await load())], { type: 'application/json' }));
  const a = h('a'); a.href = url; a.download = `codeSlayer-progress-${CS.dayKey(Date.now())}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  note('Saved to your downloads.');
};
// A file window can close the popup and lose the choice, so importing happens in a full tab.
const inTab = location.hash === '#import';
$('#import').onclick = () => {
  if (!inTab) return go(chrome.runtime.getURL('popup/popup.html#import'));
  ask(null); note(''); $('#file').click();
};
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = ''; // so the same file can be chosen again
  if (!file) return;
  ask(null); note('');
  try {
    if (file.size > 2e7) throw new Error('That is not a codeSlayer backup file.');
    const b = await CS.fromBackup(await file.text());
    $('#confirm p').textContent = `This backup${b.saved ? ` from ${day(b.saved)}` : ''} is ${sum(b.progress)}. It will replace what you have here: ${sum(await load())}.`;
    ask(b);
  } catch (err) { note(err.message); }
};
$('#cancel').onclick = () => { ask(null); note('Nothing was changed.'); };
$('#replace').onclick = async () => {
  if (!ready) return;
  const { progress } = ready;
  ask(null);
  try {
    // Submissions being judged right now still count towards the restored progress.
    const done = await save((s) => { const { pending } = s; Object.assign(s, progress, { pending }); });
    note(done ? 'Progress restored.' : 'codeSlayer was reloaded. Refresh this page and try again.');
  } catch { note('Could not save it. Your progress was not changed.'); }
};
chrome.storage.local.get('update').then(({ update: u }) => {
  const mine = chrome.runtime.getManifest().version;
  if (!u || !CS.newer(u.version, mine)) return;
  $('#update').hidden = false;
  $('#update span').textContent = `Version ${u.version} is out. You have ${mine}.`;
  $('#update button').onclick = () => go('https://github.com/Pratham9157/codeSlayer/releases/latest');
});
chrome.storage.onChanged.addListener((ch) => { if (ch.codeslayer) render(); }); // a result can land while this is open
showTab(inTab ? 'settings' : 'hunt');
if (inTab) note('Click Import progress and choose your backup file.');
render();
