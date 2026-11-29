window.isisUpdates = {
  async status() {
    const registration = await navigator.serviceWorker?.getRegistration();
    return !!registration?.waiting;
  },
  async apply() {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (!registration?.waiting) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    registration.waiting.postMessage('APPLY_UPDATE');
  }
};
