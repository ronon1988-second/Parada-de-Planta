import { useEffect } from 'react';
import { X } from 'lucide-react';

export function VisorFoto({
  dataUrl,
  titulo,
  onCerrar,
}: {
  dataUrl: string;
  titulo?: string;
  onCerrar: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCerrar]);

  return (
    <div
      className="foto-modal"
      role="dialog"
      aria-modal="true"
      aria-label={titulo || 'Vista de foto'}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onCerrar();
      }}
    >
      <div className="foto-modal-head">
        <span>{titulo || 'Foto de la novedad'}</span>
        <button
          type="button"
          className="foto-modal-close"
          onClick={onCerrar}
          aria-label="Cerrar foto"
        >
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      <div
        className="foto-modal-body"
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) onCerrar();
        }}
      >
        <img src={dataUrl} alt={titulo || 'Foto de la novedad'} />
      </div>
    </div>
  );
}
