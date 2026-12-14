import { createClinicKey, openClinicKey, changeClinicPassword, recoverClinicKey,
    encryptClinicRecord, decryptClinicRecord } from './account-crypto.js';

// Owns the clinical key independently from the authenticated session. An e-mail
// recovery session alone never unlocks encrypted records.
export function createAccountSession(auth, config) {
    let active, setup, generation = 0;
    function clear() { generation++; active = undefined; setup = undefined; auth.lock(); }
    function epochCheck(epoch, owner) {
        if (epoch !== generation || (active?.offline ? active.owner !== owner : auth.identity()?.owner !== owner)) throw new Error('A conta foi bloqueada. Entre novamente.');
    }
    function current() {
        if (!active || (!active.offline && auth.identity()?.owner !== active.owner)) throw new Error('Desbloqueie os dados da sua conta.');
        return active;
    }
    async function open(password) {
        active = undefined;
        setup = undefined;
        const epoch = ++generation, owner = auth.identity()?.owner;
        if (!owner) throw new Error('Entre na sua conta.');
        const membership = await auth.rpc('clinic_context', {});
        epochCheck(epoch, owner);
        if (membership?.owner !== owner || !/^[a-f0-9-]{36}$/.test(membership.clinic)) throw new Error('Clínica não autorizada.');
        const clinic = membership.clinic;
        const snapshot = await auth.rpc('clinic_snapshot', {});
        epochCheck(epoch, owner);
        if (!snapshot) {
            const created = await createClinicKey(config.project, clinic, owner, password);
            epochCheck(epoch, owner);
            setup = { ...created, owner, clinic, vault: crypto.randomUUID() };
            return { needsRecoveryConfirmation: true, recoveryCode: created.recoveryCode };
        }
        if(snapshot.owner!==owner || snapshot.clinic!==clinic) throw new Error('Resposta de outra clínica recusada.');
        let key, bundle = snapshot.key;
        if (bundle.pending) {
            try { key = await openClinicKey(bundle.pending, config.project, clinic, owner, password); }
            catch { /* The old password remains usable if Auth was not changed. */ }
        }
        key ??= await openClinicKey(bundle, config.project, clinic, owner, password);
        epochCheck(epoch, owner);
        active = { key, owner, clinic, vault: snapshot.vault, bundle };
        return { needsRecoveryConfirmation: false, revision: snapshot.revision };
    }
    async function confirmRecoveryCode(code) {
        if (!setup || typeof code !== 'string' || code.replace(/[\s-]/g,'').toLowerCase() !== setup.recoveryCode.replaceAll('-',''))
            throw new Error('Guarde o código fora deste aparelho e digite-o para confirmar.');
        const pending = setup, epoch = generation;
        const result = await auth.rpc('clinic_initialize', { p_vault: pending.vault, p_key: pending.bundle });
        epochCheck(epoch, pending.owner);
        setup = undefined;
        if (result.owner !== pending.owner || result.clinic !== pending.clinic || result.vault !== pending.vault || JSON.stringify(result.key) === '{}')
            throw new Error('Esta conta foi preparada em outro aparelho. Entre novamente com sua senha.');
        // Compare properties semantically: PostgreSQL JSONB reorders object keys.
        if (result.key?.salt !== pending.bundle.salt || result.key?.password?.data !== pending.bundle.password.data)
            throw new Error('A chave desta conta mudou. Entre novamente.');
        active = { key: pending.key, owner: pending.owner, clinic: pending.clinic, vault: result.vault, bundle: result.key };
        return { ready: true };
    }
    async function passwordChange(oldPassword, newPassword) {
        const account = current(), epoch = generation;
        if (account.offline) throw new Error('Conecte-se e entre na conta para alterar a senha.');
        let source = account.bundle;
        if (source.pending) {
            try { await openClinicKey(source.pending, config.project, account.clinic, account.owner, oldPassword); source = source.pending; }
            catch { /* Retry a change that was staged but never reached Auth. */ }
        }
        const replacement = await changeClinicPassword(source, config.project, account.clinic, account.owner, oldPassword, newPassword);
        delete replacement.pending;
        epochCheck(epoch, account.owner);
        return rotate(account, replacement, newPassword, epoch);
    }
    async function rotate(account, replacement, password, epoch) {
        const previous = account.bundle;
        const staged = { ...previous, pending: replacement };
        await auth.rpc('clinic_replace_key', { p_expected: previous, p_replacement: staged });
        epochCheck(epoch, account.owner);
        account.bundle = staged;
        // Never discard either wrapper if this request has an ambiguous outcome.
        await auth.updateAuthenticationPassword(password);
        epochCheck(epoch, account.owner);
        await auth.rpc('clinic_replace_key', { p_expected: staged, p_replacement: replacement });
        epochCheck(epoch, account.owner);
        account.bundle = replacement;
        return { changed: true };
    }
    async function recover(code, newPassword) {
        active = undefined;
        const epoch = ++generation, owner = auth.identity()?.owner;
        if (!owner) throw new Error('Entre primeiro na conta após a redefinição do acesso pelo administrador.');
        const membership = await auth.rpc('clinic_context', {});
        epochCheck(epoch, owner);
        if (membership?.owner !== owner || !/^[a-f0-9-]{36}$/.test(membership.clinic)) throw new Error('Clínica não autorizada.');
        const clinic = membership.clinic;
        const snapshot = await auth.rpc('clinic_snapshot', {});
        epochCheck(epoch, owner);
        if (!snapshot) throw new Error('Esta conta ainda não possui dados criptografados.');
        if(snapshot.owner!==owner || snapshot.clinic!==clinic) throw new Error('Resposta de outra clínica recusada.');
        const restored = await recoverClinicKey(snapshot.key, config.project, clinic, owner, code, newPassword);
        delete restored.bundle.pending;
        epochCheck(epoch, owner);
        const account = { owner, clinic, key: restored.key, vault: snapshot.vault, bundle: snapshot.key };
        await rotate(account, restored.bundle, newPassword, epoch);
        epochCheck(epoch, owner);
        active = account;
        return { recovered: true };
    }
    async function encrypt(collection, id, version, value) {
        const account = current(), epoch = generation;
        const result = await encryptClinicRecord(account.key, config.project, account.clinic, collection, id, version, value);
        epochCheck(epoch, account.owner);
        return result;
    }
    async function openOffline(password, snapshot) {
        clear();
        const epoch = generation;
        if (!snapshot?.owner || !snapshot.clinic || !snapshot.vault || snapshot.key?.protocol !== 2)
            throw new Error('Entre com internet neste aparelho antes de usar o acesso offline.');
        let key;
        if (snapshot.key.pending) {
            try { key = await openClinicKey(snapshot.key.pending, config.project, snapshot.clinic, snapshot.owner, password); }
            catch { /* Pending password change may not have reached Auth. */ }
        }
        key ??= await openClinicKey(snapshot.key, config.project, snapshot.clinic, snapshot.owner, password);
        if (epoch !== generation) throw new Error('A conta foi bloqueada. Entre novamente.');
        active = { key, owner: snapshot.owner, clinic: snapshot.clinic, vault: snapshot.vault, bundle: snapshot.key, offline: true };
        return { ready: true, offline: true, revision: snapshot.revision };
    }
    async function decrypt(collection, id, version, envelope) {
        const account = current(), epoch = generation;
        const result = await decryptClinicRecord(account.key, config.project, account.clinic, collection, id, version, envelope);
        epochCheck(epoch, account.owner);
        return result;
    }
    function identity() { return active ? { owner: current().owner, clinic: active.clinic, vault: active.vault, offline: !!active.offline } : null; }
    function resume(previous) {
        if (!(previous?.key instanceof CryptoKey) || previous.key.extractable || previous.key.algorithm.name !== 'AES-GCM'
            || !previous.owner || !previous.clinic || !previous.vault || (!previous.offline && auth.identity()?.owner !== previous.owner))
            throw new Error('Sessão indisponível. Entre novamente.');
        generation++;
        setup = undefined;
        active = { ...previous };
    }
    return Object.freeze({ open, openOffline, confirmRecoveryCode, passwordChange, recover, encrypt, decrypt,
        identity, lock: clear, resume, handoff: () => ({ ...current() }) });
}
