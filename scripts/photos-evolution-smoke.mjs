import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const name=process.env.BROWSER_ENGINE||'chromium';
const browser=await (name==='webkit'?webkit:chromium).launch({headless:true,...(name==='webkit'?{}:{channel:process.env.BROWSER_CHANNEL||'chrome'})});
const context=await browser.newContext({viewport:{width:1024,height:1366}}), page=await context.newPage();
const url=process.env.APP_URL||'http://127.0.0.1:5184', password='Fotos-ficticias-somente-2026!';
const call=(p,method,...args)=>p.evaluate(async({method,args})=>(await import('/_content/IsisFlow.Infrastructure/vault.js'))[method](...args),{method,args});
const entry=(id,fields)=>({id,fields,createdAt:'2026-12-01T12:00:00Z',updatedAt:'2026-12-01T12:00:00Z'});
const nav=label=>page.getByRole('navigation').getByRole('button',{name:label,exact:true}).click();
const button=label=>page.getByRole('button',{name:label,exact:true});
try{
 await page.goto(url); await page.getByLabel('Senha mestra',{exact:true}).fill(password);await page.getByLabel('Confirmar senha').fill(password);await button('Criar cofre').click();await page.getByRole('heading',{name:'Visão geral',exact:true}).waitFor();
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=20;c.getContext('2d').fillRect(0,0,20,20);return c.toDataURL();});
 await call(page,'commit',[
  {store:'Patients',id:'patient',value:entry('patient',{name:'Paciente fictícia',status:'Ativo'})},
  {store:'Procedures',id:'procedure',value:entry('procedure',{name:'Procedimento fictício'})},
  ...['visit1','visit2'].map((id,i)=>({store:'Appointments',id,value:entry(id,{patient:'patient',procedure:'procedure',date:`2026-12-0${i+1}T10:00`,status:'Concluído'})})),
  ...['before','after','other'].map((id,i)=>({store:'Photos',id,value:entry(id,{patient:'patient',appointment:i===2?'visit2':'visit1',kind:i===0?'Antes':'Depois',date:'2026-12-01',image})}))
 ]);
 await page.reload();await page.getByLabel('Senha mestra',{exact:true}).fill(password);await button('Desbloquear').click();
 await nav('Pacientes');await button('Histórico').click();await page.getByRole('heading',{name:'Evolução por atendimento'}).waitFor();assert.equal(await page.locator('.evolution-visit').count(),2);assert.equal(await page.locator('.evolution-pair').count(),1);
 await button('Fechar').click();await nav('Fotografias');await page.getByLabel('Paciente',{exact:true}).selectOption('patient');await page.getByLabel('Atendimento').selectOption('visit1');
 await page.getByLabel('Zoom conjunto').fill('150');
 await button('Apresentar comparação').click();
 assert.equal(await page.locator('[aria-label="Apresentação das fotografias"] img').count(),2);
 await button('Sair da apresentação').click();
 await button('Ver sobreposição').click();
 await page.getByLabel('Divisão da comparação').fill('35');
 assert.equal(await page.locator('.clinical-photo-overlay img').count(),2);
 assert.equal(await button('Excluir fotografia').count(),2);page.once('dialog',d=>d.dismiss());await button('Excluir fotografia').first().click();assert.equal((await call(page,'getAll','Photos')).length,3);
 page.once('dialog',d=>d.accept());await button('Excluir fotografia').first().click();await page.getByText('Fotografia excluída. O registro da exclusão foi preservado.',{exact:true}).waitFor();assert.equal((await call(page,'getAll','Photos')).length,2);
 assert.ok((await call(page,'getAll','AuditEvents')).some(row=>row.fields.action==='Excluir fotografia'));
 const remaining=(await call(page,'getAll','Photos')).find(row=>row.fields.appointment==='visit1');
 await call(page,'commit',[{store:'FacialMappings',id:'map',value:entry('map',{patient:'patient',photo:remaining.id,image})}]);
 await assert.rejects(call(page,'commit',[{store:'Photos',id:remaining.id,delete:true}]));
 await call(page,'getSnapshot',['Photos','FacialMappings']);
 const second=await context.newPage();await second.goto(url);await call(second,'unlock',password);await call(second,'getSnapshot',['Photos','FacialMappings']);
 const outcomes=await Promise.allSettled([
 call(page,'commit',[{store:'Photos',id:'other',delete:true}]),
 call(second,'commit',[{store:'FacialMappings',id:'racing-map',value:entry('racing-map',{patient:'patient',photo:'other',image})}])]);
 assert.ok(outcomes.some(result=>result.status==='rejected'));
 const data=await call(page,'getSnapshot',['Photos','FacialMappings']);
 for(const map of data.FacialMappings) assert.ok(data.Photos.some(photo=>photo.id===map.fields.photo));
 await page.setViewportSize({width:390,height:844}); assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log(JSON.stringify({engine:name,passed:['Histórico por atendimento e pares separados','Cancelar exclusão preserva foto; excluir remove e audita','Mapa impede exclusão; concorrência não deixa referência inválida','Layout móvel sem overflow horizontal']}));
}finally{await browser.close();}
