(() => {
  const maxBytes = 10 * 1024 * 1024;
  const maxText = 200000;
  function checkDocx(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let total = 0, entries = 0;
    for (let i = 0; i + 46 <= bytes.length; i++) {
      if (view.getUint32(i, true) !== 0x02014b50) continue;
      const size = view.getUint32(i + 24, true);
      total += size; entries++;
      if (size === 0xffffffff || total > 24 * 1024 * 1024 || entries > 2000) throw new Error('O Word excede o limite de conteúdo descompactado.');
      i += 45 + view.getUint16(i + 28, true) + view.getUint16(i + 30, true) + view.getUint16(i + 32, true);
    }
    if (!entries) throw new Error('O arquivo Word não é válido.');
  }
  window.isisDocumentImport = {
    async extract(bytes, extension) {
      if (!(bytes instanceof Uint8Array) || bytes.length > maxBytes) throw new Error('Selecione um arquivo de até 10 MB.');
      let text = '';
      if (extension === '.docx') {
        checkDocx(bytes);
        const result = await window.mammoth.extractRawText({ arrayBuffer: bytes.slice().buffer });
        text = result.value;
      } else if (extension === '.pdf') {
        if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error('O arquivo PDF não é válido.');
        const pdfjs = await import('./vendor/document-import/pdf.min.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/document-import/pdf.worker.min.mjs', document.baseURI).href;
        const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: true, disableFontFace: true });
        try {
          const document = await task.promise;
          if (document.numPages > 50) throw new Error('O limite é de 50 páginas por importação.');
          for (let index = 1; index <= document.numPages; index++) {
            const page = await document.getPage(index);
            const content = await page.getTextContent();
            let previousY = null;
            for (const item of content.items) {
              if (typeof item.str !== 'string') continue;
              const y = item.transform?.[5];
              if (previousY != null && Math.abs(y - previousY) > 3) text += '\n';
              text += item.str + (item.hasEOL ? '\n' : ' ');
              previousY = item.hasEOL ? null : y;
            }
            text += '\n\n';
            if (text.length > maxText) throw new Error('O texto excede o limite de 200 mil caracteres.');
            page.cleanup();
          }
        } finally { await task.destroy(); }
      } else throw new Error('Escolha um arquivo PDF ou Word (.docx).');
      if (!text.trim()) throw new Error('Não foi encontrado texto selecionável. Use um PDF com texto ou um arquivo Word.');
      if (text.length > maxText) throw new Error('O texto excede o limite de 200 mil caracteres.');
      return text.replace(/\r/g, '').trim();
    }
  };
})();
