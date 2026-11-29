import { createRequire } from 'node:module';
import { createHash, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import worker from '../cloud/backup-worker.mjs';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ headless: true, ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}) });
const origin = process.env.APP_URL || 'http://127.0.0.1:5181';
const password = 'Somente-dados-ficticios-2026!';
const key = randomBytes(32).toString('hex');
const sha = value => createHash('sha256').update(value).digest('hex');
const objects = new Map();
let uploads = 0, failUploads = false;
const env = { BACKUP_KEY_HASH: sha(key), BACKUPS: {
  async put(id, body, options) {
    if (failUploads) throw Error('temporary');
    const bytes = Buffer.from(await new Response(body).arrayBuffer());
    assert.equal(sha(bytes), Buffer.from(options.sha256).toString('hex'));
    assert.ok(!bytes.toString().includes('Paciente Recuperavel'));
    uploads++;
    objects.set(id, { key: id, body: bytes, size: bytes.length, uploaded: new Date(), customMetadata: options.customMetadata });
  },
  async head(id) { return objects.get(id); }, async get(id) { return objects.get(id); },
  async list() { return { objects: [...objects.values()] }; }, async delete(ids) { ids.forEach(id => objects.delete(id)); }
} };
async function page() {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/api/backup**', async route => {
    const req = route.request();
    const headers = await req.allHeaders();
    if (req.method() === 'POST') headers['content-length'] = String(req.postDataBuffer().length);
    const response = await worker.fetch(new Request(req.url(), { method: req.method(), headers,
      ...(req.method() === 'POST' ? { body: req.postDataBuffer() } : {}) }), env);
    if (response.status >= 400) console.log('API test response', req.method(), response.status, await response.clone().text());
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) });
  });
  const result = await context.newPage();
  result.on('pageerror', error => console.log('Browser error:', error.message));
  await result.goto(origin);
  return result;
}
async function call(page, name, ...args) {
  return page.evaluate(async ({ name, args }) => (await import('/_content/IsisFlow.Infrastructure/cloud-backup.js'))[name](...args), { name, args });
}
try {
  const first = await page();
  await first.getByLabel('Senha mestra', { exact: true }).fill(password);
  await first.getByLabel('Confirmar senha', { exact: true }).fill(password);
  await first.getByRole('button', { name: 'Criar cofre', exact: true }).click();
  await first.getByRole('button', { name: 'Backup e segurança', exact: true }).waitFor();
  await first.evaluate(async () => {
    const vault = await import('/_content/IsisFlow.Infrastructure/vault.js');
    await vault.commit([{ store: 'Patients', id: 'recoverable', value: { id: 'recoverable', fields: { name: 'Paciente Recuperavel' } } }]);
  });
  await first.getByRole('button', { name: 'Backup e segurança', exact: true }).click();
  await first.getByLabel('Código de recuperação', { exact: true }).fill(key);
  await first.getByRole('button', { name: 'Ativar backup diário', exact: true }).click();
  await first.getByText('Backup diário confirmado na Cloudflare.', { exact: true }).waitFor();
  assert.equal(uploads, 1);
  await call(first, 'run');
  assert.equal(uploads, 1, 'same-day scheduler must not duplicate');
  console.log('OK activation, encrypted upload and daily deduplication');
  await first.evaluate(async () => {
    const vault = await import('/_content/IsisFlow.Infrastructure/vault.js');
    const receipt = await vault.get('BackupMetadata', 'cloud-receipt');
    await vault.commit([{ store: 'BackupMetadata', id: receipt.id, value: { ...receipt, createdAt: '2020-01-01T00:00:00Z' } }]);
  });
  await call(first, 'run');
  assert.equal(uploads, 2, 'older receipt triggers next daily copy');
  console.log('OK next day triggers automatic backup');
  failUploads = true;
  const old = await call(first, 'state');
  await assert.rejects(call(first, 'run', true), /pendente/);
  assert.equal((await call(first, 'state')).lastSuccess, old.lastSuccess);
  failUploads = false;
  await call(first, 'run', true);
  assert.equal(uploads, 3);
  console.log('OK failure preserves last confirmed receipt and retry succeeds');
  await first.context().setOffline(true);
  await assert.rejects(call(first, 'run', true), /pendente/);
  assert.equal(uploads, 3);
  await first.context().setOffline(false);
  console.log('OK offline upload stays pending');
  const fresh = await page();
  await fresh.getByLabel('Código de recuperação', { exact: true }).fill(key);
  await fresh.getByRole('button', { name: 'Restaurar da Cloudflare', exact: true }).click();
  await fresh.getByLabel('Senha do cofre desta cópia', { exact: true }).fill('senha-incorreta');
  await fresh.getByRole('button', { name: 'Verificar cópia selecionada', exact: true }).click();
  await fresh.getByText(/Senha do backup incorreta/).waitFor();
  assert.equal(await fresh.getByRole('button', { name: 'Confirmar restauração', exact: true }).count(), 0);
  await fresh.getByLabel('Senha do cofre desta cópia', { exact: true }).fill(password);
  await fresh.getByRole('button', { name: 'Verificar cópia selecionada', exact: true }).click();
  await fresh.getByText(/Cópia verificada de/).waitFor();
  await fresh.getByLabel('Digite RESTAURAR para confirmar', { exact: true }).fill('RESTAURAR');
  await fresh.getByRole('button', { name: 'Confirmar restauração', exact: true }).click();
  await fresh.getByRole('button', { name: 'Desbloquear', exact: true }).waitFor();
  await fresh.getByLabel('Senha mestra', { exact: true }).fill(password);
  await fresh.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await fresh.getByRole('button', { name: 'Pacientes', exact: true }).click();
  await fresh.getByText('Paciente Recuperavel', { exact: true }).waitFor();
  console.log('OK empty-device UI restoration, password rejection, preview and recovered patient');
  await assert.rejects(call(first, 'list', 'a'.repeat(64)), /inválido/);
  console.log('OK wrong recovery code rejected');
  await first.evaluate(async () => {
    const vault = await import('/_content/IsisFlow.Infrastructure/vault.js');
    await vault.commit([{ store: 'Patients', id: 'preserve-before-restore', value: { id: 'preserve-before-restore', fields: { name: 'Paciente Antes Restauracao' } } }]);
  });
  await first.getByLabel('Código de recuperação', { exact: true }).fill(key);
  await first.getByRole('button', { name: 'Restaurar da Cloudflare', exact: true }).click();
  await first.getByLabel('Senha do cofre desta cópia', { exact: true }).fill(password);
  await first.getByRole('button', { name: 'Verificar cópia selecionada', exact: true }).click();
  await first.getByText(/Cópia verificada de/).waitFor();
  await first.getByLabel('Digite RESTAURAR para confirmar', { exact: true }).fill('RESTAURAR');
  failUploads = true;
  await first.getByRole('button', { name: 'Confirmar restauração', exact: true }).click();
  await first.getByRole('alert').filter({ hasText: /Backup pendente/ }).waitFor();
  assert.equal(await first.evaluate(async () => (await (await import('/_content/IsisFlow.Infrastructure/vault.js')).getAll('Patients')).length), 2);
  failUploads = false;
  const before = uploads;
  await first.getByRole('button', { name: 'Confirmar restauração', exact: true }).click();
  await first.getByRole('button', { name: 'Desbloquear', exact: true }).waitFor();
  assert.equal(uploads, before + 1);
  const preserved = [...objects.values()].sort((a, b) => b.key.localeCompare(a.key))[0].body.toString();
  const preview = await first.evaluate(async ({ preserved, password }) => (await import('/_content/IsisFlow.Infrastructure/vault.js')).previewBackup(preserved, password), { preserved, password });
  assert.equal(preview.counts.Patients, 2);
  console.log('OK existing vault preserved before restore; failed preservation blocks replacement');
} finally { await browser.close(); }
