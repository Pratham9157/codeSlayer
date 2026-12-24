// Runs in the page's own world. Reads the judge's replies as the site itself receives them
// and forwards only the verdict. It never sends requests and never reads your code.
(function () {
  'use strict';
  const send = (d) => window.postMessage({ __codeslayer: 1, ...d }, location.origin);
  const slugs = {}; // LeetCode submission id -> problem slug

  function inspect(url, read) {
    try {
      const u = new URL(url, location.href);
      if (u.origin !== location.origin) return;
      const p = u.pathname;
      let m;
      if (/\/interpret_solution\/?$/.test(p)) send({ type: 'run' });
      else if ((m = p.match(/\/problems\/([^/]+)\/submit\/?$/))) read((j) => { if (j.submission_id) slugs[j.submission_id] = m[1]; });
      else if ((m = p.match(/\/submissions\/detail\/(\d+)\/check\/?$/))) {
        read((j) => {
          if (j.state !== 'SUCCESS') return;
          send({ type: 'verdict', site: 'leetcode', id: m[1], slug: slugs[m[1]] || null, code: j.status_code, passed: j.total_correct, total: j.total_testcases });
        });
      } else if (p === '/api/ide/submit' && (m = u.searchParams.get('solution_id'))) {
        read((j) => { if (j.result_code && j.result_code !== 'wait') send({ type: 'verdict', site: 'codechef', id: m, code: j.result_code }); });
      }
    } catch { /* never break the host page */ }
  }

  const realFetch = window.fetch;
  window.fetch = function (input) {
    const out = realFetch.apply(this, arguments);
    const url = typeof input === 'string' ? input : input && (input.url || String(input));
    inspect(url, (cb) => out.then((r) => r.clone().json()).then(cb).catch(() => {}));
    return out;
  };

  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__csUrl = url;
    return open.apply(this, arguments);
  };
  const xsend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    inspect(this.__csUrl, (cb) => this.addEventListener('load', () => {
      try { cb(this.responseType === 'json' ? this.response : JSON.parse(this.responseText)); } catch { /* not JSON */ }
    }));
    return xsend.apply(this, arguments);
  };
})();
