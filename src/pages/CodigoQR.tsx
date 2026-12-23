import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { LogoMarca } from '../components/LogoMarca';
import { obtenerBranding } from '../config/branding';
import { formatearSap } from '../data/maestra';
import type { Equipo, Usuario } from '../types';

export function CodigoQR({
  usuario,
  equipos,
}: {
  usuario: Usuario | null;
  equipos: Equipo[];
}) {
  const [baseUrl, setBaseUrl] = useState(() => window.location.origin);
  const [imagenes, setImagenes] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelado = false;
    setError('');
    const base = baseUrl.replace(/\/+$/, '');

    Promise.all(
      equipos.map(async (eq) => {
        const url = `${base}/#/equipo/${eq.clave}`;
        const dataUrl = await QRCode.toDataURL(url, {
          width: 240,
          margin: 1,
        });
        return [eq.clave, dataUrl] as const;
      })
    )
      .then((pares) => {
        if (!cancelado) {
          setImagenes(Object.fromEntries(pares));
        }
      })
      .catch(() => {
        if (!cancelado) setError('No se pudieron generar los códigos QR.');
      });

    return () => {
      cancelado = true;
    };
  }, [equipos, baseUrl]);

  if (usuario?.rol !== 'admin') {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Acceso restringido"
          subtitulo="Esta pantalla es solo para administradores."
          rutaVolver="#/"
          textoVolver="Centro de Trabajo"
        />
      </>
    );
  }

  return (
    <>
      <div className="no-print">
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · Herramientas`}
          titulo="Códigos QR por equipo"
          subtitulo="Hoja A4 imprimible para pegar en cada máquina de Línea 1."
          rutaVolver="#/admin/herramientas"
          textoVolver="Herramientas"
        />

        <div className="card">
          <label htmlFor="qr-base-url">URL de la app</label>
          <input
            id="qr-base-url"
            type="url"
            value={baseUrl}
            onChange={(ev) => setBaseUrl(ev.target.value)}
          />
          <button
            type="button"
            className="btn pri"
            onClick={() => window.print()}
          >
            Imprimir / Guardar PDF (A4)
          </button>
        </div>

        {error ? <p className="err">{error}</p> : null}
      </div>

      <div className="qr-print-header">
        <LogoMarca variante="print" />
        <div>
          <b>{obtenerBranding().nombreApp}</b>
          <small>
            {obtenerBranding().empresa} · {obtenerBranding().descripcionApp}
          </small>
        </div>
      </div>

      <div className="qr-grid">
        {equipos.map((eq) => (
          <div key={eq.clave} className="qr-card">
            {imagenes[eq.clave] ? (
              <img src={imagenes[eq.clave]} alt={`QR ${eq.nombre}`} />
            ) : null}
            <b>{eq.nombre}</b>
            <small>{formatearSap(eq)}</small>
            <small>L1 · {eq.clave}</small>
            <span className="qr-card-brand">
              {obtenerBranding().nombreApp}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
