// Validation for the persisted ClinicEntry representation and the explicitly
// defined backup metadata record. Unknown representations are rejected.
const patientRequired = new Set(['ClinicalRecords', 'ClinicalRecordRevisions', 'SignedDocuments',
    'AnamnesisResponses', 'Photos', 'FacialMappings', 'Quotes', 'TreatmentPlans']);
const commonReferences = { patient: 'Patients', procedure: 'Procedures', appointment: 'Appointments',
    transaction: 'FinancialTransactions', clinicalRecord: 'ClinicalRecords', quoteId: 'Quotes' };
const numericFields = new Set(['amount', 'paid', 'fee', 'price', 'cost', 'discount', 'minimum', 'duration',
    'quantity', 'installments', 'returnDays', 'total', 'idleMinutes', 'backupDays']);
const dateFields = new Set(['birth', 'date', 'return', 'expires', 'validUntil', 'productExpiry']);
const questionTypes = new Set(['text', 'longtext', 'boolean', 'yesno', 'number', 'date', 'choice', 'multi', 'satisfaction', 'quality', 'size', 'frequency', 'intensity', 'pain', 'evolution', 'agreement', 'info']);

function invalid(store, detail) { throw new Error(`Backup inconsistente em ${store}. ${detail}`); }
function fieldsOf(row) { return row?.fields ?? row?.Fields; }
function idOf(row) { return String(row?.id ?? row?.Id); }
function readArray(text, store, field) {
    try {
        const value = JSON.parse(text);
        if (!Array.isArray(value) || value.length > 10000) throw new Error();
        return value;
    } catch { invalid(store, `A lista ${field} é inválida.`); }
}
function validDate(text) {
    if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(text) || !Number.isFinite(Date.parse(text))) return false;
    const date = new Date(`${text.slice(0, 10)}T00:00:00Z`);
    return date.toISOString().slice(0, 10) === text.slice(0, 10);
}

export function validateClinicalRelations(tables) {
    const indexes = Object.fromEntries(Object.entries(tables).map(([store, rows]) => [store, new Map(rows.map(row => [idOf(row), row]))]));
    function reference(store, field, target, id, required = false) {
        if (!id && !required) return;
        if (typeof id !== 'string' || !indexes[target]?.has(id)) invalid(store, `O vínculo ${field} não possui um registro correspondente.`);
    }
    function templateSnapshot(document, templateId) {
        const fields = fieldsOf(document);
        if (!fields?.canonicalPayload) return false;
        try {
            const payload = JSON.parse(fields.canonicalPayload);
            return idOf(payload.template) === templateId && typeof fieldsOf(payload.template) === 'object';
        } catch { return false; }
    }
    for (const [store, rows] of Object.entries(tables)) {
        for (const row of rows) {
            if (store === 'BackupMetadata') {
                if (row.id === 'cloud-settings') {
                    if (Object.keys(row).some(key => !['id', 'key'].includes(key)) || !/^[a-f0-9]{64}$/.test(row.key ?? ''))
                        invalid(store, 'Configuração de backup online inválida.');
                    continue;
                }
                if (row.id === 'cloud-receipt') {
                    if (Object.keys(row).some(key => !['id', 'backupId', 'createdAt', 'bytes', 'sha256'].includes(key)) ||
                        !validDate(row.createdAt) || !Number.isSafeInteger(row.bytes) || row.bytes < 100 ||
                        !/^[a-f0-9]{64}$/.test(row.sha256 ?? '') || typeof row.backupId !== 'string' || row.backupId.length > 150)
                        invalid(store, 'Confirmação de backup online inválida.');
                    continue;
                }
                const allowed = new Set(['id', 'exportedAt', 'confirmedAt', 'previousExportedAt']);
                if (row.id !== 'external-backup' || Object.keys(row).some(key => !allowed.has(key)) ||
                    !validDate(row.exportedAt) || !validDate(row.confirmedAt) ||
                    row.previousExportedAt !== null && !validDate(row.previousExportedAt))
                    invalid(store, 'Os metadados de backup são inválidos.');
                continue;
            }
            const fields = fieldsOf(row);
            if (!fields || typeof fields !== 'object' || Array.isArray(fields) || Object.values(fields).some(value => typeof value !== 'string'))
                invalid(store, 'Os campos devem conter texto.');
            if (fields.body?.startsWith('isis-richtext:1\n')) {
                let body;
                try { body = JSON.parse(fields.body.slice('isis-richtext:1\n'.length)); } catch { invalid(store, 'O texto formatado é inválido.'); }
                if (fields.body.length > 2000000 || !body || !Array.isArray(body.blocks) || body.blocks.length > 10000 || body.blocks.some(block =>
                    !block || !['paragraph','heading','bullet','number'].includes(block.kind) || !['left','center','right','justify'].includes(block.align) ||
                    !Array.isArray(block.runs) || block.runs.length > 10000 || block.runs.some(run => !run || typeof run.text !== 'string' ||
                        ['bold','italic','underline','strike'].some(key => typeof run[key] !== 'boolean') || !['sans','serif','mono'].includes(run.font) ||
                        !Number.isFinite(run.size) || run.size < 8 || run.size > 48 || !/^#[a-f\d]{6}$/i.test(run.color))))
                    invalid(store, 'O texto formatado é inválido.');
            }
            for (const key of ['createdAt', 'updatedAt', 'CreatedAt', 'UpdatedAt'])
                if (row[key] !== undefined && (typeof row[key] !== 'string' || !validDate(row[key])))
                    invalid(store, 'Os metadados de data são inválidos.');
            for (const [field, target] of Object.entries(commonReferences))
                reference(store, field, target, fields[field], field === 'patient' && patientRequired.has(store));
            const releasedBlock = fields.status === 'Cancelado' && fields.releasedBlock === 'true';
            if (store === 'Appointments' && fields.status !== 'Bloqueado' && !releasedBlock) {
                reference(store, 'patient', 'Patients', fields.patient, true);
                reference(store, 'procedure', 'Procedures', fields.procedure, true);
            }
            if (store === 'ProductBatches') reference(store, 'product', 'Products', fields.product, true);
            if (store === 'Products') reference(store, 'supplierId', 'Suppliers', fields.supplierId);
            if (store === 'Procedures') reference(store, 'consent', 'ConsentTemplates', fields.consent);
            if (store === 'InventoryMovements') reference(store, 'batch', 'ProductBatches', fields.batch, true);
            if (store === 'PaymentInstallments') reference(store, 'transaction', 'FinancialTransactions', fields.transaction, true);
            if (store === 'ClinicalRecordRevisions') reference(store, 'recordId', 'ClinicalRecords', fields.recordId, true);
            if (store === 'AnamnesisTemplates' && fields.questions?.startsWith('schema:')) {
                const questions = readArray(fields.questions.slice(7), store, 'questions');
                if (!questions.length || new Set(questions.map(question => question?.Id)).size !== questions.length ||
                    questions.some(question => typeof question?.Id !== 'string' || !question.Id ||
                        typeof question.Label !== 'string' || !question.Label.trim() || typeof question.Help !== 'string' ||
                        typeof question.Required !== 'boolean' || !questionTypes.has(question.Type) ||
                        question.YesNo !== (question.Type === 'boolean') ||
                        (question.Type === 'info' && question.Required) ||
                        (question.Options != null && (!Array.isArray(question.Options) || question.Options.length > 100 || question.Options.some(option => typeof option !== 'string' || !option.trim()))) ||
                        (['choice', 'multi'].includes(question.Type) && (!question.Options || question.Options.length < 2 || new Set(question.Options).size !== question.Options.length))))
                    invalid(store, 'O formulário de anamnese possui perguntas inválidas.');
            }
            if (store === 'FacialMappings' && fields.photo) {
                reference(store, 'photo', 'Photos', fields.photo, true);
                if (fieldsOf(indexes.Photos.get(fields.photo))?.patient !== fields.patient)
                    invalid(store, 'A fotografia não pertence ao paciente do mapa.');
            }
            if (fields.patient && fields.appointment) {
                const appointment = fieldsOf(indexes.Appointments.get(fields.appointment));
                if (appointment?.patient && appointment.patient !== fields.patient)
                    invalid(store, 'O paciente não corresponde ao atendimento vinculado.');
            }
            if (fields.template && ['SignedDocuments', 'AnamnesisResponses'].includes(store)) {
                const exists = indexes.AnamnesisTemplates.has(fields.template) || indexes.ConsentTemplates.has(fields.template);
                const document = store === 'SignedDocuments' ? row : indexes.SignedDocuments.get(fields.document);
                if (!exists && !templateSnapshot(document, fields.template)) invalid(store, 'O modelo histórico do documento está ausente.');
            }
            if (store === 'AnamnesisResponses') reference(store, 'document', 'SignedDocuments', fields.document, true);
            for (const [field, value] of Object.entries(fields)) {
                if (!value) continue;
                if (numericFields.has(field) && (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || !Number.isFinite(Number(value))))
                    invalid(store, `O campo numérico ${field} é inválido.`);
                if (dateFields.has(field) && !validDate(value)) invalid(store, `A data ${field} é inválida.`);
            }
            if (store === 'Settings') {
                for (const [field, maximum] of [['idleMinutes', 60], ['backupDays', 365]])
                    if (fields[field] && (!Number.isInteger(Number(fields[field])) || Number(fields[field]) < 1 || Number(fields[field]) > maximum))
                        invalid(store, `A configuração ${field} está fora do intervalo permitido.`);
            }
            if (fields.consumptions) {
                for (const line of readArray(fields.consumptions, store, 'consumptions')) {
                    reference(store, 'consumptions.BatchId', 'ProductBatches', line?.BatchId ?? line?.batchId, true);
                    const quantity = line?.Quantity ?? line?.quantity;
                    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0)
                        invalid(store, 'A quantidade de produto utilizado é inválida.');
                }
            }
            if (fields.lines && ['Quotes', 'TreatmentPlans'].includes(store)) {
                for (const line of readArray(fields.lines, store, 'lines')) {
                    reference(store, 'lines.ProcedureId', 'Procedures', line?.ProcedureId ?? line?.procedureId);
                    const quantity = line?.Quantity ?? line?.quantity;
                    const price = line?.UnitPrice ?? line?.unitPrice;
                    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000 || typeof price !== 'number' || !Number.isFinite(price) || price < 0)
                        invalid(store, 'Uma linha de orçamento possui quantidade ou preço inválido.');
                }
            }
        }
    }
}
