import { useEffect, useState } from 'react';
import { formatearFechaCorta } from '../data/maestra';
import { leerRegistrosDeParada } from '../data/repositorio';
import type { Equipo, Parada, Punto, Registro } from '../types';
import { Resumen } from './Resumen';

export function Historial({ paradas }: { paradas: Parada[] }) {
  return (
    <>
      <a className="back" href="#/">
        Equipos
      </a>
      <h1>Historial</h1>
      <p className="sub">Paradas de Planta L1</p>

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

          return (
            <a
              key={p.id}
              className="eq"
              href={abierta ? '#/resumen' : `#/historial/${p.id}`}
            >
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
            </a>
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
}: {
  paradaId: string;
  paradas: Parada[];
  equipos: Equipo[];
  puntos: Punto[];
}) {
  const [registros, setRegistros] = useState<Record<string, Registro> | null>(
    null
  );
  const [error, setError] = useState('');

  const parada = paradas.find((p) => p.id === paradaId) || null;

  useEffect(() => {
    let cancelado = false;
    setRegistros(null);
    setError('');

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

  if (!parada) {
    return (
      <>
        <a className="back" href="#/historial">
          Historial
        </a>
        <h1>Parada no encontrada</h1>
      </>
    );
  }

  if (error) {
    return (
      <>
        <a className="back" href="#/historial">
          Historial
        </a>
        <p className="err">{error}</p>
      </>
    );
  }

  if (registros === null) {
    return (
      <>
        <a className="back" href="#/historial">
          Historial
        </a>
        <h1>{parada.nombre}</h1>
        <p className="sub">Cargando resumen...</p>
      </>
    );
  }

  return (
    <Resumen
      equipos={equipos}
      puntos={puntos}
      parada={parada}
      registros={registros}
      soloLectura
      rutaVolver="#/historial"
    />
  );
}
