import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { imageSrc, uploadEventImage } from '../api/siteImages';
import { useToast } from '../hooks/useToast';
import { resizeImage } from '../utils/resizeImage';
import { Button } from './ui/Button';

interface EventImageFieldProps {
  value: string;
  onChange: (url: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
}

export function EventImageField({ value, onChange, onUploadingChange }: EventImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const setBusy = (busy: boolean) => {
    setUploading(busy);
    onUploadingChange?.(busy);
  };

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const { data } = await uploadEventImage(await resizeImage(file));
      onChange(imageSrc(data._id));
    } catch {
      toast.error(`No se pudo subir: ${file.name}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="text-sm font-medium text-island-dark font-body block mb-1">Foto del evento (opcional)</span>
      {value && <img src={value} alt="Foto del evento" className="mb-2 h-40 rounded-lg object-contain" />}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" size="sm" icon={<Upload size={15} />} loading={uploading} onClick={() => fileInput.current?.click()}>
          {value ? 'Cambiar foto' : 'Subir foto'}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" icon={<X size={15} />} disabled={uploading} onClick={() => onChange('')}>
            Quitar foto
          </Button>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) upload(file);
        }}
      />
    </div>
  );
}
