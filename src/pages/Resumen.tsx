import { useRef, useState } from 'react';
import { CLASE_ESTADO } from '../components/BarraProgreso';
import {
  agruparPuntosPorEquipo,
  filtrarPuntosParaVista,
  formatearFechaCorta,
} from '../data/maestra';
import type { Equipo, Parada, Punto, Registro } from '../types';
import { exportarResumenExcel } from '../utils/exportarExcel';

function limpiarCelda(texto: unknown): string {
  return String(texto == null ? '' : texto).replace(/[\t\r\n]+/g, ' ');
}

function formatearHora(actualizadoEn: Registro['actualizadoEn']): string {
  if (!actualizadoEn || typeof actualizadoEn.toDate !== 'function') return '';
  return actualizadoEn.toDate().toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Resumen({
  equipos,
  puntos,
  parada,
  registros,
  soloLectura = false,
  rutaVolver = '#/',
}: {
  equipos: Equipo[];
  puntos: Punto[];
  parada: Parada | null;
  registros: Record<string, Registro>;
  soloLectura?: boolean;
  rutaVolver?: string;
}) {
  const [mensaje, setMensaje] = useState('');
  const tsvRef = useRef<HTMLTextAreaElement | null>(null);

  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);

  let revisados = 0;
  let novedades = 0;
  let pendientes = 0;
  let total = 0;

  const listaNovedades: {
    id: string;
    clase: string;
    titulo: string;
    detalle: string;
  }[] = [];
  const lineasTsv = [
    'ID\tEquipo\tComponente\tEstado\tAcción\tRepuesto\tCant.\tPendiente\tDetalle pendiente\tHora\tOperario\tHoras',
  ];

  for (const eq of equipos) {
    const pts = filtrarPuntosParaVista(
      puntosPorEquipo[eq.clave] || [],
      registros
    );
    for (const p of pts) {
      total++;
      const c = registros[p.id];
      if (!c) continue;

      revisados++;
      if (c.estado !== 'OK') novedades++;
      if (c.pendiente) pendientes++;

      if (c.estado !== 'OK' || c.pendiente) {
        listaNovedades.push({
          id: p.id,
          clase: CLASE_ESTADO[c.estado] || '',
          titulo: `${eq.nombre}, ${p.etiqueta}`,
          detalle:
            c.estado +
            (c.accion && c.accion !== 'Ninguna'
              ? `, ${c.accion.toLowerCase()}`
              : '') +
            (c.repuesto
              ? `. Repuesto: ${c.repuesto}${
                  c.cantidad !== null && c.cantidad !== undefined
                    ? ` x${c.cantidad}`
                    : ''
                }`
              : '') +
            (c.horas !== null && c.horas !== undefined
              ? `. ${c.horas} h`
              : '') +
            (c.pendiente ? `. Pendiente: ${c.detalle || 'sin detalle'}` : ''),
        });
      }

      lineasTsv.push(
        [
          p.id,
          eq.nombre,
          p.etiqueta,
          c.estado,
          c.accion,
          c.repuesto,
          c.cantidad ?? '',
          c.pendiente ? 'Sí' : 'No',
          c.detalle,
          formatearHora(c.actualizadoEn),
          c.nombre || '',
          c.horas ?? '',
        ]
          .map(limpiarCelda)
          .join('\t')
      );
    }
  }

  const textoTsv = lineasTsv.join('\n');
  const esSoloLectura = soloLectura || parada?.estado === 'cerrada';

  function descargarExcel() {
    try {
      exportarResumenExcel({
        equipos,
        puntos,
        registros,
        paradaNombre: parada?.nombre,
      });
      setMensaje('Excel guardado.');
    } catch {
      setMensaje(
        'No se pudo guardar el Excel. Usá Copiar para pegar en Excel.'
      );
    }
  }

  async function copiarTsv() {
    if (tsvRef.current) tsvRef.current.select();
    try {
      await navigator.clipboard.writeText(textoTsv);
      setMensaje('Copiado. Pegalo en Excel.');
    } catch {
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      setMensaje(
        ok
          ? 'Copiado. Pegalo en Excel.'
          : 'No se pudo copiar: mantené apretado el texto y elegí copiar.'
      );
    }
  }

  const fechaCierre = formatearFechaCorta(parada?.cerradaEn);

  return (
    <>
      <a className="back" href={rutaVolver}>
        {esSoloLectura ? 'Historial' : 'Equipos'}
      </a>
      <h1>Resumen</h1>
      <p className="sub">
        {parada
          ? `Parada ${parada.nombre}${
              fechaCierre ? ` · Cerrada el ${fechaCierre}` : ''
            }`
          : 'No hay parada seleccionada'}
      </p>

      {esSoloLectura ? (
        <div className="ro-banner">
          Parada cerrada (solo lectura). No se pueden modificar registros.
        </div>
      ) : null}

      <div className="stats">
        <div>
          <b>
            {revisados} de {total}
          </b>
          <span>revisados</span>
        </div>
        <div>
          <b>{novedades}</b>
          <span>con novedad</span>
        </div>
        <div>
          <b>{pendientes}</b>
          <span>pendientes</span>
        </div>
      </div>

      {listaNovedades.length ? (
        listaNovedades.map((item) => (
          <div key={item.id} className={`sl ${item.clase}`}>
            <b>{item.titulo}</b>
            <span>{item.detalle}</span>
          </div>
        ))
      ) : (
        <p className="sub">Todavía no hay novedades cargadas.</p>
      )}

      <textarea ref={tsvRef} readOnly value={textoTsv} />

      <button type="button" className="btn pri" onClick={descargarExcel}>
        Descargar resumen en Excel
      </button>

      <button type="button" className="btn" onClick={() => void copiarTsv()}>
        Copiar para pegar en Excel
      </button>

      <p className="note" role="status">
        {mensaje}
      </p>
    </>
  );
}
