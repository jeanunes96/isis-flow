import http from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engineName = process.env.BROWSER_ENGINE || 'chromium';
const engine = engineName === 'webkit' ? webkit : chromium;
const upstream = process.env.APP_URL || 'http://127.0.0.1:5181';
let revision = 1;
// Serve the published application unchanged except for a simulated build identifier.
const server = http.createServer(async (request, response) => {
  try {
    const original = await fetch(upstream + request.url);
    const headers = Object.fromEntries(original.headers);
    delete headers['content-length']; delete headers['content-encoding'];
    let body = Buffer.from(await original.arrayBuffer());
    if (request.url === '/service-worker.js') body = Buffer.from(body.toString().replace(
      "self.importScripts('./service-worker-assets.js');",
      `self.importScripts('./service-worker-assets.js');\nself.assetsManifest.version += '-regression-${revision}';`));
    response.writeHead(original.status, headers).end(body);
  } catch { response.writeHead(502).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
const browser = await engine.launch({ ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}), headless: true });
const page = await browser.newPage();
const password = 'Somente-regressao-ficticia-2026!';
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const passed = [];
try {
  await page.goto(url);
  await page.getByLabel('Senha mestra', { exact: true }).fill(password);
  await page.getByLabel('Confirmar senha').fill(password);
  await page.getByRole('button', { name: 'Criar cofre', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('button', { name: 'Novo paciente', exact: true }).click();
  await page.getByLabel('Nome completo').fill('Paciente Fictícia Atualização');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.getByRole('cell', { name: /Paciente Fictícia Atualização/ }).waitFor();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.getByRole('button', { name: 'Novo paciente', exact: true }).click();
  revision = 2;
  await page.evaluate(async () => { const registration = await navigator.serviceWorker.getRegistration(); await registration.update(); });
  await page.getByRole('button', { name: 'Atualizar aplicativo', exact: true }).waitFor({ timeout: 45000 });
  assert.equal(await page.getByRole('button', { name: 'Atualizar aplicativo', exact: true }).isDisabled(), true);
  passed.push('Nova versão aguarda e não pode ser aplicada durante formulário aberto');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Atualizar aplicativo', exact: true }).click();
  await page.getByLabel('Senha mestra', { exact: true }).waitFor();
  await page.getByLabel('Senha mestra', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('cell', { name: /Paciente Fictícia Atualização/ }).waitFor();
  assert.ok((await page.evaluate(() => caches.keys())).some(name => name.endsWith('regression-2')));
  passed.push('Atualização consentida mantém cofre e paciente persistido');
  await page.evaluate(async () => { for (const key of await caches.keys()) await caches.delete(key); });
  await page.reload();
  await page.getByLabel('Senha mestra', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('cell', { name: /Paciente Fictícia Atualização/ }).waitFor();
  passed.push('Cache removido permite reabrir online preservando IndexedDB');
  await page.getByRole('navigation').getByRole('button', { name: 'Backup e segurança', exact: true }).click();
  await page.getByRole('button', { name: 'Preparar acesso offline', exact: true }).click();
  await page.getByText('Acesso offline preparado. Seus dados foram preservados.', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.isisUi.offlineStatus()), 'Pronto para uso offline');
  passed.push('Reparo explícito reconstrói todos os arquivos offline com integridade verificada');
  assert.deepEqual(errors, []);
  await mkdir('TestResults/browser', { recursive: true });
  await writeFile(`TestResults/browser/update-${engineName}.json`, JSON.stringify({ passed, errors }, null, 2));
  console.log(JSON.stringify({ engineName, passed }, null, 2));
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
