(() => {
  const name = 'isis-public-cep-aberto-0.1.2';
  const files = Array.from({ length: 10 }, (_, region) => new URL(`cep-aberto-0.1.2/${region}.json.gz`, document.baseURI).href);
  const marker = new URL('cep-aberto-0.1.2/local-ready', document.baseURI).href;
  let storedRegion = -1;
  let storedRows = [];

  function supportsLookup() {
    return typeof DecompressionStream === 'function' && 'caches' in window;
  }

  window.isisCep = {
    async install() {
      if (!supportsLookup()) throw new Error('O navegador não oferece suporte à base offline de CEP.');
      const cache = await caches.open(name);
      for (const file of files) {
        if (await cache.match(file)) continue;
        const response = await fetch(file, { cache: 'no-cache' });
        if (!response.ok) throw new Error('Arquivo da base de CEP indisponível.');
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) throw new Error('Arquivo da base de CEP inválido.');
        await cache.put(file, new Response(bytes));
      }
      await cache.put(marker, new Response('ready'));
    },
    async find(cep) {
      if (!supportsLookup() || !/^\d{8}$/.test(cep)) return { status: 'unavailable' };
      const region = Number(cep[0]);
      const cache = await caches.open(name);
      if (!(await cache.match(marker))) return { status: 'unavailable' };
      if (storedRegion !== region) {
        const response = await cache.match(files[region]);
        if (!response) return { status: 'unavailable' };
        const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
        const rows = await new Response(stream).json();
        storedRows = rows;
        storedRegion = region;
      }
      const number = Number(cep);
      let low = 0, high = storedRows.length - 1;
      while (low <= high) {
        const middle = (low + high) >> 1;
        const [key, street, district, city, regionCode] = storedRows[middle];
        if (key === number) return { status: 'found', street, district, city, region: regionCode };
        if (key < number) low = middle + 1;
        else high = middle - 1;
      }
      return { status: 'missing' };
    }
  };
})();
