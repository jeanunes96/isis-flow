export function download(name, mime, bytes) {
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(mime) || !(bytes instanceof Uint8Array))
        throw new Error('Anexo inválido.');
    const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = name;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
}
