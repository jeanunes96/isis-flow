import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// A mechanical pre-review gate, never a substitute for approval by another person.
if (process.env.GITHUB_EVENT_NAME === 'pull_request') {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = event.pull_request;
  assert.ok(pr?.title?.trim().length >= 10, 'Describe the concrete change in the PR title.');
  const body = (pr.body || '').replace(/<!--[^]*?-->/g, '');
  const validation = /## (?:Validação|Validation)\s*\n([^]*?)(?:\n## |$)/i.exec(body)?.[1]?.trim() || '';
  assert.ok(validation.length >= 30 && body.length >= 120,
    'Complete the PR problem, validation and risk sections before review.');
  execFileSync('git', ['diff', '--check', `${pr.base.sha}...${pr.head.sha}`], { stdio: 'inherit' });
} else console.log('PR description check applies to pull requests; build/format/tests remain mandatory.');
console.log('Review preparation gate passed. Human approval must be enforced by the repository ruleset.');
