// Claim the one-use handoff while WebAssembly is still downloading.
if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
  import('./_content/IsisFlow.Infrastructure/account-bridge.js')
    .then(bridge => bridge.prepareReload()).catch(() => {});
}

const workers = navigator.serviceWorker;
let controlled = Boolean(workers?.controller);
let changed = false;
let checking = false;
let restarting = false;

async function checkVersion() {
  if (!workers || checking || !navigator.onLine || document.hidden) return;
  checking = true;
  try {
    const registration = await workers.getRegistration();
    await registration?.update();
  } catch { /* Keep the verified offline version when the network fails. */ }
  finally { checking = false; }
}

workers?.addEventListener('controllerchange', () => {
  if (controlled) changed = true;
  controlled = true;
});
window.addEventListener('online', checkVersion);
document.addEventListener('visibilitychange', checkVersion);
setInterval(checkVersion, 5 * 60 * 1000);
checkVersion();

window.isisUpdates = {
  async status() {
    const registration = await workers?.getRegistration();
    return changed || !!registration?.waiting;
  },
  async apply() {
    if (restarting || document.hidden || document.querySelector('[role="dialog"], .modal-backdrop')) return;
    if (changed) {
      restarting = true;
      location.reload();
      return;
    }
    const registration = await workers?.getRegistration();
    registration?.waiting?.postMessage('APPLY_UPDATE');
  }
};
