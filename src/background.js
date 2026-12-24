// Twice a day, asks GitHub for the newest release and flags it if it is newer than this copy.
importScripts('core.js', 'lock.js');

const LATEST = 'https://api.github.com/repos/Pratham9157/codeSlayer/releases/latest';

async function check() {
  const mine = chrome.runtime.getManifest().version;
  let { update } = await chrome.storage.local.get('update');
  try {
    const res = await fetch(LATEST, { cache: 'no-store' });
    const version = res.ok && String((await res.json()).tag_name).replace(/^v/, '');
    if (/^\d+(\.\d+){1,3}$/.test(version) && (!update || update.version !== version)) update = { version, told: false };
  } catch { /* offline or GitHub is busy; the next check will do */ }
  const fresh = !!update && CS.newer(update.version, mine);
  if (fresh) await chrome.storage.local.set({ update });
  else await chrome.storage.local.remove('update');
  await chrome.action.setBadgeBackgroundColor({ color: '#c4101c' });
  await chrome.action.setBadgeText({ text: fresh ? 'NEW' : '' });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('update', { periodInMinutes: 720 });
  check();
});
chrome.runtime.onStartup.addListener(async () => {
  if (!(await chrome.alarms.get('update'))) chrome.alarms.create('update', { periodInMinutes: 720 });
  check();
});
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'update') check(); });
