(() => {
  let state;
  const clone = value => JSON.parse(JSON.stringify(value));
  const remember = () => { state.undo.push(clone(state.marks)); state.redo = []; };
  function position(event) {
    const bounds = state.canvas.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)), y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)) };
  }
  window.isisMapping = {
    async prepare(id, view, geometry, source) {
      const canvas = document.getElementById(id);
      let background;
      if (source) {
        background = new Image();
        background.src = source;
        await background.decode();
        if (!canvas.isConnected) return;
      }
      state = { canvas, view, background, marks: geometry || [], undo: [], redo: [], mode: 'point', color: '#9a4960', units: 0, note: '', selected: -1 };
      canvas.style.touchAction = 'none';
      canvas.onpointerdown = event => {
        canvas.setPointerCapture(event.pointerId);
        const point = position(event);
        if (state.mode === 'select') {
          state.selected = state.marks.findIndex(mark => Math.hypot(mark.points[0].x - point.x, mark.points[0].y - point.y) < 0.045);
        } else {
          remember();
          state.marks.push({ type: state.mode, points: [point], color: state.color, units: state.mode === 'point' ? state.units : 0, note: state.note });
          state.drawing = state.mode === 'draw';
        }
        render();
      };
      canvas.onpointermove = event => {
        if (!state.drawing) return;
        state.marks.at(-1).points.push(position(event)); render();
      };
      canvas.onpointerup = canvas.onpointercancel = () => { state.drawing = false; };
      render();
    },
    configure(mode, color, units, note) {
      if (!state) return;
      state.mode = mode; state.color = color; state.units = Math.max(0, Number(units)); state.note = note;
    },
    undo() { if (state?.undo.length) { state.redo.push(clone(state.marks)); state.marks = state.undo.pop(); state.selected = -1; render(); } },
    redo() { if (state?.redo.length) { state.undo.push(clone(state.marks)); state.marks = state.redo.pop(); state.selected = -1; render(); } },
    applySelection() {
      if (!state || state.selected < 0) return;
      remember(); const mark = state.marks[state.selected];
      mark.color = state.color; mark.note = state.note; mark.units = mark.type === 'point' ? state.units : 0; render();
    },
    deleteSelection() { if (state?.selected >= 0) { remember(); state.marks.splice(state.selected, 1); state.selected = -1; render(); } },
    read() {
      if (!state) throw new Error('Inicie o mapa primeiro.');
      return { view: state.view, geometry: clone(state.marks), total: Math.round(state.marks.reduce((sum, mark) => sum + mark.units, 0) * 100) / 100, image: state.canvas.toDataURL('image/png') };
    },
    download(pdf, saved, patient, product, lot, notes, total, clinic) {
      const map = saved ? { image: saved, total } : window.isisMapping.read();
      let file;
      if (pdf) {
        const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
        doc.setFontSize(15);
        doc.setTextColor('#9a4960');
        doc.text('Mapa facial', 16, 19);
        doc.addImage(map.image, 'PNG', 21, 26, 168, 196);
        doc.setFontSize(11);
        doc.setTextColor('#333333');
        let y = 233;
        for (const line of doc.splitTextToSize([clinic, patient, 'Produto: ' + product + '   Lote: ' + lot, 'Total: ' + map.total, notes].join('\n'), 178)) {
          if (y > 281) { doc.addPage(); y = 19; }
          doc.text(line, 16, y);
          y += 6;
        }
        file = doc.output('blob');
      } else {
        const bytes = atob(map.image.split(',')[1]);
        file = new Blob([Uint8Array.from(bytes, ch => ch.charCodeAt(0))], { type: 'image/png' });
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'isis-mapa-facial.' + (pdf ? 'pdf' : 'png');
      document.body.append(link);
      try { link.click(); }
      finally { link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 60000); }
    },
    clear() {
      if (!state) return;
      const { canvas } = state;
      canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.touchAction = '';
      state = undefined;
    }
  };
  window.addEventListener('isis-vault-locked', window.isisMapping.clear);
  function render() {
    const context = state.canvas.getContext('2d');
    context.fillStyle = '#fff'; context.fillRect(0, 0, 600, 700);
    context.strokeStyle = '#bba8a0'; context.lineWidth = 3; context.beginPath();
    if (state.background) {
      const image = state.background;
      const scale = Math.min(600 / image.width, 700 / image.height);
      const width = image.width * scale, height = image.height * scale;
      context.drawImage(image, (600 - width) / 2, (700 - height) / 2, width, height);
    } else if (state.view === 'Frontal') {
      context.ellipse(300, 310, 155, 225, 0, 0, Math.PI * 2); context.stroke(); context.beginPath();
      context.ellipse(240, 280, 30, 12, 0, 0, Math.PI * 2); context.moveTo(390, 280); context.ellipse(360, 280, 30, 12, 0, 0, Math.PI * 2);
      context.moveTo(300, 295); context.lineTo(280, 370); context.lineTo(315, 370);
      context.moveTo(250, 425); context.quadraticCurveTo(300, 455, 350, 425);
    } else {
      context.save(); if (state.view === 'Perfil esquerdo') { context.translate(600, 0); context.scale(-1, 1); }
      context.moveTo(220, 535); context.bezierCurveTo(130, 390, 135, 160, 270, 95);
      context.bezierCurveTo(360, 60, 415, 160, 390, 240); context.lineTo(430, 325); context.lineTo(390, 340);
      context.lineTo(405, 390); context.lineTo(380, 440); context.quadraticCurveTo(345, 520, 290, 535); context.restore();
    }
    context.stroke(); context.font = '16px sans-serif'; context.lineCap = 'round';
    state.marks.forEach((mark, index) => {
      context.fillStyle = mark.color; context.strokeStyle = mark.color; context.beginPath();
      const first = mark.points[0];
      if (mark.type === 'point') { context.arc(first.x * 600, first.y * 700, 6, 0, Math.PI * 2); context.fill(); context.fillText(String(mark.units), first.x * 600 + 10, first.y * 700 - 8); }
      else { mark.points.forEach((point, offset) => context[offset ? 'lineTo' : 'moveTo'](point.x * 600, point.y * 700)); context.stroke(); }
      if (index === state.selected) { context.strokeStyle = '#1c6f7b'; context.strokeRect(first.x * 600 - 14, first.y * 700 - 14, 28, 28); }
    });
  }
})();
