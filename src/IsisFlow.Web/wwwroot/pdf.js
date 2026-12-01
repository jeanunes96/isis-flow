(() => {
  const hashBytes = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
  function make(title, body, patientSignature, professionalSignature, contentHash, signedAt, formatted = false) {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title, subject: 'Documento local ISIS Flow', creator: 'ISIS Flow' });
    let y = 22;
    const advance = height => { if (y + height > 276) { pdf.addPage(); y = 22; } };
    pdf.setTextColor(154, 73, 96); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16);
    pdf.text('ISIS VITALITÉ', 18, y); y += 10;
    pdf.setTextColor(40, 35, 38); pdf.setFontSize(14);
    for (const line of pdf.splitTextToSize(String(title), 172)) { advance(7); pdf.text(line, 18, y); y += 7; }
    y += 4; pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10);
    for (const paragraph of String(body).split('\n')) {
      const heading = formatted && paragraph.startsWith('# ');
      const bullet = formatted && paragraph.startsWith('- ');
      const text = heading ? paragraph.slice(2) : bullet ? '• ' + paragraph.slice(2) : paragraph;
      if (heading) pdf.setFontSize(12);
      let x = 18;
      advance(5);
      const segments = formatted && !heading && !bullet ? text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/) : [text];
      for (const segment of segments) {
        const bold = segment.startsWith('**') && segment.endsWith('**') && segment.length > 4;
        const italic = !bold && segment.startsWith('*') && segment.endsWith('*') && segment.length > 2;
        const styled = formatted && !heading && !bullet;
        pdf.setFont('helvetica', heading || (styled && bold) ? 'bold' : styled && italic ? 'italic' : 'normal');
        const content = styled && bold ? segment.slice(2, -2) : styled && italic ? segment.slice(1, -1) : segment;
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
    for (let page = 1; page <= count; page++) { pdf.setPage(page); pdf.setFontSize(8); pdf.text(`ISIS Flow · ${page}/${count}`, 18, 287); }
    return pdf;
  }
  window.isisPdf = {
    quote(title, body) {
      make('Orçamento · ' + title, body, '', '', '', '').save('isis-orcamento.pdf');
    },
    async signed(title, body, patientSignature, professionalSignature, contentHash, signedAt, formatted) {
      const pdf = make(title, body, patientSignature, professionalSignature, contentHash, signedAt, formatted);
      const bytes = pdf.output('arraybuffer');
      return { data: pdf.output('datauristring'), hash: await hashBytes(bytes) };
    },
    download(data, title) {
      const link = document.createElement('a');
      link.href = data; link.download = `${String(title).replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 80) || 'documento'}.pdf`; link.click();
    }
  };
  window.isisUi.printDocument = (title, body, image, hash) => make(title, body, image, '', hash, '').save('isis-documento.pdf');
})();
