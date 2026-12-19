export async function compressImageToDataUrl(
  file: File,
  maxDimension: number,
  maxChars: number,
  quality = 0.8
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, or WebP image file.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large. Please pick a file under 10 MB.');
  }

  const bitmapUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the image file.'));
    el.src = bitmapUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image processing is not supported in this browser.');

  // White fill for crisp logo rendering in PDFs
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let currentQuality = quality;
  let result = canvas.toDataURL('image/jpeg', currentQuality);

  while (result.length > maxChars && currentQuality > 0.35) {
    currentQuality -= 0.1;
    result = canvas.toDataURL('image/jpeg', currentQuality);
  }

  if (result.length > maxChars) {
    // Shrink dimensions once more if still oversized
    const smaller = document.createElement('canvas');
    smaller.width = Math.max(1, Math.round(width * 0.65));
    smaller.height = Math.max(1, Math.round(height * 0.65));
    const sctx = smaller.getContext('2d');
    if (sctx) {
      sctx.fillStyle = '#FFFFFF';
      sctx.fillRect(0, 0, smaller.width, smaller.height);
      sctx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      result = smaller.toDataURL('image/jpeg', 0.65);
    }
  }

  if (result.length > maxChars) {
    throw new Error('Could not compress image small enough. Please choose a simpler image.');
  }

  return result;
}
