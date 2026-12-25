// Turns progress into a backup file and back. A checksum catches damaged and edited files. This code
// is public, so someone determined could still forge one: only known, valid fields are ever used.
(function (root) {
  'use strict';
  const CS = root.CS;
  const HOSTS = { leetcode: 'leetcode.com', codeforces: 'codeforces.com', atcoder: 'atcoder.jp', codechef: 'www.codechef.com', cses: 'cses.fi' };
  const DAY = /^\d{4}-\d\d-\d\d$/;
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const num = (v, or = 0, max = 1e15) => (Number.isFinite(v) && v >= 0 ? Math.min(v, max) : or);
  const int = (v, or, max) => Math.floor(num(v, or, max));
  const text = (v, or) => (typeof v === 'string' ? v.slice(0, 200) : or);
  const keep = (from, ok, make) => Object.fromEntries(Object.entries(obj(from)).filter(([k, v]) => ok(k, v)).map(([k, v]) => [k, make(v, k)]));
  const problem = (k) => { const m = /^([a-z]+):[\w-]{1,200}$/.exec(k); return !!m && Object.hasOwn(HOSTS, m[1]); };
  const siteOf = (k) => k.split(':')[0];
  function link(url, site) {
    try { const u = new URL(url); if (u.protocol === 'https:' && u.hostname === HOSTS[site]) return u.href; } catch { /* not an address */ }
    return `https://${HOSTS[site]}/`;
  }

  // Covers the date and every value, but not spacing, so a reformatted file still works.
  async function checksum(saved, progress) {
    const bytes = new TextEncoder().encode(`codeSlayer backup 1\n${saved}\n${JSON.stringify(progress)}`);
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Submissions still being judged belong to this browser, so they stay out of the file.
  CS.toBackup = async (s, now = Date.now()) => {
    const progress = { ...s, pending: {} };
    return JSON.stringify({ app: 'codeSlayer', saved: now, checksum: await checksum(now, progress), progress }, null, 1);
  };

  // Returns { saved, progress }, or throws an Error whose message can be shown to the user.
  CS.fromBackup = async (json, now = Date.now()) => {
    let file;
    try { file = JSON.parse(json); } catch { /* reported below */ }
    const p = obj(obj(file).progress);
    if (obj(file).app !== 'codeSlayer' || !Number.isFinite(p.xp) || p.xp < 0) throw new Error('That is not a codeSlayer backup file.');
    if (p.v !== 1) throw new Error('This backup is from a newer codeSlayer. Update first.');
    if (file.checksum !== await checksum(file.saved, file.progress)) throw new Error('This backup was edited or damaged, so it cannot be used.');
    const s = CS.fresh(now), set = obj(p.settings);
    s.installed = Math.min(now, num(p.installed, now));
    s.xp = int(p.xp, 0, 1e9);
    s.bestCombo = int(p.bestCombo, 0, 1e6);
    if (DAY.test(obj(p.streak).last)) s.streak = { count: int(p.streak.count, 0, 1e5), last: p.streak.last };
    s.days = keep(p.days, (k, v) => DAY.test(k) && v > 0, (v) => int(v));
    s.kills = keep(p.kills, (k, v) => problem(k) && !!CS.TIERS[obj(v).tier], (v, k) => ({
      title: text(v.title, k), url: link(v.url, siteOf(k)), site: siteOf(k), tier: Number(v.tier), at: num(v.at, now), tries: int(v.tries, 1), mins: int(v.mins, 1), ...(v.bond > 0 && { bond: int(v.bond) }),
    }));
    s.fights = keep(p.fights, problem, (v, k) => {
      const f = obj(v), max = CS.heartsOf(k), a = obj(f.about);
      const shape = (x) => ({
        hearts: Math.max(1, int(x.hearts, max, max)), hp: Math.max(1, num(x.hp, 100, 100)),
        enraged: x.enraged === true, card: Object.hasOwn(CS.CARDS, x.card) ? x.card : null, broken: x.broken === 'time' ? 'time' : x.broken === true,
      });
      return {
        start: Math.min(now, num(f.start, now)), tries: int(f.tries, 0), ...shape(f),
        ...(f.last > 0 && { last: Math.min(now, num(f.last, now)) }), ...(f.eaten > 0 && { eaten: num(f.eaten, now), was: shape(obj(f.was)) }),
        ...(CS.TIERS[a.tier] && { about: { title: text(a.title, k), url: link(a.url, siteOf(k)), tier: Number(a.tier) } }),
      };
    });
    s.fights = CS.letGo(s.fights, now); // time spent in a file does not count against you
    const w = obj(p.wound);
    if (problem(String(w.by)) && CS.TIERS[w.tier] && Array.isArray(w.ids) && w.ids.length === 2 && w.ids.every((id) => Object.hasOwn(CS.HEALS, id))) {
      s.wound = { by: w.by, at: Math.min(now, num(w.at, now)), title: text(w.title, w.by), url: w.url ? link(w.url, siteOf(w.by)) : '', tier: Number(w.tier), ids: [...w.ids], done: keep(w.done, (k) => w.ids.includes(k), (v, k) => int(v, 0, CS.HEALS[k].goal)) };
    }
    s.seen = (Array.isArray(p.seen) ? p.seen : []).filter((x) => typeof x === 'string' && x.length < 100).slice(-500);
    const owned = Array.isArray(obj(p.gear).owned) ? p.gear.owned.filter((id) => Object.hasOwn(CS.WEAPONS, id)) : [];
    s.gear.owned = [...new Set(['twig', ...owned])];
    if (s.gear.owned.includes(obj(p.gear).equipped)) s.gear.equipped = p.gear.equipped;
    if (Object.hasOwn(s.kills, p.pet)) s.pet = p.pet;
    const b = obj(p.bounty), ids = Array.isArray(b.ids) ? [...new Set(b.ids)].filter((id) => Object.hasOwn(CS.BOUNTIES, id)) : [];
    if (DAY.test(b.day) && ids.length === 3) s.bounty = { day: b.day, ids, done: keep(b.done, (k) => ids.includes(k), (v) => int(v)) };
    s.badges = keep(p.badges, (k) => Object.hasOwn(CS.BADGES, k), (v) => num(v, now));
    for (const k in s.stats) s.stats[k] = int(obj(p.stats)[k]);
    for (const k in s.settings) if (typeof set[k] === typeof s.settings[k]) s.settings[k] = set[k];
    s.settings.volume = Math.max(5, num(s.settings.volume, 50, 100));
    if (!CS.SPARKS.some((x) => x.id === s.settings.spark)) s.settings.spark = 'embers';
    return { saved: num(obj(file).saved, 0), progress: s };
  };
})(globalThis);
