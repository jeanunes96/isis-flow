import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { deflateSync, inflateSync } from 'node:zlib';
import { createHash, webcrypto } from 'node:crypto';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { jsPDF } = require('../src/IsisFlow.Web/wwwroot/vendor/jspdf.umd.min.js');
const documents = [], saves = [], links = [];
// Use the real jsPDF generator; capture output instead of triggering downloads.
function CapturedPdf(options) {
    const pdf = new jsPDF(options);
    const images = [], colors = [];
    const setTextColor = pdf.setTextColor.bind(pdf);
    pdf.setTextColor = (...args) => { colors.push(args); return setTextColor(...args); };
    const addImage = pdf.addImage.bind(pdf);
    pdf.addImage = (...args) => { images.push(args); return addImage(...args); };
    pdf.save = name => { saves.push({ name, bytes: Buffer.from(pdf.output('arraybuffer')) }); return pdf; };
    documents.push({ pdf, images, colors });
    return pdf;
}
const window = { jspdf: { jsPDF: CapturedPdf }, isisUi: {}, isisRichText: { parse: () => null } };
const sandbox = vm.createContext({ window, crypto: webcrypto, Uint8Array, btoa, document: {
    createElement: tag => {
        assert.equal(tag, 'a');
        const link = { click() { links.push({ href: this.href, download: this.download }); } };
        return link;
    }
} });
vm.runInContext(await readFile(new URL('../src/IsisFlow.Web/wwwroot/pdf.js', import.meta.url), 'utf8'), sandbox);
const api = window.isisPdf;
const bytes = result => Buffer.from(result.data.slice(result.data.indexOf('base64,') + 7), 'base64');
const hash = value => createHash('sha256').update(value).digest('hex');
function streams(pdfBytes) {
    const text = pdfBytes.toString('latin1'), parts = [];
    for (const match of text.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
        try { parts.push(inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1')); }
        catch { parts.push(match[1]); }
    }
    return text + '\n' + parts.join('\n');
}
function png(width, height) {
    function crc32(value) {
        let crc = 0xffffffff;
        for (const byte of value) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
        return (crc ^ 0xffffffff) >>> 0;
    }
    function chunk(name, value) {
        const kind = Buffer.from(name), size = Buffer.alloc(4), checksum = Buffer.alloc(4);
        size.writeUInt32BE(value.length); checksum.writeUInt32BE(crc32(Buffer.concat([kind, value])));
        return Buffer.concat([size, kind, value, checksum]);
    }
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
    const pixels = Buffer.alloc((width * 4 + 1) * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const offset = y * (width * 4 + 1) + 1 + x * 4;
        pixels[offset] = 24; pixels[offset + 1] = 93; pixels[offset + 2] = 133;
        pixels[offset + 3] = x >= 3 && y >= 3 && x < width - 3 && y < height - 3 ? 255 : 0;
    }
    return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
        chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

await mkdir('TestResults/pdf', { recursive: true });
const old = await api.signed('Documento anterior ficticio', 'Conteudo preservado.', '', '', 'abc123', '09/12/2026', false);
assert.equal(old.hash, hash(bytes(old)));
assert.ok(streams(bytes(old)).includes('ISIS Flow'));
const originalData = old.data;
const brand = { appName: 'Aurora Care', clinicName: 'Clinica Aurora Ficticia', accent: '#185d85', logo: png(80, 40) };
api.setBrand(brand);
brand.appName = 'Mutacao externa nao aplicada';
const body = Array.from({ length: 72 }, (_, i) => `Linha ${i + 1}: orientacao ficticia para verificar a paginacao e o rodape.`).join('\n');
const branded = await api.signed('Termo de exemplo', body, '', '', 'hash-ficticio', '09/12/2026', false);
const parsed = streams(bytes(branded));
assert.ok(parsed.includes('Clinica Aurora Ficticia'));
assert.ok(parsed.includes('Aurora Care'));
assert.ok(!parsed.includes('ISIS VITALIT'));
assert.ok(!parsed.includes('ISIS Flow'));
assert.ok(!parsed.includes('Mutacao externa nao aplicada'));
assert.ok(parsed.includes('/SMask'), 'Transparent logo must retain an alpha mask in PDF');
const generated = documents.at(-1);
assert.ok(generated.pdf.getNumberOfPages() > 1);
assert.equal(generated.colors[0][0], '#185d85');
assert.equal(generated.images.length, 1);
const [, format, x, y, width, height] = generated.images[0];
assert.equal(format, 'PNG'); assert.equal(x, 18); assert.equal(y, 16);
assert.equal(width / height, 2);
assert.ok(width <= 42 && height <= 22);
assert.equal(branded.hash, hash(bytes(branded)));
await writeFile('TestResults/pdf/branding-aurora.pdf', bytes(branded));
api.template('Modelo ficticio', '# Titulo\nTexto **em negrito**.');
api.quote('Paciente ficticia', 'Procedimento: R$ 100,00\nTotal: R$ 100,00');
window.isisUi.printDocument('Relatorio ficticio', 'Dados ficticios.', '', '');
assert.deepEqual(saves.map(save => save.name), ['aurora-care-modelo.pdf', 'aurora-care-orcamento.pdf', 'aurora-care-documento.pdf']);
for (const saved of saves) assert.ok(streams(saved.bytes).includes('Clinica Aurora Ficticia'));
const signedImages = await api.signed('Assinaturas ficticias', 'Documento assinado de teste.', png(100, 20), png(100, 20), 'hash-conteudo', '09/12/2026', false);
assert.equal(documents.at(-1).images.length, 3);
assert.equal(signedImages.hash, hash(bytes(signedImages)));
api.download(old.data, 'Documento anterior ficticio');
assert.equal(links[0].href, originalData);
assert.equal(hash(Buffer.from(links[0].href.split('base64,')[1], 'base64')), old.hash);
assert.equal(old.data, originalData);
api.setBrand({ appName: 'Long Name', clinicName: 'Clinica ficticia com um nome longo para verificar o cabeçalho em mais de uma linha sem sobrepor o titulo do documento', accent: '#235d45', logo: png(30, 100) });
const long = await api.signed('Titulo abaixo da marca', 'O corpo deve iniciar abaixo do cabeçalho.', '', '', '', '', false);
const tallLogo = documents.at(-1).images[0];
assert.equal(tallLogo[4] / tallLogo[5], 0.3);
await writeFile('TestResults/pdf/branding-long-name.pdf', bytes(long));
api.setBrand(null);
const reset = await api.signed('Retorno ao padrao', 'Sem marca da clinica anterior.', '', '', '', '', false);
assert.ok(streams(bytes(reset)).includes('ISIS Flow'));
assert.ok(!streams(bytes(reset)).includes('Aurora Care'));
assert.equal(documents.at(-1).images.length, 0);
console.log('PASS: PDFs reais com marca/cor/logo proporcional transparente, paginacao, APIs preservadas, reset e download historico byte a byte.');
