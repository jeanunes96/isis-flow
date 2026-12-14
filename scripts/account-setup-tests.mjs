import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import http from 'node:http';
import { startAccountSetup } from './serve-account-setup.mjs';
import { authenticationCredential } from '../src/IsisFlow.Infrastructure/wwwroot/account-crypto.js';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
await assert.rejects(startAccountSetup({email:'invalid'}));
const helper=await startAccountSetup({email:'setup-ficticio@example.invalid'});
const password='Senha-Ficticia-Setup-2026!';
try {
  const response=await fetch(helper.origin);
  assert.equal(response.status,200);
  assert.ok(response.headers.get('content-security-policy').includes("connect-src 'none'"));
  assert.ok(response.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
  assert.equal(response.headers.get('cache-control'),'no-store, max-age=0');
  assert.equal((await fetch(helper.origin+'/account-crypto.js')).status,200);
  assert.equal((await fetch(helper.origin+'/account-auth.js')).status,404);
  assert.equal((await fetch(helper.origin+'/?password=fictitious')).status,404);
  assert.equal((await fetch(helper.origin,{method:'POST',body:'fictitious-only'})).status,403);
  const forbidden=await new Promise((resolve,reject)=>{const req=http.get(helper.origin,{headers:{Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);});
  assert.equal(forbidden,403);
  for(const [name,engine]of Object.entries({chromium,webkit}).filter(([name])=>!process.env.BROWSER_ENGINE||name===process.env.BROWSER_ENGINE)){
    const browser=await engine.launch({headless:true,...(name==='chromium'?{channel:process.env.BROWSER_CHANNEL||'chrome'}:{})});
    try{
      const page=await browser.newPage();const requests=[],errors=[];
      page.on('request',request=>requests.push({url:request.url(),method:request.method(),body:request.postData()}));
      page.on('pageerror',error=>errors.push(error.message));
      // Isolate the OS clipboard: verify calls to the Clipboard API with fictitious values.
      await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.__testClipboard=value;}}}));
      await page.goto(helper.origin);
      const prepare=page.getByRole('button',{name:'Preparar credencial',exact:true});
      const copy=page.getByRole('button',{name:'Copiar credencial para o Supabase',exact:true});
      assert.equal(await copy.isDisabled(),true);
      await page.getByLabel('Senha da conta',{exact:true}).fill('curta');await page.getByLabel('Confirme a senha',{exact:true}).fill('curta');await prepare.click();
      await page.getByRole('status').filter({hasText:'12 e 1024'}).waitFor();
      await page.getByLabel('Senha da conta',{exact:true}).fill(password);await page.getByLabel('Confirme a senha',{exact:true}).fill(password+'x');await prepare.click();
      await page.getByRole('status').filter({hasText:'precisam ser iguais'}).waitFor();
      await page.getByLabel('Confirme a senha',{exact:true}).fill(password);await prepare.click();
      await page.getByRole('status').filter({hasText:'Pronto.'}).waitFor();
      assert.equal(await page.getByLabel('Senha da conta',{exact:true}).inputValue(),'');
      assert.equal(await page.getByLabel('Confirme a senha',{exact:true}).inputValue(),'');
      await copy.click();await page.getByRole('status').filter({hasText:'Credencial copiada.'}).waitFor();
      const credential=await page.evaluate(()=>window.__testClipboard);
      assert.equal(credential,await authenticationCredential('hvfvetprmcteajibwgxq',password));
      assert.notEqual(credential,password);
      const markup=await page.content();assert.ok(!markup.includes(credential));assert.ok(!markup.includes(password));
      assert.equal(await copy.isDisabled(),true);
      assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
      assert.deepEqual(await page.evaluate(async()=>await indexedDB.databases()),[]);
      assert.ok(requests.every(r=>new URL(r.url).origin===helper.origin&&r.method==='GET'&&!r.body));
      assert.ok(!JSON.stringify(requests).includes(password));assert.ok(!JSON.stringify(requests).includes(credential));
      await page.getByRole('button',{name:'Limpar área de transferência',exact:true}).click();
      assert.equal(await page.evaluate(()=>window.__testClipboard),'');
      assert.deepEqual(errors,[]);
      console.log(`PASS ${name}: local derivation, confirmation, hidden values, Clipboard API call/clear, no persistence or outgoing password requests.`);
    }finally{await browser.close();}
  }
}finally{await helper.close();}
