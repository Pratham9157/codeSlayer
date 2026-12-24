// Runs in the page's own world. Reads the judge's replies as the site itself receives them
// and forwards only the verdict. It never reads your code. The one request it makes itself is to ask
// again for the result of a submission whose tab was closed or refreshed too early.
// On contest pages it takes itself out completely, so the site runs untouched.
(function () {
  'use strict';
  // Same test as contest() in sites.js, which this world cannot reach.
  const contest = () => (location.hostname === 'leetcode.com' ? /^\/contest(\/|$)/ : /^\/[A-Z][A-Z0-9_]*(\/|$)/).test(location.pathname);
  const send = (d) => window.postMessage({ __codeslayer: 1, ...d }, location.origin);
  const sent = {}; // LeetCode submission id -> problem slug and submit time

  function inspect(url, read) {
    try {
      if (contest()) return;
      const u = new URL(url, location.href);
      if (u.origin !== location.origin) return;
      const p = u.pathname, at = Date.now();
      let m;
      if (/\/interpret_solution\/?$/.test(p)) send({ type: 'run' });
      else if ((m = p.match(/^\/problems\/([^/]+)\/submit\/?$/))) read((j) => { if (!j.submission_id) return; sent[j.submission_id] = { slug: m[1], at }; send({ type: 'pending', site: 'leetcode', id: j.submission_id, slug: m[1], at }); });
      else if ((m = p.match(/\/submissions\/detail\/(\d+)\/(?:v\d+\/)?check\/?$/))) {
        read((j) => {
          // LeetCode may run a second, AI check after the tests; the result is not final until both end.
          if (j.state !== 'SUCCESS' || (j.ai_state && j.ai_state !== 'SUCCESS')) return;
          const marks = String(j.compare_result || ''); // one 1 or 0 per test
          const code = j.status_code === 10 && marks.includes('0') ? 11 : j.status_code;
          send({ type: 'verdict', site: 'leetcode', id: m[1], ...sent[m[1]], code, passed: j.total_correct ?? marks.split('1').length - 1, total: j.total_testcases ?? marks.length });
        });
      } else if (p === '/api/ide/submit' && !u.search) {
        read((j) => { if (j.upid) send({ type: 'pending', site: 'codechef', id: j.upid, at }); });
      } else if (p === '/api/ide/submit' && (m = u.searchParams.get('solution_id'))) {
        read((j) => { if (j.result_code && j.result_code !== 'wait') send({ type: 'verdict', site: 'codechef', id: m, code: j.result_code }); });
      }
    } catch { /* never break the host page */ }
  }

  const proto = XMLHttpRequest.prototype;
  const real = { fetch: window.fetch, open: proto.open, send: proto.send };
  const urls = new WeakMap();
  const ours = {
    fetch(input) {
      const out = real.fetch.apply(this, arguments);
      const url = typeof input === 'string' ? input : input && (input.url || String(input));
      inspect(url, (cb) => out.then((r) => r.clone().json()).then(cb).catch(() => {}));
      return out;
    },
    open(method, url) {
      urls.set(this, url);
      return real.open.apply(this, arguments);
    },
    send() {
      inspect(urls.get(this), (cb) => this.addEventListener('load', () => {
        try { cb(this.responseType === 'json' ? this.response : JSON.parse(this.responseText)); } catch { /* not JSON */ }
      }));
      return real.send.apply(this, arguments);
    },
  };
  // These sites change pages without reloading, so keep checking which kind of page this is.
  // Something else may have wrapped our version since; then it stays, but inspect() does nothing.
  const on = {};
  function sync() {
    const quiet = contest();
    for (const [k, home] of [['fetch', window], ['open', proto], ['send', proto]]) {
      if (!quiet && !on[k]) { real[k] = home[k]; home[k] = ours[k]; on[k] = true; }
      else if (quiet && on[k] && home[k] === ours[k]) { home[k] = real[k]; on[k] = false; }
    }
  }
  sync();
  setInterval(sync, 500);

  // The answer goes through inspect() like any other.
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.__codeslayer !== 'ask' || !/^\d+$/.test(d.id) || contest()) return;
    const [url, headers] = location.hostname === 'leetcode.com'
      ? [`/submissions/detail/${d.id}/${d.tries % 2 ? '' : 'v2/'}check/`, {}] // both addresses are in use
      : [`/api/ide/submit?solution_id=${d.id}`, { 'x-csrf-token': window.csrfToken || '', 'X-Requested-With': 'XMLHttpRequest' }];
    ours.fetch.call(window, url, { headers, credentials: 'same-origin' }).catch(() => {});
  });
})();
