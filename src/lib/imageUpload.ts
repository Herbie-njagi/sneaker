export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ProcessedProductImage {
  dataUrl: string;
  mimeType: AllowedImageMime;
  width: number;
  height: number;
  sizeKb: number;
}

const MAX_RAW_BYTES = 15 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = 235000;
const VALID_DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function loadImageElement(file: File): Promise<{
  source: CanvasImageSource;
  naturalWidth: number;
  naturalHeight: number;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        naturalWidth: img.naturalWidth || 960,
        naturalHeight: img.naturalHeight || 720,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('This file could not be read as an image. Try JPG, PNG, or WebP.'));
    };
    img.src = objectUrl;
  });
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: AllowedImageMime,
  quality: number
): { dataUrl: string; actualMime: AllowedImageMime } {
  const candidate = canvas.toDataURL(mimeType, quality);
  if (candidate.startsWith(`data:${mimeType};base64,`)) {
    return { dataUrl: candidate, actualMime: mimeType };
  }
  const jpegFallback = canvas.toDataURL('image/jpeg', quality);
  return { dataUrl: jpegFallback, actualMime: 'image/jpeg' };
}

export async function processProductImageFile(file: File): Promise<ProcessedProductImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image is larger than 15 MB. Please pick a smaller photo.');
  }

  let bitmap: ImageBitmap | null = null;
  let cleanup = () => {};
  let source: CanvasImageSource;
  let naturalWidth: number;
  let naturalHeight: number;

  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(file);
      source = bitmap;
      naturalWidth = bitmap.width;
      naturalHeight = bitmap.height;
      cleanup = () => bitmap?.close();
    } catch {
      const loaded = await loadImageElement(file);
      source = loaded.source;
      naturalWidth = loaded.naturalWidth;
      naturalHeight = loaded.naturalHeight;
      cleanup = loaded.cleanup;
    }
  } else {
    const loaded = await loadImageElement(file);
    source = loaded.source;
    naturalWidth = loaded.naturalWidth;
    naturalHeight = loaded.naturalHeight;
    cleanup = loaded.cleanup;
  }

  try {
    const dimensionSteps = [960, 760, 600];
    const qualitySteps = [0.85, 0.76, 0.66, 0.56, 0.45];

    for (const maxEdge of dimensionSteps) {
      const scale = Math.min(1, maxEdge / Math.max(naturalWidth, naturalHeight));
      const width = Math.max(16, Math.round(naturalWidth * scale));
      const height = Math.max(16, Math.round(naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Unable to prepare image canvas in this browser.');
      }

      ctx.fillStyle = '#FDF6F9';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);

      for (const quality of qualitySteps) {
        const preferredMime: AllowedImageMime = 'image/webp';
        const { dataUrl, actualMime } = encodeCanvas(canvas, preferredMime, quality);
        if (dataUrl.length <= MAX_DATA_URL_LENGTH && VALID_DATA_URL_PATTERN.test(dataUrl)) {
          return {
            dataUrl,
            mimeType: actualMime,
            width,
            height,
            sizeKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
          };
        }
      }
    }

    throw new Error('Image is still too detailed after compression. Try cropping it closer.');
  } finally {
    cleanup();
  }
}
