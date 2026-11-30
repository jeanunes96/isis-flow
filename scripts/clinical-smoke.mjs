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
    await save();
    await nav('Procedimentos'); await button('Novo procedimento').click();
    await fill('Nome', 'Procedimento Fictício');
    await fill('Duração em minutos', '30'); await fill('Preço padrão', '200'); await save();
    await nav('Agenda'); await button('Novo agendamento').click();
    await select('Paciente', 'Paciente Clínica Fictícia'); await select('Procedimento', 'Procedimento Fictício');
    await fill('Data e horário', '2026-12-15T10:00'); await fill('Duração em minutos', '30'); await fill('Valor previsto', '200'); await save();
    await button('Atender').click();
    await fill('Evolução e procedimentos realizados', 'Registro totalmente fictício para teste automatizado.');
    const attachmentImage = await page.screenshot({ clip: { x: 0, y: 0, width: 64, height: 64 } });
    await dialog().getByLabel('Adicionar PDF, JPEG ou PNG', { exact: false }).setInputFiles({ name: 'anexo-ficticio.png', mimeType: 'image/png', buffer: attachmentImage });
    await dialog().getByText('anexo-ficticio.png', { exact: true }).waitFor();
    await select('Situação', 'Finalizado'); await save();
    passed.push('Paciente e procedimento cadastrados, agendamento iniciado e prontuário finalizado');

    await nav('Financeiro');
    const financeRows = page.locator('tbody tr');
    assert.equal(await financeRows.count(), 1);
    await button('Pagamento / estorno').click();
    await fill('Valor (negativo para estornar)', '100');
    await fill('Taxas (negativas para taxas devolvidas)', '2');
    await dialog().getByRole('button', { name: 'Registrar', exact: true }).click(); await dialog().waitFor({ state: 'hidden' });
    await button('Pagamento / estorno').click();
    assert.match(await dialog().innerText(), /Pago\s+R\$\s*100,00/);
    await fill('Valor (negativo para estornar)', '-20'); await fill('Taxas (negativas para taxas devolvidas)', '0');
    await fill('Observação / justificativa', 'Estorno fictício para teste');
    await dialog().getByRole('button', { name: 'Registrar', exact: true }).click(); await dialog().waitFor({ state: 'hidden' });
    await button('Pagamento / estorno').click();
    assert.match(await dialog().innerText(), /Pago\s+R\$\s*80,00/);
    await dialog().getByRole('button', { name: 'Cancelar', exact: true }).click();
    await nav('Prontuários'); await button('Abrir').click();
    await fill('Justificativa da retificação', 'Correção fictícia');
    await fill('Evolução e procedimentos realizados', 'Registro fictício retificado.'); await save();
    await nav('Financeiro'); assert.equal(await financeRows.count(), 1);
    passed.push('Cobrança única, pagamento parcial, estorno e retificação sem duplicar cobrança');

    await nav('Estoque'); await button('Novo produto').click();
    await fill('Produto', 'Material Fictício'); await fill('Unidade de medida', 'un'); await fill('Estoque mínimo', '2'); await save();
    await button('Lotes e movimentações').click(); await button('Novo lote').click();
    await select('Produto', 'Material Fictício'); await fill('Número do lote', 'LOTE-TESTE');
    await fill('Validade', '2030-12-31'); await fill('Custo unitário', '10'); await save();
    await button('Movimentar').click(); await fill('Quantidade', '5'); await fill('Motivo', 'Entrada fictícia');
    await dialog().getByRole('button', { name: 'Registrar', exact: true }).click(); await dialog().waitFor({ state: 'hidden' });
    await button('Movimentar').click(); assert.match(await dialog().innerText(), /Saldo 5/);
    await select('Tipo de movimentação', 'Saída'); await fill('Quantidade', '6'); await fill('Motivo', 'Saída inválida fictícia');
    await dialog().getByRole('button', { name: 'Registrar', exact: true }).click();
    await dialog().getByText(/saldo não pode ficar negativo/i).waitFor();
    await fill('Quantidade', '2');
    await dialog().getByRole('button', { name: 'Registrar', exact: true }).click(); await dialog().waitFor({ state: 'hidden' });
    await button('Movimentar').click(); assert.match(await dialog().innerText(), /Saldo 3/);
    await dialog().getByRole('button', { name: 'Cancelar', exact: true }).click();
    passed.push('Entrada e saída por lote, rejeição de estoque negativo e saldo preservado');

    await nav('Orçamentos'); await button('Novo orçamento').click();
    await select('Paciente', 'Paciente Clínica Fictícia'); await fill('Título', 'Plano fictício'); await fill('Validade', '2030-01-01');
    await select('Adicionar do catálogo', 'Procedimento Fictício'); await button('Adicionar procedimento').click();
    await fill('Quantidade', '2'); await fill('Desconto no orçamento', '30'); await fill('Parcelas', '3');
    await dialog().getByLabel('Título').click();
    await dialog().getByText(/Total/).filter({ hasText: /370,00/ }).waitFor();
    await select('Situação', 'Aprovado'); await save();
    await nav('Acompanhamento'); await page.getByText('Plano fictício', { exact: false }).waitFor();
    passed.push('Orçamento com quantidade, desconto, parcelas e conversão em plano');

    await nav('Documentos');
    await button('Modelos prontos').click();
    await page.getByLabel('Categoria do catálogo').selectOption('Tricologia');
    const readyTemplate = page.getByRole('region', { name: 'Catálogo de modelos prontos' })
      .locator('.section-heading').filter({ hasText: 'Cuidados capilares domiciliares' });
    await readyTemplate.getByRole('button', { name: 'Usar modelo' }).click();
    assert.equal(await dialog().getByLabel('Nome do modelo').inputValue(), 'Cuidados capilares domiciliares');
    assert.equal(await dialog().getByLabel('Revisão profissional').inputValue(), 'Aguardando revisão');
    await dialog().getByRole('button', { name: 'Cancelar', exact: true }).click();
    await button('Novo modelo de documento').click();
    await fill('Nome do modelo', 'Consentimento Fictício');
    await fill('Texto com variáveis', 'Documento apenas de teste para {paciente}, profissional {profissional}, em {data}.');
    await select('Revisão profissional', 'Aprovado'); await save();
    await nav('Pacientes'); await button('Histórico').click();
    await dialog().getByRole('button', { name: 'Documentos', exact: true }).click();
    await dialog().getByRole('button', { name: 'Consentimento Fictício', exact: true }).click();
    const selectedPatient = await dialog().getByLabel('Paciente', { exact: true }).evaluate(select => select.selectedOptions[0]?.textContent);
    assert.equal(selectedPatient, 'Paciente Clínica Fictícia');
    await button('Revisar conteúdo para assinatura').click();
    await page.locator('#patient-document-signature').scrollIntoViewIfNeeded();
    await stroke(page.locator('#patient-document-signature'));
    await page.locator('#professional-document-signature').scrollIntoViewIfNeeded();
    await stroke(page.locator('#professional-document-signature'));
    await button('Finalizar documento assinado').click(); await dialog().waitFor({ state: 'hidden' });
    await nav('Pacientes'); await button('Histórico').click();
    await dialog().getByRole('button', { name: 'Documentos', exact: true }).click();
    await dialog().getByRole('button', { name: 'Verificar integridade', exact: true }).click();
    await dialog().getByText('Integridade do conteúdo assinado verificada.', { exact: true }).waitFor();
    await dialog().getByRole('button', { name: 'Fechar', exact: true }).click();
    passed.push('Documento com variáveis, revisão e duas assinaturas finalizado no cofre');

    await nav('Mapa facial'); await page.getByLabel('Paciente', { exact: true }).selectOption({ label: 'Paciente Clínica Fictícia' });
    await button('Iniciar novo mapa').click(); await page.getByLabel('Unidades do ponto').fill('2');
    await page.getByLabel('Observação da marcação').fill('Marcação fictícia');
    await page.locator('#mapping-editor').click({ position: { x: 200, y: 150 } });
    await button('Salvar mapa').click();
    await page.getByText(/2 unidades/).waitFor();
    passed.push('Mapa facial registrado com coordenadas e unidades informadas');

    await nav('Fotografias'); await page.getByLabel('Paciente', { exact: true }).selectOption({ label: 'Paciente Clínica Fictícia' });
    const image = await page.screenshot({ clip: { x: 0, y: 0, width: 64, height: 64 } });
    await page.getByLabel('Importar da galeria', { exact: false }).setInputFiles({ name: 'imagem-ficticia.png', mimeType: 'image/png', buffer: image });
    await page.getByRole('heading', { name: 'Histórico de fotografias' }).waitFor();
    passed.push('Importação de imagem fictícia e persistência na galeria protegida');

    assert.deepEqual(errors, []); assert.deepEqual(external, []);
    await page.screenshot({ path: `TestResults/browser/clinical-${suffix}.png`, fullPage: true });
    await writeFile(`TestResults/browser/clinical-smoke-${suffix}.json`, JSON.stringify({ passed, errors, external }, null, 2));
    console.log(JSON.stringify({ passed }, null, 2));
} catch (error) {
    await page.screenshot({ path: `TestResults/browser/clinical-failure-${suffix}.png`, fullPage: true });
    await writeFile(`TestResults/browser/clinical-smoke-${suffix}.json`, JSON.stringify({ passed, failed: error.message, errors, external }, null, 2));
    console.error(error); process.exitCode = 1;
} finally { await browser.close(); }
