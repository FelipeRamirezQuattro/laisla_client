import { describe, expect, it, vi } from 'vitest';
import { uploadAll } from './uploadAll';

describe('subida de varias fotos', () => {
  it('sigue tras un fallo y devuelve el nombre del archivo que falló', async () => {
    const files = ['a.jpg', 'b.jpg', 'c.jpg'].map((name) => new File(['x'], name));
    const upload = vi.fn(async (file: File) => {
      if (file.name === 'b.jpg') throw new Error('fallo');
    });
    await expect(uploadAll(files, upload)).resolves.toEqual(['b.jpg']);
    expect(upload.mock.calls.map(([file]) => file.name)).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  });
});
