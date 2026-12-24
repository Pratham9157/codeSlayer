// One adapter per site. current() describes the problem on screen (or null);
// watch(emit, getState) reports final verdicts.
(function () {
  'use strict';
  const CS = globalThis.CS;
  const $ = (q) => document.querySelector(q);
  const words = (slug) => slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

  function fromHook(site, map, current) {
    return (emit, onRun) => window.addEventListener('message', (e) => {
      const d = e.data;
      if (e.source !== window || !d || d.__codeslayer !== 1) return;
      if (d.type === 'run') return onRun();
      if (d.type !== 'verdict' || d.site !== site || !map[d.code]) return;
      const here = current(d.slug);
      if (here) emit({ ...here, id: String(d.id), verdict: map[d.code], passed: Number(d.passed) || 0, total: Number(d.total) || 0 });
    });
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
  const CF = { OK: 'ac', TIME_LIMIT_EXCEEDED: 'tle', IDLENESS_LIMIT_EXCEEDED: 'tle', MEMORY_LIMIT_EXCEEDED: 'mle', RUNTIME_ERROR: 're', COMPILATION_ERROR: 'ce', WRONG_ANSWER: 'wa', PRESENTATION_ERROR: 'wa', CHALLENGED: 'wa' };
  function cfWatch(emit, _run, getState) {
    const a = $('.lang-chooser a[href^="/profile/"]');
    if (!a || !/\/(problem|submit|my|status)\b/.test(location.pathname)) return;
    const handle = a.getAttribute('href').split('/').pop();
    document.addEventListener('submit', (e) => {
      if (e.target.matches('.submit-form, .submitForm')) sessionStorage.setItem('cs-armed', Date.now());
    }, true);
    async function poll() {
      let again = Date.now() - Number(sessionStorage.getItem('cs-armed') || 0) < 120000;
      try {
        const j = await (await fetch(`/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=10`)).json();
        const { installed } = await getState();
        const recent = (j.result || []).filter((x) => x.creationTimeSeconds * 1000 > Math.max(installed, Date.now() - 864e5));
        for (const x of recent.reverse()) {
          if (!x.verdict || x.verdict === 'TESTING') { again = true; continue; }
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
      if (again) setTimeout(poll, 4000);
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
  function acWatch(emit) {
    // A submit takes you to "My Submissions" with the new one on top. We only look at that row,
    // and only right after a submit, so old submissions are never counted.
    const arm = () => sessionStorage.setItem('cs-armed', Date.now());
    document.addEventListener('submit', (e) => { if (/\/submit/.test(e.target.action || '')) arm(); }, true);
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#submit')) arm(); }, true);
    if (!/\/submissions\/me/.test(location.pathname)) return;
    const timer = setInterval(async () => {
      if (Date.now() - Number(sessionStorage.getItem('cs-armed') || 0) > 600000) return clearInterval(timer);
      const row = $('table tbody tr');
      if (!row) return;
      const task = row.querySelector('a[href*="/tasks/"]'), link = row.querySelector('a[href*="/submissions/"]:not([href*="/submissions/me"])');
      const label = row.querySelector('.label');
      const v = label && AC[label.textContent.trim()];
      const id = link && (link.getAttribute('href').match(/\/submissions\/(\d+)/) || [])[1];
      if (!task || !id || !v) return;
      clearInterval(timer);
      sessionStorage.removeItem('cs-armed');
      const m = task.getAttribute('href').match(/\/contests\/([\w-]+)\/tasks\/([\w-]+)/);
      emit({ ...acProblem(m[1], m[2], task.textContent.trim()), id, verdict: v, passed: 0, total: 0 });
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
    if (task) document.addEventListener('submit', () => sessionStorage.setItem('cs-armed', `${task} ${Date.now()}`), true);
    const id = (location.pathname.match(/\/problemset\/result\/(\d+)/) || [])[1];
    if (!id) return;
    const timer = setInterval(() => {
      const [armed, at] = (sessionStorage.getItem('cs-armed') || '').split(' ');
      if (!armed || Date.now() - Number(at) > 600000) return clearInterval(timer);
      const cells = {};
      document.querySelectorAll('tr').forEach((r) => {
        const k = r.cells[0] && r.cells[0].textContent.trim().replace(/:$/, '').toLowerCase();
        if (r.cells.length === 2 && !cells[k]) cells[k] = r.cells[1];
      });
      const text = (k) => (cells[k] ? cells[k].textContent.trim().toUpperCase() : '');
      const link = cells.task && cells.task.querySelector('a[href*="/task/"]');
      const shown = link && (link.getAttribute('href').match(/\/task\/(\d+)/) || [])[1];
      if (shown !== armed) return;
      const words = /^COMPILE/.test(text('status')) ? text('status') : text('status') === 'READY' ? text('result') : '';
      const hit = CSES_VERDICT.find(([re]) => re.test(words));
      if (!hit) return;
      clearInterval(timer);
      sessionStorage.removeItem('cs-armed');
      // One verdict per numbered test row gives the monster's health.
      const tests = [...document.querySelectorAll('tr')].filter((r) => r.cells.length > 2 && /^#?\d+$/.test(r.cells[0].textContent.trim()));
      const passed = tests.filter((r) => /^ACCEPTED/i.test(r.cells[1].textContent.trim())).length;
      emit({ ...csesProblem(shown, link.textContent.trim()), id, verdict: hit[1], passed, total: tests.length });
    }, 1000);
  }

  const all = {
    'cses.fi': { id: 'cses', current: csesCurrent, watch: csesWatch },
    'leetcode.com': { id: 'leetcode', current: () => leetCurrent(), watch: fromHook('leetcode', { 10: 'ac', 11: 'wa', 12: 'mle', 13: 'wa', 14: 'tle', 15: 're', 20: 'ce' }, leetCurrent) },
    'codeforces.com': { id: 'codeforces', current: cfCurrent, watch: cfWatch },
    'atcoder.jp': { id: 'atcoder', current: acCurrent, watch: acWatch },
    'www.codechef.com': { id: 'codechef', current: ccCurrent, watch: fromHook('codechef', { accepted: 'ac', wrong: 'wa', time: 'tle', runtime: 're', compile: 'ce' }, () => ccCurrent()) },
  };
  CS.site = all[location.hostname];
})();
