import {
  GRUPOS_OPERATIVOS,
  calcularEstadisticasGrupo,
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
  parada,
  cargandoMaestra,
  registros,
}: {
  usuario: Usuario | null;
  equipos: Equipo[];
  puntos: Punto[];
  parada: Parada | null;
  cargandoMaestra: boolean;
  registros: Record<string, Registro>;
}) {
  if (cargandoMaestra) {
    return (
      <>
        <p className="eyebrow">PARADA L1</p>
        <h1 className="ct-title">Centro de Trabajo</h1>
        <p className="sub">Cargando equipos...</p>
      </>
    );
  }

  if (!equipos.length) {
    return (
      <>
        <p className="eyebrow">PARADA L1</p>
        <h1 className="ct-title">Centro de Trabajo</h1>
        <p className="sub">
          Todavía no se importó la maestra de equipos y puntos.
        </p>
        {usuario?.rol === 'admin' ? (
          <a className="btn pri" href="#/admin">
            Ir a Administrador para importar
          </a>
        ) : null}
      </>
    );
  }

  if (!parada) {
    return (
      <>
        <p className="eyebrow">PARADA L1</p>
        <h1 className="ct-title">Centro de Trabajo</h1>
        <p className="sub">
          No hay ninguna parada abierta en este momento. Las paradas cerradas
          quedan en solo lectura en el historial.
        </p>
        <a className="btn" href="#/historial">
          Ver historial de paradas
        </a>
        {usuario?.rol === 'admin' ? (
          <a className="btn pri" href="#/admin">
            Abrir parada en Administrador
          </a>
        ) : null}
      </>
    );
  }

  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);
  const estadisticasPorGrupo = GRUPOS_OPERATIVOS.map((grupo) =>
    calcularEstadisticasGrupo(grupo, equipos, puntosPorEquipo, registros)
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
      <p className="eyebrow">PARADA L1 · {parada.nombre}</p>
      <h1 className="ct-title">Centro de Trabajo</h1>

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
