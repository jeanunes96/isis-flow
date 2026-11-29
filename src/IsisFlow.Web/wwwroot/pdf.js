(() => {
  const hashBytes = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
  function make(title, body, patientSignature, professionalSignature, contentHash, signedAt) {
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
      for (const line of pdf.splitTextToSize(paragraph || ' ', 172)) { advance(5); pdf.text(line, 18, y); y += 5; }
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
    async signed(title, body, patientSignature, professionalSignature, contentHash, signedAt) {
      const pdf = make(title, body, patientSignature, professionalSignature, contentHash, signedAt);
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
