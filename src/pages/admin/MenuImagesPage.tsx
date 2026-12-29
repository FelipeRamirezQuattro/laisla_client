import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Trash2, Upload } from 'lucide-react';
import { imageSrc, menuImagesApi } from '../../api/siteImages';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/Spinner';
import { useConfirm } from '../../hooks/useConfirm';
import { useToast } from '../../hooks/useToast';
import { resizeImage } from '../../utils/resizeImage';
import { uploadAll } from '../../utils/uploadAll';

export function MenuImagesPage() {
  const [images, setImages] = useState<{ _id: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    try {
      const { data } = await menuImagesApi.get();
      setImages(data.images);
    } catch {
      toast.error('Error al cargar la carta');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: () => Promise<unknown>, errorMessage: string) => {
    setBusy(true);
    try {
      await action();
    } catch {
      toast.error(errorMessage);
    } finally {
      await load();
      setBusy(false);
    }
  };

  const upload = (files: File[]) =>
    run(async () => {
      const failed = await uploadAll(files, async (file) => menuImagesApi.upload(await resizeImage(file)));
      if (failed.length) toast.error(`No se pudo subir: ${failed.join(', ')}`);
      else toast.success('Imágenes subidas');
    }, 'Error al subir las imágenes');

  const move = (index: number, step: number) => {
    const ids = images.map((image) => image._id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    run(() => menuImagesApi.reorder(ids), 'Error al ordenar la carta');
  };

  const remove = async (id: string) => {
    const message = images.length === 1
      ? 'Es la última imagen: la carta quedará como "en preparación". ¿Borrarla?'
      : '¿Borrar esta imagen de la carta?';
    if (!(await confirm({ message }))) return;
    run(() => menuImagesApi.remove(id), 'Error al borrar la imagen');
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display text-island-dark">Carta en imágenes</h1>
          <p className="text-sm text-island-dark/70 font-body">
            Sube las páginas de tu carta. Se muestran en el sitio en este orden.
          </p>
        </div>
        <Button icon={<Upload size={15} />} loading={busy} onClick={() => fileInput.current?.click()}>
          Subir imágenes
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (files.length) upload(files);
          }}
        />
      </div>

      <a href="/menu" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-island-blue font-body">
        Ver carta pública <ExternalLink size={14} />
      </a>

      {images.length === 0 ? (
        <p className="text-sm text-island-dark/70 font-body">Todavía no has subido imágenes.</p>
      ) : (
        <ol className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {images.map((image, index) => (
            <li key={image._id} className="card p-2 space-y-2">
              <img src={imageSrc(image._id)} alt={`Carta, página ${index + 1}`} className="w-full h-56 object-contain" />
              <div className="flex justify-between">
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" aria-label="Subir en el orden" disabled={busy || index === 0} onClick={() => move(index, -1)}>
                    <ArrowUp size={15} />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label="Bajar en el orden" disabled={busy || index === images.length - 1} onClick={() => move(index, 1)}>
                    <ArrowDown size={15} />
                  </Button>
                </div>
                <Button variant="danger" size="sm" aria-label="Borrar imagen" disabled={busy} onClick={() => remove(image._id)}>
                  <Trash2 size={15} />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
