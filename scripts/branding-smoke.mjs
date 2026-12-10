import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engineName = process.env.BROWSER_ENGINE || 'chromium';
const engine = engineName === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ ...(engine === chromium ? { channel: process.env.BROWSER_CHANNEL || 'chrome' } : {}), headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, colorScheme: 'light' });
const page = await context.newPage();
const url = process.env.APP_URL || 'http://127.0.0.1:5181';
const origin = new URL(url).origin;
const errors = [], externalOrigins = new Set(), passed = [];
const password = 'Teste-ficticio-marca-2026!';
const clinicName = 'Clínica Aurora Fictícia';
const appName = 'Aurora Care';
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin) externalOrigins.add(new URL(request.url()).origin);
});
const button = name => page.getByRole('button', { name, exact: true });
const editor = () => page.getByTestId('branding-editor');
const dialog = () => page.getByRole('dialog');
async function openSettings() {
    await page.getByRole('navigation').getByRole('button', { name: 'Configurações', exact: true }).click();
    await page.locator('.page-heading .actions > button.primary').click();
    await editor().waitFor();
}
async function save() {
    await dialog().getByRole('button', { name: 'Salvar', exact: true }).click();
    await dialog().waitFor({ state: 'hidden' });
}
async function unlockAfterReload() {
    await page.reload();
    await page.getByLabel('Senha mestra', { exact: true }).fill(password);
    await button('Desbloquear').click();
    await page.getByRole('navigation').waitFor();
}
async function profile() {
    return page.evaluate(async () => {
        const vault = await import('/_content/IsisFlow.Infrastructure/vault.js');
        return (await vault.getAll('Settings')).find(row => row.fields?.professional && row.fields.system !== 'guard');
    });
}
async function appearance() {
    return page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return { mode: document.documentElement.dataset.theme || 'light',
            action: style.getPropertyValue('--brand-action').trim().toLowerCase(),
            title: document.title,
            wordmark: document.querySelector('aside .wordmark')?.textContent?.trim() };
    });
}
async function inspectImage(source) {
    return page.evaluate(async source => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width; canvas.height = image.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return { width: image.width, height: image.height,
            transparent: ctx.getImageData(0, 0, 1, 1).data[3],
            opaque: ctx.getImageData(Math.floor(image.width / 2), Math.floor(image.height / 2), 1, 1).data[3] };
    }, source);
}

await mkdir('TestResults/browser', { recursive: true });
try {
    await page.goto(url);
    await page.waitForFunction(() => typeof window.isisUi?.prepareLogo === 'function');
    const contrastChecks = await page.evaluate(() => {
        const lum = hex => {
            const c = hex.slice(1).match(/../g).map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
            return .2126*c[0]+.7152*c[1]+.0722*c[2];
        };
        const ratio = (a,b) => (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
        const checks = [];
        for (const preset of ['rose','blue','green','neutral']) for (const mode of ['light','dark']) {
            for (const accent of ['', '#767676']) {
                window.isisUi.applyBrand({preset,mode,accent,scope:'contrast-test'},false);
                const s=getComputedStyle(document.documentElement), value=k=>s.getPropertyValue(k).trim();
                for (const background of ['--paper','--background','--blush']) checks.push(ratio(value('--rose'),value(background)) >= 4.5);
                checks.push(ratio(value('--brand-action'),value('--brand-action-text')) >= 4.5);
            }
        }
        window.isisUi.applyBrand(null,false);
        return checks;
    });
    assert.ok(contrastChecks.every(Boolean));
    passed.push('Texto de destaque e ações mantêm contraste nos quatro temas, dois modos e cor personalizada limítrofe');
    const logo = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 40; canvas.height = 24;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#185d85'; ctx.fillRect(8, 4, 24, 16);
        return canvas.toDataURL('image/png');
    });
    const prepared = await page.evaluate(source => window.isisUi.prepareLogo(source), logo);
    assert.ok(prepared.startsWith('data:image/png;base64,'));
    assert.deepEqual(await inspectImage(prepared), { width: 40, height: 24, transparent: 0, opaque: 255 });
    await assert.rejects(page.evaluate(() => window.isisUi.prepareLogo('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"></svg>')));
    await assert.rejects(page.evaluate(() => window.isisUi.prepareLogo('https://example.invalid/logo.png')));
    passed.push('Logotipo PNG mantém transparência e conteúdo; SVG e origem externa são recusados');

    await page.getByLabel('Senha mestra', { exact: true }).fill(password);
    await page.getByLabel('Confirmar senha').fill(password);
    await button('Criar cofre').click();
    await openSettings();
    await page.getByLabel('Nome da clínica *', { exact: true }).fill(clinicName);
    await page.getByLabel('Profissional *', { exact: true }).fill('Profissional Fictícia');
    await editor().locator('#brand-app-name').fill(appName);
    await editor().locator('[data-brand-preset="blue"]').click();
    await editor().locator('#brand-mode').selectOption('light');
    assert.equal(await editor().locator('[data-testid="brand-preview"]').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(245, 248, 252)');
    const blue = (await editor().locator('#brand-accent').inputValue()).toLowerCase();
    await editor().locator('#brand-logo').setInputFiles({ name: 'logo-ficticio.png', mimeType: 'image/png', buffer: Buffer.from(logo.split(',')[1], 'base64') });
    await editor().locator('img').first().waitFor();
    await save();
    await page.waitForFunction(name => document.querySelector('aside .wordmark')?.textContent.includes(name), appName);
    const saved = await profile();
    assert.equal(saved.fields.appName, appName);
    assert.equal(saved.fields.brandPreset, 'blue');
    assert.equal(saved.fields.brandMode, 'light');
    assert.ok(saved.fields.logo.startsWith('data:image/png;base64,'));
    assert.equal((await inspectImage(saved.fields.logo)).transparent, 0);
    assert.equal((await appearance()).action, blue);
    passed.push('Entrada normal Configurações salva nome, tema azul e logo transparente no cofre');

    await unlockAfterReload();
    assert.equal((await appearance()).wordmark, appName);
    assert.equal((await appearance()).action, blue);
    await openSettings();
    const beforeCancel = await appearance();
    await editor().locator('#brand-app-name').fill('Rascunho que não deve persistir');
    await editor().locator('[data-brand-preset="green"]').click();
    await editor().locator('#brand-mode').selectOption('dark');
    assert.deepEqual(await appearance(), beforeCancel, 'Prévia deve ficar dentro do editor, sem modificar a aparência global');
    await dialog().getByRole('button', { name: 'Cancelar', exact: true }).click();
    assert.deepEqual(await appearance(), beforeCancel);
    assert.equal((await profile()).fields.brandPreset, 'blue');
    await openSettings();
    assert.equal(await editor().locator('#brand-app-name').inputValue(), appName);
    assert.equal(await editor().locator('#brand-mode').inputValue(), 'light');
    passed.push('Reabrir mantém preferências; cancelar descarta rascunho e não vaza prévia para o sistema');

    await editor().locator('[data-brand-preset="green"]').click();
    await editor().locator('#brand-mode').selectOption('dark');
    const green = (await editor().locator('#brand-accent').inputValue()).toLowerCase();
    await save();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    assert.equal((await appearance()).action, green);
    await unlockAfterReload();
    assert.equal((await appearance()).mode, 'dark');
    assert.equal((await appearance()).action, green);
    assert.equal((await profile()).fields.brandPreset, 'green');
    passed.push('Tema verde escuro persiste após recarregar e desbloquear sem mudar a cor de ação');

    await openSettings();
    await editor().locator('[data-brand-preset="neutral"]').click();
    await editor().locator('#brand-mode').selectOption('light');
    const neutral = (await editor().locator('#brand-accent').inputValue()).toLowerCase();
    await save();
    await page.waitForFunction(() => document.documentElement.dataset.theme !== 'dark');
    assert.equal((await appearance()).action, neutral);
    assert.equal((await profile()).fields.brandPreset, 'neutral');
    passed.push('Tema neutro claro pode substituir a paleta mantendo nome e logo');

    await page.setViewportSize({ width: 768, height: 1024 });
    await openSettings();
    await editor().scrollIntoViewIfNeeded();
    const geometry = await page.evaluate(() => {
        const modal = document.querySelector('[role="dialog"]');
        const preview = document.querySelector('[data-testid="brand-preview"]');
        return { pageOverflow: document.documentElement.scrollWidth > innerWidth + 2,
            modalOverflow: modal.scrollWidth > modal.clientWidth + 2,
            previewWidth: preview?.getBoundingClientRect().width || 0 };
    });
    assert.equal(geometry.pageOverflow, false);
    assert.equal(geometry.modalOverflow, false);
    assert.ok(geometry.previewWidth > 100);
    await page.screenshot({ path: `TestResults/browser/branding-${engineName}-tablet.png`, fullPage: true });
    passed.push('Editor e prévia cabem no tablet em retrato sem overflow horizontal');
    await dialog().getByRole('button', { name: 'Cancelar', exact: true }).click();
    await button('Bloquear').click();
    await page.getByLabel('Senha mestra', { exact: true }).waitFor();
    assert.ok(!(await page.locator('body').innerText()).includes(appName));
    assert.ok(!(await page.title()).includes(appName));
    const storedPreferences = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    assert.ok(!storedPreferences.includes(appName) && !storedPreferences.includes(clinicName));
    passed.push('Bloqueio limpa a marca privada; nomes e logos não são publicados em localStorage');
    assert.deepEqual(errors, []);
    assert.deepEqual([...externalOrigins], []);
} finally {
    await writeFile(`TestResults/browser/branding-${engineName}.json`, JSON.stringify({ engineName, passed, errors, externalOrigins: [...externalOrigins] }, null, 2));
    await browser.close();
}
console.log(JSON.stringify({ engineName, passed }, null, 2));
