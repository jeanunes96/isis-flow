import { readFile, mkdir, writeFile } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

const context = vm.createContext({ window: {} });
vm.runInContext(await readFile('src/IsisFlow.Web/wwwroot/rich-text.js', 'utf8'), context);
const api = context.window.isisRichText;
const sample = count => api.prefix + JSON.stringify(api.legacy(Array.from({ length: count }, (_, i) => `- Item fictício ${i} com **formatação**`).join('\n')));
const small = sample(100), large = sample(1000);
function measure(body) {
  for (let i = 0; i < 30; i++) assert.ok(api.parse(body).blocks.length);
  const times = [];
  for (let round = 0; round < 9; round++) {
    const begin = performance.now();
    for (let i = 0; i < 30; i++) api.parse(body);
    times.push((performance.now() - begin) / 30);
  }
  times.sort((a, b) => a - b);
  return { medianMs: times[4], p90Ms: times[8] };
}
const result = { workload: 'Parse and validate rich clinical document', blocks100: measure(small), blocks1000: measure(large), limits: { largeMedianMs: 25, scalingRatio: 25 } };
result.scalingRatio = result.blocks1000.medianMs / Math.max(.01, result.blocks100.medianMs);
await mkdir('TestResults/gates', { recursive: true });
await writeFile('TestResults/gates/microbenchmarks.json', JSON.stringify(result, null, 2));
assert.ok(result.blocks1000.medianMs < result.limits.largeMedianMs, 'Document parsing exceeded the absolute CPU budget');
assert.ok(result.scalingRatio < result.limits.scalingRatio, 'Document parsing grew disproportionately with input size');
console.log(JSON.stringify(result));
