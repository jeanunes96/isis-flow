import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=http.createServer(async(req,res)=>{
 if(req.url==='/'){res.end('<!doctype html><title>Repository fixtures</title>');return;}
 if(!/^\/(account-[a-z-]+|backup-validation)\.js$/.test(req.url)){res.writeHead(404).end();return;}
 try{res.setHeader('Content-Type','text/javascript');res.end(await readFile(new URL('../src/IsisFlow.Infrastructure/wwwroot'+req.url,import.meta.url)));}catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{for(const [engineName,engine] of Object.entries({chromium,webkit}).filter(([name])=>!process.env.BROWSER_ENGINE||name===process.env.BROWSER_ENGINE)){
 const browser=await engine.launch({headless:true,...(engineName==='chromium'?{channel:process.env.BROWSER_CHANNEL||'chrome'}:{})});
 try{
 const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);
 const result=await page.evaluate(async()=>{
  const {createAccountRepository}=await import('/account-repository.js');
  const crypt=await import('/account-crypto.js');
  const {openAccountCache}=await import('/account-cache.js');
  const project='abcdefghijklmnopqrst',owner=crypto.randomUUID(),clinic=crypto.randomUUID(),vault=crypto.randomUUID();
  const created=await crypt.createClinicKey(project,clinic,owner,'Ficticio-repository-2026!');
  let ident={owner,clinic,vault},fail=false,loseResponse=false,remote={owner,clinic,vault,key:created.bundle,revision:0,records:[]};
  const operations=new Map(),imports=new Map();
  const session={identity:()=>ident,encrypt:(c,id,v,value)=>crypt.encryptClinicRecord(created.key,project,clinic,c,id,v,value),decrypt:(c,id,v,envelope)=>crypt.decryptClinicRecord(created.key,project,clinic,c,id,v,envelope)};
  const auth={rpc:async(name,p)=>{
   if(fail)throw new Error('Offline');
   if(name==='clinic_snapshot')return structuredClone(remote);
   if(name==='clinic_commit'){
    if(operations.has(p.p_operation))return operations.get(p.p_operation);
    if(p.p_revision!==remote.revision)throw new Error('Conflict');
    for(const m of p.p_mutations){const old=remote.records.find(r=>r.collection===m.collection&&r.id===m.id);if((old?.version??0)!==m.expectedVersion)throw new Error('Version');}
    for(const m of p.p_mutations){remote.records=remote.records.filter(r=>!(r.collection===m.collection&&r.id===m.id));if(!m.delete)remote.records.push({collection:m.collection,id:m.id,version:m.expectedVersion+1,envelope:m.envelope});}
    operations.set(p.p_operation,++remote.revision);if(loseResponse){loseResponse=false;throw new Error('Response lost');}return remote.revision;
   }
   if(name==='clinic_import_begin'){if(!imports.has(p.p_import))imports.set(p.p_import,{id:p.p_import,status:'staging',rows:[]});return {...imports.get(p.p_import),rows:undefined};}
   const item=imports.get(p.p_import);if(!item)throw new Error('Missing import');
   if(name==='clinic_import_stage'){for(const row of p.p_records){if(!item.rows.some(r=>r.id===row.id&&r.collection===row.collection))item.rows.push(row);}return item.rows.length;}
   if(name==='clinic_import_read')return structuredClone(item.rows.slice(p.p_offset,p.p_offset+250));
   if(name==='clinic_import_finish'){remote.records=structuredClone(item.rows);remote.revision=1;item.status='committed';return 1;}
   throw new Error('Unknown '+name);
  }};
  const create=()=>createAccountRepository({auth,session,config:{project}});
  const entry=(id,fields)=>({id,fields,createdAt:'2026-12-10T12:00:00Z',updatedAt:'2026-12-10T12:00:00Z'});
  const ensure=(v,msg)=>{if(!v)throw new Error(msg);};
  const rejects=async f=>{let rejected=false;try{await f();}catch{rejected=true;}ensure(rejected,'Expected rejection');};
  let repo=create();await repo.open();
  await repo.commit([{store:'Patients',id:'patient',value:entry('patient',{name:'Nome ficticio privado'})}]);
  fail=true;await rejects(()=>repo.sync());ensure((await repo.status()).pending===1,'Queue lost');
  repo.close();ident={...ident,offline:true};repo=create();await repo.open();ensure((await repo.getAll('Patients'))[0].fields.name==='Nome ficticio privado','Offline read');
  await rejects(()=>repo.sync());repo.close();ident={owner,clinic,vault};repo=create();fail=false;loseResponse=true;await rejects(()=>repo.open());ensure(remote.records.length===1,'Remote commit failed');repo.close();repo=create();await repo.open();ensure((await repo.status()).pending===0&&remote.records.length===1,'Retry duplicated');
  const image='data:image/png;base64,AAAA';await repo.commit([{store:'Photos',id:'photo',value:entry('photo',{patient:'patient',image,kind:'Antes',date:'2026-12-10'})}]);await repo.sync();
  const row=remote.records.find(r=>r.id==='photo');const decoded=await session.decrypt('Photos','photo',row.version,row.envelope);ensure(decoded.fields.image===''&&decoded.fields.localFiles,'Photo bytes uploaded');ensure((await repo.get('Photos','photo')).fields.image===image,'Local photo missing');
  const cache=await openAccountCache(project,owner,()=>true,clinic);const raw=await cache.snapshot();ensure(!JSON.stringify(raw).includes('Nome ficticio privado')&&!JSON.stringify(raw).includes(image),'Plaintext cached');cache.close();
  await repo.confirmBackupSaved();ensure(await repo.backupDate(),'Backup date');
  const backup=JSON.parse(await repo.exportBackup());ensure(backup.data.assets.length===1,'Backup lacks photos');
  ensure(backup.version===2&&backup.integrity?.envelope,'Authenticated package missing');
  const forgedDelete=structuredClone(backup);
  const forgedState=forgedDelete.data.meta.find(row=>row.id==='state');
  forgedDelete.data.records=forgedDelete.data.records.filter(row=>row.recordId!=='photo');
  forgedDelete.data.outbox=[{id:crypto.randomUUID(),revision:forgedState.serverRevision,mutations:[{collection:'Photos',id:'photo',expectedVersion:1,delete:true}]}];
  forgedState.revision++;
  await rejects(()=>repo.restoreBackup(JSON.stringify(forgedDelete),'RESTAURAR'));
  ensure((await repo.getAll('Photos')).length===1&&(await repo.status()).pending===0,'Forged delete changed storage');
  for(const modify of [b=>{b.version=1;delete b.integrity;},b=>b.createdAt='2020-01-01T00:00:00Z',b=>b.data.assets=[],b=>b.data.meta.find(row=>row.id==='state').revision++]){
    const changed=structuredClone(backup);modify(changed);await rejects(()=>repo.previewBackup(JSON.stringify(changed)));
  }
  const goodEnvelope=remote.records.find(row=>row.id==='patient').envelope;
  remote.records.find(row=>row.id==='patient').envelope={iv:goodEnvelope.iv,data:'AAAA'};
  await rejects(()=>repo.sync());ensure((await repo.get('Patients','patient')).fields.name==='Nome ficticio privado','Corrupt remote replaced cache');
  remote.records.find(row=>row.id==='patient').envelope=goodEnvelope;
  await rejects(()=>repo.restoreBackup(JSON.stringify({...backup,owner:crypto.randomUUID()}),'RESTAURAR'));
  const tampered=structuredClone(backup);tampered.data.assets[0].envelope.data='AAAA';await rejects(()=>repo.previewBackup(JSON.stringify(tampered)));
  await repo.getAll('Patients');await repo.commit([{store:'Patients',id:'patient',value:entry('patient',{name:'Alteracao offline ficticia'})}]);
  const pendingBackup=await repo.exportBackup();
  await rejects(()=>repo.restoreBackup(pendingBackup,'RESTAURAR'));
  repo.close();await rejects(()=>repo.getAll('Patients'));
  await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(`isis-account-v1-${project}-${owner}-${clinic}`);r.onsuccess=resolve;r.onerror=()=>reject(r.error);});
  repo=create();await repo.open();ensure((await repo.get('Photos','photo')).fields.image==='','New device should not have photo');
  await rejects(()=>repo.restoreBackup(pendingBackup,'WRONG'));
  await repo.restoreBackup(pendingBackup,'RESTAURAR');ensure((await repo.status()).pending===1,'Pending backup not restored');
  ensure((await repo.get('Photos','photo')).fields.image===image,'Photo backup not restored');await repo.sync();
  ensure((await repo.get('Patients','patient')).fields.name==='Alteracao offline ficticia','Pending data lost');
  await rejects(()=>repo.restoreBackup(pendingBackup,'RESTAURAR'));
  const attachments=JSON.stringify([{Id:'attachment',Name:'Exame ficticio.pdf',DataUrl:'data:application/pdf;base64,AAAA',Mime:'application/pdf',Size:3,Sha256:'fixture'}]);
  await repo.commit([{store:'ClinicalRecords',id:'clinical',value:entry('clinical',{patient:'patient',attachments,status:'Rascunho'})}]);await repo.sync();
  repo.close();
  await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(`isis-account-v1-${project}-${owner}-${clinic}`);r.onsuccess=resolve;r.onerror=()=>reject(r.error);});
  repo=create();await repo.open();const unavailable=await repo.get('ClinicalRecords','clinical');ensure(unavailable.fields.attachments===''&&unavailable.fields.localAttachmentNames.includes('Exame ficticio'),'Missing attachment metadata');
  const replacement=structuredClone(unavailable);replacement.fields.attachments=attachments;
  await rejects(()=>repo.commit([{store:'ClinicalRecords',id:'clinical',value:replacement}]));
  const removedLink=structuredClone(unavailable);removedLink.fields.localFiles='';
  await rejects(()=>repo.commit([{store:'ClinicalRecords',id:'clinical',value:removedLink}]));
  const safeEdit=structuredClone(unavailable);safeEdit.fields.evolution='Outra observacao ficticia';
  await repo.commit([{store:'ClinicalRecords',id:'clinical',value:safeEdit}]);await repo.sync();ensure((await repo.get('ClinicalRecords','clinical')).fields.localFiles===unavailable.fields.localFiles,'Safe edit lost attachment link');repo.close();
  // A different clinic has its own cache and is populated only from its own remote snapshot.
  const secondClinic=crypto.randomUUID(),secondVault=crypto.randomUUID();ident={owner,clinic:secondClinic,vault:secondVault};remote={owner,clinic:secondClinic,vault:secondVault,key:created.bundle,revision:0,records:[]};
  repo=create();await repo.open();ensure((await repo.getAll('Patients')).length===0,'Cross-clinic cache');
  const source={vault:crypto.randomUUID(),revision:2,fingerprint:'fictitious-fingerprint',records:[{collection:'Patients',id:'imported',version:3,value:entry('imported',{name:'Importacao ficticia'})}]};
  await rejects(()=>repo.importLegacy(source));await repo.importLegacy(source,{backupConfirmed:true});ensure((await repo.getAll('Patients')).length===1,'Import not visible');await repo.importLegacy(source,{backupConfirmed:true});ensure((await repo.getAll('Patients')).length===1,'Import duplicated');ensure(source.records[0].value.fields.name==='Importacao ficticia','Source mutated');
  const alien={...source,fingerprint:'different',vault:crypto.randomUUID()};await rejects(()=>repo.importLegacy(alien,{backupConfirmed:true}));
  repo.close();return ['Encrypted real IndexedDB','Offline queue and reopen','Lost response and idempotent retry','Local photo separated from remote','Backup includes encrypted assets','Separate clinic cache','Verified resumable import preserves original and versions'];
 });
 assert.equal(result.length,7);console.log(JSON.stringify({engineName,result}));
 }finally{await browser.close();}
}}finally{await new Promise(resolve=>server.close(resolve));}
