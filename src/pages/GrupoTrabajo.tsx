import { useState } from 'react';
import { BarraProgreso } from '../components/BarraProgreso';
import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { obtenerBranding } from '../config/branding';
import {
  GRUPOS_OPERATIVOS,
  calcularEstadisticasGrupo,
  obtenerGrupoConfig,
  obtenerIntegrantesGrupo,
  type GrupoOperativoConfig,
  type GrupoOperativoId,
} from '../data/gruposOperativos';
import {
  agruparPuntosPorEquipo,
  calcularEstadisticasEquipo,
  filtrarPuntosParaVista,
  formatearFechaHora,
  formatearSap,
} from '../data/maestra';
import type { Equipo, Parada, Punto, Registro, Usuario } from '../types';

type FiltroEquipo = 'todos' | 'faltantes' | 'novedades';

export function GrupoTrabajo({
  grupoId,
  usuario,
  equipos,
  puntos,
  grupos = GRUPOS_OPERATIVOS,
  parada,
  cargandoMaestra,
  registros,
}: {
  grupoId: string;
  usuario: Usuario | null;
  equipos: Equipo[];
  puntos: Punto[];
  grupos?: GrupoOperativoConfig[];
  parada: Parada | null;
  cargandoMaestra: boolean;
  registros: Record<string, Registro>;
}) {
  const [filtro, setFiltro] = useState<FiltroEquipo>('todos');
  const grupo = obtenerGrupoConfig(grupoId, grupos);

  if (!grupo) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Grupo no encontrado"
          subtitulo={`No existe el grupo operativo "${grupoId}".`}
          rutaVolver="#/"
          textoVolver="Centro de Trabajo"
        />
      </>
    );
  }

  if (cargandoMaestra) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo={grupo.nombre}
          rutaVolver="#/"
          textoVolver="Centro de Trabajo"
        />
        <p className="sub">Cargando equipos...</p>
      </>
    );
  }

  if (!parada) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo={grupo.nombre}
          rutaVolver="#/"
          textoVolver="Centro de Trabajo"
        />
        <p className="sub">
          No hay ninguna parada abierta en este momento. Las paradas cerradas
          quedan en solo lectura en el historial.
        </p>
        <a className="btn" href="#/historial">
          Ver historial de paradas
        </a>
      </>
    );
  }

  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);
  const statsGrupo = calcularEstadisticasGrupo(
    grupo,
    equipos,
    puntosPorEquipo,
    registros,
    grupos
  );
  const integrantes = obtenerIntegrantesGrupo(
    grupo.id as GrupoOperativoId,
    usuario,
    grupos
  );

  const equiposConStats = statsGrupo.equipos.map((eq) => {
    const pts = filtrarPuntosParaVista(
      puntosPorEquipo[eq.clave] || [],
      registros
    );
    const s = calcularEstadisticasEquipo(pts, registros);
    const pct = s.total ? Math.round((s.revisados / s.total) * 100) : 0;
    return { eq, pts, s, pct };
  });

  const cantFaltantes = equiposConStats.filter(
    ({ s }) => s.revisados < s.total
  ).length;
  const cantNovedades = equiposConStats.filter(
    ({ s }) => s.novedades > 0 || s.pendientes > 0
  ).length;

  const equiposFiltrados = equiposConStats.filter(({ s }) => {
    if (filtro === 'faltantes') return s.revisados < s.total;
    if (filtro === 'novedades') return s.novedades > 0 || s.pendientes > 0;
    return true;
  });

  return (
    <>
      <EncabezadoPantalla
        eyebrow={`${obtenerBranding().nombreApp} · Parada ${parada.nombre}`}
        titulo={grupo.nombre}
        rutaVolver="#/"
        textoVolver="Centro de Trabajo"
      />

      <div className="ct-hero">
        <div className="eqh">
          <b>Avance de inspección</b>
          <span className="gt-hero-pct">
            {statsGrupo.revisados} de {statsGrupo.totalPuntos} pts
          </span>
        </div>
        <div className="prog" aria-hidden="true">
          <i style={{ width: `${statsGrupo.porcentajeInspeccion}%` }} />
        </div>
        <small className="ct-meta">
          {statsGrupo.equiposCompletos} de {statsGrupo.equipos.length} equipos
          completos · {statsGrupo.equiposPendientes} con revisión pendiente
        </small>

        <div className="stats compact gt-stats">
          <div>
            <b>{statsGrupo.porcentajeInspeccion}%</b>
            <span>inspección</span>
          </div>
          <div>
            <b>{statsGrupo.novedades}</b>
            <span>novedades</span>
          </div>
          <div>
            <b>{statsGrupo.pendientesResolucion}</b>
            <span>pendientes</span>
          </div>
        </div>
      </div>

      <a
        className="ct-grupo gt-actividad-link"
        href={`#/grupo/${grupo.id}/actividad`}
      >
        <div className="eqh">
          <b>Integrantes y actividad</b>
          <span className="admin-menu-right">
            <span className="badge">
              {statsGrupo.operariosActivos.length > 0
                ? `${statsGrupo.operariosActivos.length} ${
                    statsGrupo.operariosActivos.length === 1
                      ? 'activo'
                      : 'activos'
                  }`
                : `${integrantes.length} int.`}
            </span>
            <span className="admin-menu-chev" aria-hidden="true">
              ›
            </span>
          </span>
        </div>
      </a>

      <h3 className="ct-subhead">
        Equipos de {grupo.nombre} ({equiposConStats.length})
      </h3>
      <div
        className="filtros compact"
        role="group"
        aria-label="Filtrar equipos del grupo"
      >
        <button
          type="button"
          className={filtro === 'todos' ? 'on' : ''}
          onClick={() => setFiltro('todos')}
        >
          Todos ({equiposConStats.length})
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
        equiposFiltrados.map(({ eq, pts, s, pct }) => {
          const fechaUltimo = formatearFechaHora(
            s.ultimoCambio?.actualizadoEn
          );
          const completo = s.total > 0 && s.revisados >= s.total;
          const iniciado = s.revisados > 0;
          const tieneNovedad = s.novedades > 0 || s.pendientes > 0;

          const estadoTexto = completo
            ? tieneNovedad
              ? 'Inspección completa · con novedades'
              : 'Inspección completa'
            : iniciado
            ? 'En revisión'
            : 'Sin iniciar';

          const claseBadge = completo
            ? tieneNovedad
              ? 'warn'
              : 'abierta'
            : '';

          return (
            <a key={eq.clave} className="eq" href={`#/equipo/${eq.clave}`}>
              <div className="eqh">
                <b>{eq.nombre}</b>
                <span>
                  {pct}% ({s.revisados}/{s.total})
                </span>
              </div>

              <BarraProgreso puntos={pts} registros={registros} />

              <div className="eq-meta-row">
                <span className={`badge ${claseBadge}`}>{estadoTexto}</span>
                <small style={{ margin: 0 }}>
                  Sector físico: {eq.sector} · {formatearSap(eq)}
                </small>
              </div>

              <small>
                {s.novedades}{' '}
                {s.novedades === 1 ? 'novedad' : 'novedades'} · {s.pendientes}{' '}
                {s.pendientes === 1 ? 'pendiente' : 'pendientes'}
              </small>

              {s.ultimoCambio ? (
                <small>
                  Último cambio: {fechaUltimo ? `${fechaUltimo} · ` : ''}
                  {s.ultimoCambio.nombre}
                </small>
              ) : null}
            </a>
          );
        })
      ) : (
        <p className="sub">
          {filtro === 'faltantes'
            ? 'Todos los equipos de este grupo están inspeccionados.'
            : 'No hay equipos con novedades ni pendientes en este grupo.'}
        </p>
      )}

      <a className="btn pri" href={`#/resumen/${grupo.id}`}>
        Novedades y pendientes de {grupo.nombre} ({statsGrupo.novedades})
      </a>

      <a className="btn" href="#/">
        Volver al Centro de Trabajo
      </a>
    </>
  );
}

export function GrupoActividad({
  grupoId,
  usuario,
  equipos,
  puntos,
  grupos = GRUPOS_OPERATIVOS,
  parada,
  cargandoMaestra,
  registros,
}: {
  grupoId: string;
  usuario: Usuario | null;
  equipos: Equipo[];
  puntos: Punto[];
  grupos?: GrupoOperativoConfig[];
  parada: Parada | null;
  cargandoMaestra: boolean;
  registros: Record<string, Registro>;
}) {
  const grupo = obtenerGrupoConfig(grupoId, grupos);

  if (!grupo) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Grupo no encontrado"
          subtitulo={`No existe el grupo operativo "${grupoId}".`}
          rutaVolver="#/"
          textoVolver="Centro de Trabajo"
        />
      </>
    );
  }

  if (cargandoMaestra) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · ${grupo.nombre}`}
          titulo="Integrantes y actividad"
          rutaVolver={`#/grupo/${grupo.id}`}
          textoVolver={grupo.nombre}
        />
        <p className="sub">Cargando actividad...</p>
      </>
    );
  }

  if (!parada) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · ${grupo.nombre}`}
          titulo="Integrantes y actividad"
          rutaVolver={`#/grupo/${grupo.id}`}
          textoVolver={grupo.nombre}
        />
        <p className="sub">
          No hay ninguna parada abierta en este momento.
        </p>
      </>
    );
  }

  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);
  const statsGrupo = calcularEstadisticasGrupo(
    grupo,
    equipos,
    puntosPorEquipo,
    registros,
    grupos
  );
  const integrantes = obtenerIntegrantesGrupo(
    grupo.id as GrupoOperativoId,
    usuario,
    grupos
  );

  return (
    <>
      <EncabezadoPantalla
        eyebrow={`${obtenerBranding().nombreApp} · Parada ${parada.nombre} · ${grupo.nombre}`}
        titulo="Integrantes y actividad"
        rutaVolver={`#/grupo/${grupo.id}`}
        textoVolver={grupo.nombre}
      />

      <div className="card">
        <h2>Integrantes</h2>
        <div className="gt-integrantes-list">
          {integrantes.map((nombre) => (
            <span key={nombre} className="badge">
              {nombre}
            </span>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="eqh">
          <h2>Actividad registrada</h2>
          <span className="badge">
            {statsGrupo.operariosActivos.length}{' '}
            {statsGrupo.operariosActivos.length === 1 ? 'activo' : 'activos'}
          </span>
        </div>

        {statsGrupo.operariosActivos.length ? (
          <div style={{ marginTop: '8px' }}>
            {statsGrupo.operariosActivos.map((op) => {
              const hora = formatearFechaHora(op.actualizadoEn);
              return (
                <div key={op.nombre} className="kv">
                  <div>
                    <b>{op.nombre}</b>
                    <small style={{ display: 'block', color: 'var(--mut)' }}>
                      Última: {op.ultimoEquipoNombre} ({op.ultimoPuntoEtiqueta})
                      {hora ? ` · ${hora}` : ''}
                    </small>
                  </div>
                  <span>
                    {op.cantidadPuntos}{' '}
                    {op.cantidadPuntos === 1 ? 'pto' : 'pts'}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="sub" style={{ margin: '10px 0 0' }}>
            Todavía no hay actividad registrada en este grupo.
          </p>
        )}
      </div>
    </>
  );
}
