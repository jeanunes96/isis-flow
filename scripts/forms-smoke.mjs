import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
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
page.setDefaultTimeout(10000);
await mkdir('TestResults/browser', { recursive: true });
try {
    await page.goto(url);

    const inspect = async (name, view) => {
        await view.waitFor();
        for (const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1366,768],[1920,1080]]) {
            await page.setViewportSize({width,height});
            const dims = await view.evaluate(el => ({
                inside:el.scrollWidth-el.clientWidth,
                outside:document.documentElement.scrollWidth-innerWidth
            }));
            if (dims.inside>1 || dims.outside>1) results.push({name,width,...dims});
            if (process.env.CAPTURE_UI === '1' && [390,1366].includes(width))
                await page.screenshot({path:'TestResults/browser/form-'+engineName+'-'+width+'-'+name+'.png'});
        }
    };
    await inspect('Entrada',page.locator('.access-layout'));
    await page.getByLabel('Senha mestra', { exact: true }).fill('Teste-ficticio-rotina-2026!');
    await page.getByLabel('Confirmar senha').fill('Teste-ficticio-rotina-2026!');
    await button('Criar cofre').click();

    for (const name of ['Pacientes','Prontuários','Procedimentos','Orçamentos','Financeiro','Estoque','Fornecedores','Acompanhamento','Configurações']) {
        await navigate(name);
        if (name==='Financeiro') {
            await page.locator('.financial-filters summary').click();
            await page.getByLabel('Aplicar período de vencimento').check();
            await inspect('Filtros',page.locator('.financial-filters'));
        }
        await page.locator('.page-heading .primary').click();
        const modal = page.locator('.entry-dialog');
        await inspect(name,modal);
        await modal.getByRole('button',{name:'Fechar',exact:true}).first().click();
        await modal.waitFor({state:'hidden'});
        if (name==='Estoque') {
            await button('Lotes e movimentações').click();
            await page.locator('.page-heading .primary').click();
            await inspect('Lotes',modal);
            await modal.getByRole('button',{name:'Fechar',exact:true}).first().click();
        }
    }
    assert.deepEqual(results,[]);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('Entrada, filtros financeiros e dez formulários em seis tamanhos aprovados.');
} finally { await browser.close(); }
