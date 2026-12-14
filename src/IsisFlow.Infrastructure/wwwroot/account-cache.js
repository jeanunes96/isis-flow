// Separate database per authenticated owner. All values are encrypted envelopes.
// Never opens or modifies the legacy `isis-flow` database.
export async function openAccountCache(project, owner, isCurrent, clinic = owner) {
    if (!/^[a-z]{20}$/.test(project) || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(owner))
        throw new Error('Conta inválida.');
    if (!/^[a-f0-9-]{36}$/.test(clinic)) throw new Error('Clínica inválida.');
    const db = await new Promise((resolve,reject)=>{
        const request = indexedDB.open(`isis-account-v1-${project}-${owner}${clinic === owner ? '' : '-' + clinic}`,1);
        request.onupgradeneeded=()=>{
            for(const store of ['meta','records','assets','outbox','imports']) request.result.createObjectStore(store,{keyPath:'id'});
        };
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(new Error('Não foi possível abrir o armazenamento desta conta.'));
        request.onblocked=()=>reject(new Error('Feche outras abas para atualizar o armazenamento.'));
    });
    let closed=false;
    db.onversionchange=()=>{closed=true;db.close();};
    function check() {
        if(closed || !isCurrent()) throw new Error('A sessão foi encerrada.');
    }
    function encrypted(envelope) {
        if(!envelope || typeof envelope.iv!=='string' || !/^[A-Za-z0-9+/]{16}$/.test(envelope.iv)
            || typeof envelope.data!=='string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(envelope.data)
            || Object.keys(envelope).some(k=>!['iv','data'].includes(k))) throw new Error('Conteúdo não criptografado recusado.');
    }
    function record(row) {
        if(!/^[A-Za-z]{1,40}$/.test(row.collection) || !/^[a-zA-Z0-9_-]{1,100}$/.test(row.id)
            || !Number.isSafeInteger(row.version) || row.version<1) throw new Error('Registro inválido.');
        encrypted(row.envelope);
        return {id:`${row.collection}/${row.id}`,collection:row.collection,recordId:row.id,version:row.version,envelope:row.envelope};
    }
    function transaction(stores,mode,work) {
        check();
        return new Promise((resolve,reject)=>{
            const tx=db.transaction(stores,mode);
            let result,cause;
            const fail=error=>{cause=error;tx.abort();};
            tx.oncomplete=()=>{try{check();resolve(result);}catch(error){reject(error);}};
            tx.onabort=()=>reject(cause ?? new Error('A operação local não foi salva. Confira o espaço livre.'));
            tx.onerror=()=>{};
            try{work(tx,value=>{result=value;},fail);}catch(error){fail(error);}
        });
    }
    async function snapshot() {
        return transaction(['meta','records','assets','outbox','imports'],'readonly',(tx,done)=>{
            const result={};
            for(const name of ['meta','records','assets','outbox','imports']) {
                const request=tx.objectStore(name).getAll();request.onsuccess=()=>{result[name]=request.result;};
            }
            done(result);
        });
    }
    async function replaceSnapshot(remote,expectedRevision) {
        if(!Number.isSafeInteger(remote.revision)||remote.revision<0||!Array.isArray(remote.records))throw new Error('Snapshot inválido.');
        const rows=remote.records.map(record);
        if(new Set(rows.map(r=>r.id)).size!==rows.length)throw new Error('Registros duplicados.');
        return transaction(['meta','records','outbox'],'readwrite',(tx,done,fail)=>{
            const read=tx.objectStore('meta').get('state');
            read.onsuccess=()=>{
                try{
                    check();
                    if((read.result?.revision??null)!==expectedRevision)throw new Error('Outra aba alterou os dados. Recarregue.');
                    const pending=tx.objectStore('outbox').count();
                    pending.onsuccess=()=>{
                        try{
                            check();if(pending.result)throw new Error('Há alterações locais aguardando sincronização.');
                            tx.objectStore('records').clear();for(const row of rows)tx.objectStore('records').put(row);
                            tx.objectStore('meta').put({id:'state',revision:remote.revision,serverRevision:remote.revision,vault:remote.vault,key:remote.key});
                            done(true);
                        }catch(error){fail(error);}
                    };
                }catch(error){fail(error);}
            };
        });
    }
    async function commit(expectedRevision,mutations,assets,operationId,removedAssetIds=[]) {
        if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0 || !Array.isArray(mutations)||!mutations.length
            || !/^[a-f0-9-]{36}$/.test(operationId))throw new Error('Operação inválida.');
        const unique=new Set();
        const changes=mutations.map(m=>{
            const route=`${m.collection}/${m.id}`;
            if(unique.has(route)||!Number.isSafeInteger(m.expectedVersion)||m.expectedVersion<0)throw new Error('Alteração inválida.');unique.add(route);
            if(m.delete)return {id:route,delete:true,expectedVersion:m.expectedVersion};
            return {...record({...m,version:m.expectedVersion+1}),expectedVersion:m.expectedVersion};
        });
        const files=assets.map(a=>{encrypted(a.envelope);if(!/^[a-zA-Z0-9_-]{1,100}$/.test(a.id))throw new Error('Arquivo inválido.');return {id:a.id,envelope:a.envelope};});
        // Only explicit transport fields are persisted. Never store caller objects.
        const payload=mutations.map(m=>({collection:m.collection,id:m.id,expectedVersion:m.expectedVersion,
            ...(m.delete?{delete:true}:{envelope:m.envelope})}));
        return transaction(['meta','records','outbox','assets'],'readwrite',(tx,done,fail)=>{
            const read=tx.objectStore('meta').get('state');
            read.onsuccess=()=>{
                try{
                    check();const state=read.result;
                    if(!state || state.revision!==expectedRevision)throw new Error('Outra aba alterou os dados. Recarregue.');
                    let remaining=changes.length;
                    for(const change of changes){
                        const old=tx.objectStore('records').get(change.id);
                        old.onsuccess=()=>{
                            try{
                                check();if((old.result?.version??0)!==change.expectedVersion)throw new Error('Registro alterado em outra aba.');
                                if(change.delete)tx.objectStore('records').delete(change.id);
                                else {const {expectedVersion,...row}=change;tx.objectStore('records').put(row);}
                                if(--remaining===0){
                                    for(const asset of files)tx.objectStore('assets').put(asset);
                                    for(const id of removedAssetIds)tx.objectStore('assets').delete(id);
                                    tx.objectStore('outbox').add({id:operationId,revision:expectedRevision,mutations:payload});
                                    tx.objectStore('meta').put({...state,revision:expectedRevision+1});done(expectedRevision+1);
                                }
                            }catch(error){fail(error);}
                        };
                    }
                }catch(error){fail(error);}
            };
        });
    }
    async function acknowledge(operationId,revision) {
        return transaction(['meta','outbox'],'readwrite',(tx,done,fail)=>{
            const read=tx.objectStore('outbox').get(operationId);
            read.onsuccess=()=>{
                if(!read.result){done(false);return;}
                const state=tx.objectStore('meta').get('state');
                state.onsuccess=()=>{
                    try{
                        check();if(read.result.revision+1!==revision || state.result.serverRevision!==revision-1)throw new Error('Confirmação fora de ordem.');
                        tx.objectStore('outbox').delete(operationId);
                        tx.objectStore('meta').put({...state.result,serverRevision:revision});done(true);
                    }catch(error){fail(error);}
                };
            };
        });
    }
    function close(){closed=true;db.close();}
    async function saveImport(id, envelope, assets = []) {
        if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('Importação inválida.');
        encrypted(envelope);
        const files = assets.map(asset => {
            if (!/^[a-f0-9]{64}$/.test(asset.id)) throw new Error('Arquivo inválido.');
            encrypted(asset.envelope); return {id:asset.id,envelope:asset.envelope};
        });
        return transaction(['imports','assets'],'readwrite',(tx,done)=>{
            tx.objectStore('imports').put({id,envelope});
            for(const file of files)tx.objectStore('assets').put(file);
            done(true);
        });
    }
    async function confirmBackupSaved() {
        return transaction(['meta'],'readwrite',(tx,done)=>{tx.objectStore('meta').put({id:'backup',confirmedAt:new Date().toISOString()});done(true);});
    }
    async function restoreVerified(backup, expectedRevision, restoreQueue) {
        const files=backup.assets.map(asset=>{encrypted(asset.envelope);if(!/^[a-f0-9]{64}$/.test(asset.id))throw new Error('Arquivo inválido.');return {id:asset.id,envelope:asset.envelope};});
        return transaction(['meta','records','assets','outbox'],'readwrite',(tx,done,fail)=>{
            const read=tx.objectStore('meta').get('state');
            read.onsuccess=()=>{
                try{
                    check();const state=read.result;
                    if(!state || state.revision!==expectedRevision)throw new Error('Os dados mudaram durante a restauração. Confira novamente.');
                    const count=tx.objectStore('outbox').count();
                    count.onsuccess=()=>{
                        try{
                            check();
                            if(restoreQueue && count.result)throw new Error('Sincronize as alterações locais antes de restaurar pendências.');
                            for(const file of files)tx.objectStore('assets').put(file);
                            if(restoreQueue){
                                tx.objectStore('records').clear();
                                for(const row of backup.records)tx.objectStore('records').put(record({collection:row.collection,id:row.recordId,version:row.version,envelope:row.envelope}));
                                for(const operation of backup.outbox)tx.objectStore('outbox').add(operation);
                                tx.objectStore('meta').put({...state,revision:state.serverRevision+backup.outbox.length});
                            }
                            done(true);
                        }catch(error){fail(error);}
                    };
                }catch(error){fail(error);}
            };
        });
    }
    return Object.freeze({snapshot,replaceSnapshot,commit,acknowledge,saveImport,confirmBackupSaved,restoreVerified,close});
}
