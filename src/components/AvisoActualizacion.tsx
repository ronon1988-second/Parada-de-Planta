import { useRegisterSW } from 'virtual:pwa-register/react';

const INTERVALO_REVISION_MS = 24 * 60 * 60 * 1000;

export function AvisoActualizacion() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, r) {
      if (!r) return;

      const intervalo = window.setInterval(() => {
        void r.update();
      }, INTERVALO_REVISION_MS);

      window.addEventListener(
        'pagehide',
        () => {
          window.clearInterval(intervalo);
        },
        { once: true }
      );
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="pwa-banner no-print" role="status">
      <span>Hay una nueva versión disponible.</span>
      <div className="pwa-banner-actions">
        <button
          type="button"
          className="btn"
          onClick={() => setNeedRefresh(false)}
        >
          Más tarde
        </button>
        <button
          type="button"
          className="btn pri"
          onClick={() => void updateServiceWorker(true)}
        >
          Actualizar
        </button>
      </div>
    </div>
  );
}
