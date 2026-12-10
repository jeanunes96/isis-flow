import { openAccountCache } from './account-cache.js';
import { splitLocalFiles, joinLocalFiles } from './account-files.js';
import { validateClinicalRelations } from './backup-validation.js';

// The legacy vault is deliberately not imported here. Migration reads a copy.
export function createAccountRepository({ auth, session, config, cacheFactory = openAccountCache }) {
    let cache, identity, closed = false, versions = new Map(), syncing;
    function check() {
        const now = session.identity();
        if (closed || !identity || now?.owner !== identity.owner || now?.clinic !== identity.clinic || now?.vault !== identity.vault)
            throw new Error('A sessão foi encerrada. Entre novamente.');
    }
    async function open() {
        identity = session.identity();
        if (!identity) throw new Error('Desbloqueie a conta.');
        cache = await cacheFactory(config.project, identity.owner, () => !closed && session.identity()?.owner === identity.owner && session.identity()?.clinic === identity.clinic, identity.clinic ?? identity.owner);
        if (!identity.offline) await sync();
        else {
            const data = await cache.snapshot(), state = data.meta.find(row=>row.id==='state');
            if (!state || state.vault !== identity.vault) throw new Error('A cópia offline não está disponível para esta conta.');
        }
    }
    async function sync() {
        check();
        if (identity.offline) throw new Error('Entre novamente com internet para sincronizar. As alterações locais estão preservadas.');
        if (syncing) return syncing;
        syncing = (async () => {
            let local = await cache.snapshot();
            for (const operation of [...local.outbox].sort((a,b) => a.revision-b.revision)) {
                const revision = await auth.rpc('clinic_commit', {p_operation:operation.id,p_revision:operation.revision,p_mutations:operation.mutations});
                check(); await cache.acknowledge(operation.id,revision);
            }
            local = await cache.snapshot();
            const remote = await auth.rpc('clinic_snapshot',{}); check();
            if (!remote || remote.vault !== identity.vault || remote.owner !== identity.owner || remote.clinic !== identity.clinic) throw new Error('O cofre remoto mudou. Entre novamente.');
            const tables={},routes=new Set();
            for(const row of remote.records){
                const route=`${row.collection}/${row.id}`;
                if(routes.has(route))throw new Error('Resposta remota duplicada.');routes.add(route);
                (tables[row.collection]??=[]).push(await read(local,{...row,recordId:row.id}));
            }
            validateClinicalRelations(tables);check();
            await cache.replaceSnapshot(remote,local.meta.find(row=>row.id==='state')?.revision ?? null);
            return status();
        })();
        try { return await syncing; } finally { syncing = undefined; }
    }
    async function status() {
        check(); const data = await cache.snapshot(), state = data.meta.find(row=>row.id==='state');
        return {pending:data.outbox.length,revision:state?.revision ?? 0,serverRevision:state?.serverRevision ?? 0,offline:!!identity.offline};
    }
    async function read(data, row) {
        const entry = await session.decrypt(row.collection,row.recordId,row.version,row.envelope);
        if (entry.id !== row.recordId) throw new Error('Identidade de registro inválida.');
        return joinLocalFiles(row.collection,entry,async id => {
            const asset = data.assets.find(a=>a.id===id);
            return asset ? session.decrypt('LocalAssets',id,1,asset.envelope) : null;
        });
    }
    async function getSnapshot(stores) {
        check(); const data = await cache.snapshot(), result = {};
        const observed = new Map();
        for (const store of stores) {
            result[store] = [];
            for (const row of data.records.filter(r=>r.collection===store)) {
                result[store].push(await read(data,row)); observed.set(`${store}/${row.recordId}`,row.version);
            }
        }
        check();
        for (const route of versions.keys()) if (stores.includes(route.split('/')[0])) versions.delete(route);
        for (const [route,version] of observed) versions.set(route,version);
        return result;
    }
    async function commit(mutations) {
        check();
        if (!Array.isArray(mutations) || !mutations.length || mutations.length > 10000) throw new Error('Lote de alterações inválido.');
        const data = await cache.snapshot(), state = data.meta.find(row=>row.id==='state');
        if (!state) throw new Error('Sincronize a conta antes de salvar.');
        const prepared = [], assets = [], projected = {};
        for (const row of data.records) {
            projected[row.collection] ??= [];
            projected[row.collection].push(await read(data,row));
        }
        for (const mutation of mutations) {
            const {store:collection,id} = mutation, route = `${collection}/${id}`;
            const previous=(projected[collection]??[]).find(row=>row.id===id);
            if(!mutation.delete && ['ClinicalRecords','ClinicalRecordRevisions'].includes(collection) && previous?.fields.localFiles && !previous.fields.attachments){
                const references=JSON.parse(previous.fields.localFiles);
                if(references.attachments && (mutation.value?.fields.attachments || mutation.value?.fields.localFiles!==previous.fields.localFiles || mutation.value?.fields.localAttachmentNames!==previous.fields.localAttachmentNames))
                    throw new Error('Os anexos originais estão em outro aparelho. Restaure-os antes de alterar os anexos deste registro.');
            }
            const expectedVersion = mutation.expectedVersion ?? versions.get(route) ?? 0;
            if (mutation.delete && ['ClinicalRecords','ClinicalRecordRevisions','SignedDocuments','AuditEvents'].includes(collection))
                throw new Error('Históricos clínicos devem ser preservados.');
            if (data.records.some(r=>r.collection===collection && r.recordId===id) && ['ClinicalRecordRevisions','SignedDocuments','AuditEvents'].includes(collection))
                throw new Error('Históricos finalizados são imutáveis.');
            projected[collection] = (projected[collection] ?? []).filter(row=>row.id!==id);
            if (mutation.delete) { prepared.push({collection,id,expectedVersion,delete:true}); continue; }
            if (mutation.value?.id !== id) throw new Error('Identidade de registro inválida.');
            projected[collection].push(mutation.value);
            const split = await splitLocalFiles(collection,mutation.value);
            projected[collection][projected[collection].length-1]=split.record;
            for (const asset of split.assets) assets.push({id:asset.id,envelope:await session.encrypt('LocalAssets',asset.id,1,asset)});
            prepared.push({collection,id,expectedVersion,envelope:await session.encrypt(collection,id,expectedVersion+1,split.record)});
        }
        validateClinicalRelations(projected); check();
        const referencedAssets=new Set();
        for(const rows of Object.values(projected))for(const row of rows)if(row.fields.localFiles)
            for(const ref of Object.values(JSON.parse(row.fields.localFiles)))referencedAssets.add(ref.id);
        // Retain assets prepared by an interrupted import until that import is reconciled.
        const removedAssets=data.imports.length?[]:data.assets.filter(asset=>!referencedAssets.has(asset.id)).map(asset=>asset.id);
        await cache.commit(state.revision,prepared,assets,crypto.randomUUID(),removedAssets);
        for (const mutation of prepared) {
            const route = `${mutation.collection}/${mutation.id}`;
            if (mutation.delete) versions.delete(route); else versions.set(route,mutation.expectedVersion+1);
        }
        // A saved local transaction remains saved even when the network fails.
        // UI calls sync explicitly and displays pending count; never discard it.
    }
    async function exportBackup() {
        check(); const data = await cache.snapshot(); check();
        const backup={format:'isis-account-backup',version:2,project:config.project,owner:identity.owner,
            clinic:identity.clinic ?? identity.owner,vault:identity.vault,createdAt:new Date().toISOString(),data};
        const encoded=JSON.stringify(backup);
        if(encoded.length>128*1024*1024-4096)throw new Error('O backup excede 128 MB. Preserve uma cópia separada das fotos antes de continuar.');
        const id=crypto.randomUUID();
        const envelope=await session.encrypt('BackupManifests',id,1,{sha256:await backupDigest(backup)});check();
        return JSON.stringify({...backup,integrity:{id,envelope}});
    }
    async function backupDigest(backup){
        const {integrity,...payload}=backup;
        // Canonical field order binds ALL supported metadata, ciphertext, deletes and pending operations.
        const ordered={format:payload.format,version:payload.version,project:payload.project,owner:payload.owner,clinic:payload.clinic,vault:payload.vault,createdAt:payload.createdAt,data:payload.data};
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(ordered)))),v=>v.toString(16).padStart(2,'0')).join('');
    }
    async function readBackup(json) {
        check();
        if(typeof json!=='string'||json.length>128*1024*1024)throw new Error('Backup muito grande ou inválido.');
        const backup=JSON.parse(json), data=backup.data;
        if(backup.format!=='isis-account-backup'||backup.version!==2||backup.project!==config.project||backup.owner!==identity.owner||backup.clinic!==identity.clinic||backup.vault!==identity.vault
            ||!data||!Array.isArray(data.records)||!Array.isArray(data.assets)||!Array.isArray(data.outbox)||!Array.isArray(data.meta)
            ||data.records.length>100000||data.assets.length>100000||data.outbox.length>10000||!Number.isFinite(Date.parse(backup.createdAt)))
            throw new Error('Este backup não pertence à conta e ao cofre abertos.');
        if(!/^[a-f0-9-]{36}$/.test(backup.integrity?.id))throw new Error('Backup sem manifesto autenticado.');
        const verified=await session.decrypt('BackupManifests',backup.integrity.id,1,backup.integrity.envelope);
        if(verified.sha256!==await backupDigest(backup))throw new Error('O conteúdo do backup foi alterado. Nenhum dado foi restaurado.');
        const seen=new Set(), tables={};
        for(const asset of data.assets){
            if(seen.has(asset.id)||!/^[a-f0-9]{64}$/.test(asset.id))throw new Error('Arquivos duplicados ou inválidos.');seen.add(asset.id);
            const value=await session.decrypt('LocalAssets',asset.id,1,asset.envelope);
            if(value.id!==asset.id||typeof value.content!=='string')throw new Error('Arquivo corrompido.');
            const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value.content))),b=>b.toString(16).padStart(2,'0')).join('');
            if(digest!==asset.id)throw new Error('A integridade de uma fotografia não foi confirmada.');
        }
        seen.clear();
        for(const row of data.records){
            if(row.id!==`${row.collection}/${row.recordId}`||seen.has(row.id))throw new Error('Registros duplicados ou inválidos.');seen.add(row.id);
            (tables[row.collection]??=[]).push(await read(data,row));
        }
        validateClinicalRelations(tables);check();
        return backup;
    }
    async function previewBackup(json) {
        const backup=await readBackup(json);
        return {schemaVersion:2,createdAt:backup.createdAt,records:backup.data.records.length,counts:{arquivosLocais:backup.data.assets.length,alteracoesPendentes:backup.data.outbox.length}};
    }
    async function restoreBackup(json,confirmation) {
        if(confirmation!=='RESTAURAR')throw new Error('Digite RESTAURAR para confirmar.');
        const backup=await readBackup(json), data=backup.data, local=await cache.snapshot();
        const state=local.meta.find(row=>row.id==='state'), restoreQueue=data.outbox.length>0;
        if(!state)throw new Error('Abra a conta antes de restaurar.');
        if(restoreQueue){
            if(identity.offline)throw new Error('Conecte-se para conferir as alterações pendentes do backup antes de restaurar.');
            if(local.outbox.length)throw new Error('Há alterações locais pendentes. Exporte uma cópia e sincronize antes de restaurar.');
            const remote=await auth.rpc('clinic_snapshot',{});check();
            const savedState=data.meta.find(row=>row.id==='state');
            if(remote?.owner!==identity.owner||remote.clinic!==identity.clinic||remote.vault!==identity.vault||remote.revision!==state.serverRevision||remote.revision!==savedState?.serverRevision)
                throw new Error('O servidor avançou desde este backup. Nenhum registro foi substituído; preserve o arquivo para reconciliar as pendências.');
            const rows=new Map(remote.records.map(row=>[`${row.collection}/${row.id}`,row]));let revision=remote.revision;
            const operations=new Set();
            for(const operation of [...data.outbox].sort((a,b)=>a.revision-b.revision)){
                if(!/^[a-f0-9-]{36}$/.test(operation.id)||operations.has(operation.id)||operation.revision!==revision++||!Array.isArray(operation.mutations)||!operation.mutations.length)
                    throw new Error('Fila de backup inválida.');operations.add(operation.id);
                const routes=new Set();
                for(const mutation of operation.mutations){
                    const route=`${mutation.collection}/${mutation.id}`,old=rows.get(route);
                    if(routes.has(route)||(old?.version??0)!==mutation.expectedVersion)throw new Error('Conflito nas pendências do backup.');routes.add(route);
                    if((mutation.delete&&['ClinicalRecords','ClinicalRecordRevisions','SignedDocuments','AuditEvents'].includes(mutation.collection))||(old&&['ClinicalRecordRevisions','SignedDocuments','AuditEvents'].includes(mutation.collection)))throw new Error('O backup tenta alterar um histórico protegido.');
                    if(mutation.delete)rows.delete(route);
                    else {const version=mutation.expectedVersion+1,value=await session.decrypt(mutation.collection,mutation.id,version,mutation.envelope);if(value.id!==mutation.id)throw new Error('Registro inválido.');rows.set(route,{collection:mutation.collection,id:mutation.id,version,envelope:mutation.envelope});}
                }
            }
            if(rows.size!==data.records.length||savedState.revision!==revision)throw new Error('Fila e registros do backup divergem.');
            for(const row of data.records){const actual=rows.get(row.id);if(!actual||actual.version!==row.version||actual.envelope.iv!==row.envelope.iv||actual.envelope.data!==row.envelope.data)throw new Error('A integridade da fila não foi confirmada.');}
        }
        check();await cache.restoreVerified(data,state.revision,restoreQueue);versions.clear();
        return {restoredAssets:data.assets.length,restoredPending:restoreQueue?data.outbox.length:0};
    }
    function previewImport(source) {
        check();
        if (!source || !Array.isArray(source.records) || source.records.length > 100000 || typeof source.fingerprint !== 'string')
            throw new Error('Cópia de origem inválida.');
        const tables = {}, counts = {}, routes = new Set();
        for (const row of source.records) {
            const route = `${row.collection}/${row.id}`;
            if (routes.has(route) || row.value?.id !== row.id || !Number.isSafeInteger(row.version) || row.version < 1)
                throw new Error('Registro de origem inválido.');
            routes.add(route); (tables[row.collection] ??= []).push(row.value);
            counts[row.collection] = (counts[row.collection] ?? 0) + 1;
        }
        validateClinicalRelations(tables);
        return {records:source.records.length,counts,sourceVault:source.vault,sourceRevision:source.revision};
    }
    async function importLegacy(source, {backupConfirmed = false} = {}) {
        previewImport(source);
        if (!backupConfirmed) throw new Error('Confirme o backup externo antes de importar.');
        const local = await cache.snapshot();
        if (local.outbox.length) throw new Error('Sincronize as alterações pendentes antes de importar.');
        let prepared;
        for (const item of local.imports) {
            const value = await session.decrypt('Imports',item.id,1,item.envelope);
            if (value.fingerprint === source.fingerprint) {
                prepared = value;
                if (value.chunks) {
                    prepared.rows = [];
                    for (const id of value.chunks) {
                        const chunk = local.imports.find(row=>row.id===id);
                        if (!chunk) throw new Error('A preparação local da importação está incompleta. Preserve o cofre original.');
                        prepared.rows.push(...(await session.decrypt('Imports',id,1,chunk.envelope)).rows);
                    }
                }
                break;
            }
        }
        if (!prepared) {
            if (local.records.length) throw new Error('A conta já possui dados. Nenhum dado foi substituído.');
            const id = crypto.randomUUID(), rows = [], assets = [];
            for (const row of source.records) {
                const split = await splitLocalFiles(row.collection,row.value);
                for (const asset of split.assets) assets.push({id:asset.id,envelope:await session.encrypt('LocalAssets',asset.id,1,asset)});
                rows.push({collection:row.collection,id:row.id,version:row.version,
                    envelope:await session.encrypt(row.collection,row.id,row.version,split.record)});
            }
            const manifest = await session.encrypt('ImportManifest',id,1,{fingerprint:source.fingerprint,count:rows.length});
            const chunks = []; let chunkRows = [], chunkSize = 0;
            async function saveChunk() {
                if (!chunkRows.length) return;
                const chunkId=crypto.randomUUID(); chunks.push(chunkId);
                await cache.saveImport(chunkId,await session.encrypt('Imports',chunkId,1,{rows:chunkRows}));
                chunkRows=[];chunkSize=0;
            }
            for(const row of rows) {
                const size=JSON.stringify(row).length;
                if(size>6*1024*1024)throw new Error('Um registro excede o tamanho permitido para importar. Preserve o original e reduza seus anexos.');
                if(chunkSize+size>6*1024*1024)await saveChunk();
                chunkRows.push(row);chunkSize+=size;
            }
            await saveChunk();
            prepared = {id,rows,manifest,fingerprint:source.fingerprint,chunks};
            await cache.saveImport(id,await session.encrypt('Imports',id,1,{id,manifest,fingerprint:source.fingerprint,chunks}),assets);
        }
        const begin = await auth.rpc('clinic_import_begin',{p_import:prepared.id,p_source:source.vault,p_source_revision:source.revision,
            p_count:prepared.rows.length,p_manifest:prepared.manifest}); check();
        if (begin.id !== prepared.id) throw new Error('Outra importação já existe. Preserve a cópia e entre no aparelho de origem.');
        if (begin.status !== 'committed') {
            let stage=[],stageBytes=0;
            async function uploadStage(){if(stage.length){await auth.rpc('clinic_import_stage',{p_import:prepared.id,p_records:stage});check();stage=[];stageBytes=0;}}
            for(const row of prepared.rows){
                const size=JSON.stringify(row).length;
                if(stage.length && (stage.length>=100 || stageBytes+size>6*1024*1024))await uploadStage();
                stage.push(row);stageBytes+=size;
            }
            await uploadStage();
            const actual=[];
            for (let offset=0; offset<prepared.rows.length; offset+=250)
                actual.push(...await auth.rpc('clinic_import_read',{p_import:prepared.id,p_offset:offset}));
            check();
            if (actual.length !== prepared.rows.length) throw new Error('A conferência da importação falhou. Tente retomar.');
            for (const row of prepared.rows) {
                const remote = actual.find(r=>r.collection===row.collection && r.id===row.id);
                if (!remote || remote.version !== row.version || remote.envelope.iv !== row.envelope.iv || remote.envelope.data !== row.envelope.data)
                    throw new Error('A integridade da importação não foi confirmada.');
                await session.decrypt(row.collection,row.id,row.version,remote.envelope);
            }
            await auth.rpc('clinic_import_finish',{p_import:prepared.id,p_manifest:prepared.manifest});
        }
        await sync();
        return {imported:prepared.rows.length,sourcePreserved:true};
    }
    function close() { closed=true; versions.clear(); cache?.close(); }
    return Object.freeze({open,sync,status,getSnapshot,commit,exportBackup,previewBackup,restoreBackup,previewImport,importLegacy,close,
        confirmBackupSaved:async()=>{check();return cache.confirmBackupSaved();},
        backupDate:async()=>{check();return (await cache.snapshot()).meta.find(row=>row.id==='backup')?.confirmedAt ?? null;},
        getAll:async store=>(await getSnapshot([store]))[store],
        get:async (store,id)=>(await getSnapshot([store]))[store].find(row=>row.id===id) ?? null});
}
