// Split only known local binary fields; signed document payloads are immutable.
// Both returned records and local assets still require encryption before storage.
const encoder = new TextEncoder();
async function digest(value) {
    const result = await crypto.subtle.digest('SHA-256', encoder.encode(value));
    return Array.from(new Uint8Array(result), b => b.toString(16).padStart(2,'0')).join('');
}
export async function splitLocalFiles(collection, entry) {
    const record = structuredClone(entry), assets = [];
    if (!record?.id || !record.fields || typeof record.fields !== 'object') throw new Error('Registro inválido.');
    const localFields = ['Photos','FacialMappings'].includes(collection) ? ['image']
        : ['ClinicalRecords','ClinicalRecordRevisions'].includes(collection) ? ['attachments'] : [];
    let references = {};
    if (record.fields.localFiles) {
        references = JSON.parse(record.fields.localFiles);
        if (!references || typeof references !== 'object' || Array.isArray(references)) throw new Error('Referência de arquivo inválida.');
    }
    for (const field of localFields) {
        const content = record.fields[field];
        if (!content) continue; // Preserve references on an update from another device.
        if (typeof content !== 'string' || content.length > 128 * 1024 * 1024) throw new Error('Arquivo local inválido.');
        if (field === 'image' && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(content))
            throw new Error('Fotografia inválida.');
        if (field === 'attachments') {
            const attachments = JSON.parse(content);
            if (!Array.isArray(attachments)) throw new Error('Anexos inválidos.');
            record.fields.localAttachmentNames = JSON.stringify(attachments.map(a => {
                if (typeof a?.Name !== 'string' || typeof a.DataUrl !== 'string') throw new Error('Anexo inválido.');
                return { Id:a.Id, Name:a.Name, Mime:a.Mime, Size:a.Size, Sha256:a.Sha256 };
            }));
        }
        const hash = await digest(content);
        references[field] = { id: hash, sha256: hash };
        assets.push({ id:hash, content });
        record.fields[field] = '';
    }
    if (Object.keys(references).length) record.fields.localFiles = JSON.stringify(references);
    return { record, assets };
}

export async function joinLocalFiles(collection, entry, readAsset) {
    const record = structuredClone(entry);
    if (!record.fields.localFiles) return record;
    const references = JSON.parse(record.fields.localFiles);
    const allowed = ['Photos','FacialMappings'].includes(collection) ? ['image']
        : ['ClinicalRecords','ClinicalRecordRevisions'].includes(collection) ? ['attachments'] : [];
    for (const [field, reference] of Object.entries(references)) {
        if (!allowed.includes(field) || !/^[a-f0-9]{64}$/.test(reference?.id) || reference.id !== reference.sha256)
            throw new Error('Referência de arquivo inválida.');
        const asset = await readAsset(reference.id);
        if (!asset) { record.fields[field] = ''; continue; }
        if (typeof asset.content !== 'string' || await digest(asset.content) !== reference.sha256)
            throw new Error('O arquivo local falhou na verificação de integridade.');
        record.fields[field] = asset.content;
    }
    return record;
}
