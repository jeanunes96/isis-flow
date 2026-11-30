import { spawnSync } from 'node:child_process';
import { appendFile, access } from 'node:fs/promises';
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
wrangler(['pages', 'deploy', directory, '--project-name', projectName, '--branch', 'main', '--commit-hash', process.env.GITHUB_SHA, '--commit-dirty=false']);
current = await project();
if (!current?.subdomain || !/^[a-z0-9-]+\.pages\.dev$/i.test(current.subdomain)) throw new Error('Cloudflare não retornou uma origem de produção válida.');
const url = `https://${current.subdomain}/`;
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `url=${url}\n`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### ISIS Flow\n\nPublicado em [${url}](${url}). A verificação HTTPS é executada na próxima etapa.\n`);
console.log(`Origem de produção: ${url}`);
