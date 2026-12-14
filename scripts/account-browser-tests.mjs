import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const allowed = new Set(['vault.js','backup-validation.js','vendor/dexie.mjs','account-crypto.js','account-files.js','account-session.js','account-cache.js']);
const server = http.createServer(async(req,res)=>{
    const route = req.url.slice(1);
    if (!route) { res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Teste isolado de migração</title>'); return; }
    if (!allowed.has(route)) {res.writeHead(404).end();return;}
    try {res.writeHead(200,{'Content-Type':'text/javascript'}).end(await readFile(new URL('../src/IsisFlow.Infrastructure/wwwroot/'+route,import.meta.url)));}
    catch {res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
    for (const [name, engine] of Object.entries({chromium,webkit}).filter(([name])=>!process.env.BROWSER_ENGINE||name===process.env.BROWSER_ENGINE)) {
        const browser = await engine.launch({headless:true,...(name==='chromium'?{channel:process.env.BROWSER_CHANNEL||'chrome'}:{})});
        try {
            const page = await browser.newPage();
            await page.goto(`http://127.0.0.1:${server.address().port}`);
            const result = await page.evaluate(async()=>{
                const vault = await import('/vault.js');
                const crypt = await import('/account-crypto.js');
                const password = 'Somente-dados-ficticios-2026!';
                await vault.create(password);
                const entry = {id:'patient-1',fields:{name:'Paciente Fictícia'},createdAt:'2026-12-08T12:00:00Z',updatedAt:'2026-12-08T12:00:00Z'};
                await vault.commit([{store:'Patients',id:entry.id,value:entry}]);
                vault.lock();
                const raw = async()=>{
                    const db = await new Promise((resolve,reject)=>{const r=indexedDB.open('isis-flow');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
                    try {return await new Promise((resolve,reject)=>{
                        const names=Array.from(db.objectStoreNames),tx=db.transaction(names,'readonly'),rows={};
                        for(const name of names){const r=tx.objectStore(name).getAll();r.onsuccess=()=>{rows[name]=r.result;};}
                        tx.oncomplete=()=>resolve(JSON.stringify(Object.fromEntries(names.map(n=>[n,rows[n]]))));tx.onabort=()=>reject(tx.error);
                    });} finally {db.close();}
                };
                const before=await raw();
                let wrongRejected=false;
                try {await vault.readMigrationSnapshot('Senha-errada-ficticia!');}catch{wrongRejected=true;}
                const migrated=await vault.readMigrationSnapshot(password);
                const again=await vault.readMigrationSnapshot(password);
                const after=await raw();
                const created=await crypt.createAccountKey('hvfvetprmcteajibwgxq','11111111-1111-4111-8111-111111111111',password);
                const envelope=await crypt.encryptAccountRecord(created.key,'hvfvetprmcteajibwgxq',created.bundle.owner,'Patients',entry.id,1,entry);
                const recovered=await crypt.recoverAccountKey(created.bundle,'hvfvetprmcteajibwgxq',created.bundle.owner,created.recoveryCode,'Outra-senha-ficticia-2026!');
                const opened=await crypt.decryptAccountRecord(recovered.key,'hvfvetprmcteajibwgxq',created.bundle.owner,'Patients',entry.id,1,envelope);
                return {unchanged:before===after,locked:!(await vault.status()).unlocked,wrongRejected,
                    stable:migrated.fingerprint===again.fingerprint,count:migrated.records.length,
                    sameRecord:JSON.stringify(migrated.records[0].value)===JSON.stringify(entry),
                    recovered:JSON.stringify(opened)===JSON.stringify(entry)};
            });
            assert.deepEqual(result,{unchanged:true,locked:true,wrongRejected:true,stable:true,count:1,sameRecord:true,recovered:true});
            console.log(`PASS ${name}: cofre preservado byte a byte, leitura consistente sem desbloquear, criptografia e recuperação.`);
            const cacheResult = await page.evaluate(async()=>{
                const {openAccountCache}=await import('/account-cache.js');
                const project='hvfvetprmcteajibwgxq',owner='11111111-1111-4111-8111-111111111111';
                let unlocked=true;
                const first=await openAccountCache(project,owner,()=>unlocked);
                const second=await openAccountCache(project,owner,()=>unlocked);
                const other=await openAccountCache(project,'22222222-2222-4222-8222-222222222222',()=>unlocked);
                try {
                    await first.replaceSnapshot({vault:owner,key:{encrypted:true},revision:0,records:[]},null);
                    const row={collection:'Patients',id:'test-patient',expectedVersion:0,envelope:{iv:'AAAAAAAAAAAAAAAA',data:'Y2lwaGVydGV4dA=='}};
                    const op=crypto.randomUUID();
                    await first.commit(0,[row],[],op);
                    let conflict=false,pendingProtected=false;
                    try{await second.commit(0,[{...row,id:'stale'}],[],crypto.randomUUID());}catch{conflict=true;}
                    try{await second.replaceSnapshot({vault:owner,key:{},revision:0,records:[]},1);}catch{pendingProtected=true;}
                    const queued=await second.snapshot();
                    await first.acknowledge(op,1);
                    const acknowledged=await second.snapshot();
                    const isolated=await other.snapshot();
                    unlocked=false;let locked=false;try{await first.snapshot();}catch{locked=true;}
                    return {conflict,pendingProtected,queued:queued.outbox.length,records:queued.records.length,
                        acknowledged:acknowledged.outbox.length,isolated:isolated.records.length,locked};
                }finally{first.close();second.close();other.close();}
            });
            assert.deepEqual(cacheResult,{conflict:true,pendingProtected:true,queued:1,records:1,acknowledged:0,isolated:0,locked:true});
            console.log(`PASS ${name}: cache separado por conta, conflito entre conexões, fila durável e proteção contra substituição pendente.`);
        } finally {await browser.close();}
    }
} finally {await new Promise(resolve=>server.close(resolve));}
