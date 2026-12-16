import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { authenticationCredential } from '../src/IsisFlow.Infrastructure/wwwroot/account-crypto.js';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engineName=process.env.BROWSER_ENGINE||'chromium',engine=engineName==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,...(engineName==='chromium'?{channel:process.env.BROWSER_CHANNEL||'chrome'}:{})});
const context=await browser.newContext({viewport:{width:1366,height:1024}}),page=await context.newPage();
page.setDefaultTimeout(10000);
const project='hvfvetprmcteajibwgxq',owner='11111111-1111-4111-8111-111111111111',clinic='8e668fc1-0679-4a3a-b516-73faf61e9d16';
const password='Conta-Ficticia-2026!',legacyPassword='Cofre-Ficticio-2026!',newPassword='Conta-Recuperada-2026!',email='ficticia@example.invalid';
let credential=await authenticationCredential(project,password),snapshot,staging=[],networkFailed=false;
const errors=[],requests=[];page.on('pageerror',error=>errors.push(error.message));
await page.exposeFunction('mockClinicAccountRequest', async (path, body) => {
  if (networkFailed) return null;
  requests.push(body);
  let value=null,status=200;
  if(path==='/auth/v1/token') {
    if(body.password!==credential)status=400;
    else value={access_token:'test-token',refresh_token:'test-refresh',expires_in:3600,user:{id:owner,email}};
  } else if(path==='/auth/v1/user'){credential=body.password;value={id:owner};}
  else if(path==='/auth/v1/logout')value={};
  else {
    const name=path.split('/').at(-1);
    if(name==='clinic_context')value={owner,clinic,role:'owner'};
    else if(name==='clinic_snapshot')value=snapshot??null;
    else if(name==='clinic_initialize'){snapshot??={owner,clinic,vault:body.p_vault,key:body.p_key,revision:0,records:[]};value=snapshot;}
    else if(name==='clinic_replace_key'){assert.deepEqual(body.p_expected,snapshot.key);snapshot.key=body.p_replacement;}
    else if(name==='clinic_import_begin')value={id:body.p_import,status:'staging'};
    else if(name==='clinic_import_stage'){staging.push(...body.p_records);}
    else if(name==='clinic_import_read')value=staging.slice(body.p_offset,body.p_offset+250);
    else if(name==='clinic_import_finish'){snapshot.records=staging;snapshot.revision=1;value=1;}
    else if(name==='clinic_commit'){
      assert.equal(body.p_revision,snapshot.revision);
      for(const mutation of body.p_mutations){const index=snapshot.records.findIndex(r=>r.collection===mutation.collection&&r.id===mutation.id);if(index>=0)snapshot.records.splice(index,1);if(!mutation.delete)snapshot.records.push({collection:mutation.collection,id:mutation.id,version:mutation.expectedVersion+1,envelope:mutation.envelope});}
      value=++snapshot.revision;
    } else throw new Error(`Unexpected RPC ${name}`);
  }
  return { status, value };
});
await page.addInitScript(origin => {
  const actualFetch = window.fetch.bind(window);
  window.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin !== origin) return actualFetch(input, options);
    const result = await window.mockClinicAccountRequest(url.pathname, JSON.parse(options?.body ?? 'null'));
    if (!result) throw new TypeError('Falha de conexão simulada');
    return new Response(JSON.stringify(result.value), {
      status: result.status, headers: { 'Content-Type': 'application/json' }
    });
  };
}, `https://${project}.supabase.co`);
const button=name=>page.getByRole('button',{name,exact:true});
async function enter(pwd,offline=false){await page.getByLabel('E-mail da conta',{exact:true}).fill(email);await page.getByLabel('Senha da conta',{exact:true}).fill(pwd);await button(offline?'Abrir cópia offline':'Entrar na conta').click();}
try {
  await page.goto(process.env.APP_URL||'http://127.0.0.1:5181');
  await page.getByRole('heading',{name:'Entrar com minha conta'}).waitFor();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 30000 });
  const original=await page.evaluate(async password=>{
    const vault=await import('./_content/IsisFlow.Infrastructure/vault.js');await vault.create(password);
    await vault.commit([{store:'Patients',id:'patient-fake',value:{id:'patient-fake',fields:{name:'Paciente Integração Fictícia',status:'Ativo'},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}}]);
    vault.lock();return (await vault.readMigrationSnapshot(password)).fingerprint;
  },legacyPassword);
  await enter(password);await page.locator('.recovery-code').waitFor();
  const code=await page.locator('.recovery-code').textContent();
  assert.equal(snapshot,undefined);
  await page.getByLabel('Digite o código que guardou').fill(code);await button('Guardei meu código').click();
  await page.locator('.app-shell').waitFor();
  await page.getByRole('navigation').getByRole('button',{name:'Backup e segurança',exact:true}).click();
  await page.getByText('Importar o cofre antigo deste aparelho',{exact:true}).click();
  await page.getByLabel('Senha do cofre antigo').fill(legacyPassword);await button('Conferir dados para importar').click();
  await page.getByText('Encontrados 1 registros.',{exact:false}).waitFor();
  await page.getByLabel('Salvei e conferi uma cópia criptografada').check();await button('Copiar dados para minha conta').click();
  await page.getByText('Importação conferida e concluída.',{exact:false}).waitFor();
  assert.equal(snapshot.records.length,1);
  const preserved=await page.evaluate(async password=>(await (await import('./_content/IsisFlow.Infrastructure/vault.js')).readMigrationSnapshot(password)).fingerprint,legacyPassword);
  assert.equal(preserved,original);
  async function changePatient(label){return page.evaluate(async label=>{const bridge=await import('./_content/IsisFlow.Infrastructure/account-bridge.js');const row=await bridge.get('Patients','patient-fake');row.fields.note=label;await bridge.commit([{store:'Patients',id:row.id,value:row}]);return bridge.accountStatus();},label);}
  const online=await changePatient('Alteração fictícia online');assert.equal(online.pending,0);assert.equal(snapshot.revision,2);
  networkFailed=true;
  const queued=await changePatient('Alteração fictícia sem rede');assert.equal(queued.pending,1);assert.equal(queued.syncFailed,true);
  await page.getByTestId('account-sync-status').filter({hasText:'A sincronização não foi confirmada'}).waitFor();
  networkFailed=false;
  const retried=await page.evaluate(async()=>await(await import('./_content/IsisFlow.Infrastructure/account-bridge.js')).sync());assert.equal(retried.pending,0);assert.equal(snapshot.revision,3);
  await button('Bloquear').click();await enter(password,true);await page.locator('.app-shell').waitFor();
  await page.reload();
  await page.locator('.app-shell').waitFor();
  const requestsBefore=requests.length;
  const offlineCommit=await changePatient('Alteração fictícia em sessão offline');assert.equal(offlineCommit.pending,1);assert.equal(requests.length,requestsBefore);
  await page.getByTestId('account-sync-status').filter({hasText:'Cópia offline neste aparelho. 1 operações'}).waitFor();
  await page.getByRole('navigation').getByRole('button',{name:'Pacientes',exact:true}).click();
  await page.getByText('Paciente Integração Fictícia',{exact:true}).first().waitFor();
  await page.getByRole('navigation').getByRole('button',{name:'Backup e segurança',exact:true}).click();
  await page.getByText('Cópia offline.',{exact:false}).waitFor();
  assert.equal(await button('Sincronizar agora').isDisabled(),true);
  await button('Bloquear para entrar com internet').click();
  await button('Recuperar meus dados').click();
  await page.getByLabel('E-mail da conta',{exact:true}).fill(email);await page.getByLabel('Senha da conta',{exact:true}).fill(password);
  await page.getByLabel('Código de recuperação',{exact:true}).fill(code);
  await page.getByLabel('Nova senha para recuperar',{exact:true}).fill(newPassword);await page.getByLabel('Confirmar nova senha para recuperar').fill(newPassword);
  await page.getByLabel('Confirmar nova senha para recuperar').press('Enter');await page.locator('.app-shell').waitFor();
  await button('Bloquear').click();await enter(newPassword);await page.locator('.app-shell').waitFor();
  const tokenRequests = () => requests.filter(body => body?.password && body?.email).length;
  const loginsBeforeReload = tokenRequests();
  const agenda = page.getByRole('navigation').getByRole('button',{name:'Agenda',exact:true});
  await agenda.click();
  const day = await page.locator('.agenda-panel').getByLabel('Data',{exact:true}).inputValue();
  const dialog = page.getByRole('dialog');
  const slot = page.locator('.calendar-appointment').filter({hasText:'Horário bloqueado'});
  async function createBlock() {
    await button('Novo agendamento').click();
    await page.getByLabel('Data e horário').fill(day+'T10:00');
    await page.getByLabel('Situação',{exact:true}).selectOption('Bloqueado');
    await button('Salvar').click();
    await dialog.waitFor({state:'hidden'});
    await slot.waitFor();
  }
  await createBlock();
  await slot.click();
  const remove = dialog.getByRole('button',{name:'Remover bloqueio',exact:true});
  page.once('dialog', popup => popup.dismiss());
  await remove.click();
  assert.equal(await slot.count(),1);
  page.once('dialog', popup => popup.accept());
  await remove.click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await slot.count(),0);
  await page.reload();
  await agenda.click();
  await page.locator('.records-panel .record-state').filter({hasText:'Cancelado'}).waitFor();
  assert.equal(await slot.count(),0);
  await createBlock();
  await page.reload();
  await agenda.click();
  await slot.waitFor();
  assert.equal(await slot.count(),1);
  console.log('PASS account agenda: release without patient, reload and reuse the same slot');
  for (let reload = 0; reload < 3; reload++) {
    await page.reload();
    await page.locator('.app-shell').waitFor();
  }
  assert.equal(tokenRequests(), loginsBeforeReload, 'Reload must not send the account password again');
  await button('Bloquear').click();
  await page.reload();
  await page.getByRole('heading',{name:'Entrar com minha conta'}).waitFor();
  assert.equal(await page.locator('.app-shell').count(), 0);
  // Only offset Date.now. Playwright's full clock replaces Navigation Timing,
  // which would hide the browser's real reload signal from the app.
  const useTestClock = () => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + Number(sessionStorage.getItem('test-offset-ms') || 0);
  };
  await page.addInitScript(useTestClock);
  await page.evaluate(useTestClock);
  const advanceTo = minutes => page.evaluate(m => sessionStorage.setItem('test-offset-ms', String(m * 60000)), minutes);
  await enter(newPassword);await page.locator('.app-shell').waitFor();
  await advanceTo(30);
  await page.keyboard.press('Tab');
  await page.reload();
  await page.locator('.app-shell').waitFor();
  await advanceTo(59);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.app-shell').count(), 1);
  await advanceTo(60);
  await page.getByRole('heading',{name:'Entrar com minha conta'}).waitFor();
  await page.reload();
  await page.getByRole('heading',{name:'Entrar com minha conta'}).waitFor();
  const payload=JSON.stringify(requests);assert.ok(!payload.includes('Paciente Integração Fictícia'));assert.ok(!payload.includes(legacyPassword));assert.ok(!payload.includes(newPassword));assert.ok(!payload.includes(password));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({engineName,passed:['Login and recovery confirmation','Non-destructive legacy import through UI','Offline access with real encrypted cache','Recovery and new password login','Same-tab reload, explicit lock and fixed 60-minute session across activity and reload','No plaintext clinical data or raw password transmitted']}));
}catch(error){console.error({alerts:await page.getByRole('alert').allTextContents(),errors,remoteInitialized:!!snapshot,records:snapshot?.records.length});throw error;}finally{await browser.close();}
