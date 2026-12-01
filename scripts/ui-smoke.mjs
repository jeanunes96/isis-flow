import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engineName = process.env.BROWSER_ENGINE || 'chromium';
let url = process.env.APP_URL || 'http://127.0.0.1:5181';
let ownedServer;
if (engineName === 'webkit') {
  // Playwright issue #42775 breaks service-worker navigation under setOffline.
  // Stop a real isolated origin instead, proving the cached app works without its host.
  ownedServer = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '5190' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    ownedServer.stdout.once('data', resolve);
    ownedServer.once('error', reject);
    ownedServer.once('exit', code => reject(new Error(`Test origin failed ${code}`)));
  });
  url = 'http://127.0.0.1:5190';
}
const engine = engineName === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}), headless: true });
const landscape = process.env.ORIENTATION === 'landscape';
const suffix = `${engineName}-${landscape ? 'landscape' : 'portrait'}`;
const context = await browser.newContext({ viewport: landscape ? { width: 1366, height: 1024 } : { width: 1024, height: 1366 }, acceptDownloads: true });
const page = await context.newPage();
const results = [];
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const external = [];
page.on('request', request => { if (!request.url().startsWith(url) && /^https?:/.test(request.url())) external.push(request.url()); });
await mkdir('TestResults/browser', { recursive: true });
try {
  await page.goto(url);
  await page.getByLabel('Senha mestra', { exact: true }).fill('Ficticio-apenas-teste-2026!');
  await page.getByLabel('Confirmar senha').fill('Ficticio-apenas-teste-2026!');
  await page.getByRole('button', { name: 'Criar cofre', exact: true }).click();
  await page.getByRole('heading', { name: 'Visão geral', exact: true }).waitFor();
  results.push('Configuração do cofre e desbloqueio pela interface');
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('button', { name: 'Novo paciente', exact: true }).click();
  await page.getByLabel('Nome completo').fill('Paciente Fictícia de Teste');
  await page.getByLabel('Telefone', { exact: true }).fill('11900000000');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.getByRole('cell', { name: /Paciente Fictícia de Teste/ }).waitFor();
  results.push('Cadastro de paciente com persistência real');
  await page.reload();
  await page.getByLabel('Senha mestra', { exact: true }).fill('Ficticio-apenas-teste-2026!');
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('cell', { name: /Paciente Fictícia de Teste/ }).waitFor();
  results.push('Persistência após recarregar e reabrir cofre');
  await page.getByRole('button', { name: 'Backup e segurança', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar backup', exact: true }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'backup-clinica.isisbackup');
  await page.getByText('A cópia de hoje ainda está pendente.', { exact: true }).last().waitFor();
  await page.getByRole('button', { name: 'Confirmar que salvei o arquivo', exact: true }).click();
  await page.getByText('A cópia de hoje foi confirmada.', { exact: true }).waitFor();
  results.push('Exportação real de arquivo de backup');
  const backupPath = await download.path();
  await page.locator('input[type=file]').setInputFiles(backupPath);
  await page.getByLabel('Senha do backup', { exact: true }).fill('senha-incorreta-ficticia');
  await page.getByRole('button', { name: 'Verificar arquivo', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: /senha|backup|criptograf/i }).first().waitFor();
  await page.getByLabel('Senha do backup', { exact: true }).fill('Ficticio-apenas-teste-2026!');
  await page.getByRole('button', { name: 'Verificar arquivo', exact: true }).click();
  await page.getByLabel('Digite RESTAURAR para substituir os dados locais').fill('RESTAURAR');
  await page.getByRole('button', { name: 'Restaurar cofre', exact: true }).click();
  await page.getByLabel('Senha mestra', { exact: true }).fill('Ficticio-apenas-teste-2026!');
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('cell', { name: /Paciente Fictícia de Teste/ }).waitFor();
  results.push('Restauração pela interface e recusa de senha incorreta');
  await page.getByRole('button', { name: 'Bloquear', exact: true }).click();
  await page.getByLabel('Senha mestra', { exact: true }).waitFor();
  assert.ok(!(await page.locator('body').innerText()).includes('Paciente Fictícia de Teste'));
  results.push('Bloqueio remove dados clínicos da tela');
  const freshContext = await browser.newContext();
  try {
    const fresh = await freshContext.newPage();
    await fresh.goto(url);
    await fresh.getByRole('heading', { name: 'Restaurar backup', exact: true }).waitFor();
    await fresh.locator('input[type=file]').setInputFiles(backupPath);
    await fresh.getByLabel('Senha do backup', { exact: true }).fill('Ficticio-apenas-teste-2026!');
    await fresh.getByRole('button', { name: 'Verificar arquivo', exact: true }).click();
    await fresh.getByText(/^Backup de \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}\./).waitFor();
    await fresh.getByLabel('Digite RESTAURAR para substituir os dados locais').fill('RESTAURAR');
    await fresh.getByRole('button', { name: 'Restaurar cofre', exact: true }).click();
    await fresh.getByRole('button', { name: 'Desbloquear', exact: true }).waitFor();
    await fresh.getByLabel('Senha mestra', { exact: true }).fill('Ficticio-apenas-teste-2026!');
    await fresh.getByRole('button', { name: 'Desbloquear', exact: true }).click();
    await fresh.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
    await fresh.getByRole('cell', { name: /Paciente Fictícia de Teste/ }).waitFor();
    results.push('Restauração de arquivo no primeiro acesso');
  } finally { await freshContext.close(); }
  await page.evaluate(() => Promise.race([
    navigator.serviceWorker.ready.then(() => true),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Service Worker não foi instalado em 30 segundos.')), 30000))
  ]));
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 30000 });
  const offlineStatus = await page.evaluate(() => window.isisUi.offlineStatus());
  assert.equal(offlineStatus, 'Pronto para uso offline');
  if (ownedServer) {
    const stopped = new Promise(resolve => ownedServer.once('exit', resolve));
    ownedServer.kill(); await stopped;
  } else await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Senha mestra', { exact: true }).fill('Ficticio-apenas-teste-2026!');
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('cell', { name: /Paciente Fictícia de Teste/ }).waitFor();
  results.push(ownedServer ? 'WebKit recarregado com servidor de origem desligado e dados persistidos' : 'Recarregamento offline e acesso a dados persistidos');
  assert.deepEqual(external, []);
  await page.getByRole('button', { name: 'Como usar esta tela', exact: true }).click();
  await page.getByRole('heading', { name: 'Tutorial: Pacientes', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Entendi', exact: true }).click();
  results.push('Tutorial da tela disponível sem conexão');
  assert.deepEqual(errors, []);
  results.push('Nenhuma requisição externa ou erro JavaScript no fluxo');
  await page.screenshot({ path: `TestResults/browser/patients-${suffix}.png`, fullPage: true });
  await writeFile(`TestResults/browser/ui-smoke-${suffix}.json`, JSON.stringify({ passed: results, errors, external }, null, 2));
  console.log(JSON.stringify({ passed: results }, null, 2));
} catch (error) {
  await page.screenshot({ path: `TestResults/browser/failure-${suffix}.png`, fullPage: true });
  await writeFile(`TestResults/browser/ui-smoke-${suffix}.json`, JSON.stringify({ passed: results, failed: error.message, errors, external }, null, 2));
  console.error(error);
  process.exitCode = 1;
} finally { await browser.close(); if (ownedServer && !ownedServer.killed) ownedServer.kill(); }
