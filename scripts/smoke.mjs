import { createHash } from 'node:crypto';
const base = new URL(process.argv[2]);
if (base.protocol === 'https:') {
  const denied = await fetch(new URL('/api/backup', base), { cache: 'no-store' });
  if (denied.status !== 401 || denied.headers.get('Cache-Control') !== 'no-store')
    throw new Error('O serviço de backup deve estar configurado e recusar acesso sem código (HTTP 401).');
  console.log('OK backup privado recusa acesso sem código');
}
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
  if (path === 'service-worker-assets.js') {
    const manifest = JSON.parse(body.slice(body.indexOf('{'), body.lastIndexOf('}') + 1));
    const assets = manifest.assets.filter(asset => !/(^|\/)(service-worker\.js|_headers|_redirects)$/.test(asset.url));
    let next = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (next < assets.length) {
        const asset = assets[next++];
        const resource = await fetch(new URL(asset.url, base));
        if (!resource.ok) throw new Error(`Arquivo offline indisponível: ${asset.url}`);
        const hash = 'sha256-' + createHash('sha256').update(Buffer.from(await resource.arrayBuffer())).digest('base64');
        if (hash !== asset.hash) throw new Error(`Integridade offline inválida: ${asset.url}`);
      }
    }));
    console.log(`OK integridade de ${assets.length} arquivos offline`);
  }
}
