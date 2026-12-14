// Device index contains opaque account identifiers only, never email, passwords or tokens.
export async function accountDevice(project,email,value) {
    if (!/^[a-z]{20}$/.test(project) || typeof email !== 'string' || email.length > 254) throw new Error('Conta inválida.');
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.trim().toLowerCase()));
    const id = Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
    const db = await new Promise((resolve,reject)=>{const r=indexedDB.open(`isis-devices-v1-${project}`,1);r.onupgradeneeded=()=>r.result.createObjectStore('accounts',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(new Error('Não foi possível abrir o índice local.'));});
    try {return await new Promise((resolve,reject)=>{
        const tx=db.transaction('accounts',value?'readwrite':'readonly');let result;
        tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(new Error('Não foi possível salvar o índice local.'));
        if(value) {
            for(const field of ['owner','clinic','vault']) if(!/^[a-f0-9-]{36}$/.test(value[field])){tx.abort();return;}
            tx.objectStore('accounts').put({id,owner:value.owner,clinic:value.clinic,vault:value.vault});
        } else {const r=tx.objectStore('accounts').get(id);r.onsuccess=()=>{result=r.result;};}
    });}finally{db.close();}
}
