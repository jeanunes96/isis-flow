(() => {
  const defaultBrand = Object.freeze({ appName: 'ISIS Flow', clinicName: 'ISIS VITALITÉ', accent: '#9a4960', logo: '' });
  let currentBrand = defaultBrand;
  const brandText = (value, fallback, maximum) => typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maximum) || fallback : fallback;
  const filename = suffix => `${currentBrand.appName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).toLowerCase() || 'documento'}-${suffix}.pdf`;
  const hashBytes = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
  function make(title, body, patientSignature, professionalSignature, contentHash, signedAt, formatted = false) {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    // Take one immutable snapshot per generation. Previously stored PDFs are never
    // regenerated or rewritten when a clinic changes its identity.
    const brand = currentBrand;
    pdf.setProperties({ title, subject: `Documento local ${brand.clinicName}`, creator: brand.appName });
    let y = 22;
    const advance = height => { if (y + height > 276) { pdf.addPage(); y = 22; } };
    pdf.setTextColor(brand.accent); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16);
    let headingX = 18, headingWidth = 172, logoBottom = 0;
    if (brand.logo) {
      const properties = pdf.getImageProperties(brand.logo);
      if (!Number.isFinite(properties.width) || !Number.isFinite(properties.height) || properties.width <= 0 || properties.height <= 0)
        throw new Error('O logotipo não pôde ser incluído no PDF. Confira a imagem nas configurações.');
      const scale = Math.min(42 / properties.width, 22 / properties.height);
      const width = properties.width * scale, height = properties.height * scale;
      pdf.addImage(brand.logo, brand.logo.startsWith('data:image/png;') ? 'PNG' : 'JPEG', 18, 16, width, height);
      headingX = 66; headingWidth = 124; logoBottom = 16 + height;
    }
    for (const line of pdf.splitTextToSize(brand.clinicName, headingWidth)) { pdf.text(line, headingX, y); y += 7; }
    y = Math.max(y + 3, logoBottom + 7);
    pdf.setTextColor(40, 35, 38); pdf.setFontSize(14);
    for (const line of pdf.splitTextToSize(String(title), 172)) { advance(7); pdf.text(line, 18, y); y += 7; }
    y += 4; pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10);
    const rich = formatted ? window.isisRichText.parse(String(body)) : null;
    if (rich) {
      const style = run => {
        pdf.setFont(run.font === 'serif' ? 'times' : run.font === 'mono' ? 'courier' : 'helvetica', run.bold && run.italic ? 'bolditalic' : run.bold ? 'bold' : run.italic ? 'italic' : 'normal');
        pdf.setFontSize(run.size * .75); pdf.setTextColor(run.color);
      };
      let number = 0;
      for (const block of rich.blocks) {
        number = block.kind === 'number' ? number + 1 : 0;
        const marker = block.kind === 'bullet' ? '• ' : number ? `${number}. ` : '';
        const runs = marker ? [{ ...(block.runs[0] || { font: 'sans', size: 14, color: '#302b32' }), text: marker }, ...block.runs] : block.runs;
        const lines = []; let line = [], width = 0;
        const flush = () => { while(line.length && /^\s+$/.test(line.at(-1).text)) line.pop(); lines.push(line); line = []; width = 0; };
        for (const run of runs) {
          style(run);
          for (const token of run.text.match(/\s+|\S+/g) || []) {
            const parts = pdf.getTextWidth(token) > 172 ? pdf.splitTextToSize(token, 172) : [token];
            for (const [index, part] of parts.entries()) {
              const w = pdf.getTextWidth(part);
              if(index || width + w > 172 && line.length) flush();
              if(!line.length && /^\s+$/.test(part)) continue;
              line.push({ run, text: part, width: w }); width += w;
            }
          }
        }
        flush();
        for (const [index, items] of lines.entries()) {
          const height = Math.max(4.5, ...items.map(item => item.run.size * .75 * .35278 * 1.35));
          advance(height + 3);
          const total = items.reduce((sum, item) => sum + item.width, 0);
          let x = 18 + (block.align === 'center' ? (172 - total) / 2 : block.align === 'right' ? 172 - total : 0);
          const spaces = items.filter(item => /^\s+$/.test(item.text)).length;
          const extra = block.align === 'justify' && index < lines.length - 1 && spaces ? (172 - total) / spaces : 0;
          for (const item of items) {
            style(item.run); pdf.text(item.text, x, y);
            if(item.run.underline || item.run.strike) {
              pdf.setDrawColor(item.run.color); pdf.setLineWidth(.2);
              if(item.run.underline) pdf.line(x, y + .7, x + item.width, y + .7);
              if(item.run.strike) pdf.line(x, y - item.run.size * .08, x + item.width, y - item.run.size * .08);
            }
            x += item.width + (/^\s+$/.test(item.text) ? extra : 0);
          }
          y += height;
        }
        y += 1.5;
      }
      pdf.setFont('helvetica', 'normal'); pdf.setTextColor(40,35,38);
    } else for (const paragraph of String(body).split('\n')) {
      const heading = formatted && paragraph.startsWith('# ');
      const bullet = formatted && paragraph.startsWith('- ');
      const text = heading ? paragraph.slice(2) : bullet ? '• ' + paragraph.slice(2) : paragraph;
      if (heading) pdf.setFontSize(12);
      let x = 18;
      advance(5);
      const segments = formatted ? text.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*)/) : [text];
      for (const segment of segments) {
        const markup = formatted ? /^(\*{1,3})([^*]+)\1$/.exec(segment) : null;
        const count = markup?.[1].length ?? 0;
        const bold = heading || count >= 2;
        const italic = count === 1 || count === 3;
        pdf.setFont('helvetica', bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal');
        const content = markup?.[2] ?? segment;
        for (const token of content.match(/\s+|\S+/g) ?? []) {
          if (x + pdf.getTextWidth(token) > 190 && x > 18) { y += 5; advance(5); x = 18; }
          if (x === 18 && /^\s+$/.test(token)) continue;
          const lines = pdf.splitTextToSize(token, 172);
          for (const [index, line] of lines.entries()) {
            if (index > 0) { y += 5; advance(5); x = 18; }
            pdf.text(line, x, y);
            x += pdf.getTextWidth(line);
          }
        }
      }
      y += 5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      y += 2;
    }
    for (const [label, signature] of [['Paciente', patientSignature], ['Profissional', professionalSignature]]) {
      if (!signature) continue;
      const properties = pdf.getImageProperties(signature);
      const width = 100;
      const height = Math.min(180, width * properties.height / properties.width);
      advance(height + 18); pdf.setFontSize(10); pdf.text(label, 18, y + 5);
      pdf.addImage(signature, 'PNG', 18, y + 8, width, height); y += height + 18;
    }
    pdf.setFontSize(8);
    for (const line of pdf.splitTextToSize([signedAt ? `Registrado em ${signedAt}` : '', contentHash ? `SHA-256 do conteúdo assinado ${contentHash}` : ''].filter(Boolean).join('\n'), 172)) {
      advance(4); pdf.text(line, 18, y); y += 4;
    }
    const count = pdf.getNumberOfPages();
    for (let page = 1; page <= count; page++) {
      pdf.setPage(page); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(80, 75, 78);
      pdf.text(brand.appName, 18, 287);
      pdf.text(`${page}/${count}`, 190, 287, { align: 'right' });
    }
    return pdf;
  }
  window.isisPdf = {
    setBrand(options) {
      if (options == null) { currentBrand = defaultBrand; return; }
      const logo = typeof options.logo === 'string' && options.logo.length <= 3 * 1024 * 1024
        && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(options.logo) ? options.logo : '';
      currentBrand = Object.freeze({
        appName: brandText(options.appName, defaultBrand.appName, 60),
        clinicName: brandText(options.clinicName, defaultBrand.clinicName, 120),
        accent: /^#[a-fA-F0-9]{6}$/.test(options.accent) ? options.accent : defaultBrand.accent,
        logo
      });
    },
    template(title, body) { make(title, body, '', '', '', '', true).save(filename('modelo')); },
    quote(title, body) {
      make('Orçamento · ' + title, body, '', '', '', '').save(filename('orcamento'));
    },
    async signed(title, body, patientSignature, professionalSignature, contentHash, signedAt, formatted) {
      const pdf = make(title, body, patientSignature, professionalSignature, contentHash, signedAt, formatted);
      const bytes = pdf.output('arraybuffer');
      // jsPDF may mutate image resources while serializing. Serialize once so the
      // integrity hash always describes the exact bytes stored and downloaded.
      const view = new Uint8Array(bytes); let binary = '';
      for (let offset = 0; offset < view.length; offset += 8192) binary += String.fromCharCode(...view.subarray(offset, offset + 8192));
      return { data: `data:application/pdf;base64,${btoa(binary)}`, hash: await hashBytes(bytes) };
    },
    download(data, title) {
      const link = document.createElement('a');
      link.href = data; link.download = `${String(title).replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 80) || 'documento'}.pdf`; link.click();
    }
  };
  window.isisUi.printDocument = (title, body, image, hash) => make(title, body, image, '', hash, '').save(filename('documento'));
})();
