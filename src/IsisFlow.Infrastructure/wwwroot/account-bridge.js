import * as legacy from './vault.js';
import { accountConfig } from './account-config.js';
import { createAccountAuth } from './account-auth.js';
import { createAccountSession } from './account-session.js';
import { createAccountRepository } from './account-repository.js';
import { openAccountCache } from './account-cache.js';
import { accountDevice } from './account-devices.js';

const auth = createAccountAuth(accountConfig), session = createAccountSession(auth,accountConfig);
const sessionLifetimeMs = 60 * 60 * 1000;
const tabStorageKey = 'isis-flow-reload-id';
let repository, source, startedAt=Date.now(), epoch=0, pendingAccess=false, loginEmail='', syncFailed=false;
let reloadId;
const accountChanged=()=>globalThis.dispatchEvent?.(new CustomEvent('isis-account-status-changed'));
function check(stamp) {if(stamp!==epoch)throw new Error('A conta foi bloqueada. Entre novamente.');}
function checkExpiry() {
    if ((repository || pendingAccess) && Date.now() - startedAt >= sessionLifetimeMs) lock();
}
const startSession=()=>{startedAt=Date.now();};
for (const event of ['pointerdown','keydown']) globalThis.addEventListener?.(event,checkExpiry,{passive:true});
globalThis.addEventListener?.('pageshow', checkExpiry);
globalThis.document?.addEventListener('visibilitychange', checkExpiry);
setInterval(checkExpiry, 1000);

function enableReloadHandoff() {
    try {
        reloadId = crypto.randomUUID();
        sessionStorage.setItem(tabStorageKey, reloadId);
    } catch { reloadId = undefined; }
}

function offerReload(event) {
    const worker = globalThis.navigator?.serviceWorker?.controller;
    if (event.persisted || !worker || !reloadId || !repository || Date.now() - startedAt >= sessionLifetimeMs) return;
    try {
        worker.postMessage({ type: 'ISIS_STORE_RELOAD', id: reloadId, startedAt, activity: startedAt, loginEmail,
            authentication: auth.handoff(), account: session.handoff() });
    } catch { /* If the browser cannot transfer the session, require login. */ }
}
// Send before teardown, with pagehide as a fallback on mobile Safari.
globalThis.addEventListener?.('beforeunload', offerReload);
globalThis.addEventListener?.('pagehide', offerReload);

async function takeReloadHandoff() {
    const id = sessionStorage.getItem(tabStorageKey);
    sessionStorage.removeItem(tabStorageKey);
    const worker = globalThis.navigator?.serviceWorker?.controller;
    if (!id || !worker || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return null;
    const channel = new MessageChannel();
    try {
        return await new Promise((resolve, reject) => {
            const timeout = setTimeout(resolve, 5000, null);
            channel.port1.onmessage = event => {
                clearTimeout(timeout);
                resolve(event.data);
            };
            try { worker.postMessage({ type: 'ISIS_TAKE_RELOAD', id }, [channel.port2]); }
            catch (error) { clearTimeout(timeout); reject(error); }
        });
    } finally { channel.port1.close(); }
}

let incoming, claimed = false;
export function prepareReload() {
    if (claimed) return;
    incoming ??= takeReloadHandoff().catch(() => null);
}
export async function resumeAccount() {
    try {
        prepareReload();
        claimed = true;
        const transfer = incoming;
        incoming = undefined;
        const saved = await transfer;
        if (!saved) return false;
        // Version 0.9.1 transfers the last activity timestamp on its first update.
        const start = saved.startedAt ?? saved.activity;
        if (!Number.isFinite(start) || start > Date.now() || Date.now() - start >= sessionLifetimeMs) return false;
        const stamp = epoch;
        startedAt = start;
        loginEmail = saved.loginEmail;
        const offline = saved.account.offline || globalThis.navigator?.onLine === false;
        if (!offline) auth.resume(saved.authentication);
        session.resume({ ...saved.account, offline });
        pendingAccess = true;
        await ready(stamp, false);
        return Boolean(repository);
    } catch {
        clear(false);
        return false;
    }
}
export async function signIn(email,password) {
    clear(false); const stamp=epoch; pendingAccess=true;startSession();loginEmail=email;
    await auth.signIn(email,password);
    const opened=await session.open(password);
    check(stamp);
    if(!opened.needsRecoveryConfirmation) await ready(stamp);
    return opened;
}
async function ready(stamp=epoch, newLogin=true) {
    const next=createAccountRepository({auth,session,config:accountConfig});
    try {await next.open();check(stamp);if(!session.identity()?.offline)await accountDevice(accountConfig.project,loginEmail,session.identity());check(stamp);repository=next;pendingAccess=false;if(newLogin)startSession();checkExpiry();check(stamp);enableReloadHandoff();}
    catch(error){next.close();throw error;}
}
export async function confirmRecovery(code) {const stamp=epoch;await session.confirmRecoveryCode(code);check(stamp);await ready(stamp);}
export async function signInOffline(email,password) {
    clear(false);const stamp=epoch;pendingAccess=true;startSession();
    const device=await accountDevice(accountConfig.project,email);check(stamp);
    if(!device)throw new Error('Entre com internet neste aparelho antes de usar o acesso offline.');
    const cache=await openAccountCache(accountConfig.project,device.owner,()=>stamp===epoch,device.clinic);
    let state;try{state=(await cache.snapshot()).meta.find(row=>row.id==='state');}finally{cache.close();}
    check(stamp);await session.openOffline(password,{...state,owner:device.owner,clinic:device.clinic,vault:device.vault});check(stamp);await ready(stamp);
}
export async function recover(email,password,code,newPassword) {
    clear(false);const stamp=epoch;pendingAccess=true;startSession();loginEmail=email;await auth.signIn(email,password);check(stamp);await session.recover(code,newPassword);check(stamp);await ready(stamp);
}
export async function changePassword(oldPassword,newPassword) {await session.passwordChange(oldPassword,newPassword);await repository.sync();}
export async function accountStatus() {return repository ? {active:true,syncFailed,...await repository.status()} : {active:false,pending:0};}
export async function sync() {
    if(!repository) throw new Error('Entre na conta.');
    const current=repository;
    try {const result=await current.sync();if(repository===current)syncFailed=false;return result;}
    catch(error){if(repository===current)syncFailed=true;throw error;}
    finally {if(repository===current)accountChanged();}
}
export async function previewMigration(password) {
    if(!repository) throw new Error('Entre na conta antes de importar.');
    const stamp=epoch;const copy=await legacy.readMigrationSnapshot(password);check(stamp);source=copy;return repository.previewImport(source);
}
export async function migrate(backupConfirmed) {
    if(!source || !repository) throw new Error('Confira a prévia antes de importar.');
    const result=await repository.importLegacy(source,{backupConfirmed}); source=undefined;return result;
}
function clear(emitEvent) {
    if (reloadId) { try { sessionStorage.removeItem(tabStorageKey); } catch {} }
    reloadId = undefined;
    epoch++;repository?.close();repository=undefined;source=undefined;pendingAccess=false;loginEmail='';syncFailed=false;session.lock();legacy.lock(emitEvent);
}
export function lock() {clear(true);}
export const status=async()=>repository ? {exists:true,unlocked:true,schemaVersion:1,revision:(await repository.status()).revision} : legacy.status();
export const create=password=>legacy.create(password);
export const unlock=password=>legacy.unlock(password);
export function setIdleTimeout(minutes) {
    if(!Number.isInteger(minutes)||minutes<1||minutes>60)throw new Error('O bloqueio por inatividade deve ser entre 1 e 60 minutos.');
    if(!repository)legacy.setIdleTimeout(minutes);
}
export const getAll=store=>repository ? repository.getAll(store) : legacy.getAll(store);
export const getSnapshot=stores=>repository ? repository.getSnapshot(stores) : legacy.getSnapshot(stores);
export const get=(store,id)=>repository ? repository.get(store,id) : legacy.get(store,id);
export async function commit(mutations) {
    if(!repository)return legacy.commit(mutations);
    const current=repository;
    await current.commit(mutations);
    if(repository!==current)return;
    accountChanged();
    if(!session.identity()?.offline && globalThis.navigator?.onLine!==false){
        try {await sync();}
        catch { /* The encrypted local transaction and pending queue remain saved. */ }
    }
}
export const exportBackup=()=>repository ? repository.exportBackup() : legacy.exportBackup();
export const previewBackup=(...args)=>repository ? repository.previewBackup(args[0]) : legacy.previewBackup(...args);
export const restoreBackup=(...args)=>repository ? repository.restoreBackup(args[0],args[2]) : legacy.restoreBackup(...args);
export const confirmBackupSaved=()=>repository ? repository.confirmBackupSaved() : legacy.confirmBackupSaved();
export const storage=async()=>{const result=await legacy.storage();return repository?{...result,lastExternalBackup:await repository.backupDate()}:result;};
export const requestPersistentStorage=()=>legacy.requestPersistentStorage();
export const download=(...args)=>legacy.download(...args);
