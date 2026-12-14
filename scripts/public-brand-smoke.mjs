import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const name=process.env.BROWSER_ENGINE||'chromium',engine=name==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,...(name==='chromium'?{channel:process.env.BROWSER_CHANNEL||'chrome'}:{})});
const page=await browser.newPage({viewport:{width:390,height:844}});
const brand={...JSON.parse(await readFile('branding/public-brand.json','utf8')),appName:'Aurora Pública',clinicName:'Clínica Fictícia Aurora',preset:'blue',accent:'#245b96'};
try{
  await page.route('**/public-brand-config.js',route=>route.fulfill({contentType:'application/javascript',body:`window.isisPublicBrandConfig=${JSON.stringify(brand)};`}));
  await page.goto(process.env.APP_URL||'http://127.0.0.1:5188');
  await page.locator('.lock-brand .wordmark').filter({hasText:brand.appName}).waitFor();
  assert.match(await page.title(),/Aurora Pública/);
  await page.evaluate(()=>window.isisUi.applyBrand({appName:'Marca privada fictícia',clinicName:'Perfil privado',preset:'green',accent:'#28674d'}));
  await page.evaluate(()=>window.isisUi.applyBrand(null));
  assert.match(await page.title(),/Aurora Pública/);
  assert.ok(!(await page.title()).includes('Perfil privado'));
  assert.equal(await page.evaluate(()=>document.querySelector('link[rel=manifest]').getAttribute('href')),'brand-manifest.webmanifest');
  page.on('dialog',dialog=>dialog.accept());
  const download=page.waitForEvent('download');
  assert.equal(await page.evaluate(value=>window.isisPublicBrand.exportConfiguration(value),brand),true);
  const file=await download;
  assert.equal(file.suggestedFilename(),'public-brand.json');
  const exported=JSON.parse(await readFile(await file.path(),'utf8'));
  assert.deepEqual(exported,brand);
  assert.equal(await page.evaluate(()=>Object.values(localStorage).some(value=>value.includes('Perfil privado'))),false);
  console.log(JSON.stringify({engine:name,passed:['Marca pública na entrada móvel e reset de marca privada','Manifesto da instalação e exportação confirmada com allowlist']}));
}finally{await browser.close();}
