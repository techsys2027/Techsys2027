/**
 * Reads a user-selected image file, resizes/compresses it via <canvas>,
 * and returns a base64 data URI text string safe to store directly in Firestore (< 700 KB).
 */
export async function compressImageToBase64(
  file: File,
  {
    maxDimension = 960,
    quality = 0.72,
    preservePng = false,
  }: { maxDimension?: number; quality?: number; preservePng?: boolean } = {}
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Source image must be under 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image file.'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image processing unavailable in this browser.');

  // Fill white backing for transparent PNGs converted to JPEG
  if (!preservePng) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);

  let output = preservePng && file.type === 'image/png'
    ? canvas.toDataURL('image/png')
    : canvas.toDataURL('image/jpeg', quality);

  // If still large (> 850 KB text), progressively lower JPEG quality
  if (output.length > 850_000) {
    output = canvas.toDataURL('image/jpeg', 0.6);
  }
  if (output.length > 880_000) {
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.round(w * 0.72);
    smallCanvas.height = Math.round(h * 0.72);
    const sCtx = smallCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#FFFFFF';
      sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
      sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      output = smallCanvas.toDataURL('image/jpeg', 0.58);
    }
  }

  if (output.length > 940_000) {
    throw new Error('Image is still too large after compression. Please upload a smaller screenshot.');
  }

  return output;
}

export function formatBase64SizeKb(dataUri?: string): string {
  if (!dataUri) return '0 KB';
  const base64Part = dataUri.split(',')[1] || '';
  const bytes = Math.round((base64Part.length * 3) / 4);
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Encodes a score sheet file (image or PDF/CSV/document) as a base64 data URI for Firestore storage.
 * Images are compressed via <canvas>; non-image files are read directly if under ~680 KB.
 */
export async function encodeScoreSheetToBase64(file: File): Promise<{
  file_name: string;
  file_mime: string;
  file_base64: string;
}> {
  if (file.type.startsWith('image/')) {
    const file_base64 = await compressImageToBase64(file, {
      maxDimension: 1200,
      quality: 0.78,
    });
    return {
      file_name: file.name,
      file_mime: 'image/jpeg',
      file_base64,
    };
  }
  if (file.size > 680 * 1024) {
    throw new Error(
      'PDF/Document must be under 680 KB to store in Firestore. Alternatively upload a clear photo/screenshot of the score sheet.'
    );
  }
  const file_base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
  if (file_base64.length > 940_000) {
    throw new Error('Encoded file exceeds Firestore document limit (max ~680 KB).');
  }
  return {
    file_name: file.name,
    file_mime: file.type || 'application/octet-stream',
    file_base64,
  };
}
