import { useRegisterSW } from 'virtual:pwa-register/react';

export function AvisoActualizacion() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (r) {
        setInterval(() => {
          void r.update();
        }, 60 * 60 * 1000);
      }
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="pwa-banner no-print" role="status">
      <span>Hay una versión nueva disponible.</span>
      <button
        type="button"
        className="btn pri"
        onClick={() => void updateServiceWorker(true)}
      >
        Actualizar
      </button>
    </div>
  );
}
