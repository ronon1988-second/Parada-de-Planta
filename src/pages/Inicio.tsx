import { BarraProgreso } from '../components/BarraProgreso';
import {
  agruparPuntosPorEquipo,
  calcularEstadisticasEquipo,
  filtrarPuntosParaVista,
  formatearFechaHora,
  formatearSap,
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
        <h1>Parada L1</h1>
        <p className="sub">Cargando equipos...</p>
      </>
    );
  }

  if (!equipos.length) {
    return (
      <>
        <h1>Parada L1</h1>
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
        <h1>Parada L1</h1>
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
  const puntosVisibles = filtrarPuntosParaVista(puntos, registros);
  let totalRevisados = 0;
  for (const p of puntosVisibles) {
    if (registros[p.id]) totalRevisados++;
  }

  let ultimoSector = '';

  return (
    <>
      <h1>Parada L1</h1>
      <p className="sub">
        {totalRevisados} de {puntosVisibles.length} puntos revisados en{' '}
        {equipos.length} equipos
      </p>

      {equipos.map((eq) => {
        const pts = filtrarPuntosParaVista(
          puntosPorEquipo[eq.clave] || [],
          registros
        );
        const s = calcularEstadisticasEquipo(pts, registros);
        const mostrarHeader = eq.sector !== ultimoSector;
        ultimoSector = eq.sector;
        const fechaUltimo = formatearFechaHora(s.ultimoCambio?.actualizadoEn);

        return (
          <div key={eq.clave}>
            {mostrarHeader ? <h3>{eq.sector}</h3> : null}
            <a className="eq" href={`#/equipo/${eq.clave}`}>
              <div className="eqh">
                <b>{eq.nombre}</b>
                <span>
                  {s.revisados} de {s.total}
                </span>
              </div>
              <BarraProgreso puntos={pts} registros={registros} />
              <small>
                {formatearSap(eq)}
                {s.novedades ? `, ${s.novedades} con novedad` : ''}
                {s.pendientes
                  ? `, ${s.pendientes} ${
                      s.pendientes > 1 ? 'pendientes' : 'pendiente'
                    }`
                  : ''}
              </small>
              {s.ultimoCambio ? (
                <small>
                  Último cambio: {fechaUltimo ? `${fechaUltimo} · ` : ''}
                  {s.ultimoCambio.nombre}
                </small>
              ) : null}
            </a>
          </div>
        );
      })}

      <a className="btn pri" href="#/resumen">
        Ver resumen
      </a>

      <a className="btn" href="#/historial">
        Ver historial de paradas
      </a>
    </>
  );
}
