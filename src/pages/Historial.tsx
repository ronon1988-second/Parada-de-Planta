import { useEffect, useState } from 'react';
import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { obtenerBranding } from '../config/branding';
import { formatearFechaCorta } from '../data/maestra';
import {
  borrarParadaCerrada,
  leerRegistrosDeParada,
} from '../data/repositorio';
import type { Equipo, Parada, Punto, Registro, Usuario } from '../types';
import { Resumen } from './Resumen';

export function Historial({
  paradas,
  usuario,
}: {
  paradas: Parada[];
  usuario: Usuario | null;
}) {
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [borrandoId, setBorrandoId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const esAdmin = usuario?.rol === 'admin';

  async function manejarBorrar(parada: Parada) {
    setError('');
    setMensaje('');
    setBorrandoId(parada.id);
    try {
      await borrarParadaCerrada(parada.id);
      setConfirmandoId(null);
      setMensaje(`Parada "${parada.nombre}" eliminada del historial.`);
    } catch {
      setError(`No se pudo borrar la parada "${parada.nombre}".`);
    } finally {
      setBorrandoId(null);
    }
  }

  return (
    <>
      <EncabezadoPantalla
        eyebrow={`${obtenerBranding().nombreApp} · Paradas de Planta L1`}
        titulo="Historial"
      />

      {error ? (
        <p className="err" role="alert" style={{ marginBottom: '10px' }}>
          {error}
        </p>
      ) : null}

      {mensaje ? (
        <p className="note" role="status" style={{ marginTop: 0 }}>
          {mensaje}
        </p>
      ) : null}

      {!paradas.length ? (
        <p className="sub">Todavía no hay paradas registradas.</p>
      ) : (
        paradas.map((p) => {
          const abierta = p.estado === 'abierta';
          const fecha = formatearFechaCorta(
            abierta ? p.creadaEn : p.cerradaEn || p.creadaEn
          );
          const r = p.resumen;
          const cobertura = r ? Math.round((r.cobertura || 0) * 100) : null;
          const ruta = abierta ? '#/resumen' : `#/historial/${p.id}`;
          const confirmando = confirmandoId === p.id;
          const borrando = borrandoId === p.id;

          const contenido = (
            <>
              <div className="eqh">
                <b>{p.nombre}</b>
                <span className={`badge ${abierta ? 'abierta' : ''}`}>
                  {abierta ? 'Abierta' : 'Cerrada'}
                </span>
              </div>

              <small>
                {fecha ? `Fecha: ${fecha}` : 'Sin fecha'}
                {r
                  ? ` · Cobertura ${cobertura}% (${r.revisados} de ${r.total})`
                  : abierta
                  ? ' · En curso'
                  : ''}
              </small>

              {r ? (
                <small>
                  {r.novedades} con novedad, {r.pendientes}{' '}
                  {r.pendientes === 1 ? 'pendiente' : 'pendientes'}
                </small>
              ) : null}
            </>
          );

          if (!esAdmin || abierta) {
            return (
              <a key={p.id} className="eq" href={ruta}>
                {contenido}
              </a>
            );
          }

          return (
            <div key={p.id} className="eq">
              <a className="eq-link" href={ruta}>
                {contenido}
              </a>

              <div className="eq-acciones">
                {confirmando ? (
                  <>
                    <p
                      className="err"
                      style={{ margin: '0 0 8px', fontSize: '14px' }}
                    >
                      Se borran "{p.nombre}" y todos sus registros. No se puede
                      deshacer.
                    </p>
                    <div className="acts" style={{ marginTop: 0 }}>
                      <button
                        type="button"
                        className="btn"
                        style={{ margin: 0 }}
                        disabled={borrando}
                        onClick={() => setConfirmandoId(null)}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="btn danger-solid"
                        style={{ margin: 0 }}
                        disabled={borrando}
                        onClick={() => void manejarBorrar(p)}
                      >
                        {borrando ? 'Borrando...' : 'Confirmar borrado'}
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn danger"
                    style={{ margin: 0 }}
                    disabled={borrandoId !== null}
                    onClick={() => {
                      setError('');
                      setMensaje('');
                      setConfirmandoId(p.id);
                    }}
                  >
                    Borrar del historial
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </>
  );
}

export function DetalleParadaCerrada({
  paradaId,
  paradas,
  equipos,
  puntos,
  usuario,
}: {
  paradaId: string;
  paradas: Parada[];
  equipos: Equipo[];
  puntos: Punto[];
  usuario: Usuario | null;
}) {
  const [registros, setRegistros] = useState<Record<string, Registro> | null>(
    null
  );
  const [error, setError] = useState('');
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [borrando, setBorrando] = useState(false);

  const parada = paradas.find((p) => p.id === paradaId) || null;
  const esAdmin = usuario?.rol === 'admin';

  useEffect(() => {
    let cancelado = false;
    setRegistros(null);
    setError('');
    setConfirmandoBorrado(false);

    leerRegistrosDeParada(paradaId)
      .then((mapa) => {
        if (!cancelado) setRegistros(mapa);
      })
      .catch(() => {
        if (!cancelado) {
          setError('No se pudieron cargar los registros de esta parada.');
        }
      });

    return () => {
      cancelado = true;
    };
  }, [paradaId]);

  async function manejarBorrarActual() {
    if (!parada) return;
    setError('');
    setBorrando(true);
    try {
      await borrarParadaCerrada(parada.id);
      window.location.hash = '#/historial';
    } catch {
      setError('No se pudo borrar esta parada del historial.');
      setBorrando(false);
    }
  }

  if (!parada) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Parada no encontrada"
          rutaVolver="#/historial"
          textoVolver="Historial"
        />
      </>
    );
  }

  if (error) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Historial"
          rutaVolver="#/historial"
          textoVolver="Historial"
        />
        <p className="err">{error}</p>
      </>
    );
  }

  if (registros === null) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · Historial`}
          titulo={parada.nombre}
          rutaVolver="#/historial"
          textoVolver="Historial"
        />
        <p className="sub">Cargando resumen...</p>
      </>
    );
  }

  return (
    <>
      <Resumen
        equipos={equipos}
        puntos={puntos}
        parada={parada}
        registros={registros}
        soloLectura
        rutaVolver="#/historial"
      />

      {esAdmin && parada.estado === 'cerrada' ? (
        <div className="card" style={{ marginTop: '18px' }}>
          {confirmandoBorrado ? (
            <>
              <p className="err" style={{ margin: '0 0 10px' }}>
                Se borran "{parada.nombre}" y todos sus registros. Esta acción
                no se puede deshacer.
              </p>
              <div className="acts" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ margin: 0 }}
                  disabled={borrando}
                  onClick={() => setConfirmandoBorrado(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn danger-solid"
                  style={{ margin: 0 }}
                  disabled={borrando}
                  onClick={() => void manejarBorrarActual()}
                >
                  {borrando ? 'Borrando...' : 'Confirmar borrado'}
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="btn danger"
              style={{ margin: 0 }}
              onClick={() => setConfirmandoBorrado(true)}
            >
              Borrar parada del historial
            </button>
          )}
        </div>
      ) : null}
    </>
  );
}
