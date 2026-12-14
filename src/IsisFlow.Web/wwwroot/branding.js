(() => {
  const presets = {
    rose: { accent: '#9a4960', background: '#faf7f5', blush: '#f5e8ec', dark: '#201d20', surface: '#282428', line: '#493a43', soft: '#443039' },
    blue: { accent: '#245b96', background: '#f5f8fc', blush: '#e6eef8', dark: '#19212b', surface: '#232e3b', line: '#405064', soft: '#293f56' },
    green: { accent: '#28674d', background: '#f5f9f6', blush: '#e5f0e9', dark: '#19231e', surface: '#233129', line: '#40564a', soft: '#2a4435' },
    neutral: { accent: '#53515b', background: '#f7f7f8', blush: '#ecebf0', dark: '#202024', surface: '#2a2a30', line: '#4b4b56', soft: '#3b3a46' }
  };
  let active = { appName: 'ISIS Flow', clinicName: 'ISIS VITALITÉ', preset: 'rose', accent: '#9a4960', mode: 'system', scope: 'public' };
  let selectedMode = 'system';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const text = (value, fallback, length = 80) => typeof value === 'string' && value.trim() && value.length <= length && !/[\x00-\x1f<>]/.test(value) ? value.trim() : fallback;
  function luminance(hex) {
    const rgb = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  }
  function accent(value, fallback) { return /^#[0-9a-f]{6}$/i.test(value ?? '') && 1.05 / (luminance(value) + .05) >= 4.5 ? value.toLowerCase() : fallback; }
  function blend(color, target, amount) {
    const a = color.slice(1).match(/../g), b = target.slice(1).match(/../g);
    return '#' + a.map((v, i) => Math.round(parseInt(v, 16) * (1 - amount) + parseInt(b[i], 16) * amount).toString(16).padStart(2, '0')).join('');
  }
  function themeKey() { return `isis-brand-theme:${active.scope}`; }
  function render() {
    const dark = selectedMode === 'dark' || (selectedMode === 'system' && systemTheme.matches);
    const root = document.documentElement, palette = presets[active.preset];
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.brandPreset = active.preset;
    // Links need a lighter foreground in dark mode; action buttons retain white text.
    let foreground = active.accent;
    const textBackgrounds = dark ? [palette.surface, palette.dark, palette.soft] : ['#ffffff', palette.background, palette.blush];
    for (let step = 0; step <= 10; step++) {
      foreground = blend(active.accent, dark ? '#ffffff' : '#000000', step / 10);
      const light = luminance(foreground);
      if (textBackgrounds.every(background => {
        const other = luminance(background);
        return (Math.max(light, other) + .05) / (Math.min(light, other) + .05) >= 4.5;
      })) break;
    }
    const tokens = { '--rose': foreground, '--brand-action': active.accent, '--brand-action-text': '#ffffff',
      '--paper': dark ? palette.surface : '#ffffff', '--background': dark ? palette.dark : palette.background,
      '--blush': dark ? palette.soft : palette.blush, '--ink': dark ? '#f3f0f5' : '#30282b',
      '--muted': dark ? '#c5c2cb' : '#68616a', '--line': dark ? palette.line : '#ddd8df',
      '--brand-focus': dark ? foreground : active.accent };
    for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', active.accent);
  }
  function apply(options, restorePreference = true) {
    if (typeof options === 'string') options = { accent: options };
    options ??= {};
    const preset = Object.hasOwn(presets, options.preset) ? options.preset : 'rose';
    active = { appName: text(options.appName, 'ISIS Flow'), clinicName: text(options.clinicName, 'ISIS VITALITÉ', 120),
      preset, accent: accent(options.accent, presets[preset].accent),
      mode: ['system', 'light', 'dark'].includes(options.mode) ? options.mode : 'system',
      scope: /^[a-zA-Z0-9_-]{1,100}$/.test(options.scope ?? '') ? options.scope : 'public' };
    selectedMode = active.mode;
    try {
      if (restorePreference) {
        const saved = localStorage.getItem(themeKey());
        if (['light','dark'].includes(saved)) selectedMode = saved;
      } else localStorage.removeItem(themeKey());
    } catch { /* Theme persistence is optional; clinical storage is separate. */ }
    document.title = `${active.appName} · ${active.clinicName}`;
    render();
  }
  function toggle() {
    selectedMode = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(themeKey(), selectedMode); } catch { }
    render();
  }
  systemTheme.addEventListener?.('change', () => { if (selectedMode === 'system') render(); });
  async function prepareLogo(source) {
    if (typeof source !== 'string' || source.length > 2800000 || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(source))
      throw new Error('Use uma imagem PNG ou JPEG de até 2 MB.');
    const encoded = source.slice(source.indexOf(',') + 1);
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    if (!bytes.length || bytes.length > 2 * 1024 * 1024) throw new Error('Logotipo muito grande.');
    const view = new DataView(bytes.buffer);
    let width = 0, height = 0;
    if (source.startsWith('data:image/png;') && bytes.length >= 24 && view.getUint32(0) === 0x89504e47
        && view.getUint32(4) === 0x0d0a1a0a && view.getUint32(12) === 0x49484452) {
      width = view.getUint32(16); height = view.getUint32(20);
    } else if (source.startsWith('data:image/jpeg;') && bytes[0] === 255 && bytes[1] === 216) {
      let offset = 2;
      while (offset + 4 <= bytes.length) {
        if (bytes[offset++] !== 255) break;
        while (bytes[offset] === 255) offset++;
        const marker = bytes[offset++];
        if (marker === 217 || marker === 218) break;
        if (marker === 1 || (marker >= 208 && marker <= 215)) continue;
        if (offset + 2 > bytes.length) break;
        const size = view.getUint16(offset);
        if (size < 2 || offset + size > bytes.length) break;
        if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker) && size >= 7) {
          height = view.getUint16(offset + 3); width = view.getUint16(offset + 5); break;
        }
        offset += size;
      }
    }
    if (width < 1 || height < 1 || width > 8192 || height > 8192 || width * height > 16000000)
      throw new Error('Imagem inválida ou com dimensões excessivas.');
    const picture = await new Promise((resolve, reject) => {
      const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('Não foi possível abrir o logotipo.')); img.src = source;
    });
    const scale = Math.min(1, 1024 / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale)); canvas.height = Math.max(1, Math.round(picture.height * scale));
    canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/png');
    if (result.length > 2800000) throw new Error('Use um logotipo menor ou mais simples.');
    return result;
  }
  window.isisBrand = Object.freeze({ apply, toggle, prepareLogo });
})();
