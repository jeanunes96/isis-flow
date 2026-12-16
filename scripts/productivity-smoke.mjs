import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.APP_URL || 'http://127.0.0.1:5181';
const engineName = process.env.BROWSER_ENGINE || 'chromium';
const engine = engineName === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}), headless: true });
const landscape = process.env.ORIENTATION === 'landscape';
const suffix = `${engineName}-${landscape ? 'landscape' : 'portrait'}`;
const context = await browser.newContext({ viewport: landscape ? { width: 1366, height: 1024 } : { width: 1024, height: 1366 }, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const passed = [], errors = [], external = [];
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url)) external.push(request.url()); });
await mkdir('TestResults/browser', { recursive: true });
const nav = name => page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
const button = name => page.getByRole('button', { name, exact: true });
const dialog = () => page.getByRole('dialog');
async function save() {
    await dialog().getByRole('button', { name: 'Salvar', exact: true }).click();
    await dialog().waitFor({ state: 'hidden' });
}
async function fill(label, value) { await dialog().getByLabel(label).fill(value); }
async function select(label, value) { await dialog().getByLabel(label).selectOption({ label: value }); }
async function stroke(canvas) {
    const box = await canvas.boundingBox();
    assert.ok(box);
    await page.mouse.move(box.x + box.width * .2, box.y + box.height * .5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .5, box.y + box.height * .3, { steps: 8 });
    await page.mouse.move(box.x + box.width * .7, box.y + box.height * .6, { steps: 8 });
    await page.mouse.up();
}
try {
    await page.goto(url);
    await page.getByLabel('Senha mestra', { exact: true }).fill('Ficticio-apenas-teste-2026!');
    await page.getByLabel('Confirmar senha').fill('Ficticio-apenas-teste-2026!');
    await button('Criar cofre').click();
    await page.getByRole('heading', { name: 'Visão geral', exact: true }).waitFor();

    await nav('Pacientes'); await button('Novo paciente').click();
    await fill('Nome completo', 'Paciente Clínica Fictícia');
    await fill('CEP', '01001-000');
    await fill('Rua', 'Rua Fictícia');
    await fill('Bairro', 'Bairro Fictício');
    await fill('Cidade', 'São Paulo');
    await fill('Estado (UF)', 'SP');
    await save();
    await nav('Procedimentos'); await button('Novo procedimento').click();
    await fill('Nome', 'Procedimento Fictício');
    await fill('Duração em minutos', '30'); await fill('Preço padrão', '200'); await save();
    await nav('Agenda'); await button('Novo agendamento').click();
    await select('Paciente', 'Paciente Clínica Fictícia'); await select('Procedimento', 'Procedimento Fictício');
    await fill('Data e horário', '2026-12-15T10:00'); await fill('Duração em minutos', '30'); await fill('Valor previsto', '200'); await save();
    await button('Atender').click();
    assert.equal(await dialog().getByLabel('Nome do procedimento realizado').inputValue(), 'Procedimento Fictício');
    await dialog().getByLabel('Anamnese conferida').check();
    await button('Salvar rascunho e continuar').click();
    await dialog().getByText(/Rascunho salvo às/).waitFor();
    await button('Cancelar').click();
    await button('Abrir').click();
    assert.equal(await dialog().getByLabel('Anamnese conferida').isChecked(),true);
    await fill('Evolução e procedimentos realizados','Registro de teste fictício.');
    await select('Situação','Finalizado');
    await save();
    await button('Receber pagamento').waitFor();
    await button('Agendar retorno').click();
    assert.equal(await dialog().getByLabel('Paciente',{exact:true}).locator('option:checked').textContent(),'Paciente Clínica Fictícia');
    await button('Cancelar').click();
    await page.keyboard.press('Control+k');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'clinic-lookup');
    await page.locator('#clinic-lookup').fill('Procedimento Fictício');
    await page.locator('.patient-search').getByRole('heading',{name:'Procedimentos',exact:true}).waitFor();
    await button('Voltar à tela').click();
    await nav('Relatórios');
    await page.getByRole('heading',{name:'Resultado do mês'}).waitFor();
    await nav('Orçamentos');
    await page.getByRole('heading',{name:'Funil de propostas'}).waitFor();
    await nav('Backup e segurança');
    await page.getByRole('heading',{name:'Proteção do dispositivo'}).waitFor();
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('Rascunho, finalização, retorno, busca, relatórios, funil e proteção aprovados.');
} finally { await browser.close(); }
