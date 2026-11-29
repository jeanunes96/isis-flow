import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
const launchOptions = engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {};
const browser = await engine.launch({ ...launchOptions, headless: true });
const baseUrl = process.env.APP_URL || 'http://127.0.0.1:5181';
const results = [];
const password = 'Somente-dados-ficticios-2026!';
const context = await browser.newContext();
const page = await context.newPage();
const modulePath = '/_content/IsisFlow.Infrastructure/vault.js';
const entry = (id, fields) => ({ id, fields, createdAt: '2026-11-29T10:00:00Z', updatedAt: '2026-11-29T10:00:00Z' });
await mkdir('TestResults/browser', { recursive: true });

async function run(name, action) {
    await action();
    results.push({ name, passed: true });
}
async function call(target, name, ...args) {
    return target.evaluate(async ({ modulePath, name, args }) => {
        const vault = await import(modulePath);
        return vault[name](...args);
    }, { modulePath, name, args });
}

try {
    await page.goto(baseUrl);
    await run('Open native schema version one through Dexie without resetting stores', async () => {
        await page.evaluate(async () => {
            const stores = ['Patients', 'Appointments', 'ClinicalRecords', 'ClinicalRecordRevisions', 'AnamnesisTemplates', 'AnamnesisResponses', 'ConsentTemplates', 'SignedDocuments', 'Procedures', 'ProcedureSessions', 'FacialMappings', 'Photos', 'TreatmentPlans', 'Quotes', 'FinancialTransactions', 'PaymentInstallments', 'Products', 'ProductBatches', 'InventoryMovements', 'Suppliers', 'Tasks', 'AuditEvents', 'Settings', 'BackupMetadata'];
            await new Promise((resolve, reject) => {
                const request = indexedDB.open('isis-flow', 1);
                request.onupgradeneeded = () => {
                    for (const name of ['_meta', ...stores])
                        request.result.createObjectStore(name, { keyPath: 'id' });
                };
                request.onsuccess = () => { request.result.close(); resolve(); };
                request.onerror = () => reject(request.error);
            });
        });
        assert.equal((await call(page, 'status')).schemaVersion, 1);
    });
    await run('Create encrypted vault and reject duplicate initialization', async () => {
        await call(page, 'create', password);
        assert.equal((await call(page, 'status')).unlocked, true);
        await assert.rejects(call(page, 'create', password), /existe um cofre/);
        await assert.rejects(call(page, 'setIdleTimeout', 0), /1 e 60/);
        await assert.rejects(call(page, 'setIdleTimeout', 61), /1 e 60/);
        await call(page, 'setIdleTimeout', 5);
    });
    await run('Encrypt records at rest with unique IV and persist across reload', async () => {
        await call(page, 'commit', [{ store: 'Patients', id: 'fictitious-1', value: entry('fictitious-1', { name: 'Pessoa Ficticia Secreta' }) }]);
        const raw = await page.evaluate(async () => {
            const db = await new Promise((resolve, reject) => {
                const request = indexedDB.open('isis-flow');
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            const rows = await new Promise((resolve, reject) => {
                const request = db.transaction('Patients').objectStore('Patients').getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            db.close();
            return rows;
        });
        assert.ok(!JSON.stringify(raw).includes('Pessoa Ficticia Secreta'));
        const firstIv = raw[0].envelope.iv;
        await call(page, 'commit', [{ store: 'Patients', id: 'fictitious-1', value: entry('fictitious-1', { name: 'Pessoa Ficticia Atualizada' }) }]);
        const backup = JSON.parse(await call(page, 'exportBackup'));
        assert.notEqual(backup.envelope.iv, firstIv);
        await page.reload();
        assert.equal((await call(page, 'status')).unlocked, false);
        await call(page, 'unlock', password);
        assert.equal((await call(page, 'get', 'Patients', 'fictitious-1')).fields.name, 'Pessoa Ficticia Atualizada');
    });
    await run('Wrong password and locked reads rejected', async () => {
        await call(page, 'lock');
        await assert.rejects(call(page, 'getAll', 'Patients'), /Desbloqueie/);
        await assert.rejects(call(page, 'unlock', 'senha-incorreta'), /Senha incorreta/);
        await page.waitForTimeout(1100);
        await call(page, 'unlock', password);
    });
    const concurrent = await context.newPage();
    await concurrent.goto(baseUrl);
    await call(concurrent, 'unlock', password);
    await run('Concurrent stale writes rejected and multiple-store writes roll back', async () => {
        await call(concurrent, 'getAll', 'Patients');
        await call(page, 'getAll', 'Patients');
        await call(page, 'commit', [{ store: 'Patients', id: 'fictitious-1', value: entry('fictitious-1', { name: 'Atualizacao concorrente' }) }]);
        await assert.rejects(call(concurrent, 'commit', [
            { store: 'Tasks', id: 'should-not-exist', value: entry('should-not-exist', { name: 'Rollback' }) },
            { store: 'Patients', id: 'fictitious-1', value: entry('fictitious-1', { name: 'Tentativa obsoleta' }) }
        ]), /alterado em outra/);
        assert.equal(await call(page, 'get', 'Tasks', 'should-not-exist'), null);
        assert.equal((await call(page, 'get', 'Patients', 'fictitious-1')).fields.name, 'Atualizacao concorrente');
    });
    let backup;
    await run('Encrypted portable backup preview and tamper rejection', async () => {
        backup = await call(page, 'exportBackup');
        assert.ok(!backup.includes('Atualizacao concorrente'));
        const preview = await call(page, 'previewBackup', backup, password);
        assert.equal(preview.counts.Patients, 1);
        await assert.rejects(call(page, 'previewBackup', backup, 'wrong-password'), /incorreta/);
        const corrupted = JSON.parse(backup);
        corrupted.envelope.data = (corrupted.envelope.data[0] === 'A' ? 'B' : 'A') + corrupted.envelope.data.slice(1);
        await assert.rejects(call(page, 'previewBackup', JSON.stringify(corrupted), password), /alterado/);
        await assert.rejects(call(page, 'previewBackup', '{invalid', password), /válido/);
    });
    await run('Restore requires confirmation and preserves data on invalid backup', async () => {
        await assert.rejects(call(page, 'restoreBackup', backup, password, ''), /RESTAURAR/);
        await assert.rejects(call(page, 'restoreBackup', '{}', password, 'RESTAURAR'), /incompatível/);
        assert.equal((await call(page, 'getAll', 'Patients')).length, 1);
    });
    await run('Backup restores into a new browser storage partition and locks', async () => {
        const targetContext = await browser.newContext();
        const target = await targetContext.newPage();
        await target.goto(baseUrl);
        await call(target, 'restoreBackup', backup, password, 'RESTAURAR');
        assert.equal((await call(target, 'status')).unlocked, false);
        await call(target, 'unlock', password);
        assert.equal((await call(target, 'get', 'Patients', 'fictitious-1')).fields.name, 'Atualizacao concorrente');
        await targetContext.close();
    });
    await run('Backup export confirmation is explicit and stored encrypted', async () => {
        assert.equal((await call(page, 'storage')).lastExternalBackup, null);
        await call(page, 'confirmBackupSaved');
        assert.ok((await call(page, 'storage')).lastExternalBackup);
    });
    await run('Protected history cannot be deleted through generic persistence', async () => {
        await call(page, 'commit', [
            { store: 'ClinicalRecords', id: 'record-1', value: entry('record-1', { patient: 'fictitious-1', evolution: 'Ficticio' }) },
            { store: 'ClinicalRecordRevisions', id: 'revision-1', value: entry('revision-1', { patient: 'fictitious-1', recordId: 'record-1', evolution: 'Ficticio' }) }
        ]);
        await assert.rejects(call(page, 'commit', [{ store: 'ClinicalRecordRevisions', id: 'revision-1', delete: true }]), /preservados/);
        await assert.rejects(call(page, 'commit', [{ store: 'ClinicalRecordRevisions', id: 'revision-1', value: entry('revision-1', { patient: 'fictitious-1', recordId: 'record-1', evolution: 'Sobrescrita' }) }]), /imutáveis/);
    });
    await run('Atomic snapshot returns invariant guards and associated records together', async () => {
        const snapshot = await call(page, 'getSnapshot', ['Patients', 'Settings']);
        assert.equal(snapshot.Patients.length, 1);
        assert.ok(Array.isArray(snapshot.Settings));
    });
    await run('Dangling clinical references rejected before restoring an authenticated backup', async () => {
        await call(page, 'commit', [{ store: 'Tasks', id: 'dangling-reference', value: { id: 'dangling-reference', fields: { patient: 'missing-patient', name: 'Teste ficticio' } } }]);
        const invalidBackup = await call(page, 'exportBackup');
        await assert.rejects(call(page, 'previewBackup', invalidBackup, password), /vínculo patient/);
        await assert.rejects(call(page, 'restoreBackup', invalidBackup, password, 'RESTAURAR'), /vínculo patient/);
        assert.equal((await call(page, 'getAll', 'Patients')).length, 1);
        await call(page, 'commit', [{ store: 'Tasks', id: 'dangling-reference', delete: true }]);
        await call(page, 'commit', [{ store: 'Tasks', id: 'unknown-shape', value: { id: 'unknown-shape', name: 'Formato invalido' } }]);
        const unknownShape = await call(page, 'exportBackup');
        await assert.rejects(call(page, 'previewBackup', unknownShape, password), /campos/);
        await call(page, 'commit', [{ store: 'Tasks', id: 'unknown-shape', delete: true }]);
    });
    await run('Restoring same vault invalidates other tab sessions despite matching record versions', async () => {
        await call(page, 'restoreBackup', backup, password, 'RESTAURAR');
        await assert.rejects(call(concurrent, 'getAll', 'Patients'), /restaurado em outra aba/);
        assert.equal((await call(concurrent, 'status')).unlocked, false);
    });
    await run('Configured inactivity timeout locks automatically and emits the UI clearing event', async () => {
        const idleContext = await browser.newContext();
        const idlePage = await idleContext.newPage();
        await idlePage.clock.install();
        await idlePage.goto(baseUrl);
        await call(idlePage, 'create', password);
        await call(idlePage, 'setIdleTimeout', 1);
        await idlePage.evaluate(() => {
            window.inactivityLockEvents = 0;
            window.addEventListener('isis-vault-locked', () => { window.inactivityLockEvents++; });
        });
        await idlePage.clock.fastForward(61000);
        assert.equal((await call(idlePage, 'status')).unlocked, false);
        assert.ok(await idlePage.evaluate(() => window.inactivityLockEvents > 0));
        await assert.rejects(call(idlePage, 'getAll', 'Patients'), /Desbloqueie/);
        await idleContext.close();
    });
    await writeFile(`TestResults/browser/infrastructure-${process.env.BROWSER_ENGINE || 'chromium'}.json`, JSON.stringify({ engine: process.env.BROWSER_ENGINE || 'chromium', results }, null, 2));
    console.log(`${results.length} infrastructure browser checks passed.`);
} catch (cause) {
    await page.screenshot({ path: 'TestResults/browser/infrastructure-failure.png', fullPage: true });
    await writeFile('TestResults/browser/infrastructure.json', JSON.stringify({ results, failure: cause.message }, null, 2));
    throw cause;
} finally {
    await browser.close();
}
