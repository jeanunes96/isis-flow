const MAX_BYTES = 90 * 1024 * 1024;
const prefix = 'backups/';
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: {
  'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'
} });
const hex = bytes => [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('');
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/backup')) return env.ASSETS.fetch(request);
    try {
      if (!env.BACKUPS || !/^[a-f0-9]{64}$/.test(env.BACKUP_KEY_HASH ?? '')) return json({ error: 'Backup privado ainda não configurado.' }, 503);
      if (request.headers.get('Origin') && request.headers.get('Origin') !== url.origin) return json({ error: 'Origem não autorizada.' }, 403);
      const token = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
      if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: 'Código de recuperação inválido.' }, 401);
      const digest = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
      let difference = 0;
      for (let index = 0; index < 64; index++) difference |= digest.charCodeAt(index) ^ env.BACKUP_KEY_HASH.charCodeAt(index);
      if (difference) return json({ error: 'Código de recuperação inválido.' }, 401);
      if (url.pathname === '/api/backup' && request.method === 'GET') {
        const result = await env.BACKUPS.list({ prefix, limit: 1000, include: ['customMetadata'] });
        return json(result.objects.map(item => ({ id: item.key.slice(prefix.length), createdAt: item.uploaded.toISOString(),
          bytes: item.size, sha256: item.customMetadata?.sha256 })).sort((a, b) => b.id.localeCompare(a.id)));
      }
      if (url.pathname === '/api/backup' && request.method === 'POST') {
        const length = Number(request.headers.get('Content-Length'));
        const sha256 = request.headers.get('X-Backup-SHA256');
        if (!Number.isSafeInteger(length) || length < 100 || length > MAX_BYTES) return json({ error: 'Limite do backup online: 90 MB. Use também a exportação por arquivo.' }, 413);
        if (!/^[a-f0-9]{64}$/.test(sha256 ?? '') || request.headers.get('Content-Type') !== 'application/octet-stream') return json({ error: 'Arquivo inválido.' }, 400);
        const id = `${new Date().toISOString().replaceAll(':', '-')}_${crypto.randomUUID()}.isisbackup`;
        const checksum = Uint8Array.from(sha256.match(/../g), value => parseInt(value, 16));
        await env.BACKUPS.put(prefix + id, request.body, { sha256: checksum.buffer, customMetadata: { sha256 },
          httpMetadata: { contentType: 'application/octet-stream' } });
        // R2 verifies the supplied SHA-256 before making the object available.
        const saved = await env.BACKUPS.head(prefix + id);
        if (!saved || saved.size !== length) return json({ error: 'Não foi possível confirmar a cópia.' }, 502);
        const previous = await env.BACKUPS.list({ prefix, limit: 1000 });
        const old = previous.objects.sort((a, b) => b.key.localeCompare(a.key)).slice(30);
        if (old.length) await env.BACKUPS.delete(old.map(item => item.key));
        return json({ id, sha256, bytes: saved.size, createdAt: saved.uploaded.toISOString() }, 201);
      }
      const id = url.pathname.slice('/api/backup/'.length);
      if (request.method === 'GET' && /^\d{4}-\d{2}-\d{2}T[\d.-]+Z_[a-f0-9-]{36}\.isisbackup$/.test(id)) {
        const item = await env.BACKUPS.get(prefix + id);
        if (!item) return json({ error: 'Cópia não encontrada.' }, 404);
        return new Response(item.body, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff', 'X-Backup-SHA256': item.customMetadata.sha256 } });
      }
      return json({ error: 'Operação não disponível.' }, 405);
    } catch { return json({ error: 'Backup indisponível. Seus dados locais foram preservados. Tente novamente.' }, 503); }
  }
};
