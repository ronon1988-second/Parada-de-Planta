import { useState } from 'react';
import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { obtenerBranding } from '../config/branding';
import {
  agruparPuntosPorEquipo,
  calcularEstadisticasEquipo,
  filtrarPuntosParaVista,
} from '../data/maestra';
import {
  GRUPOS_OPERATIVOS,
  obtenerGrupoConfig,
  resolverGrupoOperativo,
  type GrupoOperativoConfig,
} from '../data/gruposOperativos';
import type { Equipo, Parada, Punto, Registro } from '../types';

type FiltroEquipo = 'todos' | 'faltantes' | 'novedades';

export function Tablero({
  equipos,
  puntos,
  grupos = GRUPOS_OPERATIVOS,
  parada,
  registros,
}: {
  equipos: Equipo[];
  puntos: Punto[];
  grupos?: GrupoOperativoConfig[];
  parada: Parada | null;
  registros: Record<string, Registro>;
}) {
  const [filtro, setFiltro] = useState<FiltroEquipo>('todos');

  if (!parada) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Tablero"
        />
        <p className="sub">No hay ninguna parada abierta en este momento.</p>
        <a className="btn" href="#/historial">
          Ver historial de paradas
        </a>
      </>
    );
  }

  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);
  const puntosVisibles = filtrarPuntosParaVista(puntos, registros);

  let revisados = 0;
  let desgaste = 0;
  let falla = 0;
  let cambiados = 0;
  let pendientes = 0;
  let totalHoras = 0;
  let tieneHoras = false;
  const porOperario: Record<string, { nombre: string; cantidad: number }> = {};

  for (const p of puntosVisibles) {
    const c = registros[p.id];
    if (!c) continue;
    revisados++;
    if (c.estado === 'Desgaste') desgaste++;
    if (c.estado === 'Falla') falla++;
    if (c.accion === 'Cambiado') cambiados++;
    if (c.pendiente) pendientes++;
    if (typeof c.horas === 'number' && Number.isFinite(c.horas)) {
      totalHoras += c.horas;
      tieneHoras = true;
    }

    const claveOp = c.uid || c.nombre || 'desconocido';
    if (!porOperario[claveOp]) {
      porOperario[claveOp] = {
        nombre: c.nombre || 'Sin nombre',
        cantidad: 0,
      };
    }
    porOperario[claveOp].cantidad++;
  }

  const totalPuntos = puntosVisibles.length;
  const coberturaGlobal = totalPuntos
    ? Math.round((revisados / totalPuntos) * 100)
    : 0;

  const operariosOrdenados = Object.values(porOperario).sort(
    (a, b) => b.cantidad - a.cantidad
  );

  const equiposOrdenados = equipos
    .map((eq) => {
      const pts = filtrarPuntosParaVista(
        puntosPorEquipo[eq.clave] || [],
        registros
      );
      const s = calcularEstadisticasEquipo(pts, registros);
      const pct = s.total ? (s.revisados / s.total) * 100 : 100;
      return {
        equipo: eq,
        stats: s,
        pct,
      };
    })
    .sort((a, b) => {
      if (a.pct !== b.pct) return a.pct - b.pct;
      return a.equipo.orden - b.equipo.orden;
    });

  const cantFaltantes = equiposOrdenados.filter(
    ({ stats }) => stats.revisados < stats.total
  ).length;
  const cantNovedades = equiposOrdenados.filter(
    ({ stats }) => stats.novedades > 0 || stats.pendientes > 0
  ).length;

  const equiposFiltrados = equiposOrdenados.filter(({ stats }) => {
    if (filtro === 'faltantes') return stats.revisados < stats.total;
    if (filtro === 'novedades')
      return stats.novedades > 0 || stats.pendientes > 0;
    return true;
  });

  return (
    <>
      <EncabezadoPantalla
        eyebrow={`${obtenerBranding().nombreApp} · Parada ${parada.nombre}`}
        titulo="Tablero"
      />

      <div className="ct-hero">
        <div className="eqh">
          <b>Cobertura general</b>
          <span>
            {coberturaGlobal}% ({revisados}/{totalPuntos} pts)
          </span>
        </div>
        <div className="prog" aria-hidden="true">
          <i style={{ width: `${coberturaGlobal}%` }} />
        </div>

        <div className={`stats compact ${tieneHoras ? 'two-col' : ''}`}>
          <div>
            <b>{desgaste + falla}</b>
            <span>
              desgaste/falla ({desgaste}/{falla})
            </span>
          </div>
          <div>
            <b>{cambiados}</b>
            <span>cambiados</span>
          </div>
          <div>
            <b>{pendientes}</b>
            <span>pendientes</span>
          </div>
          {tieneHoras ? (
            <div>
              <b>{Number(totalHoras.toFixed(1))} h</b>
              <span>horas cargadas</span>
            </div>
          ) : null}
        </div>
      </div>

      <h3 className="ct-subhead">Equipos (menor a mayor cobertura)</h3>
      <div className="filtros compact" role="group" aria-label="Filtrar equipos">
        <button
          type="button"
          className={filtro === 'todos' ? 'on' : ''}
          onClick={() => setFiltro('todos')}
        >
          Todos ({equiposOrdenados.length})
        </button>
        <button
          type="button"
          className={filtro === 'faltantes' ? 'on' : ''}
          onClick={() => setFiltro('faltantes')}
        >
          Faltantes ({cantFaltantes})
        </button>
        <button
          type="button"
          className={filtro === 'novedades' ? 'on' : ''}
          onClick={() => setFiltro('novedades')}
        >
          Con novedad ({cantNovedades})
        </button>
      </div>

      {equiposFiltrados.length ? (
        equiposFiltrados.map(({ equipo, stats, pct }) => {
          const pctRed = Math.round(pct);
          const grupo = obtenerGrupoConfig(
            resolverGrupoOperativo(equipo, grupos),
            grupos
          );
          return (
            <a
              key={equipo.clave}
              className="eq"
              href={`#/equipo/${equipo.clave}`}
            >
              <div className="eqh">
                <b>{equipo.nombre}</b>
                <span>
                  {pctRed}% ({stats.revisados}/{stats.total})
                </span>
              </div>
              <div className="prog" aria-hidden="true">
                <i style={{ width: `${pctRed}%` }} />
              </div>
              <small>
                {grupo ? `Grupo: ${grupo.nombre} · ` : ''}
                Sector físico: {equipo.sector}
              </small>
              <small>
                {stats.novedades} con novedad · {stats.pendientes} pendientes
              </small>
            </a>
          );
        })
      ) : (
        <p className="sub">
          {filtro === 'faltantes'
            ? 'Todos los equipos están revisados.'
            : 'No hay equipos con novedades ni pendientes.'}
        </p>
      )}

      <h3 className="ct-subhead">Carga por operario</h3>
      <div className="card" style={{ marginTop: 0 }}>
        {operariosOrdenados.length ? (
          operariosOrdenados.map((op) => (
            <div key={op.nombre} className="kv">
              <span>{op.nombre}</span>
              <b>
                {op.cantidad} {op.cantidad === 1 ? 'punto' : 'puntos'}
              </b>
            </div>
          ))
        ) : (
          <p className="sub" style={{ margin: 0 }}>
            Todavía no hay puntos cargados.
          </p>
        )}
      </div>
    </>
  );
}
