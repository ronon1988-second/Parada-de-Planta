import { LogoMarca } from '../components/LogoMarca';
import { obtenerBranding } from '../config/branding';
import {
  GRUPOS_OPERATIVOS,
  calcularEstadisticasGrupo,
  type GrupoOperativoConfig,
} from '../data/gruposOperativos';
import {
  agruparPuntosPorEquipo,
  formatearFechaHora,
} from '../data/maestra';
import type { Equipo, Parada, Punto, Registro, Usuario } from '../types';

export function Inicio({
  usuario,
  equipos,
  puntos,
  grupos = GRUPOS_OPERATIVOS,
  parada,
  cargandoMaestra,
  registros,
}: {
  usuario: Usuario | null;
  equipos: Equipo[];
  puntos: Punto[];
  grupos?: GrupoOperativoConfig[];
  parada: Parada | null;
  cargandoMaestra: boolean;
  registros: Record<string, Registro>;
}) {
  const branding = obtenerBranding();

  if (cargandoMaestra) {
    return (
      <>
        <div className="ct-brand-bar">
          <LogoMarca variante="header" />
          <div className="ct-brand-text">
            <p className="eyebrow">
              {branding.nombreApp} · {branding.descripcionApp}
            </p>
            <h1 className="ct-title" style={{ margin: 0 }}>
              Centro de Trabajo
            </h1>
          </div>
        </div>
        <p className="sub">Cargando equipos...</p>
      </>
    );
  }

  if (!equipos.length) {
    return (
      <>
        <div className="ct-brand-bar">
          <LogoMarca variante="header" />
          <div className="ct-brand-text">
            <p className="eyebrow">
              {branding.nombreApp} · {branding.descripcionApp}
            </p>
            <h1 className="ct-title" style={{ margin: 0 }}>
              Centro de Trabajo
            </h1>
          </div>
        </div>
        <p className="sub">
          Todavía no se importó la maestra de equipos y puntos.
        </p>
        {usuario?.rol === 'admin' ? (
          <a className="btn pri" href="#/admin/importacion">
            Ir a importar maestra
          </a>
        ) : null}
      </>
    );
  }

  if (!parada) {
    return (
      <>
        <div className="ct-brand-bar">
          <LogoMarca variante="header" />
          <div className="ct-brand-text">
            <p className="eyebrow">
              {branding.nombreApp} · {branding.descripcionApp}
            </p>
            <h1 className="ct-title" style={{ margin: 0 }}>
              Centro de Trabajo
            </h1>
          </div>
        </div>
        <p className="sub">
          No hay ninguna parada abierta en este momento. Las paradas cerradas
          quedan en solo lectura en el historial.
        </p>
        <a className="btn" href="#/historial">
          Ver historial de paradas
        </a>
        {usuario?.rol === 'admin' ? (
          <a className="btn pri" href="#/admin/parada">
            Abrir parada en Administrador
          </a>
        ) : null}
      </>
    );
  }

  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);
  const estadisticasPorGrupo = grupos.map((grupo) =>
    calcularEstadisticasGrupo(
      grupo,
      equipos,
      puntosPorEquipo,
      registros,
      grupos
    )
  );

  let totalPuntos = 0;
  let totalRevisados = 0;
  let totalEquipos = 0;
  let totalEquiposCompletos = 0;
  let totalEquiposPendientes = 0;
  let totalNovedades = 0;
  let totalPendientesResolucion = 0;

  for (const sg of estadisticasPorGrupo) {
    totalPuntos += sg.totalPuntos;
    totalRevisados += sg.revisados;
    totalEquipos += sg.equipos.length;
    totalEquiposCompletos += sg.equiposCompletos;
    totalEquiposPendientes += sg.equiposPendientes;
    totalNovedades += sg.novedades;
    totalPendientesResolucion += sg.pendientesResolucion;
  }

  const porcentajeGlobal = totalPuntos
    ? Math.round((totalRevisados / totalPuntos) * 100)
    : 0;

  return (
    <>
      <div className="ct-brand-bar">
        <LogoMarca variante="header" />
        <div className="ct-brand-text">
          <p className="eyebrow">
            {branding.nombreApp} · Parada {parada.nombre}
          </p>
          <h1 className="ct-title" style={{ margin: 0 }}>
            Centro de Trabajo
          </h1>
        </div>
      </div>

      <div className="ct-hero">
        <div className="eqh">
          <b>Avance general</b>
          <span>
            {porcentajeGlobal}% ({totalRevisados}/{totalPuntos} pts)
          </span>
        </div>
        <div className="prog" aria-hidden="true">
          <i style={{ width: `${porcentajeGlobal}%` }} />
        </div>
        <small className="ct-meta">
          {totalEquiposCompletos}/{totalEquipos} equipos completos ·{' '}
          {totalEquiposPendientes} pendientes
        </small>

        <div className="stats compact">
          <div>
            <b>{totalRevisados}</b>
            <span>inspeccionados</span>
          </div>
          <div>
            <b>{totalNovedades}</b>
            <span>con novedad</span>
          </div>
          <div>
            <b>{totalPendientesResolucion}</b>
            <span>pendientes</span>
          </div>
        </div>
      </div>

      <h3 className="ct-subhead">Grupos operativos</h3>

      {estadisticasPorGrupo.map((sg) => {
        const ult = sg.ultimaActividad;
        const fechaUlt = formatearFechaHora(ult?.actualizadoEn);

        return (
          <a
            key={sg.grupo.id}
            className="ct-grupo"
            href={`#/grupo/${sg.grupo.id}`}
          >
            <div className="eqh">
              <b>{sg.grupo.nombre}</b>
              <span>
                {sg.porcentajeInspeccion}% ({sg.revisados}/{sg.totalPuntos})
              </span>
            </div>

            <div className="prog" aria-hidden="true">
              <i style={{ width: `${sg.porcentajeInspeccion}%` }} />
            </div>

            <small>
              Equipos: {sg.equiposCompletos}/{sg.equipos.length} completos ·{' '}
              {sg.equiposPendientes} pendientes
            </small>

            <small>
              Novedades: {sg.novedades} · Pendientes: {sg.pendientesResolucion}
            </small>

            {ult ? (
              <small>
                Última: {ult.nombre} en {ult.equipoNombre}
                {fechaUlt ? ` (${fechaUlt})` : ''}
              </small>
            ) : (
              <small>Sin actividad registrada todavía</small>
            )}
          </a>
        );
      })}

      <a className="btn pri" href="#/resumen">
        Ver resumen general ({totalNovedades} novedades)
      </a>
    </>
  );
}
