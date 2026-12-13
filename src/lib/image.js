/** Reduce la imagen (máx. 1600 px) para ahorrar tokens, ancho de banda y memoria. */
export async function fileToImage(file, maxSide = 1600) {
  if (!file?.type?.startsWith('image/')) throw new Error('El archivo seleccionado no es una imagen.');
  if (file.size > 15 * 1024 * 1024) throw new Error('La imagen supera los 15 MB.');
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw new Error('No se pudo leer la imagen. Prueba con JPG, PNG o WebP.'); }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, 0.85);
  return { dataUrl, base64: dataUrl.split(',')[1], mimeType, name: file.name || 'imagen' };
}
