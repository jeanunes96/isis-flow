import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engineName = process.env.BROWSER_ENGINE || 'chromium';
const engine = engineName === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}), headless: true });
const page = await browser.newPage({ locale:'pt-BR', hasTouch:process.env.TOUCH==='1', viewport: { width: 1366, height: 1024 } });
const url = process.env.APP_URL || 'http://127.0.0.1:5181';
const errors = [], external = [], results = [];
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url)) external.push(request.url()); });
const button = name => page.getByRole('button', { name, exact: true });
const navigate = async name => {
    const nav = page.getByRole('navigation');
    const target = nav.getByRole('button', { name, exact: true });
    if (!await target.isVisible() && await nav.locator('.more-nav').isVisible()) {
        await nav.locator('.more-nav').click();
    }
    await target.click();
};
const save = async () => { await button('Salvar').click(); await page.getByRole('dialog').waitFor({ state: 'hidden' }); };
await mkdir('TestResults/browser', { recursive: true });
try {
    await page.goto(url);
    await page.getByLabel('Senha mestra', { exact: true }).fill('Teste-ficticio-rotina-2026!');
    await page.getByLabel('Confirmar senha').fill('Teste-ficticio-rotina-2026!');
    await button('Criar cofre').click();
    await page.locator('.quick-actions').getByRole('button', { name: /Cadastrar paciente/ }).click();
    await page.getByRole('heading', { name: 'Identificação da paciente' }).waitFor();
    await page.getByLabel('Nome completo').fill('João Conceição Fictício');
    await page.getByLabel('Telefone', { exact: true }).fill('(11) 98765-4321');
    await save();
    await button('Novo paciente').click();
    await page.getByLabel('Nome completo').fill('Ana Fictícia Arquivada');
    await page.getByLabel('Situação', { exact: true }).selectOption('Arquivado');
    await save();
    await page.getByLabel('Situação da lista').selectOption('Ativo');
    assert.equal(await page.locator('.records-panel tbody tr').count(), 1);
    await page.getByLabel('Filtrar registros').fill('nao-existe');
    await page.getByRole('heading', { name: 'Nenhum registro com esses filtros' }).waitFor();
    await button('Mostrar todos').click();
    await page.getByLabel('Ordenar por').selectOption('name');
    assert.match(await page.locator('.records-panel tbody tr').first().innerText(), /Ana Fictícia/);
    const search = page.getByLabel('Pesquisar pacientes', { exact: true });
    for (const query of ['joao conceicao', '11987654321']) {
        await search.fill(query);
        await page.locator('.patient-result').filter({ hasText: 'João Conceição' }).waitFor();
        assert.equal(await page.locator('.patient-result').count(), 1);
    }
    await page.locator('.patient-result').first().click();
    await page.getByRole('dialog').getByRole('button',{name:'Fechar',exact:true}).click();
    assert.equal(await search.inputValue(), '11987654321');
    assert.equal(await page.locator('.patient-result').count(), 1);
    await search.fill('paciente inexistente');
    await page.getByRole('heading', { name: 'Nenhum paciente encontrado' }).waitFor();
    await button('Limpar busca').click();
    results.push('Atalho, cadastro em seções, busca sem acentos/pontuação, filtro, ordenação e retorno da busca vazia');

    await navigate('Procedimentos');
    for (const name of ['Avaliação fictícia', 'Retorno fictício']) {
        await button('Novo procedimento').click();
        await page.getByLabel('Nome *', { exact: true }).fill(name);
        await page.getByLabel('Duração em minutos').fill('30');
        await page.getByLabel('Preço padrão').fill('100');
        await save();
    }
    await navigate('Agenda');
    const calendar = page.locator('.agenda-panel');
    const day = await calendar.getByLabel('Data', { exact: true }).inputValue();
    for (const [time, status, procedure] of [['10:00', 'Agendado', 'Avaliação fictícia'], ['11:00', 'Confirmado', 'Retorno fictício']]) {
        await button('Novo agendamento').click();
        await page.getByLabel('Paciente', { exact: true }).selectOption({ label: 'João Conceição Fictício' });
        await page.getByLabel('Procedimento', { exact: true }).selectOption({ label: procedure });
        await page.getByLabel('Data e horário').fill(`${day}T${time}`);
        await page.getByLabel('Situação', { exact: true }).selectOption(status);
        await save();
    }
    await calendar.getByLabel('Visualização').selectOption('Diária');
    assert.equal(await page.locator('.calendar-appointment').count(), 2);
    const bounds = await page.locator('.calendar.day').boundingBox();
    const dayBounds = await page.locator('.calendar-day').boundingBox();
    assert.ok(dayBounds.width > bounds.width * .95, 'Daily view must use full width');
    await calendar.locator('.filter-drawer summary').click();
    await calendar.getByLabel('Situação na agenda').selectOption('Confirmado');
    assert.equal(await page.locator('.calendar-appointment').count(), 1);
    await calendar.getByLabel('Procedimento na agenda').selectOption({ label: 'Avaliação fictícia' });
    assert.equal(await page.locator('.calendar-appointment').count(), 0);
    await button('Limpar filtros da agenda').click();
    await calendar.getByLabel('Visualização').selectOption('Lista');
    assert.equal(await page.locator('.calendar-day').count(), 1);
    await page.getByRole('button', { name: 'Próximo período', exact: true }).click();
    const next = await calendar.getByLabel('Data', { exact: true }).inputValue();
    assert.equal((Date.parse(next) - Date.parse(day)) / 86400000, 30);
    await page.getByRole('heading', { name: 'Nenhum agendamento neste período' }).waitFor();
    await page.getByRole('button', { name: 'Período anterior', exact: true }).click();
    await page.locator('.calendar-appointment').first().click();
    assert.equal(await page.getByLabel('Situação', { exact: true }).inputValue(), 'Agendado');
    await button('Cancelar').click();
    results.push('Agenda diária ampla, filtros combinados, lista sem dias vazios e navegação de 30 dias');

    const screens = ['Visão geral','Agenda','Pacientes','Prontuários','Procedimentos','Documentos','Anamneses','Orçamentos','Financeiro','Estoque','Fornecedores','Acompanhamento','Planos de tratamento','Fotografias','Mapa facial','Relatórios','Backup e segurança','Configurações'];
    const sizes = [[390,844],[768,1024],[1366,768],[1920,1080],[320,568],[844,390],[1024,768],[1280,720],[1440,900]];
    const issues = [];
    for (const [width,height] of sizes) {
        await page.setViewportSize({ width, height });
        for (const [index, name] of screens.entries()) {
            await navigate(name);
            await page.locator('.page-heading h1').waitFor();
            if (name === 'Planos de tratamento') assert.equal(await page.locator('.page-heading h1').innerText(), name);
            if (name === 'Fotografias') assert.equal(await page.getByLabel('Qualidade da imagem').inputValue(), '0.85');
            await page.evaluate(() => window.scrollTo(0,0));
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth-innerWidth);
            if (overflow>1) issues.push({width,name,overflow});
            if (process.env.CAPTURE_UI === '1' && [390,768,1366,1920,320].includes(width)) {
                await page.screenshot({path:'TestResults/browser/view-'+engineName+'-'+width+'-'+index+'.png'});
            }
        }
    }
    await page.setViewportSize({ width: 1366, height: 1024 });
    await navigate('Visão geral');
    await navigate('Agenda');
    const record = page.locator('.records-panel tbody tr').filter({hasText:'Agendado'}).first();
    page.once('dialog', popup => popup.dismiss());
    await record.getByRole('button',{name:'Cancelar agendamento',exact:true}).click();
    await record.getByRole('button',{name:'Abrir',exact:true}).click();
    page.once('dialog', popup => popup.accept());
    await page.getByRole('dialog').getByRole('button',{name:'Cancelar agendamento',exact:true}).click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    await page.locator('.records-panel .record-state').filter({hasText:'Cancelado'}).waitFor();
    assert.equal(await page.locator('.records-panel tbody tr').count(),2);
    results.push('Cancelamento exige confirmação e mantém o registro na agenda');
    await navigate('Visão geral');
    await button('Tema').click();
    assert.equal(await page.locator('.workspace').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(32, 29, 32)');
    await page.screenshot({ path: `TestResults/browser/workspace-${engineName}-dark.png` });
    await page.locator('.quick-actions').getByRole('button', { name: /Documentos/ }).click();
    await button('Modelos prontos').click();
    await page.locator('.catalog-card').first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).waitFor();
    await page.screenshot({ path: `TestResults/browser/workspace-${engineName}-editor.png` });
    assert.deepEqual(issues, []);
    results.push('18 áreas em nove tamanhos, sem transbordamento da página; tema escuro e entrada do editor de documentos');
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    results.push('Sem erros de página ou requisições externas');
    await writeFile(`TestResults/browser/workspace-${engineName}.json`, JSON.stringify({ results }, null, 2));
    console.log(JSON.stringify({ engine: engineName, results }));
} catch (error) {
    await page.screenshot({ path: `TestResults/browser/workspace-${engineName}-failure.png` });
    console.error('Falha ao verificar a interface com dados fictícios.');
    throw error;
} finally { await browser.close(); }
