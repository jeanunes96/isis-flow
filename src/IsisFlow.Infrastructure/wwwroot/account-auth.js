import { authenticationCredential } from './account-crypto.js';

// Tokens stay in memory, including during a one-time same-tab reload handoff.
// Requests are never cached and cannot follow redirects to a different origin.
export function createAccountAuth(config, transport = globalThis.fetch.bind(globalThis)) {
    if (!/^[a-z]{20}$/.test(config.project) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)
        || config.redirect !== 'https://isis-flow.pages.dev/') throw new Error('Configuração de conta inválida.');
    const origin = `https://${config.project}.supabase.co`;
    let session;
    let generation = 0;
    let refreshing;
    const controllers = new Set();
    function emailAddress(email) {
        if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
            throw new Error('Informe um e-mail válido.');
        return email.trim().toLowerCase();
    }
    function clear() {
        generation++;
        session = undefined;
        refreshing = undefined;
        for (const controller of controllers) controller.abort();
        controllers.clear();
    }
    function check(epoch) {
        if (epoch !== generation) throw new Error('A sessão foi encerrada. Entre novamente.');
    }
    async function request(path, body, { token, method = 'POST', epoch = generation } = {}) {
        const controller = new AbortController();
        controllers.add(controller);
        const timeout = setTimeout(() => controller.abort(), 30000);
        try {
            const response = await transport(origin + path, {
                method, headers: { apikey: config.publishableKey, 'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                body: body === undefined ? undefined : JSON.stringify(body),
                credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal
            });
            check(epoch);
            if (!response.ok) {
                // Do not relay provider responses: they can echo identifiers or inputs.
                if (response.status === 429) throw new Error('Muitas tentativas. Aguarde alguns minutos.');
                if (response.status >= 500) throw new Error('Serviço indisponível. Seus dados locais continuam preservados.');
                throw new Error('Não foi possível confirmar o acesso. Confira os dados ou solicite ajuda ao administrador.');
            }
            const result = response.status === 204 ? null : await response.json();
            check(epoch);
            return result;
        } catch (error) {
            check(epoch);
            if (error?.name === 'AbortError' || error instanceof TypeError) throw new Error('Não foi possível conectar. Verifique a internet e tente novamente.');
            throw error;
        } finally { clearTimeout(timeout); controllers.delete(controller); }
    }
    function accept(result, epoch, expectedOwner) {
        check(epoch);
        if (typeof result?.access_token !== 'string' || typeof result.refresh_token !== 'string'
            || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(result.user?.id)
            || !Number.isFinite(result.expires_in) || result.expires_in <= 0
            || (expectedOwner && result.user.id !== expectedOwner)) {
            clear();
            throw new Error('Resposta de autenticação inválida. Entre novamente.');
        }
        session = { access: result.access_token, refresh: result.refresh_token, owner: result.user.id,
            email: result.user.email, expires: Date.now() + result.expires_in * 1000 };
        return identity();
    }
    function identity() { return session ? { owner: session.owner, email: session.email } : null; }
    function resume(previous) {
        if (!previous?.access || !previous.refresh || !previous.owner || !Number.isFinite(previous.expires))
            throw new Error('Sessão indisponível. Entre novamente.');
        clear();
        session = { ...previous };
    }
    async function token() {
        if (!session) throw new Error('Entre na sua conta para continuar.');
        if (session.expires > Date.now() + 60000) return session.access;
        if (!refreshing) {
            const epoch = generation, previous = session;
            refreshing = request('/auth/v1/token?grant_type=refresh_token', { refresh_token: previous.refresh }, { epoch })
                .then(result => { accept(result, epoch, previous.owner); return session.access; })
                .catch(error => { if (epoch === generation) clear(); throw error; })
                .finally(() => { if (epoch === generation) refreshing = undefined; });
        }
        return refreshing;
    }
    async function signIn(email, password) {
        clear();
        const epoch = generation;
        const address = emailAddress(email);
        const credential = await authenticationCredential(config.project, password);
        check(epoch);
        return accept(await request('/auth/v1/token?grant_type=password', { email: address, password: credential }, { epoch }), epoch);
    }
    async function signUp(email, password) {
        if (config.accountProvisioning === 'managed') throw new Error('A conta da clínica é criada pelo administrador. Não há cadastro público.');
        clear();
        const epoch = generation;
        const address = emailAddress(email);
        const credential = await authenticationCredential(config.project, password);
        check(epoch);
        const result = await request(`/auth/v1/signup?redirect_to=${encodeURIComponent(config.redirect)}`,
            { email: address, password: credential }, { epoch });
        if (result?.access_token) accept(result, epoch);
        // Same response for existing addresses; avoids account enumeration in the UI.
        return { confirmationRequired: !session };
    }
    async function requestRecovery(email) {
        if (config.emailRecoveryEnabled === false) throw new Error('Solicite a redefinição do acesso ao administrador. O código de recuperação também será necessário para abrir seus dados.');
        await request(`/auth/v1/recover?redirect_to=${encodeURIComponent(config.redirect)}`, { email: emailAddress(email) });
    }
    async function verifyEmailCode(email, code, type) {
        if (config.emailRecoveryEnabled === false) throw new Error('Esta instalação não utiliza códigos enviados por e-mail.');
        if (!['signup', 'recovery'].includes(type) || !/^\d{6,10}$/.test(code)) throw new Error('Confira o código enviado por e-mail.');
        clear();
        const epoch = generation;
        return accept(await request('/auth/v1/verify', { email: emailAddress(email), token: code, type }, { epoch }), epoch);
    }
    async function rpc(name, payload) {
        if (!/^clinic_[a-z_]+$/.test(name)) throw new Error('Operação inválida.');
        const epoch = generation;
        const access = await token();
        check(epoch);
        return request(`/rest/v1/rpc/${name}`, payload, { token: access, epoch });
    }
    async function updateAuthenticationPassword(password) {
        // Caller must stage both old/new encrypted wrappers before this mutation.
        const epoch = generation;
        const credential = await authenticationCredential(config.project, password);
        check(epoch);
        const access = await token();
        check(epoch);
        await request('/auth/v1/user', { password: credential }, { token: access, method: 'PUT', epoch });
    }
    async function signOut() {
        const previous = session;
        clear(); // Local access ends even if revoking the remote session fails offline.
        if (!previous) return { revoked: true };
        try {
            await request('/auth/v1/logout?scope=local', undefined, { token: previous.access });
            return { revoked: true };
        } catch { return { revoked: false }; }
    }
    return Object.freeze({ signIn, signUp, requestRecovery, verifyEmailCode, rpc,
        updateAuthenticationPassword, signOut, lock: clear, identity, resume,
        handoff: () => session ? { ...session } : null });
}
