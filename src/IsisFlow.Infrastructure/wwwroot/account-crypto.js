// Protocol v1 remains readable for migration. Protocol v2 scopes clinical records
// to the clinic and wraps its random key separately for the authenticated owner.
// The authentication credential and encryption password are domain-separated.
const text = new TextEncoder();
const ITERATIONS = 600000;
const MAX_BYTES = 16 * 1024 * 1024;
function bytes(value) { return text.encode(value); }
function base64(value) {
    let output = '';
    for (let offset = 0; offset < value.length; offset += 8192)
        output += String.fromCharCode(...value.subarray(offset, offset + 8192));
    return btoa(output);
}
function decode(value, maximum = MAX_BYTES) {
    if (typeof value !== 'string' || value.length > Math.ceil(maximum / 3) * 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new Error('Envelope inválido.');
    const result = Uint8Array.from(atob(value), character => character.charCodeAt(0));
    if (result.length > maximum || base64(result) !== value) throw new Error('Envelope inválido.');
    return result;
}
function scope(project, owner) {
    if (!/^[a-z]{20}$/.test(project) || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(owner)) throw new Error('Conta inválida.');
    return `isis-account/v1/${project}/${owner}`;
}
function passwordCheck(password) {
    if (typeof password !== 'string' || password.length < 12 || password.length > 1024) throw new Error('Use uma senha entre 12 e 1024 caracteres.');
}
async function passwordKey(password, salt) {
    passwordCheck(password);
    const material = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt }, material,
        { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, plain, aad) {
    if (plain.length > MAX_BYTES) throw new Error('Conteúdo excede o limite.');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv: base64(iv), data: base64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(aad) }, key, plain))) };
}
async function unseal(key, envelope, aad) {
    const iv = decode(envelope?.iv, 12);
    if (iv.length !== 12) throw new Error('Envelope inválido.');
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: bytes(aad) }, key, decode(envelope.data, MAX_BYTES + 16)));
}
async function dataKey(raw) {
    if (raw.length !== 32) throw new Error('Chave inválida.');
    return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
async function recoveryKey(code, context) {
    const clean = typeof code === 'string' ? code.replace(/[\s-]/g, '').toLowerCase() : '';
    if (!/^[a-f0-9]{64}$/.test(clean)) throw new Error('Código de recuperação inválido.');
    const raw = Uint8Array.from(clean.match(/../g), pair => parseInt(pair, 16));
    try {
        const material = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
        return await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: bytes(context), info: bytes('recovery-wrapper') }, material,
            { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    } finally { raw.fill(0); }
}
function validate(bundle, project, owner) {
    const context = scope(project, owner);
    if (bundle?.protocol !== 1 || bundle.project !== project || bundle.owner !== owner || bundle.iterations !== ITERATIONS || decode(bundle.salt, 32).length !== 32)
        throw new Error('Chave de outra conta ou formato incompatível.');
    return context;
}
export async function authenticationCredential(project, password) {
    if (!/^[a-z]{20}$/.test(project)) throw new Error('Projeto inválido.');
    passwordCheck(password);
    const material = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveBits']);
    const result = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS,
        salt: bytes(`isis-account/v1/${project}/authentication-only`) }, material, 256));
    try { return base64(result); } finally { result.fill(0); }
}
export async function createAccountKey(project, owner, password) {
    const context = scope(project, owner);
    passwordCheck(password);
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const code = Array.from(secret, byte => byte.toString(16).padStart(2, '0')).join('').match(/.{8}/g).join('-');
    secret.fill(0);
    const salt = crypto.getRandomValues(new Uint8Array(32));
    try {
        const bundle = { protocol: 1, project, owner, iterations: ITERATIONS, salt: base64(salt),
            password: await seal(await passwordKey(password, salt), raw, `${context}/password`),
            recovery: await seal(await recoveryKey(code, context), raw, `${context}/recovery`) };
        return { bundle, recoveryCode: code, key: await dataKey(raw) };
    } finally { raw.fill(0); }
}
export async function openAccountKey(bundle, project, owner, password) {
    const context = validate(bundle, project, owner);
    const raw = await unseal(await passwordKey(password, decode(bundle.salt, 32)), bundle.password, `${context}/password`);
    try { return await dataKey(raw); } finally { raw.fill(0); }
}
export async function changeAccountPassword(bundle, project, owner, oldPassword, newPassword) {
    const context = validate(bundle, project, owner);
    const raw = await unseal(await passwordKey(oldPassword, decode(bundle.salt, 32)), bundle.password, `${context}/password`);
    try { return await replacePassword(bundle, raw, context, newPassword); } finally { raw.fill(0); }
}
export async function recoverAccountKey(bundle, project, owner, recoveryCode, newPassword) {
    const context = validate(bundle, project, owner);
    const raw = await unseal(await recoveryKey(recoveryCode, context), bundle.recovery, `${context}/recovery`);
    try { return { bundle: await replacePassword(bundle, raw, context, newPassword), key: await dataKey(raw) }; }
    finally { raw.fill(0); }
}
async function replacePassword(bundle, raw, context, password) {
    const salt = crypto.getRandomValues(new Uint8Array(32));
    return { ...bundle, salt: base64(salt), password: await seal(await passwordKey(password, salt), raw, `${context}/password`) };
}
function recordContext(project, owner, collection, id, version) {
    if (!/^[A-Za-z]{1,40}$/.test(collection) || !/^[a-zA-Z0-9_-]{1,100}$/.test(id) || !Number.isSafeInteger(version) || version < 1)
        throw new Error('Identidade de registro inválida.');
    return `${scope(project, owner)}/record/${collection}/${id}/${version}`;
}
export async function encryptAccountRecord(key, project, owner, collection, id, version, value) {
    const aad = recordContext(project, owner, collection, id, version);
    const plain = bytes(JSON.stringify(value));
    try { return await seal(key, plain, aad); } finally { plain.fill(0); }
}
export async function decryptAccountRecord(key, project, owner, collection, id, version, envelope) {
    const plain = await unseal(key, envelope, recordContext(project, owner, collection, id, version));
    try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plain)); } finally { plain.fill(0); }
}

function clinicScope(project, clinic, keyVersion = 1) {
    scope(project, clinic); // Reuse strict project/UUID validation.
    if (!Number.isSafeInteger(keyVersion) || keyVersion < 1) throw new Error('Versão de chave inválida.');
    return `isis-clinic/v2/${project}/${clinic}/key/${keyVersion}`;
}
function clinicWrapper(bundle, project, clinic, owner) {
    scope(project, owner);
    if (bundle?.protocol !== 2 || bundle.project !== project || bundle.clinic !== clinic || bundle.owner !== owner
        || bundle.iterations !== ITERATIONS || decode(bundle.salt,32).length !== 32)
        throw new Error('Chave de outra clínica, usuário ou formato incompatível.');
    return `${clinicScope(project,clinic,bundle.keyVersion)}/member/${owner}`;
}
export async function createClinicKey(project, clinic, owner, password) {
    scope(project,owner);
    const context = `${clinicScope(project,clinic)}/member/${owner}`;
    passwordCheck(password);
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const code = Array.from(secret, byte=>byte.toString(16).padStart(2,'0')).join('').match(/.{8}/g).join('-');
    secret.fill(0);
    const salt = crypto.getRandomValues(new Uint8Array(32));
    try {
        const bundle = {protocol:2,project,clinic,owner,keyVersion:1,iterations:ITERATIONS,salt:base64(salt),
            password:await seal(await passwordKey(password,salt),raw,`${context}/password`),
            recovery:await seal(await recoveryKey(code,context),raw,`${context}/recovery`)};
        return {bundle,recoveryCode:code,key:await dataKey(raw)};
    } finally {raw.fill(0);}
}
export async function openClinicKey(bundle, project, clinic, owner, password) {
    const context=clinicWrapper(bundle,project,clinic,owner);
    const raw=await unseal(await passwordKey(password,decode(bundle.salt,32)),bundle.password,`${context}/password`);
    try{return await dataKey(raw);}finally{raw.fill(0);}
}
export async function changeClinicPassword(bundle, project, clinic, owner, oldPassword, newPassword) {
    const context=clinicWrapper(bundle,project,clinic,owner);
    const raw=await unseal(await passwordKey(oldPassword,decode(bundle.salt,32)),bundle.password,`${context}/password`);
    try{return await replacePassword(bundle,raw,context,newPassword);}finally{raw.fill(0);}
}
export async function recoverClinicKey(bundle, project, clinic, owner, code, newPassword) {
    const context=clinicWrapper(bundle,project,clinic,owner);
    const raw=await unseal(await recoveryKey(code,context),bundle.recovery,`${context}/recovery`);
    try{return {bundle:await replacePassword(bundle,raw,context,newPassword),key:await dataKey(raw)};}
    finally{raw.fill(0);}
}
function clinicRecordContext(project, clinic, collection, id, version, keyVersion) {
    recordContext(project,clinic,collection,id,version); // Validate record identity.
    return `${clinicScope(project,clinic,keyVersion)}/record/${collection}/${id}/${version}`;
}
export async function encryptClinicRecord(key, project, clinic, collection, id, version, value, keyVersion=1) {
    const aad=clinicRecordContext(project,clinic,collection,id,version,keyVersion);
    const plain=bytes(JSON.stringify(value));
    try{return await seal(key,plain,aad);}finally{plain.fill(0);}
}
export async function decryptClinicRecord(key, project, clinic, collection, id, version, envelope, keyVersion=1) {
    const plain=await unseal(key,envelope,clinicRecordContext(project,clinic,collection,id,version,keyVersion));
    try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));}finally{plain.fill(0);}
}
