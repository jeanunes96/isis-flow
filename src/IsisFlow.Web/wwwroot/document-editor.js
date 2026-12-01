(() => {
  const ranges = new WeakMap();
  const commands = new Set(['formatBlock', 'bold', 'italic', 'insertUnorderedList', 'insertOrderedList', 'insertText', 'undo', 'redo']);
  const blocks = new Set(['DIV', 'P', 'H4', 'UL', 'OL', 'LI']);

  function read(editor) {
    const lines = [];
    let line = '';
    let pending = false;
    const finish = () => { lines.push(/^(#|-)[ \t]+$/.test(line) ? '' : line); line = ''; pending = false; };
    function append(node, bold = false, italic = false) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.nodeValue.replace(/\u00a0/g, ' ');
        const marker = (bold ? '**' : '') + (italic ? '*' : '');
        const parts = text.split('\n');
        for (const [index, part] of parts.entries()) {
          if (index) finish();
          line += part && marker ? marker + part + marker : part;
          pending = true;
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName;
      if (tag === 'BR') { finish(); return; }
      const block = blocks.has(tag);
      if (block && pending && line !== '- ' && line !== '# ') finish();
      if (tag === 'H4' || tag === 'LI') {
        line = tag === 'H4' ? '# ' : node.parentElement.tagName === 'OL'
          ? (Array.from(node.parentElement.children).indexOf(node) + 1) + '. ' : '- ';
        pending = true;
      }
      if (node.childNodes.length === 1 && node.firstChild.nodeName === 'BR' && block) finish();
      else for (const child of node.childNodes) append(child,
        bold || tag === 'B' || tag === 'STRONG' || node.style.fontWeight === 'bold' || Number(node.style.fontWeight) >= 600,
        italic || tag === 'I' || tag === 'EM' || node.style.fontStyle === 'italic');
      if (block && pending) finish();
    }
    for (const child of editor.childNodes) append(child);
    if (pending) finish();
    return lines.join('\n');
  }

  function addInline(container, text) {
    for (const part of text.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*)/)) {
      const match = /^(\*{1,3})([^*]+)\1$/.exec(part);
      if (!match) { container.append(part); continue; }
      const count = match[1].length;
      const outer = document.createElement(count === 1 ? 'em' : 'strong');
      if (count === 3) {
        const emphasis = document.createElement('em');
        emphasis.textContent = match[2];
        outer.append(emphasis);
      } else outer.textContent = match[2];
      container.append(outer);
    }
  }

  function rememberSelection() {
    const selection = document.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    const node = range.startContainer;
    const editor = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('.document-editor');
    if (!editor?.contains(range.endContainer)) return;
    ranges.set(editor, range.cloneRange());
    for (const button of editor.previousElementSibling?.querySelectorAll('[data-format]') ?? []) {
      const format = button.dataset.format;
      const active = format === 'heading' ? document.queryCommandValue('formatBlock').toLowerCase() === 'h4'
        : document.queryCommandState(format);
      button.setAttribute('aria-pressed', String(active));
    }
  }
  document.addEventListener('selectionchange', rememberSelection);

  window.isisDocumentEditor = {
    initialize(editor, value) {
      let list = null;
      for (const line of value.replace(/\r/g, '').split('\n')) {
        const numbered = /^\d+\. /.test(line);
        const bullet = line.startsWith('- ') || numbered;
        const heading = line.startsWith('# ');
        const block = document.createElement(bullet ? 'li' : heading ? 'h4' : 'div');
        addInline(block, numbered ? line.replace(/^\d+\. /, '') : bullet || heading ? line.slice(2) : line);
        if (!block.textContent) block.replaceChildren(document.createElement('br'));
        if (bullet) {
          const tag = numbered ? 'OL' : 'UL';
          if (!list || list.tagName !== tag) { list = document.createElement(tag); editor.append(list); }
          list.append(block);
        } else { list = null; editor.append(block); }
      }
      editor.addEventListener('paste', event => {
        event.preventDefault();
        document.execCommand('insertText', false, event.clipboardData?.getData('text/plain') ?? '');
      });
      editor.addEventListener('drop', event => event.preventDefault());
    },
    read,
    replace(editor, text) {
      editor.focus();
      const range = document.createRange();
      range.selectNodeContents(editor);
      const selection = document.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.execCommand('insertText', false, text);
      rememberSelection();
      return read(editor);
    },
    format(editor, command, value) {
      if (!commands.has(command)) return read(editor);
      const selection = document.getSelection();
      const active = selection.rangeCount ? selection.getRangeAt(0) : null;
      const saved = active && editor.contains(active.startContainer) && editor.contains(active.endContainer)
        ? active.cloneRange() : ranges.get(editor);
      editor.focus();
      if (saved && editor.contains(saved.startContainer) && editor.contains(saved.endContainer)) {
        selection.removeAllRanges();
        selection.addRange(saved);
      } else {
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      if (command === 'formatBlock' && value === 'h4' && document.queryCommandValue(command).toLowerCase() === 'h4') value = 'div';
      document.execCommand(command, false, value ?? '');
      rememberSelection();
      return read(editor);
    }
  };
})();
