import { useEffect, useState } from 'react';
import type { Parada, Usuario } from '../types';

export function BarraEstado({
  usuario,
  parada,
  pendientesEnvio,
  puedeInstalar,
  mostrarGuiaIOS,
  onInstalar,
  onCerrarSesion,
}: {
  usuario: Usuario | null;
  parada: Parada | null;
  pendientesEnvio: number;
  puedeInstalar: boolean;
  mostrarGuiaIOS: boolean;
  onInstalar: () => void;
  onCerrarSesion: () => void;
}) {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [verGuiaIOS, setVerGuiaIOS] = useState(false);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const textoSync =
    pendientesEnvio === 0
      ? online
        ? 'Sincronizado'
        : 'Sin señal (offline)'
      : pendientesEnvio === 1
      ? '1 cambio sin enviar'
      : `${pendientesEnvio} cambios sin enviar`;

  return (
    <>
      <div className="topbar no-print">
        <span
          className={`sync ${pendientesEnvio > 0 || !online ? 'pend' : ''}`}
        >
          <i aria-hidden="true" />
          {textoSync}
          {parada ? ` · ${parada.nombre}` : ''}
        </span>

        <div className="nav-links">
          {puedeInstalar ? (
            <button type="button" className="link-min" onClick={onInstalar}>
              Instalar
            </button>
          ) : mostrarGuiaIOS ? (
            <button
              type="button"
              className="link-min"
              onClick={() => setVerGuiaIOS(true)}
            >
              Instalar
            </button>
          ) : null}
          <a className="link-min" href="#/historial">
            Historial
          </a>
          {usuario?.rol === 'admin' ? (
            <>
              <a className="link-min" href="#/tablero">
                Tablero
              </a>
              <a className="link-min" href="#/admin">
                Admin
              </a>
            </>
          ) : null}
          <button type="button" className="link-min" onClick={onCerrarSesion}>
            Salir
          </button>
        </div>
      </div>

      {verGuiaIOS ? (
        <div
          className="ov no-print"
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) setVerGuiaIOS(false);
          }}
        >
          <div className="panel" role="dialog" aria-modal="true">
            <h2>Instalar en iPhone / iPad</h2>
            <p className="sub" style={{ marginTop: '8px' }}>
              1. Tocá el botón <b>Compartir</b> en Safari.
              <br />
              2. Elegí <b>Agregar a inicio</b>.
            </p>
            <button
              type="button"
              className="btn pri"
              onClick={() => setVerGuiaIOS(false)}
            >
              Cerrar
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
