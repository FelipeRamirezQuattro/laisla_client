// Un proxy nginx sin configurar corta los envíos en 1 MB.
export const MAX_IMAGE_BYTES = 950_000;
const MAX_WIDTH = 1600;
const MAX_HEIGHT = 5000;

export function fitWithin(width: number, height: number) {
  const ratio = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height);
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

export async function compressUnder(encode: (quality: number, scale: number) => Promise<Blob>): Promise<Blob> {
  for (const scale of [1, 0.8, 0.6]) {
    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await encode(quality, scale);
      if (blob.size <= MAX_IMAGE_BYTES) return blob;
    }
  }
  throw new Error('La imagen es demasiado pesada');
}

export async function resizeImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const size = fitWithin(image.naturalWidth, image.naturalHeight);
    return await compressUnder((quality, scale) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(size.width * scale);
      canvas.height = Math.round(size.height * scale);
      const context = canvas.getContext('2d')!;
      // JPEG no tiene transparencia: sin fondo, un PNG transparente saldría negro.
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo leer la imagen'))), 'image/jpeg', quality),
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
