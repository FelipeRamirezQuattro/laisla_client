import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as siteImages from '../api/siteImages';
import * as resize from '../utils/resizeImage';
import { EventImageField } from './EventImageField';

const pick = (container: HTMLElement) =>
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [new File(['x'], 'foto.jpg')] } });

const stubUpload = (result: Promise<unknown>) => {
  vi.spyOn(resize, 'resizeImage').mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
  vi.spyOn(siteImages, 'uploadEventImage').mockReturnValue(result as never);
};

describe('foto del evento', () => {
  it('subir una foto entrega su URL', async () => {
    stubUpload(Promise.resolve({ data: { _id: 'img1' } }));
    const onChange = vi.fn();
    const busy = vi.fn();
    const { container } = render(<EventImageField value="" onChange={onChange} onUploadingChange={busy} />);
    pick(container);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(siteImages.imageSrc('img1')));
    await waitFor(() => expect(busy.mock.calls.map(([v]) => v)).toEqual([true, false]));
  });

  it('un enlace guardado se muestra como vista previa', () => {
    render(<EventImageField value="https://ejemplo.test/a.jpg" onChange={() => {}} />);
    expect(screen.getByRole('img', { name: 'Foto del evento' }).getAttribute('src')).toBe('https://ejemplo.test/a.jpg');
  });

  it('Quitar foto entrega vacío', () => {
    const onChange = vi.fn();
    render(<EventImageField value="https://ejemplo.test/a.jpg" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar foto' }));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('si la subida falla conserva el valor anterior', async () => {
    stubUpload(Promise.reject(new Error('fallo')));
    const onChange = vi.fn();
    const busy = vi.fn();
    const { container } = render(<EventImageField value="https://ejemplo.test/a.jpg" onChange={onChange} onUploadingChange={busy} />);
    pick(container);
    await waitFor(() => expect(busy).toHaveBeenLastCalledWith(false));
    expect(onChange).not.toHaveBeenCalled();
  });
});
