import assert from 'node:assert/strict';
import { createAccountSession } from '../src/IsisFlow.Infrastructure/wwwroot/account-session.js';
const project = 'hvfvetprmcteajibwgxq', owner = '11111111-1111-4111-8111-111111111111';
const clinic = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const oldPassword = 'Ficticia-Senha-Antiga-2026!', newPassword = 'Ficticia-Senha-Nova-2026!';
let server, loggedIn = true, failAuth = false, failFinalize = false, passwordApplied = false;
const auth = {
    identity: () => loggedIn ? { owner } : null,
    lock: () => { loggedIn = false; },
    async rpc(name, p) {
        if (!loggedIn) throw new Error('login required');
        if (name === 'clinic_context') return { owner, clinic, role: 'owner' };
        if (name === 'clinic_snapshot') return structuredClone(server ?? null);
        if (name === 'clinic_initialize') {
            server ??= { owner, clinic, vault: p.p_vault, key: structuredClone(p.p_key), revision: 0 };
            return structuredClone(server);
        }
        if (name === 'clinic_replace_key') {
            assert.deepEqual(p.p_expected, server.key);
            if (failFinalize && !p.p_replacement.pending) throw new Error('response interrupted');
            server.key = structuredClone(p.p_replacement);
            return null;
        }
        throw new Error('unknown RPC');
    },
    async updateAuthenticationPassword() {
        if (failAuth) throw new Error('network interrupted before Auth');
        passwordApplied = true;
    }
};
const session = createAccountSession(auth, { project });
const setup = await session.open(oldPassword);
assert.equal(setup.needsRecoveryConfirmation,true);
assert.equal(server,undefined);
await assert.rejects(session.confirmRecoveryCode('invalid'));
await session.confirmRecoveryCode(setup.recoveryCode);
const value = { id:'patient-1', fields:{ name:'Paciente fictícia' } };
const args = ['Patients', value.id, 1];
const envelope = await session.encrypt(...args,value);
failAuth = true;
await assert.rejects(session.passwordChange(oldPassword,newPassword));
assert.ok(server.key.pending);
assert.equal(passwordApplied,false);
session.lock(); loggedIn = true;
await session.open(oldPassword);
assert.deepEqual(await session.decrypt(...args,envelope),value);
failAuth = false; failFinalize = true;
await assert.rejects(session.passwordChange(oldPassword,newPassword));
assert.equal(passwordApplied,true);
session.lock(); loggedIn = true;
await session.open(newPassword);
assert.deepEqual(await session.decrypt(...args,envelope),value);
failFinalize = false;
await session.passwordChange(newPassword,oldPassword);
assert.equal(server.key.pending,undefined);
session.lock(); loggedIn = true;
await assert.rejects(session.open(newPassword));
await assert.rejects(session.decrypt(...args,envelope));
// E-mail authentication by itself does not grant access to clinical records.
await assert.rejects(session.recover('00'.repeat(32),newPassword));
await assert.rejects(session.decrypt(...args,envelope));
await session.recover(setup.recoveryCode,newPassword);
assert.deepEqual(await session.decrypt(...args,envelope),value);
session.lock();
assert.equal(session.identity(),null);
await assert.rejects(session.decrypt(...args,envelope));
await session.openOffline(newPassword, { ...server, owner, clinic });
assert.equal(session.identity().offline, true);
assert.deepEqual(await session.decrypt(...args,envelope),value);
await assert.rejects(session.passwordChange(newPassword,oldPassword));
session.lock();
await assert.rejects(session.openOffline(newPassword, { ...server, owner, clinic: owner }));
console.log('PASS: confirmação de recuperação, senha interrompida antes/depois do Auth, reabertura e recuperação preservando registros.');
