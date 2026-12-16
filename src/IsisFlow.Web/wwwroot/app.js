window.isisGuidedCamera = async (panel) => {
  const dialog = panel.querySelector('dialog');
  const video = dialog.querySelector('video');
  let stream;
  const stop = () => {
    stream?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    watcher.disconnect();
    document.removeEventListener('visibilitychange', hide);
    dialog.querySelector('button').onclick = null;
    if (dialog.open) dialog.close();
  };
  const hide = () => { if (document.hidden) stop(); };
  const watcher = new MutationObserver(() => { if (!dialog.isConnected) stop(); });
  watcher.observe(document.body, {childList:true,subtree:true});
  document.addEventListener('visibilitychange',hide);
  dialog.onclose = stop;
  try {
    dialog.querySelector('button').disabled = true;
    dialog.showModal();
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    if (!dialog.isConnected || !dialog.open || document.hidden) { stop(); return; }
    video.srcObject = stream;
    await video.play();
    const take = dialog.querySelector('button');
    take.disabled = false;
    take.onclick = async () => {
      take.disabled = true;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video,0,0);
        const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.95));
        if (!dialog.isConnected || !dialog.open || !blob) return;
        const transfer = new DataTransfer();
        transfer.items.add(new File([blob],'captura.jpg',{type:'image/jpeg'}));
        const input = panel.querySelector('input[capture]');
        input.files = transfer.files;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      } catch { window.alert('Use a opção Capturar com a câmera neste dispositivo.'); }
      finally { stop(); }
    };
  } catch (error) { stop(); throw error; }
};
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k' && !document.querySelector('[aria-modal=true]')) {
    const input = document.getElementById('clinic-lookup');
    if(input){e.preventDefault();input.focus();input.select();}
  }
});
window.isisFocus = field => {
  const el = document.getElementById('visit-' + field);
  (el?.querySelector('input, select, textarea') ?? el)?.focus();
  el?.scrollIntoView({block:'center'});
};
window.isisCapacity = async () => {
  try { const s = await navigator.storage?.estimate(); return [s?.usage ?? 0,s?.quota ?? 0]; }
  catch { return [0,0]; }
};
(() => {
  const drawings = new Map();
  let printBrand = { appName: 'ISIS Flow', clinicName: 'ISIS VITALITÉ' };
  let bridge;
  let previousControl;
  window.isisUi = {
    visitFocus(open) {
      if (!open) {
        const origin = previousControl?.deref();
        previousControl = undefined;
        if (origin?.isConnected && origin !== document.body) origin.focus({ preventScroll: true });
        else document.querySelector('.schedule-view .page-heading button')?.focus({ preventScroll: true });
        return;
      }
      const dialog = document.querySelector('[aria-labelledby="edit-title"]');
      if (!dialog) return;
      previousControl = new WeakRef(document.activeElement);
      const close = dialog.querySelector('button[aria-label="Fechar"]');
      close?.focus({ preventScroll: true });
      let changed = false;
      dialog.addEventListener('input', () => { changed = true; });
      dialog.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.isComposing) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          if (!changed || window.confirm('Descartar alterações no agendamento?')) close?.click();
        }
        if (event.key !== 'Tab') return;
        const controls = [...dialog.querySelectorAll('button,input,textarea,select,a[href],[tabindex]')]
          .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && event.target === first || !event.shiftKey && event.target === last) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      });
    },
    connect(reference) {
      bridge = reference;
      window.addEventListener('isis-vault-locked', () => { drawings.clear(); window.isisUi.applyBrand(null); bridge.invokeMethodAsync('VaultLocked'); });
      window.addEventListener('isis-account-status-changed', () => bridge.invokeMethodAsync('AccountStatusChanged'));
      window.isisUi.applyBrand(null);
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' }).catch(() => {});
    },
    async offlineStatus() {
      if (!navigator.serviceWorker?.controller) return 'Preparação offline pendente';
      return new Promise(resolve => {
        const channel = new MessageChannel();
        const timeout = setTimeout(() => resolve('Preparação offline pendente'), 1500);
        channel.port1.onmessage = event => { clearTimeout(timeout); resolve(event.data.ready ? 'Pronto para uso offline' : 'Preparação offline pendente'); };
        navigator.serviceWorker.controller.postMessage('OFFLINE_STATUS', [channel.port2]);
      });
    },
    async prepareOffline() {
      const registration = await navigator.serviceWorker.ready;
      const worker = registration.active;
      if (!worker) throw new Error('Aguarde a preparação e tente novamente.');
      return new Promise((resolve, reject) => {
        const channel = new MessageChannel();
        const timeout = setTimeout(() => { channel.port1.close(); reject(new Error('Não foi possível preparar o acesso offline.')); }, 120000);
        channel.port1.onmessage = event => {
          clearTimeout(timeout); channel.port1.close();
          if (event.data.ready) resolve('Pronto para uso offline');
          else reject(new Error('Conecte-se à internet para preparar o acesso offline.'));
        };
        worker.postMessage('REPAIR_OFFLINE_CACHE', [channel.port2]);
      });
    },
    toggleTheme() {
      window.isisBrand.toggle();
    },
    applyBrand(options, restorePreference = true) {
      if (!options && window.isisPublicBrand) {
        const publicBrand = window.isisPublicBrand.get();
        options = { ...publicBrand, logo: publicBrand.logoDataUrl, scope: `public-${publicBrand.clinicId}` };
      }
      window.isisBrand.apply(options, restorePreference);
      printBrand = { appName: options?.appName || 'ISIS Flow', clinicName: options?.clinicName || 'ISIS VITALITÉ' };
      window.isisPdf?.setBrand?.(options);
    },
    prepareLogo(source) { return window.isisBrand.prepareLogo(source); },
    async compressPhoto(source) {
      const image = await loadImage(source);
      const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas'); canvas.width = image.width * scale; canvas.height = image.height * scale;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.85);
    },
    signature(id) {
      const canvas = document.getElementById(id); if (!canvas) return;
      const state = { canvas, strokes: [], redo: [], type: 'signature' }; drawings.set(id, state);
      bindCanvas(state); redraw(state);
    },
    signatureData(id) {
      const state = drawings.get(id);
      if (!state || !state.strokes.length) throw new Error('A assinatura é obrigatória.');
      return state.canvas.toDataURL('image/png');
    },
    clearCanvas(id) { const state = drawings.get(id); if (state) { state.strokes = []; state.redo = []; redraw(state); } },
    prepareMapping(id, view, units) {
      const canvas = document.getElementById(id); if (!canvas) return;
      const state = { canvas, strokes: [], redo: [], type: 'mapping', view, units }; drawings.set(id, state);
      bindCanvas(state); redraw(state);
    },
    undo(id) { const state = drawings.get(id); if (state?.strokes.length) { state.redo.push(state.strokes.pop()); redraw(state); } },
    redo(id) { const state = drawings.get(id); if (state?.redo.length) { state.strokes.push(state.redo.pop()); redraw(state); } },
    mapping(id) {
      const state = drawings.get(id); if (!state) throw new Error('Prepare o mapa primeiro.');
      return { image: state.canvas.toDataURL('image/png'), points: state.strokes, total: state.strokes.reduce((sum, point) => sum + point.units, 0) };
    },
    downloadCanvas(id) { const canvas = document.getElementById(id); const link = document.createElement('a'); link.href = canvas.toDataURL('image/png'); link.download = 'mapa-facial.png'; link.click(); },
    async sha256(text) { const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join(''); },
    printSignedDocument(title, body, patientSignature, professionalSignature, hash, signedAt) {
      document.getElementById('print-document')?.remove();
      const section = document.createElement('section'); section.id = 'print-document';
      // Legacy signed records without a stored PDF retain their original issuer.
      const heading = document.createElement('h1'); heading.textContent = `ISIS VITALITÉ · ${title}`; section.append(heading);
      const content = document.createElement('div'); content.style.whiteSpace = 'pre-wrap'; content.textContent = body; section.append(content);
      for (const [label, source] of [['Paciente', patientSignature], ['Profissional', professionalSignature]]) {
        const caption = document.createElement('p'); caption.textContent = label; section.append(caption);
        const image = document.createElement('img'); image.src = source; image.alt = `Assinatura ${label}`; image.style.width = '300px'; section.append(image);
      }
      const metadata = document.createElement('p'); metadata.textContent = `Registrado em ${signedAt}\nSHA-256 ${hash}`; section.append(metadata);
      document.body.append(section); window.print();
      window.addEventListener('afterprint', () => section.remove(), { once: true });
    },
    printDocument(title, body, signature, hash) {
      document.getElementById('print-document')?.remove();
      const section = document.createElement('section'); section.id = 'print-document';
      const brand = document.createElement('h2'); brand.textContent = `${printBrand.clinicName} · ${printBrand.appName}`; section.append(brand);
      const heading = document.createElement('h1'); heading.textContent = title; section.append(heading);
      const content = document.createElement('div'); content.style.whiteSpace = 'pre-wrap'; content.textContent = body; section.append(content);
      if (signature) { const image = document.createElement('img'); image.src = signature; image.alt = 'Assinatura'; image.style.width = '300px'; section.append(image); }
      if (hash) { const digest = document.createElement('p'); digest.textContent = `SHA-256 ${hash}`; section.append(digest); }
      document.body.append(section); window.print();
      window.addEventListener('afterprint', () => section.remove(), { once: true });
    }
  };
  function loadImage(source) { return new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = source; }); }
  function bindCanvas(state) {
    const canvas = state.canvas;
    canvas.style.touchAction = 'none';
    canvas.onpointerdown = event => {
      canvas.setPointerCapture(event.pointerId);
      const point = position(canvas, event);
      if (state.type === 'mapping') state.strokes.push({ x: point.x, y: point.y, units: Number(state.units) });
      else state.strokes.push([point]);
      state.redo = []; state.drawing = true; redraw(state);
    };
    canvas.onpointermove = event => {
      if (!state.drawing || state.type === 'mapping') return;
      state.strokes[state.strokes.length - 1].push(position(canvas, event)); redraw(state);
    };
    canvas.onpointerup = canvas.onpointercancel = () => { state.drawing = false; };
  }
  function position(canvas, event) { const rect = canvas.getBoundingClientRect(); return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }; }
  function redraw(state) {
    const { canvas } = state; const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (state.type === 'mapping') {
      ctx.strokeStyle = '#bba8a0'; ctx.lineWidth = 3;
      ctx.beginPath();
      if (state.view === 'Frontal') { ctx.ellipse(300, 310, 155, 225, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(240, 280, 30, 12, 0, 0, Math.PI * 2); ctx.ellipse(360, 280, 30, 12, 0, 0, Math.PI * 2); ctx.moveTo(300, 295); ctx.lineTo(280, 370); ctx.lineTo(315, 370); ctx.moveTo(250, 425); ctx.quadraticCurveTo(300, 455, 350, 425); }
      else { ctx.save(); if (state.view === 'Perfil esquerdo') { ctx.translate(600, 0); ctx.scale(-1, 1); } ctx.moveTo(220, 535); ctx.bezierCurveTo(130, 390, 135, 160, 270, 95); ctx.bezierCurveTo(360, 60, 415, 160, 390, 240); ctx.lineTo(430, 325); ctx.lineTo(390, 340); ctx.lineTo(405, 390); ctx.lineTo(380, 440); ctx.quadraticCurveTo(345, 520, 290, 535); ctx.restore(); }
      ctx.stroke(); ctx.fillStyle = '#9a4960'; ctx.font = '18px sans-serif';
      for (const point of state.strokes) { ctx.beginPath(); ctx.arc(point.x * canvas.width, point.y * canvas.height, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillText(`${point.units}`, point.x * canvas.width + 10, point.y * canvas.height - 8); }
    } else {
      ctx.strokeStyle = '#30282b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const stroke of state.strokes) { ctx.beginPath(); stroke.forEach((point, index) => ctx[index ? 'lineTo' : 'moveTo'](point.x * canvas.width, point.y * canvas.height)); ctx.stroke(); }
    }
  }
})();
window.isisCompactCalendar = () => matchMedia('(max-width: 600px), (max-width: 900px) and (max-height: 480px)').matches;
