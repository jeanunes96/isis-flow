import assert from 'node:assert/strict';
import { createAccountAuth } from '../src/IsisFlow.Infrastructure/wwwroot/account-auth.js';
import { accountConfig } from '../src/IsisFlow.Infrastructure/wwwroot/account-config.js';
const owner = '11111111-1111-4111-8111-111111111111';
const password = 'Senha-Ficticia-Teste-2026!';
const requests = [];
let responder = () => new Response(JSON.stringify({ access_token: 'test-access', refresh_token: 'test-refresh',
    expires_in: 3600, user: { id: owner, email: 'ficticia@example.invalid' } }));
const auth = createAccountAuth(accountConfig, async (url, options) => {
    requests.push({ url, options });
    return responder(url, options);
});
assert.throws(() => createAccountAuth({ ...accountConfig, publishableKey: 'sb_secret_forbidden' }));
assert.throws(() => createAccountAuth({ ...accountConfig, redirect: 'https://evil.example/' }));
await assert.rejects(auth.rpc('clinic_snapshot', {}));
await assert.rejects(auth.signIn('invalid', password));
assert.equal(requests.length, 0);
await assert.rejects(auth.signUp('ficticia@example.invalid', password), /administrador/);
await assert.rejects(auth.requestRecovery('ficticia@example.invalid'), /administrador/);
await assert.rejects(auth.verifyEmailCode('ficticia@example.invalid','123456','recovery'), /não utiliza/);
assert.equal(requests.length, 0);
assert.deepEqual(await auth.signIn('ficticia@example.invalid', password), { owner, email: 'ficticia@example.invalid' });
assert.ok(!requests[0].options.body.includes(password));
assert.equal(requests[0].options.cache, 'no-store');
assert.equal(requests[0].options.redirect, 'error');
assert.equal(requests[0].options.credentials, 'omit');
assert.ok(!JSON.stringify(auth.identity()).includes('test-access'));
await auth.rpc('clinic_snapshot', {});
assert.equal(requests.at(-1).options.headers.Authorization, 'Bearer test-access');
auth.lock();
assert.equal(auth.identity(), null);
await assert.rejects(auth.rpc('clinic_snapshot', {}));
// A completed response after lock must not resurrect the account.
let release;
let started;
const waiting = new Promise(resolve => { started = resolve; });
responder = () => { started(); return new Promise(resolve => { release = resolve; }); };
const pending = auth.signIn('ficticia@example.invalid', password);
await waiting;
auth.lock();
release(new Response(JSON.stringify({ access_token: 'late-access', refresh_token: 'late-refresh',
    expires_in: 3600, user: { id: owner } })));
await assert.rejects(pending);
assert.equal(auth.identity(), null);
// Provider errors must not echo sensitive server text.
responder = () => new Response('private-identifier', { status: 400 });
await assert.rejects(auth.signIn('ficticia@example.invalid', password), error => !error.message.includes('private-identifier'));
// Single refresh shared by concurrent RPCs; owner switches fail closed.
let refreshes = 0;
responder = url => {
    if (url.includes('grant_type=refresh_token')) {
        refreshes++;
        return new Response(JSON.stringify({ access_token: 'fresh-access', refresh_token: 'fresh-refresh',
            expires_in: 3600, user: { id: owner } }));
    }
    if (url.includes('grant_type=password')) return new Response(JSON.stringify({ access_token: 'short-access', refresh_token: 'short-refresh',
        expires_in: 1, user: { id: owner } }));
    return new Response('{}');
};
await auth.signIn('ficticia@example.invalid', password);
await Promise.all([auth.rpc('clinic_snapshot', {}), auth.rpc('clinic_snapshot', {})]);
assert.equal(refreshes, 1);
await auth.signIn('ficticia@example.invalid', password);
responder = () => new Response(JSON.stringify({ access_token: 'wrong-access', refresh_token: 'wrong-refresh',
    expires_in: 3600, user: { id: '22222222-2222-4222-8222-222222222222' } }));
await assert.rejects(auth.rpc('clinic_snapshot', {}));
assert.equal(auth.identity(), null);
console.log('PASS: credencial derivada, destino restrito, erros privados, bloqueio concorrente, renovação única e isolamento de sessão.');
