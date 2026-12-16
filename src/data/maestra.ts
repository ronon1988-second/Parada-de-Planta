import type { Timestamp } from 'firebase/firestore';
import type { Equipo, ParadaResumen, Punto, Registro } from '../types';

export const LINEA = 'L1';

export function buscarEquipo(equipos: Equipo[], clave?: string): Equipo | null {
  if (!clave) return null;
  const normalizada = clave.toUpperCase();
  return equipos.find((eq) => eq.clave === normalizada) || null;
}

/**
 * Incluye puntos activos (activo !== false) y también puntos desactivados
 * que ya tengan un registro cargado en la parada para no perder datos.
 */
export function filtrarPuntosParaVista(
  puntos: Punto[],
  registros: Record<string, Registro> = {}
): Punto[] {
  return puntos.filter(
    (p) => p.activo !== false || Boolean(registros[p.id])
  );
}

export function agruparPuntosPorEquipo(
  equipos: Equipo[],
  puntos: Punto[]
): Record<string, Punto[]> {
  const mapa: Record<string, Punto[]> = {};
  for (const eq of equipos) {
    mapa[eq.clave] = [];
  }
  for (const p of puntos) {
    if (!mapa[p.equipo]) mapa[p.equipo] = [];
    mapa[p.equipo].push(p);
  }
  for (const clave of Object.keys(mapa)) {
    mapa[clave].sort((a, b) => a.orden - b.orden);
  }
  return mapa;
}

export function formatearSap(equipo: Equipo): string {
  if (!equipo.sapCodigo) return 'sin código SAP';
  return (
    'SAP ' +
    equipo.sapCodigo +
    (equipo.sapCruce === 'A confirmar' ? ' (a confirmar)' : '')
  );
}

export function timestampAMs(
  ts: Timestamp | { seconds: number } | null | undefined
): number {
  if (!ts) return 0;
  if ('toMillis' in ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  if ('seconds' in ts && typeof ts.seconds === 'number') {
    return ts.seconds * 1000;
  }
  return 0;
}

export function formatearFechaHora(
  ts: Timestamp | { seconds: number } | null | undefined
): string {
  const ms = timestampAMs(ts);
  if (!ms) return '';
  return new Date(ms).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatearFechaCorta(
  ts: Timestamp | { seconds: number } | null | undefined
): string {
  const ms = timestampAMs(ts);
  if (!ms) return '';
  return new Date(ms).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export interface EstadisticasEquipo {
  total: number;
  revisados: number;
  novedades: number;
  pendientes: number;
  ultimoCambio: {
    nombre: string;
    actualizadoEn: Timestamp | null;
  } | null;
}

export function calcularEstadisticasEquipo(
  puntosEquipo: Punto[],
  registros: Record<string, Registro>
): EstadisticasEquipo {
  const visibles = filtrarPuntosParaVista(puntosEquipo, registros);
  let revisados = 0;
  let novedades = 0;
  let pendientes = 0;
  let ultimoCambio: EstadisticasEquipo['ultimoCambio'] = null;
  let ultimoMs = 0;

  for (const p of visibles) {
    const reg = registros[p.id];
    if (reg) {
      revisados++;
      if (reg.estado !== 'OK') novedades++;
      if (reg.pendiente) pendientes++;

      const ms = timestampAMs(reg.actualizadoEn);
      if (ms >= ultimoMs) {
        ultimoMs = ms;
        ultimoCambio = {
          nombre: reg.nombre || '',
          actualizadoEn: reg.actualizadoEn || null,
        };
      }
    }
  }

  return {
    total: visibles.length,
    revisados,
    novedades,
    pendientes,
    ultimoCambio,
  };
}

export function calcularResumenParada(
  puntos: Punto[],
  registros: Record<string, Registro>
): ParadaResumen {
  const visibles = filtrarPuntosParaVista(puntos, registros);
  const total = visibles.length;
  let revisados = 0;
  let novedades = 0;
  let pendientes = 0;

  for (const p of visibles) {
    const reg = registros[p.id];
    if (reg) {
      revisados++;
      if (reg.estado !== 'OK') novedades++;
      if (reg.pendiente) pendientes++;
    }
  }

  return {
    total,
    revisados,
    novedades,
    pendientes,
    cobertura: total ? revisados / total : 0,
  };
}
