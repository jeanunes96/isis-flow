import { spawnSync } from 'node:child_process';
import { appendFile, access, readFile, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !token) throw new Error('Configure CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN nos GitHub Actions Secrets.');
if (!/^[a-f0-9]{32}$/i.test(account)) throw new Error('CLOUDFLARE_ACCOUNT_ID deve conter o identificador da conta Cloudflare.');
const projectName = 'isis-flow';
const directory = path.resolve(process.argv[2] || 'public');
await access(path.join(directory, 'index.html'));
await access(path.join(directory, 'service-worker-assets.js'));
const endpoint = `https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects/${projectName}`;
async function project() {
  const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 404) return null;
  const body = await response.json();
  if (!response.ok || !body.success) throw new Error(`Consulta do projeto Cloudflare falhou (HTTP ${response.status}). Confira as permissões Pages do token configurado.`);
  return body.result;
}
function wrangler(args) {
  const result = spawnSync('npx', ['--yes', 'wrangler@4.169.1', ...args], { stdio: 'inherit', env: process.env });
  if (result.error || result.status !== 0) throw new Error('Wrangler não concluiu a operação. Confira o log mascarado do GitHub Actions.');
}
let current = await project();
if (!current) {
  wrangler(['pages', 'project', 'create', projectName, '--production-branch', 'main']);
  current = await project();
}
if (!current || current.source) throw new Error('O projeto precisa ser Direct Upload, sem integração Git gerenciada pela Cloudflare.');
if (current.production_branch !== 'main') throw new Error('A branch de produção do projeto existente precisa ser main.');
const bucketName = 'isis-flow-private-backups';
const bucketEndpoint = `https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${bucketName}`;
const apiHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const bucket = await fetch(bucketEndpoint, { headers: apiHeaders });
if (bucket.status === 404) {
  const created = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets`, {
    method: 'POST', headers: apiHeaders, body: JSON.stringify({ name: bucketName })
  });
  if (!created.ok) throw new Error(`Não foi possível criar o armazenamento privado (HTTP ${created.status}). Ative R2 e autorize Account / Workers R2 Storage / Edit no token existente.`);
} else if (!bucket.ok) throw new Error(`Acesso R2 indisponível (HTTP ${bucket.status}). Ative R2 e autorize Account / Workers R2 Storage / Edit no token existente.`);
const privacyChecks = await Promise.all(['managed', 'custom'].map(async kind => {
  const response = await fetch(`${bucketEndpoint}/domains/${kind}`, { headers: apiHeaders });
  const body = await response.json();
  if (!response.ok || !body.success) throw new Error('Não foi possível verificar a privacidade do bucket R2. Publicação interrompida.');
  return body.result;
}));
if (privacyChecks[0].enabled !== false || !Array.isArray(privacyChecks[1].domains) || privacyChecks[1].domains.some(domain => domain.enabled))
  throw new Error('O bucket de backups precisa ter r2.dev e todos os domínios públicos desativados.');
const owner = JSON.parse(await readFile('cloud/backup-owner.json', 'utf8'));
if (!/^[a-f0-9]{64}$/.test(owner.keyHash)) throw new Error('Hash do código de recuperação inválido.');
await copyFile('cloud/backup-worker.mjs', path.join(directory, '_worker.js'));
await writeFile(path.join(directory, '_routes.json'), JSON.stringify({ version: 1, include: ['/api/backup', '/api/backup/*'], exclude: [] }));
await writeFile('wrangler.backup.json', JSON.stringify({ name: projectName, pages_build_output_dir: directory,
  compatibility_date: '2026-11-01', vars: { BACKUP_KEY_HASH: owner.keyHash },
  r2_buckets: [{ binding: 'BACKUPS', bucket_name: bucketName }] }));
wrangler(['pages', 'deploy', directory, '--config', 'wrangler.backup.json', '--project-name', projectName, '--branch', 'main', '--commit-hash', process.env.GITHUB_SHA, '--commit-dirty=false']);
current = await project();
if (!current?.subdomain || !/^[a-z0-9-]+\.pages\.dev$/i.test(current.subdomain)) throw new Error('Cloudflare não retornou uma origem de produção válida.');
const url = `https://${current.subdomain}/`;
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `url=${url}\n`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### ISIS Flow\n\nPublicado em [${url}](${url}). A verificação HTTPS é executada na próxima etapa.\n`);
console.log(`Origem de produção: ${url}`);
