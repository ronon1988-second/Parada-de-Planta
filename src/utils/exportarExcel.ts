import { obtenerBranding } from '../config/branding';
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

export async function exportarResumenExcel({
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
  const XLSX = await import('xlsx');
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
      'Descripción',
      'Cód. repuesto',
      'Repuesto',
      'Cant.',
      'Pendiente',
      'Detalle pendiente',
      'Hora',
      'Operario',
    ],
  ];
  const pendientes: (string | number)[][] = [
    [
      'ID',
      'Equipo',
      'Componente',
      'Descripción',
      'Detalle pendiente',
      'Cód. repuesto',
      'Repuesto',
      'Cant.',
    ],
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
        c ? c.observacion || '' : '',
        c ? c.codigoRepuesto || '' : '',
        c ? c.repuesto : '',
        c && c.cantidad !== null && c.cantidad !== undefined ? c.cantidad : '',
        c ? (c.pendiente ? 'Sí' : 'No') : '',
        c ? c.detalle : '',
        c ? fechaDesdeRegistro(c.actualizadoEn) : '',
        c ? c.nombre || '' : '',
      ]);

      if (c && c.pendiente) {
        pendientes.push([
          p.id,
          eq.nombre,
          p.etiqueta,
          c.observacion || '',
          c.detalle || '',
          c.codigoRepuesto || '',
          c.repuesto || '',
          c.cantidad !== null && c.cantidad !== undefined ? c.cantidad : '',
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
      [13, 6, 11, 10, 28, 32, 14, 12, 34, 16, 26, 7, 10, 34, 20, 20],
    ],
    ['Pendientes', pendientes, [13, 28, 32, 34, 34, 16, 24, 7]],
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

  const branding = obtenerBranding();
  const prefijoArchivo = branding.nombreApp.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const fecha = new Date().toISOString().slice(0, 10);
  const sufijo = paradaNombre
    ? `_${paradaNombre.replace(/[^a-zA-Z0-9_-]+/g, '_')}`
    : '';
  wb.Props = {
    Title: `${branding.nombreApp}${paradaNombre ? ` - ${paradaNombre}` : ''}`,
    Subject: branding.descripcionApp,
    Author: `${branding.empresa} - ${branding.nombreApp}`,
  };
  XLSX.writeFile(wb, `${prefijoArchivo}_L1${sufijo}_${fecha}.xlsx`);
}
