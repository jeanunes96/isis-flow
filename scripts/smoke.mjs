const base = new URL(process.argv[2]);
if (base.protocol !== 'https:' && base.hostname !== '127.0.0.1' && base.hostname !== 'localhost') {
  throw new Error('Produção exige HTTPS.');
}
for (const path of ['', 'manifest.webmanifest', 'service-worker.js', 'service-worker-assets.js']) {
  const response = await fetch(new URL(path, base));
  if (!response.ok) throw new Error(`${path || '/'} retornou HTTP ${response.status}`);
  const body = await response.text();
  if (path.endsWith('webmanifest')) {
    const manifest = JSON.parse(body);
    if (manifest.display !== 'standalone' || !manifest.icons?.length) throw new Error('Manifesto inválido.');
  }
  if (path === 'service-worker-assets.js' && !body.includes('assets')) throw new Error('Cache manifest inválido.');
  console.log(`OK ${path || '/'}`);
}
