// One adapter per site. current() describes the problem on screen (or null);
// watch(emit, onRun, getState) reports final verdicts; contest() is true while a contest page
// should be left completely alone.
(function () {
  'use strict';
  const CS = globalThis.CS;
  const $ = (q) => document.querySelector(q);
  const WEEK = 7 * 864e5; // how far back late results still count
  const words = (slug) => slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

  // Submissions are written down as they are sent, so a result still counts if its tab is closed,
  // refreshed or moved to another problem first. Any later tab on the site asks for it again.
  function fromHook(site, map, current) {
    return (emit, onRun, getState) => {
      const mine = new Set(), asked = {};
      let chain = Promise.resolve();
      async function handle(d) {
        const id = String(d.id), key = `${site}:${id}`;
        if (d.type === 'pending') {
          const here = current(d.slug);
          mine.add(id);
          if (here) await CS.update((s) => { if (!s.seen.includes(key)) s.pending[key] = { ...here, id, at: Number(d.at) }; });
          return;
        }
        const kept = (await getState()).pending[key];
        const here = kept && (kept.sure || !d.slug) ? kept : current(d.slug);
        const verdict = map[d.code];
        if (here && verdict) await emit({ ...here, id, verdict, passed: Number(d.passed) || 0, total: Number(d.total) || 0, at: (kept && kept.at) || Number(d.at) || undefined });
        else if (kept) await CS.update((s) => { delete s.pending[key]; }); // the judge itself failed: nothing to count
      }
      window.addEventListener('message', (e) => {
        const d = e.data;
        if (e.source !== window || !d || d.__codeslayer !== 1) return;
        if (d.type === 'run') return onRun();
        if (d.site === site && ['pending', 'verdict'].includes(d.type)) chain = chain.then(() => handle(d)).catch(() => {});
      });
      setInterval(async () => {
        if (document.hidden || !CS.alive() || CS.site.contest()) return;
        const now = Date.now();
        for (const [key, p] of Object.entries((await getState()).pending)) {
          if (p.site !== site) continue;
          const age = now - p.at, a = asked[key] || (asked[key] = { tries: 0, next: 0 });
          if (age > WEEK) { await CS.update((s) => { delete s.pending[key]; }); continue; }
          // Leave it to the tab that sent it, unless that tab is gone or has given up.
          if (age < (mine.has(p.id) ? 300000 : 15000) || now < a.next || a.tries >= 12) continue;
          window.postMessage({ __codeslayer: 'ask', id: p.id, tries: a.tries }, location.origin);
          a.next = now + Math.min(300000, 10000 * 2 ** a.tries++);
          return; // one request at a time
        }
      }, 5000);
    };
  }

  // ---- LeetCode ----
  const leetTiers = {}; // remembered so a verdict still knows its tier on another tab of the page
  function leetCurrent(forSlug) {
    const m = location.pathname.match(/\/problems\/([\w-]+)/);
    const slug = forSlug || (m && m[1]);
    if (!slug) return null;
    if (m && m[1] === slug && !leetTiers[slug]) {
      const d = $('[class*="text-difficulty-easy"],[class*="text-difficulty-medium"],[class*="text-difficulty-hard"]');
      if (d) leetTiers[slug] = /-easy/.test(d.className) ? 1 : /-hard/.test(d.className) ? 3 : 2;
    }
    if (!leetTiers[slug]) { const known = [1, 2, 3].find((t) => CS.LEET[t].includes(slug)); if (known) leetTiers[slug] = known; }
    return { site: 'leetcode', key: 'leetcode:' + slug, title: words(slug), url: `https://leetcode.com/problems/${slug}/`, tier: leetTiers[slug] || 2, sure: !!leetTiers[slug] };
  }

  // ---- Codeforces ----
  function cfKey(contest, index) { return `codeforces:${contest}${index}`; }
  function cfTier(index, rating) {
    if (rating) return CS.ratingTier(rating);
    const i = index.charCodeAt(0) - 65;
    return i <= 1 ? 1 : i <= 3 ? 2 : i <= 5 ? 3 : 4;
  }
  function cfCurrent() {
    const p = location.pathname;
    let m = p.match(/\/problemset\/problem\/(\d+)\/(\w+)/) || p.match(/\/(?:contest|gym)\/(\d+)\/problem\/(\w+)/);
    if (!m) return null;
    const tag = $('.tag-box[title="Difficulty"]');
    const rating = tag && parseInt(tag.textContent.replace(/\D/g, ''), 10);
    const t = $('.problem-statement .header .title');
    return { site: 'codeforces', key: cfKey(m[1], m[2]), title: t ? t.textContent.trim() : m[1] + m[2], url: location.origin + p, tier: cfTier(m[2], rating), sure: true };
  }
  const CF = { OK: 'ac', TIME_LIMIT_EXCEEDED: 'tle', IDLENESS_LIMIT_EXCEEDED: 'tle', MEMORY_LIMIT_EXCEEDED: 'mle', RUNTIME_ERROR: 're', COMPILATION_ERROR: 'ce', WRONG_ANSWER: 'wa', PRESENTATION_ERROR: 'wa', CHALLENGED: 'wa', PARTIAL: 'wa' };
  const CF_WAITING = [undefined, 'TESTING', 'SUBMITTED'];
  // Codeforces prints the contest's phase in the sidebar.
  function cfContest() {
    const phase = $('.contest-state-phase');
    if (phase) return !!$('.contest-state-regular .countdown') || !/finished|законч|заверш/i.test(phase.textContent);
    return /\/(contest|gym)\/\d+\/(problem|submit)/.test(location.pathname);
  }
  // A contest result can still change (pretests, hacks, system tests) until the contest is finished.
  function cfFinal(x, phases, now = Date.now()) {
    const a = x.author || {};
    if (!a.participantType || a.participantType === 'PRACTICE' || a.participantType === 'MANAGER') return true;
    const c = phases[x.contestId];
    const sent = x.creationTimeSeconds * 1000;
    if (!c) return now - sent > 864e5; // private or gym contest: give it a day
    if (a.participantType === 'VIRTUAL') return now > (a.startTimeSeconds + c.durationSeconds) * 1000;
    return c.phase === 'FINISHED';
  }
  function cfWatch(emit, _run, getState) {
    const a = $('.lang-chooser a[href^="/profile/"]');
    if (!a || !/\/(problem|submit|my|status)\b/.test(location.pathname)) return;
    const handle = a.getAttribute('href').split('/').pop();
    document.addEventListener('submit', (e) => {
      if (e.target.matches('.submit-form, .submitForm')) sessionStorage.setItem('cs-armed', Date.now());
    }, true);
    let wait = 4000, phases = null;
    async function poll() {
      if (cfContest()) return; // the results are picked up on a later visit, once the contest is over
      let again = Date.now() - Number(sessionStorage.getItem('cs-armed') || 0) < 120000;
      try {
        const j = await (await fetch(`/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=50`)).json();
        const { installed, seen } = await getState();
        const recent = (j.result || []).filter((x) => x.creationTimeSeconds * 1000 > Math.max(installed, Date.now() - WEEK) && !seen.includes('codeforces:' + x.id));
        if (!phases && recent.some((x) => !cfFinal(x, {}) || (x.author && x.author.participantType === 'VIRTUAL'))) {
          const list = await (await fetch('/api/contest.list?gym=false')).json();
          phases = Object.fromEntries((list.result || []).map((c) => [c.id, c]));
        }
        for (const x of recent.reverse()) {
          if (CF_WAITING.includes(x.verdict)) { again = true; continue; }
          if (!cfFinal(x, phases || {})) continue;
          const v = CF[x.verdict];
          if (!v) continue;
          const { contestId, index, name, rating } = x.problem;
          await emit({
            site: 'codeforces', key: cfKey(contestId, index), title: `${index}. ${name}`, tier: cfTier(index, rating),
            url: contestId >= 100000 ? `https://codeforces.com/gym/${contestId}/problem/${index}` : `https://codeforces.com/contest/${contestId}/problem/${index}`,
            id: String(x.id), verdict: v, passed: x.passedTestCount || 0, total: 0, at: x.creationTimeSeconds * 1000,
          });
        }
      } catch { /* API busy or down; the next page load tries again */ }
      // Long queues get slower and slower checks. Hidden tabs hang back so the visible one shows the result.
      if (again) setTimeout(poll, document.hidden ? Math.max(15000, wait) : wait);
      wait = Math.min(60000, wait * 1.3);
    }
    poll();
  }

  // ---- AtCoder ----
  function acTier(task) {
    const l = (task.split('_').pop() || 'a').charCodeAt(0) - 97;
    const n = l <= 1 ? 1 : l <= 3 ? 2 : l <= 5 ? 3 : 4;
    return /^agc/.test(task) ? Math.min(4, n + 2) : /^arc/.test(task) ? Math.min(4, n + 1) : n;
  }
  function acProblem(contest, task, title) {
    return { site: 'atcoder', key: 'atcoder:' + task, title: title || task, url: `https://atcoder.jp/contests/${contest}/tasks/${task}`, tier: acTier(task), sure: true };
  }
  function acCurrent() {
    const m = location.pathname.match(/\/contests\/([\w-]+)\/tasks\/([\w-]+)$/);
    return m && acProblem(m[1], m[2], document.title.trim());
  }
  const AC = { AC: 'ac', WA: 'wa', TLE: 'tle', MLE: 'mle', RE: 're', CE: 'ce', OLE: 'wa' };
  // "2026-12-20 21:05:11+0900", or the same without an offset once the page has turned it into local time.
  function acTime(text) {
    const m = text.match(/(\d{4})-(\d\d)-(\d\d)\D*(\d\d):(\d\d)(?::(\d\d))?([+-]\d{4})?/);
    return m && Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}${m[7] ? m[7].slice(0, 3) + ':' + m[7].slice(3) : ''}`);
  }
  // Every AtCoder page of a contest carries its start and end. Contests that stay open for months are practice.
  function acContest(now = Date.now()) {
    const src = [...document.scripts].map((s) => s.textContent).find((t) => /var endTime/.test(t)) || '';
    const [from, to] = ['startTime', 'endTime'].map((k) => Date.parse((src.match(new RegExp(`var ${k} = moment\\("([^"]+)"`)) || [])[1]));
    return now < to && !(to - from > 30 * 864e5);
  }
  function acWatch(emit, _run, getState) {
    // A submit takes you to "My Submissions". Every row there counts once, however late its result
    // comes, unless it is older than a week or than the install.
    if (!/\/submissions\/me/.test(location.pathname)) return;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy || acContest()) return;
      busy = true;
      try {
        const { installed, seen } = await getState();
        let waiting = false;
        for (const row of [...document.querySelectorAll('table tbody tr')].reverse()) {
          const task = row.querySelector('a[href*="/tasks/"]'), link = row.querySelector('a[href*="/submissions/"]:not([href*="/submissions/me"])');
          const label = row.querySelector('.label'), at = acTime((row.querySelector('time') || row).textContent);
          const id = link && (link.getAttribute('href').match(/\/submissions\/(\d+)/) || [])[1];
          if (!task || !id || !label || !at || at < Math.max(installed, Date.now() - WEEK) || seen.includes('atcoder:' + id)) continue;
          const word = label.textContent.trim(), v = AC[word];
          if (!v) { waiting = waiting || /^(WJ|WR|\d)/.test(word); continue; }
          const m = task.getAttribute('href').match(/\/contests\/([\w-]+)\/tasks\/([\w-]+)/);
          await emit({ ...acProblem(m[1], m[2], task.textContent.trim()), id, verdict: v, passed: 0, total: 0, at });
        }
        if (!waiting && document.readyState === 'complete') clearInterval(timer);
      } catch { /* try again on the next tick */ }
      busy = false;
    }, 1500);
  }

  // ---- CodeChef ----
  function ccCurrent() {
    const m = location.pathname.match(/\/(?:problems|submit)\/(\w+)/);
    if (!m) return null;
    const r = document.body.innerText.match(/Difficulty(?:\s*Rating)?\s*:?\s*(\d{3,4})\b/i);
    const t = document.title.split(/\s[|-]\s|\sPractice\b/)[0].trim();
    return { site: 'codechef', key: 'codechef:' + m[1], title: t || m[1], url: `https://www.codechef.com/problems/${m[1]}`, tier: r ? CS.ratingTier(Number(r[1])) : 2, sure: !!r };
  }

  // ---- CSES ----
  function csesProblem(id, title) {
    const tier = [1, 2, 3, 4].find((t) => CS.CSES[t].includes(id)) || 3;
    return { site: 'cses', key: 'cses:' + id, title: title || 'CSES ' + id, url: `https://cses.fi/problemset/task/${id}/`, tier, sure: true };
  }
  function csesCurrent() {
    const m = location.pathname.match(/\/problemset\/(?:task|submit)\/(\d+)/);
    const t = $('.title-block h1');
    return m && csesProblem(m[1], t && t.textContent.trim());
  }
  const CSES_VERDICT = [[/^ACCEPTED/, 'ac'], [/^WRONG|^OUTPUT/, 'wa'], [/^TIME/, 'tle'], [/^MEMORY/, 'mle'], [/^RUNTIME/, 're'], [/^COMPILE/, 'ce']];
  function csesWatch(emit) {
    // Submitting leads to /problemset/result/<id>. Results only count straight after a submit
    // of the same task, so browsing old results never does.
    const task = (location.pathname.match(/\/problemset\/submit\/(\d+)/) || [])[1];
    if (task) document.addEventListener('submit', () => localStorage.setItem('cs-armed-' + task, Date.now()), true);
    const id = (location.pathname.match(/\/problemset\/result\/(\d+)/) || [])[1];
    if (!id) return;
    const timer = setInterval(() => {
      const cells = {};
      document.querySelectorAll('tr').forEach((r) => {
        const k = r.cells[0] && r.cells[0].textContent.trim().replace(/:$/, '').toLowerCase();
        if (r.cells.length === 2 && !cells[k]) cells[k] = r.cells[1];
      });
      const text = (k) => (cells[k] ? cells[k].textContent.trim().toUpperCase() : '');
      const link = cells.task && cells.task.querySelector('a[href*="/task/"]');
      const shown = link && (link.getAttribute('href').match(/\/task\/(\d+)/) || [])[1];
      if (!shown) return;
      if (Date.now() - Number(localStorage.getItem('cs-armed-' + shown)) > 36e5) return clearInterval(timer);
      const words = /^COMPILE/.test(text('status')) ? text('status') : text('status') === 'READY' ? text('result') : '';
      const hit = CSES_VERDICT.find(([re]) => re.test(words));
      if (!hit) return;
      clearInterval(timer);
      localStorage.removeItem('cs-armed-' + shown);
      // One verdict per numbered test row gives the monster's health.
      const tests = [...document.querySelectorAll('tr')].filter((r) => r.cells.length > 2 && /^#?\d+$/.test(r.cells[0].textContent.trim()));
      const passed = tests.filter((r) => /^ACCEPTED/i.test(r.cells[1].textContent.trim())).length;
      emit({ ...csesProblem(shown, link.textContent.trim()), id, verdict: hit[1], passed, total: tests.length });
    }, 1000);
  }

  const all = {
    'cses.fi': { id: 'cses', contest: () => false, current: csesCurrent, watch: csesWatch },
    'leetcode.com': { id: 'leetcode', contest: () => /^\/contest(\/|$)/.test(location.pathname), current: () => leetCurrent(), watch: fromHook('leetcode', { 10: 'ac', 11: 'wa', 12: 'mle', 13: 'wa', 14: 'tle', 15: 're', 20: 'ce', 30: 'tle', 50: 'wa' }, leetCurrent) },
    'codeforces.com': { id: 'codeforces', contest: cfContest, current: cfCurrent, watch: cfWatch },
    'atcoder.jp': { id: 'atcoder', contest: acContest, current: acCurrent, watch: acWatch },
    'www.codechef.com': { id: 'codechef', contest: () => /^\/[A-Z][A-Z0-9_]*(\/|$)/.test(location.pathname), current: ccCurrent, watch: fromHook('codechef', { accepted: 'ac', wrong: 'wa', time: 'tle', runtime: 're', compile: 'ce' }, () => ccCurrent()) },
  };
  CS.site = all[location.hostname];
  CS.cfFinal = cfFinal; CS.acTime = acTime; // for the tests
})();
