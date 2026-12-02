(() => {
  const prefix = 'isis-richtext:1\n';
  const fonts = { sans: 'Arial, Helvetica, sans-serif', serif: 'Georgia, serif', mono: 'Courier New, monospace' };
  function valid(body) {
    return body && Array.isArray(body.blocks) && body.blocks.length <= 10000 && body.blocks.every(b =>
      b && ['paragraph', 'heading', 'bullet', 'number'].includes(b.kind) && ['left', 'center', 'right', 'justify'].includes(b.align) &&
      Array.isArray(b.runs) && b.runs.length <= 10000 && b.runs.every(r => r && typeof r.text === 'string' &&
        ['bold', 'italic', 'underline', 'strike'].every(k => typeof r[k] === 'boolean') && Object.hasOwn(fonts, r.font) &&
        Number.isFinite(r.size) && r.size >= 8 && r.size <= 48 && /^#[a-f\d]{6}$/i.test(r.color)));
  }
  function parse(source) {
    if (!source.startsWith(prefix)) return null;
    const body = JSON.parse(source.slice(prefix.length));
    if (source.length > 2000000 || !valid(body)) throw new Error('Documento formatado inválido.');
    return body;
  }
  const base = text => ({ text, bold: false, italic: false, underline: false, strike: false, font: 'sans', size: 14, color: '#302b32' });
  function legacy(source) {
    return { blocks: source.replace(/\r/g, '').split('\n').map(line => {
      const heading = line.startsWith('# '), bullet = line.startsWith('- '), number = /^\d+\. /.test(line);
      const text = heading || bullet ? line.slice(2) : number ? line.replace(/^\d+\. /, '') : line;
      const runs = text.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map(part => {
        const match = /^(\*{1,3})([^*]+)\1$/.exec(part), count = match?.[1].length || 0;
        return { ...base(match?.[2] ?? part), bold: heading || count >= 2, italic: count === 1 || count === 3, size: heading ? 20 : 14 };
      });
      return { kind: heading ? 'heading' : bullet ? 'bullet' : number ? 'number' : 'paragraph', align: 'left', runs };
    }) };
  }
  function render(editor, source) {
    const body = parse(source) || legacy(source); let list;
    editor.replaceChildren();
    for (const block of body.blocks) {
      const isList = ['bullet', 'number'].includes(block.kind);
      const element = document.createElement(isList ? 'li' : block.kind === 'heading' ? 'h4' : 'div');
      element.style.textAlign = block.align;
      for (const run of block.runs) {
        const span = document.createElement('span'); span.textContent = run.text;
        Object.assign(span.style, { fontFamily: run.font === 'sans' ? '' : fonts[run.font], fontSize: run.size === 14 ? '' : run.size + 'px', fontWeight: run.bold ? '700' : '', fontStyle: run.italic ? 'italic' : '',
          textDecoration: [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ') || 'none', color: run.color });
        element.append(span);
      }
      if (!element.textContent) element.append(document.createElement('br'));
      if (isList) {
        const tag = block.kind === 'number' ? 'OL' : 'UL';
        if (!list || list.tagName !== tag) { list = document.createElement(tag); editor.append(list); }
        list.append(element);
      } else { list = null; editor.append(element); }
    }
    if (!editor.childNodes.length) editor.append(document.createElement('br'));
    editor.dataset.empty = String(!editor.textContent.trim());
  }
  function read(editor) {
    const blocks = [], blockTags = new Set(['DIV','P','H1','H2','H3','H4','H5','H6','LI','BLOCKQUOTE','PRE']);
    let current = null;
    const finish = () => { if (current) blocks.push(current); current = null; };
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.nodeValue.replace(/\u00a0/g, ' '); if (!text) return;
        const style = getComputedStyle(node.parentElement);
        let decorations = ''; for(let e = node.parentElement; e && e !== editor; e = e.parentElement) decorations += ' ' + getComputedStyle(e).textDecorationLine;
        const rgb = style.color.match(/\d+/g)?.slice(0, 3) || [48,43,50];
        const font = /courier|monospace/i.test(style.fontFamily) ? 'mono' : /georgia|times/i.test(style.fontFamily) ? 'serif' : 'sans';
        const run = { ...base(text), bold: Number(style.fontWeight) >= 600 || style.fontWeight === 'bold', italic: style.fontStyle === 'italic', underline: decorations.includes('underline'),
          strike: decorations.includes('line-through'), font, size: Math.min(48, Math.max(8, parseFloat(style.fontSize) || 14)), color: '#' + rgb.map(n => Math.min(255, Number(n)).toString(16).padStart(2,'0')).join('') };
        for (const [index, part] of text.split('\n').entries()) {
          if(index) finish();
          current ??= { kind: 'paragraph', align: 'left', runs: [] };
          current.runs.push({ ...run, text: part });
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.tagName === 'BR') { if(current?.runs.length) finish(); return; }
      const isBlock = blockTags.has(node.tagName);
      if(isBlock) {
        if(current?.runs.length) finish();
        const align = getComputedStyle(node).textAlign;
        current = { kind: /^H[1-6]$/.test(node.tagName) ? 'heading' : node.tagName === 'LI' ? (node.parentElement.tagName === 'OL' ? 'number' : 'bullet') : 'paragraph',
          align: ['center','right','justify'].includes(align) ? align : 'left', runs: [] };
      }
      for(const child of node.childNodes) visit(child);
      if(isBlock) finish();
    }
    for(const node of editor.childNodes) visit(node);
    finish();
    editor.dataset.empty = String(!editor.textContent.trim());
    const body = { blocks };
    if (!valid(body)) throw new Error('O texto excedeu o limite do editor.');
    return prefix + JSON.stringify(body);
  }
  window.isisRichText = { prefix, parse, legacy, render, read, fonts };
})();
