import { describe, expect, it, vi } from 'vitest';
import { compressUnder, fitWithin, MAX_IMAGE_BYTES } from './resizeImage';

const blobOf = (size: number) => ({ size }) as Blob;

describe('reducción de fotos antes de subir', () => {
  it('ajusta al ancho y alto máximos sin ampliar', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1000, 800)).toEqual({ width: 1000, height: 800 });
    expect(fitWithin(2000, 10000)).toEqual({ width: 1000, height: 5000 });
  });

  it('baja la calidad hasta que la foto cabe', async () => {
    const encode = vi.fn(async (quality: number, scale: number) => blobOf(2_000_000 * quality * scale * scale));
    const blob = await compressUnder(encode);
    expect(blob.size).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
    expect(MAX_IMAGE_BYTES).toBe(950_000);
  });

  it('avisa si no cabe de ninguna forma', async () => {
    await expect(compressUnder(async () => blobOf(5_000_000))).rejects.toThrow('La imagen es demasiado pesada');
  });
});
