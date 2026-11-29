import * as vault from './vault.js';
const MAX = 90 * 1024 * 1024;
const hex = bytes => [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('');
const hash = text => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(hex);
let running = false;
let paused = false;
let message = 'Informe seu código para ativar o backup diário.';
const day = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
function code(value) {
  const cleaned = value.trim().toLowerCase().replace(/\s/g, '');
  if (!/^[a-f0-9]{64}$/.test(cleaned)) throw new Error('Informe o código de recuperação de 64 caracteres.');
  return cleaned;
}
async function request(key, path = '', options = {}) {
  const response = await fetch('/api/backup' + path, { ...options, cache: 'no-store', credentials: 'omit',
    headers: { ...options.headers, Authorization: 'Bearer ' + code(key) }, signal: AbortSignal.timeout(180000) });
  if (!response.ok) {
    let detail;
    try { detail = (await response.json()).error; } catch { /* Static hosting before activation. */ }
    throw new Error(detail || 'Não foi possível acessar o backup privado. Verifique a conexão e a configuração.');
  }
  return response;
}
export async function list(key) { paused = true; return (await request(key)).json(); }
export async function configure(key) {
  key = code(key);
  await request(key);
  await vault.commit([{ store: 'BackupMetadata', id: 'cloud-settings', value: { id: 'cloud-settings', key } }]);
  paused = false;
  await run(true);
}
export async function state() {
  const status = await vault.status();
  if (!status.unlocked) return { enabled: false, message: 'Desbloqueie o cofre para enviar backups.', lastSuccess: null };
  const settings = await vault.get('BackupMetadata', 'cloud-settings');
  const receipt = await vault.get('BackupMetadata', 'cloud-receipt');
  return { enabled: !!settings, message, lastSuccess: receipt?.createdAt ?? null };
}
export async function run(force = false) {
  if (running) { if (force) throw new Error('Há um backup em andamento. Aguarde a conclusão e tente novamente.'); return; }
  if (paused && !force) return;
  if (!(await vault.status()).unlocked) { if (force) throw new Error('Desbloqueie o cofre antes de enviar o backup.'); return; }
  const settings = await vault.get('BackupMetadata', 'cloud-settings');
  if (!settings) { if (force) throw new Error('Ative primeiro o backup diário com seu código de recuperação.'); return; }
  const receipt = await vault.get('BackupMetadata', 'cloud-receipt');
  if (!force && receipt && day(receipt.createdAt) === day(Date.now())) { message = 'Backup diário confirmado na Cloudflare.'; return; }
  if (!navigator.onLine) { message = 'Backup pendente: será tentado novamente quando houver internet e o cofre estiver aberto.'; if (force) throw new Error(message); return; }
  running = true;
  message = 'Enviando cópia criptografada…';
  try {
    const content = await vault.exportBackup();
    const bytes = new TextEncoder().encode(content);
    if (bytes.byteLength > MAX) throw new Error('O backup ultrapassou 90 MB. Exporte por arquivo enquanto ampliamos o limite online.');
    const sha256 = await hash(content);
    const response = await request(settings.key, '', { method: 'POST', headers: {
      'Content-Type': 'application/octet-stream', 'X-Backup-SHA256': sha256
    }, body: bytes });
    const result = await response.json();
    if (result.sha256 !== sha256 || result.bytes !== bytes.byteLength || !Number.isFinite(Date.parse(result.createdAt)))
      throw new Error('A confirmação do backup não corresponde ao arquivo enviado.');
    const header = JSON.parse(content).header;
    await vault.confirmCloudBackup({ ...result, backupId: result.id, id: 'cloud-receipt' }, header.vaultId, header.epoch);
    message = 'Backup diário confirmado na Cloudflare.';
  } catch (error) {
    message = 'Backup pendente. ' + (error.message || 'Tente novamente com internet.');
    if (force) throw new Error(message);
  } finally { running = false; }
}
export async function downloadBackup(key, id) {
  paused = true;
  const response = await request(key, '/' + encodeURIComponent(id));
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX) throw new Error('Arquivo acima do limite permitido.');
  const content = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  if (await hash(content) !== response.headers.get('X-Backup-SHA256')) throw new Error('Arquivo incompleto ou alterado. Tente baixar novamente.');
  return content;
}
export function resume() { paused = false; }
async function tick() { try { await run(); } catch { message = 'Backup pendente. Desbloqueie o cofre e verifique a conexão.'; } }
export function start() { void tick(); }
setInterval(tick, 60000);
globalThis.addEventListener('online', tick);
globalThis.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
