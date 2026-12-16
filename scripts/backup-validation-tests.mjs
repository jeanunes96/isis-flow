import assert from 'node:assert/strict';
import { validateClinicalRelations } from '../src/IsisFlow.Infrastructure/wwwroot/backup-validation.js';

const names = ['Patients', 'Appointments', 'ClinicalRecords', 'ClinicalRecordRevisions', 'AnamnesisTemplates', 'AnamnesisResponses', 'ConsentTemplates', 'SignedDocuments', 'Procedures', 'ProcedureSessions', 'FacialMappings', 'Photos', 'TreatmentPlans', 'Quotes', 'FinancialTransactions', 'PaymentInstallments', 'Products', 'ProductBatches', 'InventoryMovements', 'Suppliers', 'Tasks', 'AuditEvents', 'Settings', 'BackupMetadata'];
const empty = () => Object.fromEntries(names.map(name => [name, []]));
const entry = (id, fields) => ({ id, fields });
function valid() {
    const tables = empty();
    tables.Patients = [entry('patient-1', { name: 'Ficticio' })];
    tables.Procedures = [entry('procedure-1', { duration: '30', price: '150.50' })];
    tables.Appointments = [entry('appointment-1', { patient: 'patient-1', procedure: 'procedure-1', date: '2026-11-29T10:00', duration: '30' })];
    return tables;
}
let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }
check('Released blocks need no patient or procedure, but normal appointments and supplied links remain validated', () => {
    const tables = empty();
    const fields = { date: '2026-12-16T10:00', duration: '30', status: 'Bloqueado' };
    tables.Appointments.push(entry('block-1', fields));
    validateClinicalRelations(tables);
    fields.status = 'Cancelado';
    assert.throws(() => validateClinicalRelations(tables));
    fields.releasedBlock = 'true';
    validateClinicalRelations(tables);
    fields.patient = 'missing';
    assert.throws(() => validateClinicalRelations(tables));
    fields.patient = '';
    fields.status = 'Agendado';
    assert.throws(() => validateClinicalRelations(tables));
});
check('Empty tables accepted and unknown record formats rejected', () => {
    validateClinicalRelations(empty());
    const tables = empty(); tables.Patients.push({ id: 'opaque', name: 'Invalid' });
    assert.throws(() => validateClinicalRelations(tables), /campos/);
});
check('Valid relationships', () => validateClinicalRelations(valid()));
check('Blocked slots without patient', () => {
    const tables = empty(); tables.Appointments.push(entry('block', { status: 'Bloqueado', duration: '30' })); validateClinicalRelations(tables);
});
check('Dangling patient rejected', () => {
    const tables = valid(); tables.Tasks.push(entry('task', { patient: 'missing' })); assert.throws(() => validateClinicalRelations(tables), /vínculo patient/);
});
check('Missing required patient rejected', () => {
    const tables = valid(); tables.Photos.push(entry('photo', {})); assert.throws(() => validateClinicalRelations(tables), /vínculo patient/);
});
check('Patient appointment mismatch rejected', () => {
    const tables = valid(); tables.Patients.push(entry('patient-2', {}));
    tables.Photos.push(entry('photo', { patient: 'patient-2', appointment: 'appointment-1' }));
    assert.throws(() => validateClinicalRelations(tables), /não corresponde/);
});
check('Invalid fields and impossible dates rejected', () => {
    const tables = valid(); tables.Patients[0].fields.birth = '2026-02-30'; assert.throws(() => validateClinicalRelations(tables), /data birth/);
    tables.Patients[0].fields = []; assert.throws(() => validateClinicalRelations(tables), /campos/);
});
check('Invalid numeric values rejected', () => {
    const tables = valid(); tables.Procedures[0].fields.price = '.5'; validateClinicalRelations(tables);
    tables.Procedures[0].fields.price = 'NaN'; assert.throws(() => validateClinicalRelations(tables), /numérico/);
});
check('Inventory requires existing product and lot', () => {
    const tables = valid(); tables.ProductBatches.push(entry('batch', { product: 'missing' }));
    assert.throws(() => validateClinicalRelations(tables), /vínculo product/);
    tables.Products.push(entry('product', { name: 'Ficticio' })); tables.ProductBatches[0].fields.product = 'product';
    tables.InventoryMovements.push(entry('move', { batch: 'batch', quantity: '-1.5' })); validateClinicalRelations(tables);
    tables.InventoryMovements[0].fields.batch = 'missing'; assert.throws(() => validateClinicalRelations(tables), /vínculo batch/);
});
check('Clinical consumption validates lot and quantity', () => {
    const tables = valid(); tables.ClinicalRecords.push(entry('record', { patient: 'patient-1', consumptions: '[{"BatchId":"missing","Quantity":1}]' }));
    assert.throws(() => validateClinicalRelations(tables), /consumptions.BatchId/);
});
check('Quote line references and quantities checked', () => {
    const tables = valid(); tables.Quotes.push(entry('quote', { patient: 'patient-1', lines: '[{"ProcedureId":"procedure-1","Quantity":1,"UnitPrice":10}]' }));
    validateClinicalRelations(tables);
    tables.Quotes[0].fields.lines = '[{"ProcedureId":"procedure-1","Quantity":0,"UnitPrice":10}]';
    assert.throws(() => validateClinicalRelations(tables), /quantidade ou preço/);
});
check('Historical template snapshot permits archived template removal', () => {
    const tables = valid(); tables.SignedDocuments.push(entry('document', { patient: 'patient-1', template: 'old-template',
        canonicalPayload: JSON.stringify({ template: entry('old-template', { body: 'Texto historico' }) }) }));
    validateClinicalRelations(tables);
    tables.SignedDocuments[0].fields.canonicalPayload = '{}'; assert.throws(() => validateClinicalRelations(tables), /modelo histórico/);
});
check('Anamnesis response links document', () => {
    const tables = valid(); tables.AnamnesisResponses.push(entry('response', { patient: 'patient-1', document: 'missing' }));
    assert.throws(() => validateClinicalRelations(tables), /vínculo document/);
});
check('Payments link financial transaction', () => {
    const tables = valid(); tables.PaymentInstallments.push(entry('payment', { transaction: 'missing', amount: '-10' }));
    assert.throws(() => validateClinicalRelations(tables), /vínculo transaction/);
});
check('Internal backup metadata uses its exact supported shape', () => {
    const tables = empty(); tables.BackupMetadata.push({ id: 'external-backup', exportedAt: '2026-11-29T10:00:00Z', confirmedAt: '2026-11-29T10:01:00Z', previousExportedAt: null });
    validateClinicalRelations(tables);
    tables.BackupMetadata[0].unexpected = 'invalid'; assert.throws(() => validateClinicalRelations(tables), /metadados/);
});
check('Supplier identifiers link correctly while document number remains text', () => {
    const tables = valid(); tables.Suppliers.push(entry('supplier', { name: 'Fornecedor ficticio', document: '00.000.000/0001-00' }));
    tables.Products.push(entry('product', { supplierId: 'supplier', supplier: 'Referencia antiga' })); validateClinicalRelations(tables);
    tables.Products[0].fields.supplierId = 'missing'; assert.throws(() => validateClinicalRelations(tables), /supplierId/);
});
check('Procedure consent template links and settings ranges checked', () => {
    const tables = valid(); tables.Procedures[0].fields.consent = 'missing'; assert.throws(() => validateClinicalRelations(tables), /consent/);
    tables.ConsentTemplates.push(entry('missing', { body: 'Texto ficticio' }));
    tables.Settings.push(entry('settings', { idleMinutes: '1', backupDays: '365' })); validateClinicalRelations(tables);
    tables.Settings[0].fields.idleMinutes = '61'; assert.throws(() => validateClinicalRelations(tables), /intervalo/);
});
check('Extended anamnesis types round trip and malformed choices are rejected', () => {
    const tables = valid();
    const questions = [
        { Id: 'choice', Label: 'Escolha fictícia', Help: '', Required: true, YesNo: false, Type: 'choice', Options: ['A', 'B'] },
        { Id: 'info', Label: 'Informação', Help: 'Texto fictício', Required: false, YesNo: false, Type: 'info', Options: null },
        { Id: 'pain', Label: 'Escala', Help: '', Required: false, YesNo: false, Type: 'pain', Options: null }
    ];
    const template = entry('extended', { name: 'Modelo fictício', questions: 'schema:' + JSON.stringify(questions) });
    tables.AnamnesisTemplates.push(template);
    validateClinicalRelations(tables);
    questions[0].Options = ['A', 'A'];
    template.fields.questions = 'schema:' + JSON.stringify(questions);
    assert.throws(() => validateClinicalRelations(tables), /perguntas inválidas/);
});
check('Rich documents accept safe runs and reject injected styles', () => {
    const tables = valid();
    const body = { blocks: [{ kind: 'paragraph', align: 'center', runs: [{ text: 'Texto fictício', bold: true, italic: false, underline: true, strike: false, font: 'serif', size: 18, color: '#9a4960' }] }] };
    const template = entry('rich', { body: 'isis-richtext:1\n' + JSON.stringify(body) });
    tables.ConsentTemplates.push(template); validateClinicalRelations(tables);
    body.blocks[0].runs[0].color = 'url(https://invalid.example)';
    template.fields.body = 'isis-richtext:1\n' + JSON.stringify(body);
    assert.throws(() => validateClinicalRelations(tables), /texto formatado/);
});
console.log(`${checks} backup validation checks passed.`);
