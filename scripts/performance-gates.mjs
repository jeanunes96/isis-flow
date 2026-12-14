import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.APP_URL || 'http://127.0.0.1:5181';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
const limits = { medianReadyMs: 6000, maxLongTaskMs: 1000, initialTransferBytes: 16 * 1024 * 1024, layoutShift: .15 };
const samples = [];
try {
  for (let run = 0; run < 3; run++) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__gateMetrics = { longTask: 0, cls: 0 };
      new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__gateMetrics.longTask = Math.max(window.__gateMetrics.longTask, entry.duration); }).observe({ type: 'longtask', buffered: true });
      new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__gateMetrics.cls += entry.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.locator('.account-access, .lock-screen, .app-shell').first().waitFor({ state: 'visible', timeout: 30000 });
    samples.push(await page.evaluate(() => ({ readyMs: performance.now(), longTaskMs: window.__gateMetrics.longTask,
      cls: window.__gateMetrics.cls, initialTransferBytes: performance.getEntriesByType('resource').reduce((total, entry) => total + entry.transferSize, 0) })));
    await context.close();
  }
} finally { await browser.close(); }
const medianReadyMs = samples.map(s => s.readyMs).sort((a,b) => a-b)[1];
await mkdir('TestResults/gates', { recursive: true });
await writeFile('TestResults/gates/performance.json', JSON.stringify({ environment: 'Local HTTP, Chromium, 390x844, cold cache, service worker disabled; not a physical mobile benchmark', limits, medianReadyMs, samples }, null, 2));
assert.ok(medianReadyMs <= limits.medianReadyMs, 'Cold app readiness exceeded budget');
assert.ok(samples.every(s => s.initialTransferBytes <= limits.initialTransferBytes), 'Initial transfer exceeded budget');
assert.ok(samples.every(s => s.longTaskMs <= limits.maxLongTaskMs), 'Long main-thread task exceeded budget');
assert.ok(samples.every(s => s.cls <= limits.layoutShift), 'Layout shift exceeded budget');
console.log(JSON.stringify({ medianReadyMs, samples, limits }));
