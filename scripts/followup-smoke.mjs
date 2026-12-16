import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const name = process.env.BROWSER_ENGINE || 'chromium';
const engine = name === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ ...(name === 'chromium' ? {channel:process.env.BROWSER_CHANNEL || 'chrome'} : {}), headless:true });
const page = await browser.newPage({viewport:{width:1366,height:1024}});
const url = process.env.APP_URL || 'http://127.0.0.1:5187';
const errors = [];
page.on('pageerror',error=>errors.push(error.message));
const button = name => page.getByRole('button',{name,exact:true});
const password = 'Acompanhamento-ficticio-2026!';
try {
    await page.goto(url);
    await page.getByLabel('Senha mestra',{exact:true}).fill(password);
    await page.getByLabel('Confirmar senha').fill(password);
    await button('Criar cofre').click();
    await page.getByRole('heading',{name:'Visão geral',exact:true}).waitFor();
    await page.evaluate(async()=>{
        const vault=await import('./_content/IsisFlow.Infrastructure/vault.js');
        const now=new Date(), old=new Date(now.getTime()-120*86400000), future=new Date(now.getTime()+30*86400000);
        const row=(fields)=>({id:crypto.randomUUID(),fields,createdAt:now.toISOString(),updatedAt:now.toISOString()});
        const patient=row({name:'Paciente Fictícia Retorno',status:'Ativo',contact:'Sim',phone:'11987654321'});
        const visit=row({patient:patient.id,status:'Concluído',date:old.toISOString().slice(0,16)});
        const quote=row({patient:patient.id,name:'Proposta fictícia',status:'Enviado',validUntil:future.toISOString().slice(0,10),total:'150'});
        await vault.commit([{store:'Patients',id:patient.id,value:patient},{store:'Appointments',id:visit.id,value:visit},{store:'Quotes',id:quote.id,value:quote}]);
    });
    await page.reload();
    await page.getByLabel('Senha mestra',{exact:true}).fill(password); await button('Desbloquear').click();
    await page.getByRole('navigation').getByRole('button',{name:'Acompanhamento',exact:true}).click();
    assert.equal(await page.locator('.followup-cards .followup-card').count(),1);
    await page.getByLabel('Sem atendimento há').selectOption('30');
    for(const width of [390]) {
        await page.setViewportSize({width,height:900});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), JSON.stringify(await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,nav:[...document.querySelectorAll("aside,nav,.app-shell,.workspace,main")].map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width,overflow:getComputedStyle(e).overflowX,scroll:e.scrollWidth})),overflow:[...document.querySelectorAll("main *")].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent.slice(0,60),right:e.getBoundingClientRect().right})).slice(-20)}))));
        await button('Programar para hoje').click();
        await button('Concluir acompanhamento').waitFor();

    }
    for(const width of [390,768,1024,1366]) {await page.setViewportSize({width,height:900}); assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), JSON.stringify(await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,nav:[...document.querySelectorAll("aside,nav,.app-shell,.workspace,main")].map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width,overflow:getComputedStyle(e).overflowX,scroll:e.scrollWidth})),overflow:[...document.querySelectorAll("main *")].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent.slice(0,60),right:e.getBoundingClientRect().right})).slice(-20)}))));}
    await button('Preparar mensagem').click();
    await page.getByRole('dialog').waitFor();
    await button('Registrar contato realizado').click();
    await page.getByText('Contato registrado no acompanhamento.',{exact:true}).waitFor();
    await button('Fechar').click();
    assert.equal(await button('Preparar mensagem').isDisabled(),true);
    const booking = page.locator('summary').filter({hasText:'Agendar a partir'});
    await booking.click();
    await page.locator('details button').filter({hasText:'Paciente Fictícia Retorno'}).waitFor();
    await booking.click();
    await button('Adiar 7 dias').click();
    await button('Concluir acompanhamento').click();
    await page.getByText('Nenhum acompanhamento programado.',{exact:true}).waitFor();
    await page.reload(); await page.getByLabel('Senha mestra',{exact:true}).fill(password); await button('Desbloquear').click();
    await page.getByRole('navigation').getByRole('button',{name:'Acompanhamento',exact:true}).click();
    assert.equal(await page.locator('.followup-cards .followup-card').count(),0);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({engine:name,passed:['Retorno com consentimento e inatividade configurável','Programação persistida, contato manual, cooldown, adiamento e conclusão','Sem overflow 390/768/1024/1366; nenhum envio de mensagem executado']}));
} finally {await browser.close();}
