window.isisPhotos = {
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
