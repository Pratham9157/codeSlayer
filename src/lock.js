// Lets one page at a time change the saved progress. Tabs on different sites cannot see each
// other, so without this two results landing together could overwrite one another.
const queue = [];
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'lock') return;
  port.onDisconnect.addListener(() => {
    const i = queue.indexOf(port);
    queue.splice(i, 1);
    if (i === 0 && queue[0]) queue[0].postMessage('go');
  });
  if (queue.push(port) === 1) port.postMessage('go');
});
