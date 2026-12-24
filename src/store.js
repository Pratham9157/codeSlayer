// Saved progress, shared by the on-page widget and the popup.
(function () {
  'use strict';
  const CS = globalThis.CS;
  CS.alive = () => !!(globalThis.chrome && chrome.runtime && chrome.runtime.id);
  CS.load = async () => CS.hydrate((await chrome.storage.local.get('codeslayer')).codeslayer);

  // Wait for our turn (see lock.js). If the background never answers, carry on: a rare clash
  // is better than a lost result.
  function turn() {
    return new Promise((resolve) => {
      let port;
      const go = () => { clearTimeout(timer); resolve(() => { try { port.disconnect(); } catch { /* already closed */ } }); };
      const timer = setTimeout(go, 3000);
      try {
        port = chrome.runtime.connect({ name: 'lock' });
        port.onMessage.addListener(go);
        port.onDisconnect.addListener(() => { void chrome.runtime.lastError; go(); });
      } catch { go(); }
    });
  }

  let chain = Promise.resolve();
  // Resolves to { state, out }, or null if the extension was reloaded and this page is cut off.
  CS.update = (fn) => {
    const job = chain.then(async () => {
      if (!CS.alive()) return null;
      const done = await turn();
      try {
        const state = await CS.load();
        const out = fn(state);
        await chrome.storage.local.set({ codeslayer: state });
        return { state, out };
      } finally { done(); }
    });
    chain = job.catch(() => {});
    return job;
  };
})();
