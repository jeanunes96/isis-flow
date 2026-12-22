window.isisPhotos = {
  async mapPhoto() {
    const input = document.getElementById('map-photo-file');
    const file = input?.files?.[0];
    if (!file || file.size < 1 || file.size > 12582912 || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))
      throw new Error('Formato ou tamanho inválido.');
    const url = URL.createObjectURL(file);
    try {
      return await window.isisPhotos.compress(url, 0.85, 1800);
    } finally {
      URL.revokeObjectURL(url);
      input.value = '';
    }
  },
  async compress(source, quality, maximumDimension) {
    if (![1200, 1800, 2400].includes(maximumDimension) || quality < 0.5 || quality > 1) throw new Error('Configuração de fotografia inválida.');
    const image = await new Promise((resolve, reject) => {
      const value = new Image();
      value.onload = () => resolve(value);
      value.onerror = () => reject(new Error('Não foi possível ler a fotografia.'));
      value.src = source;
    });
    if (image.naturalWidth * image.naturalHeight > 60000000) throw new Error('A fotografia excede 60 megapixels. Reduza sua resolução antes de importar.');
    const scale = Math.min(1, maximumDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  }
};
