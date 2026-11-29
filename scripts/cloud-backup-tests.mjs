import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import worker from '../cloud/backup-worker.mjs';
import { validateClinicalRelations } from '../src/IsisFlow.Infrastructure/wwwroot/backup-validation.js';
const key = randomBytes(32).toString('hex');
const sha = value => createHash('sha256').update(value).digest('hex');
function fixture() {
  const objects = new Map();
  const env = { BACKUP_KEY_HASH: sha(key), ASSETS: { fetch: () => new Response('app') }, BACKUPS: {
    async put(id, body, options) {
      const bytes = Buffer.from(await new Response(body).arrayBuffer());
      if (sha(bytes) !== Buffer.from(options.sha256).toString('hex')) throw Error('checksum');
      objects.set(id, { key: id, body: bytes, size: bytes.length, uploaded: new Date(), customMetadata: options.customMetadata });
    },
    async head(id) { return objects.get(id); }, async get(id) { return objects.get(id); },
    async list() { return { objects: [...objects.values()] }; },
    async delete(ids) { for (const id of ids) objects.delete(id); }
  } };
  const call = (path = '', options = {}) => worker.fetch(new Request('https://isis-flow.pages.dev/api/backup' + path,
    { ...options, headers: { Authorization: `Bearer ${key}`, ...options.headers } }), env);
  return { objects, env, call };
}
test('static app stays accessible; API fails closed without binding', async () => {
  const { env } = fixture();
  assert.equal(await (await worker.fetch(new Request('https://isis-flow.pages.dev/'), env)).text(), 'app');
  assert.equal((await worker.fetch(new Request('https://isis-flow.pages.dev/api/backup'), {})).status, 503);
});
test('every operation requires recovery code and same origin', async () => {
  const { call } = fixture();
  for (const method of ['GET', 'POST', 'DELETE']) assert.equal((await call('', { method, headers: { Authorization: '' } })).status, 401);
  assert.equal((await call('', { headers: { Authorization: `Bearer ${'a'.repeat(64)}` } })).status, 401);
  assert.equal((await call('', { headers: { Origin: 'https://attacker.example' } })).status, 403);
});
test('upload confirmation, authenticated list/download and checksum', async () => {
  const { call, objects } = fixture();
  const body = 'encrypted'.repeat(50);
  const headers = { 'Content-Type': 'application/octet-stream', 'Content-Length': String(body.length), 'X-Backup-SHA256': sha(body) };
  const uploaded = await call('', { method: 'POST', headers, body });
  assert.equal(uploaded.status, 201);
  const receipt = await uploaded.json();
  assert.equal(receipt.sha256, sha(body));
  const listed = await (await call()).json();
  assert.equal(listed.length, 1);
  const downloaded = await call('/' + receipt.id);
  assert.equal(await downloaded.text(), body);
  assert.equal(downloaded.headers.get('Cache-Control'), 'no-store');
  assert.equal(downloaded.headers.get('X-Backup-SHA256'), sha(body));
  const failed = await call('', { method: 'POST', headers: { ...headers, 'X-Backup-SHA256': '0'.repeat(64) }, body });
  assert.equal(failed.status, 503);
  assert.equal(objects.size, 1);
});
test('size bounds, traversal and delete rejected', async () => {
  const { call } = fixture();
  assert.equal((await call('', { method: 'POST', headers: { 'Content-Length': String(91 * 1024 * 1024) } })).status, 413);
  assert.equal((await call('/arbitrary')).status, 405);
  assert.equal((await call('', { method: 'DELETE' })).status, 405);
});
test('retention keeps newest 30 only after verified write', async () => {
  const { call, objects } = fixture();
  for (let i = 0; i < 35; i++) objects.set('backups/2020-' + String(i).padStart(3, '0'), { key: 'backups/2020-' + String(i).padStart(3, '0') });
  const body = 'x'.repeat(200);
  assert.equal((await call('', { method: 'POST', body, headers: { 'Content-Length': '200', 'Content-Type': 'application/octet-stream', 'X-Backup-SHA256': sha(body) } })).status, 201);
  assert.equal(objects.size, 30);
});
test('encrypted cloud metadata can be restored, malformed metadata rejected', () => {
  const settings = { id: 'cloud-settings', key };
  const receipt = { id: 'cloud-receipt', backupId: 'copy.isisbackup', createdAt: new Date().toISOString(), bytes: 200, sha256: sha('copy') };
  assert.doesNotThrow(() => validateClinicalRelations({ BackupMetadata: [settings, receipt] }));
  assert.throws(() => validateClinicalRelations({ BackupMetadata: [{ ...settings, key: 'short' }] }));
  assert.throws(() => validateClinicalRelations({ BackupMetadata: [{ ...receipt, bytes: -1 }] }));
});
