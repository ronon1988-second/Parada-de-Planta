import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function AvisoActualizacion() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, r) {
      if (!r) return;

      const revisar = () => {
        void r.update();
      };

      const intervalo = window.setInterval(revisar, 15 * 60 * 1000);
      const onVisibility = () => {
        if (document.visibilityState === 'visible') {
          revisar();
        }
      };

      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('online', revisar);

      // Clean up listeners only if window unloads
      window.addEventListener(
        'pagehide',
        () => {
          window.clearInterval(intervalo);
          document.removeEventListener('visibilitychange', onVisibility);
          window.removeEventListener('online', revisar);
        },
        { once: true }
      );
    },
  });

  useEffect(() => {
    if (needRefresh) {
      void updateServiceWorker(true);
    }
  }, [needRefresh, updateServiceWorker]);

  if (!needRefresh) return null;

  return (
    <div className="pwa-banner no-print" role="status">
      <span>Actualizando a la última versión...</span>
      <button
        type="button"
        className="btn pri"
        onClick={() => void updateServiceWorker(true)}
      >
        Recargar
      </button>
    </div>
  );
}
