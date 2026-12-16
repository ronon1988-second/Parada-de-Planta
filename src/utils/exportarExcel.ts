import * as XLSX from 'xlsx';
import type { Equipo, Punto, Registro } from '../types';
import {
  LINEA,
  agruparPuntosPorEquipo,
  calcularEstadisticasEquipo,
  filtrarPuntosParaVista,
} from '../data/maestra';

function fechaDesdeRegistro(
  actualizadoEn: Registro['actualizadoEn']
): string {
  if (!actualizadoEn) return '';
  if (typeof actualizadoEn.toDate === 'function') {
    return actualizadoEn.toDate().toLocaleString('es-AR');
  }
  return '';
}

export function exportarResumenExcel({
  equipos,
  puntos,
  registros,
  paradaNombre,
}: {
  equipos: Equipo[];
  puntos: Punto[];
  registros: Record<string, Registro>;
  paradaNombre?: string;
}) {
  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);

  const resumen: (string | number)[][] = [
    ['Equipo', 'Puntos', 'Revisados', 'Con novedad', 'Pendientes', 'Cobertura'],
  ];
  const detalle: (string | number)[][] = [
    [
      'ID',
      'Línea',
      'Sector',
      'Cód. SAP',
      'Equipo',
      'Componente',
      'Estado',
      'Acción',
      'Repuesto',
      'Cant.',
      'Pendiente',
      'Detalle pendiente',
      'Hora',
      'Operario',
      'Horas',
    ],
  ];
  const pendientes: (string | number)[][] = [
    ['ID', 'Equipo', 'Componente', 'Detalle pendiente', 'Repuesto'],
  ];

  for (const eq of equipos) {
    const pts = filtrarPuntosParaVista(
      puntosPorEquipo[eq.clave] || [],
      registros
    );
    const s = calcularEstadisticasEquipo(pts, registros);

    resumen.push([
      eq.nombre,
      s.total,
      s.revisados,
      s.novedades,
      s.pendientes,
      s.total ? s.revisados / s.total : 0,
    ]);

    for (const p of pts) {
      const c = registros[p.id];
      detalle.push([
        p.id,
        LINEA,
        eq.sector,
        eq.sapCodigo || '',
        eq.nombre,
        p.etiqueta,
        c ? c.estado : 'Sin revisar',
        c ? c.accion : '',
        c ? c.repuesto : '',
        c && c.cantidad !== null && c.cantidad !== undefined ? c.cantidad : '',
        c ? (c.pendiente ? 'Sí' : 'No') : '',
        c ? c.detalle : '',
        c ? fechaDesdeRegistro(c.actualizadoEn) : '',
        c ? c.nombre || '' : '',
        c && c.horas !== null && c.horas !== undefined ? c.horas : '',
      ]);

      if (c && c.pendiente) {
        pendientes.push([
          p.id,
          eq.nombre,
          p.etiqueta,
          c.detalle || '',
          c.repuesto || '',
        ]);
      }
    }
  }

  const wb = XLSX.utils.book_new();
  const hojas: [string, (string | number)[][], number[]][] = [
    ['Resumen', resumen, [30, 9, 11, 13, 12, 11]],
    [
      'Detalle',
      detalle,
      [13, 6, 11, 10, 28, 32, 14, 12, 26, 7, 10, 34, 20, 20, 8],
    ],
    ['Pendientes', pendientes, [13, 28, 32, 36, 24]],
  ];

  for (const [nombre, filas, anchos] of hojas) {
    const ws = XLSX.utils.aoa_to_sheet(filas);
    ws['!cols'] = anchos.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, nombre);
  }

  for (let r = 2; r <= resumen.length; r++) {
    const celda = wb.Sheets.Resumen['F' + r];
    if (celda) celda.z = '0%';
  }

  const fecha = new Date().toISOString().slice(0, 10);
  const sufijo = paradaNombre
    ? `_${paradaNombre.replace(/[^a-zA-Z0-9_-]+/g, '_')}`
    : '';
  XLSX.writeFile(wb, `Parada_L1${sufijo}_${fecha}.xlsx`);
}
