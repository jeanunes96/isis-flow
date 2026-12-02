(() => {
  const ranges = new WeakMap();
  const commands = new Set(['formatBlock', 'bold', 'italic', 'underline', 'strikeThrough', 'fontName', 'fontSize', 'foreColor', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'removeFormat', 'insertUnorderedList', 'insertOrderedList', 'insertText', 'undo', 'redo']);
  function rememberSelection() {
    const selection = document.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    const node = range.startContainer;
    const editor = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('.document-editor');
    if (!editor?.contains(range.endContainer)) return;
    ranges.set(editor, range.cloneRange());
    const toolbar = editor.previousElementSibling;
    const style = getComputedStyle(node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
    const font = toolbar?.querySelector('[aria-label="Fonte"]');
    if(font) font.value = /courier|monospace/i.test(style.fontFamily) ? 'Courier New' : /georgia|times/i.test(style.fontFamily) ? 'Georgia' : 'Arial';
    const size = toolbar?.querySelector('[aria-label="Tamanho do texto"]');
    if(size) { const pixels = parseFloat(style.fontSize); size.value = pixels >= 24 ? '5' : pixels >= 18 ? '4' : pixels <= 13 ? '2' : '3'; }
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
      window.isisRichText.render(editor, value);
      editor.addEventListener('paste', event => {
        event.preventDefault();
        document.execCommand('insertText', false, event.clipboardData?.getData('text/plain') ?? '');
      });
      editor.addEventListener('drop', event => event.preventDefault());
    },
    read: editor => window.isisRichText.read(editor),
    replace(editor, text) {
      editor.focus();
      const range = document.createRange();
      range.selectNodeContents(editor);
      const selection = document.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.execCommand('insertText', false, text);
      rememberSelection();
      return window.isisRichText.read(editor);
    },
    format(editor, command, value) {
      if (!commands.has(command)) return window.isisRichText.read(editor);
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
      return window.isisRichText.read(editor);
    }
  };
})();
