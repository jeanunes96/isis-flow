import Dexie from './vendor/dexie.mjs';
import { validateClinicalRelations } from './backup-validation.js';

// All persistent clinical content is AES-GCM encrypted before IndexedDB writes.
const DATABASE = 'isis-flow';
const SCHEMA = 1;
const ITERATIONS = 600000;
const MAX_BACKUP_BYTES = 128 * 1024 * 1024;
const STORES = Object.freeze([
    'Patients', 'Appointments', 'ClinicalRecords', 'ClinicalRecordRevisions',
    'AnamnesisTemplates', 'AnamnesisResponses', 'ConsentTemplates', 'SignedDocuments',
    'Procedures', 'ProcedureSessions', 'FacialMappings', 'Photos', 'TreatmentPlans',
    'Quotes', 'FinancialTransactions', 'PaymentInstallments', 'Products', 'ProductBatches',
    'InventoryMovements', 'Suppliers', 'Tasks', 'AuditEvents', 'Settings', 'BackupMetadata'
]);
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const versions = new Map();
let databasePromise;
let activeKey;
let activeHeader;
let generation = 0;
let activityAt = Date.now();
let idleTimeoutMinutes = 5;
let lastExportAt;
let failedAttempts = 0;
let nextUnlockAt = 0;

function error(message) { return new Error(message); }
function bytesToBase64(bytes) {
    let result = '';
    for (let offset = 0; offset < bytes.length; offset += 8192)
        result += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    return btoa(result);
}
function fromBase64(text, maxLength = MAX_BACKUP_BYTES) {
    if (typeof text !== 'string' || text.length > maxLength * 1.4)
        throw error('Arquivo ou conteúdo criptografado inválido.');
    return Uint8Array.from(atob(text), character => character.charCodeAt(0));
}
function randomBase64(length) { return bytesToBase64(crypto.getRandomValues(new Uint8Array(length))); }
function checkStore(store) {
    if (!STORES.includes(store)) throw error('Coleção de dados desconhecida.');
}
function checkId(id) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id))
        throw error('Identificador de registro inválido.');
}
function requireUnlocked() {
    if (!activeKey || !activeHeader) throw error('Desbloqueie o ISIS Flow para continuar.');
    return { key: activeKey, header: activeHeader, generation };
}
function verifySession(session) {
    if (!activeKey || session.generation !== generation)
        throw error('A sessão foi bloqueada. Desbloqueie e repita a operação.');
}
function mapStorageError(cause) {
    if (cause?.name === 'QuotaExceededError') return error('Armazenamento cheio. Exporte um backup e libere espaço no dispositivo.');
    if (cause?.name === 'InvalidStateError' || cause?.name === 'SecurityError')
        return error('O armazenamento local está indisponível neste navegador.');
    return cause instanceof Error ? cause : error('Não foi possível concluir a operação local.');
}
function openDatabase() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
        if (!globalThis.indexedDB || !globalThis.crypto?.subtle) {
            reject(error('Este navegador precisa oferecer IndexedDB e Web Crypto em uma origem segura.'));
            return;
        }
        const dexie = new Dexie(DATABASE);
        // Dexie multiplies schema versions by ten. Version 0.1 preserves the
        // native IndexedDB v1 created by the initial local proof of concept.
        dexie.version(SCHEMA / 10).stores(Object.fromEntries(['_meta', ...STORES].map(name => [name, 'id'])));
        dexie.on('blocked', () => reject(error('Feche outras abas do ISIS Flow para atualizar o armazenamento.')));
        dexie.on('versionchange', () => { lock(); dexie.close(); databasePromise = undefined; });
        dexie.open().then(() => resolve(dexie.backendDB())).catch(cause => reject(mapStorageError(cause)));
    }).catch(cause => { databasePromise = undefined; throw mapStorageError(cause); });
    return databasePromise;
}
async function snapshot(stores) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(['_meta', ...stores], 'readonly');
        const result = { tables: {} };
        const header = tx.objectStore('_meta').get('vault');
        header.onsuccess = () => { result.header = header.result; };
        for (const store of stores) {
            const request = tx.objectStore(store).getAll();
            request.onsuccess = () => { result.tables[store] = request.result; };
        }
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(mapStorageError(tx.error));
        tx.onerror = () => {};
    });
}
async function derive(password, salt, iterations) {
    if (typeof password !== 'string' || password.length > 1024) throw error('Senha inválida.');
    const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: fromBase64(salt, 32), iterations, hash: 'SHA-256' },
        material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encrypt(key, value, aad) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = encoder.encode(JSON.stringify(value));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(aad) }, key, plain);
    return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(cipher)) };
}
async function decrypt(key, envelope, aad) {
    if (!envelope || fromBase64(envelope.iv, 12).length !== 12) throw error('Conteúdo criptografado inválido.');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv, 12), additionalData: encoder.encode(aad) },
        key, fromBase64(envelope.data));
    return JSON.parse(decoder.decode(plain));
}
function recordAad(header, store, id, version) { return `${header.vaultId}/${store}/${id}/${version}`; }
function validateHeader(header) {
    if (!header || header.schemaVersion !== SCHEMA || typeof header.vaultId !== 'string' ||
        !Number.isSafeInteger(header.revision) || header.revision < 0 || header.iterations !== ITERATIONS ||
        fromBase64(header.salt, 32).length !== 32)
        throw error('Formato ou versão do cofre incompatível.');
}
export async function status() {
    const { header } = await snapshot([]);
    if (header) validateHeader(header);
    if (activeHeader && (header?.vaultId !== activeHeader.vaultId || header?.epoch !== activeHeader.epoch)) lock();
    return { exists: !!header, unlocked: !!activeKey, schemaVersion: SCHEMA, revision: header?.revision ?? 0 };
}
export async function create(password) {
    if (typeof password !== 'string' || password.length < 12)
        throw error('Use uma senha mestra com pelo menos 12 caracteres. Guarde-a em local seguro.');
    const header = { id: 'vault', vaultId: crypto.randomUUID(), epoch: crypto.randomUUID(), schemaVersion: SCHEMA, revision: 0,
        salt: randomBase64(32), iterations: ITERATIONS, createdAt: new Date().toISOString() };
    const key = await derive(password, header.salt, header.iterations);
    header.verifier = await encrypt(key, { marker: 'ISIS-FLOW-VAULT', vaultId: header.vaultId }, `${header.vaultId}/verifier`);
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
        const tx = db.transaction('_meta', 'readwrite');
        tx.objectStore('_meta').add(header);
        tx.oncomplete = resolve;
        tx.onabort = () => reject(error('Já existe um cofre neste dispositivo ou o armazenamento está indisponível.'));
        tx.onerror = () => {};
    });
    generation++;
    activeKey = key;
    activeHeader = header;
    activityAt = Date.now();
}
export async function unlock(password) {
    if (Date.now() < nextUnlockAt) throw error('Aguarde alguns segundos antes de tentar novamente.');
    const { header } = await snapshot([]);
    if (!header) throw error('Configure primeiro a senha mestra.');
    validateHeader(header);
    const key = await derive(password, header.salt, header.iterations);
    try {
        const verifier = await decrypt(key, header.verifier, `${header.vaultId}/verifier`);
        if (verifier.marker !== 'ISIS-FLOW-VAULT' || verifier.vaultId !== header.vaultId) throw error('Invalid verifier');
    } catch {
        failedAttempts++;
        nextUnlockAt = Date.now() + Math.min(30000, 1000 * 2 ** Math.min(failedAttempts - 1, 5));
        throw error('Senha incorreta ou cofre danificado.');
    }
    generation++;
    versions.clear();
    activeKey = key;
    activeHeader = header;
    failedAttempts = 0;
    nextUnlockAt = 0;
    activityAt = Date.now();
}
export function lock(emitEvent = true) {
    activeKey = undefined;
    activeHeader = undefined;
    lastExportAt = undefined;
    versions.clear();
    generation++;
    if (emitEvent) globalThis.dispatchEvent?.(new CustomEvent('isis-vault-locked'));
}
export function setIdleTimeout(minutes) {
    requireUnlocked();
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60)
        throw error('O bloqueio por inatividade deve ser entre 1 e 60 minutos.');
    idleTimeoutMinutes = minutes;
    activityAt = Date.now();
}
export async function getAll(store) {
    return (await getSnapshot([store]))[store];
}
export async function getSnapshot(stores) {
    if (!Array.isArray(stores) || new Set(stores).size !== stores.length) throw error('Coleções inválidas.');
    stores.forEach(checkStore);
    const session = requireUnlocked();
    const data = await snapshot(stores);
    if (data.header.vaultId !== session.header.vaultId || data.header.epoch !== session.header.epoch) { lock(); throw error('O cofre foi restaurado em outra aba. Desbloqueie novamente.'); }
    const result = {};
    const readVersions = new Map();
    for (const store of stores) {
        result[store] = [];
        for (const entry of data.tables[store]) {
            result[store].push(await decrypt(session.key, entry.envelope, recordAad(session.header, store, entry.id, entry.version)));
            readVersions.set(`${store}/${entry.id}`, entry.version);
        }
    }
    verifySession(session);
    for (const store of stores)
        for (const route of versions.keys())
            if (route.startsWith(`${store}/`)) versions.delete(route);
    for (const [route, version] of readVersions) versions.set(route, version);
    return result;
}
export async function get(store, id) {
    checkId(id);
    const rows = await getAll(store);
    return rows.find(row => String(row.id ?? row.Id) === id) ?? null;
}
export async function commit(mutations) {
    const session = requireUnlocked();
    if (!Array.isArray(mutations) || mutations.length < 1 || mutations.length > 10000)
        throw error('A operação deve conter entre 1 e 10.000 alterações.');
    const unique = new Set();
    const prepared = [];
    // Reference validation and the write share a revision guard. Another tab
    // cannot create a map between checking references and deleting its photo.
    let photoRevision;
    if (mutations.some(m => m.store === 'Photos' && m.delete || m.store === 'FacialMappings' && !m.delete)) {
        const data = await snapshot(STORES), plain = {};
        photoRevision = data.header.revision;
        for (const store of STORES) {
            plain[store] = [];
            for (const row of data.tables[store]) plain[store].push(await decrypt(session.key, row.envelope, recordAad(data.header, store, row.id, row.version)));
        }
        for (const change of mutations.filter(m => m.store === 'Photos' && m.delete)) {
            for (const store of ['FacialMappings','ClinicalRecords','ClinicalRecordRevisions','SignedDocuments','AnamnesisResponses']) {
                if (plain[store].some(row => Object.entries(row.fields ?? row.Fields ?? {}).some(([key,value]) =>
                    value === change.id || ['canonicalPayload','attachments'].includes(key) && typeof value === 'string' && value.includes(change.id))))
                    throw error('Esta fotografia está vinculada a um registro clínico e deve ser preservada.');
            }
        }
        for (const change of mutations) {
            checkStore(change.store);
            plain[change.store] = plain[change.store].filter(row => String(row.id ?? row.Id) !== change.id);
            if (!change.delete) plain[change.store].push(change.value);
        }
        validateClinicalRelations(plain);
        verifySession(session);
    }
    for (const mutation of mutations) {
        checkStore(mutation.store);
        checkId(mutation.id);
        const route = `${mutation.store}/${mutation.id}`;
        if (unique.has(route)) throw error('A mesma operação contém alterações duplicadas.');
        unique.add(route);
        const expected = mutation.expectedVersion ?? versions.get(route) ?? 0;
        if (!Number.isSafeInteger(expected) || expected < 0) throw error('Versão de registro inválida.');
        if (!mutation.delete && (!mutation.value || typeof mutation.value !== 'object' || Array.isArray(mutation.value)))
            throw error('O registro deve ser um objeto.');
        if (!mutation.delete && String(mutation.value.id ?? mutation.value.Id) !== mutation.id)
            throw error('O identificador do registro não corresponde ao conteúdo.');
        if (mutation.delete && ['ClinicalRecords', 'ClinicalRecordRevisions', 'SignedDocuments', 'AuditEvents'].includes(mutation.store))
            throw error('Registros clínicos finalizados e históricos devem ser preservados.');
        const version = expected + 1;
        const envelope = mutation.delete ? null : await encrypt(session.key, mutation.value,
            recordAad(session.header, mutation.store, mutation.id, version));
        prepared.push({ ...mutation, expected, version, envelope });
    }
    verifySession(session);
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
        const names = [...new Set(prepared.map(item => item.store))];
        const tx = db.transaction(['_meta', ...names], 'readwrite');
        let reason;
        const fail = message => { reason = error(message); tx.abort(); };
        const meta = tx.objectStore('_meta');
        const headerRequest = meta.get('vault');
        headerRequest.onsuccess = () => {
            const currentHeader = headerRequest.result;
            if (photoRevision !== undefined && currentHeader?.revision !== photoRevision) {
                fail('Os vínculos das fotografias mudaram em outra operação. Atualize e tente novamente.');
                return;
            }
            if (!activeKey || generation !== session.generation || currentHeader?.vaultId !== session.header.vaultId || currentHeader?.epoch !== session.header.epoch) {
                fail('O cofre foi bloqueado ou substituído. Desbloqueie e tente novamente.');
                return;
            }
            for (const change of prepared) {
                const store = tx.objectStore(change.store);
                const request = store.get(change.id);
                request.onsuccess = () => {
                    const existing = request.result;
                    if ((existing?.version ?? 0) !== change.expected) {
                        fail('Este registro foi alterado em outra operação. Recarregue os dados antes de salvar.');
                        return;
                    }
                    if (existing && ['ClinicalRecordRevisions', 'SignedDocuments', 'AuditEvents'].includes(change.store)) {
                        fail('Históricos e documentos finalizados são imutáveis. Crie uma nova versão.');
                        return;
                    }
                    if (change.delete) store.delete(change.id);
                    else store.put({ id: change.id, version: change.version, envelope: change.envelope });
                };
            }
            meta.put({ ...currentHeader, revision: currentHeader.revision + 1 });
        };
        tx.oncomplete = () => {
            for (const change of prepared) {
                const route = `${change.store}/${change.id}`;
                if (change.delete) versions.delete(route);
                else versions.set(route, change.version);
            }
            resolve();
        };
        tx.onabort = () => reject(reason ?? mapStorageError(tx.error));
        tx.onerror = () => {};
    });
}
export async function exportBackup() {
    const session = requireUnlocked();
    const data = await snapshot(STORES);
    if (data.header.vaultId !== session.header.vaultId || data.header.epoch !== session.header.epoch) throw error('O cofre foi alterado. Desbloqueie novamente.');
    const createdAt = new Date().toISOString();
    const counts = Object.fromEntries(STORES.map(store => [store, data.tables[store].length]));
    const payload = { schemaVersion: SCHEMA, createdAt, counts, tables: data.tables };
    const envelope = await encrypt(session.key, payload, `${data.header.vaultId}/backup/1`);
    verifySession(session);
    const output = JSON.stringify({ format: 'ISISBACKUP', formatVersion: 1, header: data.header, envelope });
    if (encoder.encode(output).length > MAX_BACKUP_BYTES) throw error('O backup excede o limite atual de 128 MB. Reduza o tamanho das novas fotografias.');
    lastExportAt = createdAt;
    return output;
}
async function readBackup(json, password) {
    if (typeof json !== 'string' || json.length > MAX_BACKUP_BYTES || encoder.encode(json).length > MAX_BACKUP_BYTES)
        throw error('O arquivo de backup está vazio ou excede o limite de 128 MB.');
    let file;
    try { file = JSON.parse(json); } catch { throw error('O arquivo não é um backup ISIS Flow válido.'); }
    if (file?.format !== 'ISISBACKUP' || file.formatVersion !== 1) throw error('Formato de backup incompatível.');
    validateHeader(file.header);
    const key = await derive(password, file.header.salt, file.header.iterations);
    let payload;
    try {
        payload = await decrypt(key, file.envelope, `${file.header.vaultId}/backup/1`);
        const verifier = await decrypt(key, file.header.verifier, `${file.header.vaultId}/verifier`);
        if (verifier.marker !== 'ISIS-FLOW-VAULT' || verifier.vaultId !== file.header.vaultId)
            throw error('Verificador inválido.');
    }
    catch { throw error('Senha do backup incorreta ou arquivo alterado.'); }
    if (payload.schemaVersion !== SCHEMA || !Number.isFinite(Date.parse(payload.createdAt)))
        throw error('Versão ou data do backup inválida.');
    let records = 0;
    const counts = {};
    const plaintextTables = {};
    for (const store of STORES) {
        const rows = payload.tables?.[store];
        if (!Array.isArray(rows) || rows.length !== payload.counts?.[store]) throw error('Manifesto do backup inconsistente.');
        const ids = new Set();
        plaintextTables[store] = [];
        for (const row of rows) {
            checkId(row.id);
            if (ids.has(row.id) || !Number.isSafeInteger(row.version) || row.version < 1) throw error('Registro duplicado ou inválido no backup.');
            ids.add(row.id);
            const value = await decrypt(key, row.envelope, recordAad(file.header, store, row.id, row.version));
            if (!value || String(value.id ?? value.Id) !== row.id) throw error('Conteúdo do backup inconsistente.');
            plaintextTables[store].push(value);
        }
        records += rows.length;
        counts[store] = rows.length;
    }
    if (Object.keys(payload.tables).some(name => !STORES.includes(name))) throw error('O backup contém coleções desconhecidas.');
    validateClinicalRelations(plaintextTables);
    return { key, header: file.header, tables: payload.tables, preview: { schemaVersion: SCHEMA, createdAt: payload.createdAt, records, counts } };
}
export async function previewBackup(json, password) { return (await readBackup(json, password)).preview; }
// Read-only migration entry point. Does not unlock the legacy UI, update metadata,
// clear stores or reuse the legacy key for the cloud account.
export async function readMigrationSnapshot(password) {
    const data = await snapshot(STORES);
    if (!data.header) throw error('Não há cofre local para importar neste aparelho.');
    validateHeader(data.header);
    const key = await derive(password, data.header.salt, data.header.iterations);
    const verifier = await decrypt(key, data.header.verifier, `${data.header.vaultId}/verifier`);
    if (verifier.marker !== 'ISIS-FLOW-VAULT' || verifier.vaultId !== data.header.vaultId)
        throw error('Senha incorreta ou cofre danificado.');
    const records = [], plaintext = {};
    for (const store of STORES) {
        plaintext[store] = [];
        for (const row of data.tables[store]) {
            const value = await decrypt(key, row.envelope, recordAad(data.header, store, row.id, row.version));
            if (String(value.id ?? value.Id) !== row.id) throw error('Identidade de registro inconsistente.');
            plaintext[store].push(value);
            records.push({ collection: store, id: row.id, version: row.version, value });
        }
    }
    validateClinicalRelations(plaintext);
    const raw = encoder.encode(JSON.stringify(data));
    const fingerprint = bytesToBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', raw)));
    raw.fill(0);
    return { vault: data.header.vaultId, revision: data.header.revision, fingerprint, records };
}
export async function restoreBackup(json, password, confirmation) {
    if (confirmation !== 'RESTAURAR') throw error('Digite RESTAURAR para confirmar a substituição dos dados locais.');
    const initial = await snapshot([]);
    if (initial.header) requireUnlocked();
    const initialGeneration = generation;
    const backup = await readBackup(json, password);
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
        const tx = db.transaction(['_meta', ...STORES], 'readwrite');
        let reason;
        const meta = tx.objectStore('_meta');
        const request = meta.get('vault');
        request.onsuccess = () => {
            const current = request.result;
            if (generation !== initialGeneration || current?.vaultId !== initial.header?.vaultId || current?.epoch !== initial.header?.epoch || current?.revision !== initial.header?.revision) {
                reason = error('Os dados mudaram durante a validação. Reabra a restauração.');
                tx.abort();
                return;
            }
            for (const name of STORES) {
                const store = tx.objectStore(name);
                store.clear();
                for (const row of backup.tables[name]) store.add(row);
            }
            meta.clear();
            meta.add({ ...backup.header, epoch: crypto.randomUUID(), revision: backup.header.revision + 1 });
        };
        tx.oncomplete = resolve;
        tx.onabort = () => reject(reason ?? mapStorageError(tx.error));
        tx.onerror = () => {};
    });
    lock();
    // Force a new unlock after restore so every UI component clears its prior data.
}
export async function confirmBackupSaved() {
    if (!lastExportAt) throw error('Exporte primeiro um backup e confirme que o arquivo foi salvo fora do aplicativo.');
    const current = await get('BackupMetadata', 'external-backup');
    await commit([{ store: 'BackupMetadata', id: 'external-backup', value: {
        id: 'external-backup', exportedAt: lastExportAt, confirmedAt: new Date().toISOString(), previousExportedAt: current?.exportedAt ?? null
    } }]);
}
export async function storage() {
    const estimate = await navigator.storage?.estimate?.() ?? {};
    const persisted = await navigator.storage?.persisted?.() ?? false;
    const backup = activeKey ? await get('BackupMetadata', 'external-backup') : null;
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0, persisted, lastExternalBackup: backup?.exportedAt ?? null };
}
export async function requestPersistentStorage() { return await navigator.storage?.persist?.() ?? false; }
export function download(filename, content, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename.replace(/[^\p{L}\p{N}_.-]/gu, '_');
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}
for (const event of ['pointerdown', 'keydown', 'touchstart'])
    globalThis.addEventListener?.(event, () => { activityAt = Date.now(); }, { passive: true });
globalThis.addEventListener?.('pagehide', lock);
globalThis.addEventListener?.('visibilitychange', () => {
    if (activeKey && Date.now() - activityAt >= idleTimeoutMinutes * 60 * 1000) lock();
});
setInterval(() => {
    if (activeKey && Date.now() - activityAt >= idleTimeoutMinutes * 60 * 1000) lock();
}, 10000);
