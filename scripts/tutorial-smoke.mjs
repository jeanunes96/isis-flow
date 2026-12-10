import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engineName = process.env.BROWSER_ENGINE || 'chromium';
const engine = engineName === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}), headless: true });
const page = await browser.newPage({ viewport: { width: 1024, height: 1366 } });
const errors = [], passed = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:5181');
  await page.getByRole('button', { name: 'Como usar esta tela', exact: true }).click();
  await page.getByRole('heading', { name: 'Tutorial: Entrada e cofre local', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Entendi', exact: true }).click();
  await page.getByLabel('Senha mestra', { exact: true }).fill('Tutorial-ficticio-apenas-2026!');
  await page.getByLabel('Confirmar senha').fill('Tutorial-ficticio-apenas-2026!');
  await page.getByRole('button', { name: 'Criar cofre', exact: true }).click();
  await page.getByRole('button', { name: 'Tour do sistema', exact: true }).click();
  const total = Number(await page.getByRole('progressbar').getAttribute('max'));
  assert.ok(total >= 20 && total < 40);
  for (let index = 1; index < total; index++) await page.getByRole('button', { name: 'Próxima tela', exact: true }).click();
  await page.getByRole('button', { name: 'Concluir tour', exact: true }).click();
  assert.equal(await page.locator('.help-panel').count(), 0);
  await page.getByRole('button', { name: 'Tour do sistema', exact: true }).click();
  await page.getByRole('heading', { name: 'Tutorial: Visão geral', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Sair do tour', exact: true }).click();
  passed.push(`Tour completo de ${total} telas conclui e pode ser reiniciado`);
  const screens = ['Visão geral', 'Pacientes', 'Agenda', 'Prontuários', 'Procedimentos', 'Anamneses', 'Documentos', 'Orçamentos', 'Financeiro', 'Estoque', 'Fornecedores', 'Acompanhamento', 'Planos de tratamento', 'Fotografias', 'Mapa facial', 'Relatórios', 'Backup e segurança', 'Configurações'];
  for (const name of screens) {
    await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
    await page.getByRole('button', { name: 'Como usar esta tela', exact: true }).click();
    await page.locator('.help-panel h2').waitFor();
    assert.ok(await page.locator('.help-panel li').count() >= 3);
    if (name === 'Documentos') {
      await page.locator('.help-panel').getByText(/A formatação aparece no próprio texto/).waitFor();
      await page.locator('.help-panel').getByText(/inseri-lo na posição do cursor/).waitFor();
    }
    await page.getByRole('button', { name: 'Entendi', exact: true }).click();
  }
  passed.push('Ajuda permanente em todas as áreas principais');
  await page.getByRole('navigation').getByRole('button', { name: 'Pacientes', exact: true }).click();
  await page.getByRole('button', { name: 'Novo paciente', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Nome completo').fill('Rascunho fictício preservado');
  await modal.getByRole('button', { name: 'Como usar esta tela', exact: true }).click();
  await modal.getByRole('button', { name: 'Entendi', exact: true }).click();
  assert.equal(await modal.getByLabel('Nome completo').inputValue(), 'Rascunho fictício preservado');
  passed.push('Consultar ajuda no formulário preserva os campos preenchidos');
  assert.deepEqual(errors, []);
  await mkdir('TestResults/browser', { recursive: true });
  await page.screenshot({ path: `TestResults/browser/tutorial-${engineName}.png`, fullPage: true });
  await writeFile(`TestResults/browser/tutorial-${engineName}.json`, JSON.stringify({ passed, errors }, null, 2));
  console.log(JSON.stringify({ engineName, passed }));
} finally { await browser.close(); }
