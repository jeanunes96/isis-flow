import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engineName = process.env.BROWSER_ENGINE || 'chromium';
const engine = engineName === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}), headless: true });
const touch = process.env.TOUCH === '1';
const page = await browser.newPage({ hasTouch: touch, locale: 'pt-BR', viewport: { width: 1366, height: 1024 } });
const url = process.env.APP_URL || 'http://127.0.0.1:5181';
const errors = [], external = [], results = [];
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url)) external.push(request.url()); });
const button = name => page.getByRole('button', { name, exact: true });
const navigate = name => page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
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
    const today = await calendar.getByLabel('Data',{exact:true}).inputValue();
    const day = new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
    for (const [time, status, procedure] of [['10:00', 'Agendado', 'Avaliação fictícia'], ['11:00', 'Confirmado', 'Retorno fictício']]) {
        await button('Novo agendamento').click();
        await page.getByLabel('Paciente', { exact: true }).selectOption({ label: 'João Conceição Fictício' });
        await page.getByLabel('Procedimento', { exact: true }).selectOption({ label: procedure });
        await page.getByLabel('Data e horário').fill(`${day}T${time}`);
        await page.getByLabel('Situação', { exact: true }).selectOption(status);
        await save();
    }
    const baseline = process.env.BASELINE === '1';
    const sizes = [[412,915],[390,844],[1366,768],[768,1024],[1024,768],[320,568],[844,390],[1280,720],[1440,900],[1920,1080]];
    async function capture(screen) {
        for (const [width,height] of sizes) {
            await page.setViewportSize({width,height});
            await page.evaluate(() => window.scrollTo(0,0));
            await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
            assert.equal(await page.locator('main:visible').count(),1);
            assert.equal(await page.locator('main h1:visible').count(),1);
            assert.equal(await page.locator('main img:not([alt]):visible').count(),0);
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
            const top = Math.round((await page.locator(screen === 'home' ? '.upcoming-item' : '.calendar-appointment').first().boundingBox()).y);
            results.push({screen,width,height,overflow,top});
            await page.screenshot({path:'TestResults/browser/'+(baseline?'before':'after')+'-'+engineName+'-'+screen+'-'+width+'.png'});
        }
    }
    await navigate('Visão geral');
    await page.locator('.upcoming-item').first().waitFor();
    await capture('home');
    const nextVisit = page.locator('.upcoming-item').first();
    if (touch) {
        await page.setViewportSize({width:390,height:844});
        await nextVisit.tap();
    } else {
        await nextVisit.click();
    }
    await page.getByRole('dialog').getByRole('button',{name:'Cancelar',exact:true}).click();
    const date = calendar.getByLabel('Data',{exact:true});
    await calendar.getByLabel('Visualização').selectOption('Diária');
    if (baseline) await button('Próximo período').click();
    assert.equal(await date.inputValue(), day);
    const filters = calendar.locator('.filter-drawer summary');
    if (!baseline) await filters.click();
    await calendar.getByLabel('Situação na agenda').selectOption('Confirmado');
    if (!baseline) await filters.click();
    await page.locator('.calendar-appointment').first().waitFor();
    await capture('agenda');
    await page.setViewportSize({width:390,height:844});
    await page.locator('.calendar-appointment').first()[touch ? 'tap' : 'click']();
    await page.getByRole('dialog').waitFor();
    if (!baseline) {
        await page.locator('#edit-title').locator('..').locator('button:focus').waitFor({timeout:3000});
        await page.keyboard.press('Shift+Tab');
        assert.equal(await page.locator('[role=dialog] :focus').count(),1);
        await page.keyboard.press('Tab');
        await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({state:'hidden', timeout:3000});
        await page.locator('.calendar-appointment').first()[touch ? 'tap' : 'click']();
        await page.getByRole('dialog').waitFor();
    }
    await page.setViewportSize({width:844,height:390});
    await page.getByRole('dialog').getByRole('button',{name:'Cancelar',exact:true}).click();
    assert.equal(await date.inputValue(),day);
    if (!baseline) await filters.click();
    assert.equal(await calendar.getByLabel('Situação na agenda').inputValue(),'Confirmado');
    assert.equal(await calendar.getByLabel('Visualização').inputValue(),'Diária');
    assert.equal(await page.locator('.calendar-appointment').count(),1);
    if (!baseline) {
        await page.setViewportSize({width:390,height:844});
        await navigate('Visão geral');
        await navigate('Agenda');
        await page.locator('.calendar.day').waitFor({timeout:4000});
        assert.equal(await calendar.getByLabel('Visualização').inputValue(),'Diária');
        await date.fill(day);
        await date.blur();
        await page.locator('.calendar-appointment').first().waitFor({timeout:3000});
        assert.equal(await page.locator('.calendar-appointment').count(),2);
        await calendar.getByLabel('Visualização').selectOption('Mensal');
        await page.setViewportSize({width:1366,height:768});
        assert.equal(await calendar.getByLabel('Visualização').inputValue(),'Mensal');
        assert.deepEqual(results.filter(r=>r.screen==='home' && r.top>=r.height),[]);
    }
    console.log(JSON.stringify(results));
    if (!baseline) assert.deepEqual(results.filter(row=>row.overflow>1),[]);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
} finally {
    await browser.close();
}
