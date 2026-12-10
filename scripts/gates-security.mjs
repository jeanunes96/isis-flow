import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const failures = [], scanned = [];
const excluded = new Set(['bin', 'obj', 'vendor', 'node_modules', '.git', '.tools']);
async function visit(root) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue;
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) { await visit(file); continue; }
    if (!/\.(?:js|mjs|cs|razor|html|json|ya?ml|sql)$/.test(file)) continue;
    const source = await readFile(file, 'utf8'); scanned.push(file);
    const checks = [
      ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
      ['supabase-secret', /\bsb_secret_[A-Za-z0-9_-]{12,}/],
      ['github-token', /\b(?:ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{24,}/]
    ];
    if (/\.js$/.test(file)) checks.push(['dynamic-evaluation', /\beval\s*\(|\bnew\s+Function\s*\(/],
      ['sensitive-log', /console\.(?:log|debug|info)\s*\([^\n]*(?:password|patient|access_token|refresh_token|secret)/i],
      ['persistent-credential', /(?:localStorage|sessionStorage)\.setItem\s*\([^\n]*(?:password|token|secret|patient)/i]);
    for (const [rule, pattern] of checks) if (pattern.test(source)) failures.push({ file, rule });
  }
}
await visit('src'); await visit('.github');
const headers = await readFile('src/IsisFlow.Web/wwwroot/_headers', 'utf8');
for (const policy of ["object-src 'none'", "frame-ancestors 'none'", 'X-Content-Type-Options: nosniff', 'Referrer-Policy: no-referrer'])
  if (!headers.includes(policy)) failures.push({ file: '_headers', rule: `required-policy:${policy}` });
if (/script-src[^;]*'unsafe-eval'|connect-src[^;]*\*/.test(headers)) failures.push({ file: '_headers', rule: 'overbroad-csp' });
await mkdir('TestResults/gates', { recursive: true });
await writeFile('TestResults/gates/security.json', JSON.stringify({ scanned: scanned.length, failures }, null, 2));
assert.equal(failures.length, 0, JSON.stringify(failures));
console.log(`Security source gate passed: ${scanned.length} first-party files; no secret values printed.`);
