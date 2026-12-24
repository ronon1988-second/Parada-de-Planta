import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { CLASE_ESTADO } from '../components/BarraProgreso';
import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { VisorFoto } from '../components/VisorFoto';
import { obtenerBranding } from '../config/branding';
import {
  agruparPuntosPorEquipo,
  filtrarPuntosParaVista,
  formatearFechaCorta,
} from '../data/maestra';
import { leerFotoRegistro } from '../data/repositorio';
import {
  GRUPOS_OPERATIVOS,
  obtenerGrupoConfig,
  resolverGrupoOperativo,
  type GrupoOperativoConfig,
  type GrupoOperativoId,
} from '../data/gruposOperativos';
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
  grupos = GRUPOS_OPERATIVOS,
  parada,
  registros,
  soloLectura = false,
  rutaVolver,
  grupoId,
}: {
  equipos: Equipo[];
  puntos: Punto[];
  grupos?: GrupoOperativoConfig[];
  parada: Parada | null;
  registros: Record<string, Registro>;
  soloLectura?: boolean;
  rutaVolver?: string;
  grupoId?: GrupoOperativoId;
}) {
  const [mensaje, setMensaje] = useState('');
  const [exportandoExcel, setExportandoExcel] = useState(false);
  const [mostrarTsv, setMostrarTsv] = useState(false);
  const [cargandoFotoId, setCargandoFotoId] = useState<string | null>(null);
  const [fotoAbierta, setFotoAbierta] = useState<{
    dataUrl: string;
    titulo: string;
  } | null>(null);
  const tsvRef = useRef<HTMLTextAreaElement | null>(null);

  const grupo = grupoId ? obtenerGrupoConfig(grupoId, grupos) : null;
  const equiposVisibles = grupo
    ? equipos.filter((eq) => resolverGrupoOperativo(eq, grupos) === grupo.id)
    : equipos;
  const puntosPorEquipo = agruparPuntosPorEquipo(equiposVisibles, puntos);

  let revisados = 0;
  let novedades = 0;
  let pendientes = 0;
  let total = 0;

  const listaNovedades: {
    id: string;
    clase: string;
    titulo: string;
    detalle: string;
    tieneFoto: boolean;
  }[] = [];
  const lineasTsv = [
    'ID\tEquipo\tComponente\tEstado\tAcción\tDescripción\tCód. repuesto\tRepuesto\tCant.\tPendiente\tDetalle pendiente\tHora\tOperario',
  ];

  for (const eq of equiposVisibles) {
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
        const textoRepuesto = [
          c.codigoRepuesto ? `[${c.codigoRepuesto}]` : '',
          c.repuesto || '',
        ]
          .filter(Boolean)
          .join(' ');
        listaNovedades.push({
          id: p.id,
          clase: CLASE_ESTADO[c.estado] || '',
          titulo: `${eq.nombre}, ${p.etiqueta}`,
          tieneFoto: Boolean(c.tieneFoto),
          detalle:
            c.estado +
            (c.accion && c.accion !== 'Ninguna'
              ? `, ${c.accion.toLowerCase()}`
              : '') +
            (c.observacion ? `. ${c.observacion}` : '') +
            (textoRepuesto
              ? `. Repuesto: ${textoRepuesto}${
                  c.cantidad !== null && c.cantidad !== undefined
                    ? ` x${c.cantidad}`
                    : ''
                }`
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
          c.observacion || '',
          c.codigoRepuesto || '',
          c.repuesto,
          c.cantidad ?? '',
          c.pendiente ? 'Sí' : 'No',
          c.detalle,
          formatearHora(c.actualizadoEn),
          c.nombre || '',
        ]
          .map(limpiarCelda)
          .join('\t')
      );
    }
  }

  const textoTsv = lineasTsv.join('\n');
  const esSoloLectura = soloLectura || parada?.estado === 'cerrada';

  async function descargarExcel() {
    setExportandoExcel(true);
    setMensaje('');
    try {
      await exportarResumenExcel({
        equipos: equiposVisibles,
        puntos,
        registros,
        paradaNombre: grupo
          ? `${parada?.nombre || 'L1'}_${grupo.id}`
          : parada?.nombre,
      });
      setMensaje('Excel guardado.');
    } catch {
      setMensaje(
        'No se pudo guardar el Excel. Usá Copiar para pegar en Excel.'
      );
    } finally {
      setExportandoExcel(false);
    }
  }

  async function copiarTsv() {
    try {
      await navigator.clipboard.writeText(textoTsv);
      setMensaje('Copiado. Pegalo en Excel.');
    } catch {
      if (tsvRef.current) {
        tsvRef.current.select();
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
      } else {
        setMostrarTsv(true);
        setMensaje(
          'Tocá Copiar de nuevo o mantené apretado el texto para copiar.'
        );
      }
    }
  }

  async function abrirFoto(item: { id: string; titulo: string }) {
    if (!parada?.id) return;
    setCargandoFotoId(item.id);
    setMensaje('');
    try {
      const foto = await leerFotoRegistro(parada.id, item.id);
      if (!foto?.dataUrl) {
        setMensaje('No se encontró la foto para este punto.');
        return;
      }
      setFotoAbierta({ dataUrl: foto.dataUrl, titulo: item.titulo });
    } catch {
      setMensaje('No se pudo cargar la foto. Revisá tu conexión.');
    } finally {
      setCargandoFotoId(null);
    }
  }

  const fechaCierre = formatearFechaCorta(parada?.cerradaEn);
  const destinoVolver =
    rutaVolver || (grupo ? `#/grupo/${grupo.id}` : '#/');
  const textoVolver = esSoloLectura
    ? 'Historial'
    : grupo
    ? grupo.nombre
    : 'Centro de Trabajo';

  const branding = obtenerBranding();
  const subtituloParada = parada
    ? `Parada ${parada.nombre}${
        fechaCierre ? ` · Cerrada el ${fechaCierre}` : ''
      }`
    : 'No hay parada seleccionada';

  return (
    <>
      <EncabezadoPantalla
        eyebrow={`${branding.nombreApp} · ${subtituloParada}`}
        titulo={grupo ? `Novedades · ${grupo.nombre}` : 'Resumen general'}
        rutaVolver={destinoVolver}
        textoVolver={textoVolver}
      />

      {esSoloLectura ? (
        <div className="ro-banner">
          Parada cerrada (solo lectura). No se pueden modificar registros.
        </div>
      ) : null}

      <div className="ct-hero">
        <div className="eqh">
          <b>Resumen de revisión</b>
          <span>
            {total ? Math.round((revisados / total) * 100) : 0}% ({revisados}/
            {total} pts)
          </span>
        </div>
        <div className="prog" aria-hidden="true">
          <i
            style={{
              width: `${total ? Math.round((revisados / total) * 100) : 0}%`,
            }}
          />
        </div>
        <div className="stats compact">
          <div>
            <b>{revisados}</b>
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
      </div>

      {listaNovedades.length ? (
        listaNovedades.map((item) => (
          <div key={item.id} className={`sl ${item.clase}`}>
            <b>{item.titulo}</b>
            <span>{item.detalle}</span>
            {item.tieneFoto && parada?.id ? (
              <button
                type="button"
                className="foto-ver-btn"
                disabled={cargandoFotoId === item.id}
                onClick={() => void abrirFoto(item)}
              >
                <Camera size={14} aria-hidden="true" />
                {cargandoFotoId === item.id ? 'Cargando...' : 'Ver foto'}
              </button>
            ) : null}
          </div>
        ))
      ) : (
        <p className="sub">Todavía no hay novedades cargadas.</p>
      )}

      <button
        type="button"
        className="btn pri"
        disabled={exportandoExcel}
        onClick={() => void descargarExcel()}
      >
        {exportandoExcel ? 'Generando Excel...' : 'Descargar resumen en Excel'}
      </button>

      <button type="button" className="btn" onClick={() => void copiarTsv()}>
        Copiar para pegar en Excel
      </button>

      <button
        type="button"
        className="btn"
        aria-expanded={mostrarTsv}
        onClick={() => setMostrarTsv((prev) => !prev)}
      >
        {mostrarTsv ? 'Ocultar texto para copiar' : 'Ver texto para copiar'}
      </button>

      {mostrarTsv ? <textarea ref={tsvRef} readOnly value={textoTsv} /> : null}

      {grupo ? (
        <a className="btn" href="#/resumen">
          Ver resumen general de toda la parada
        </a>
      ) : null}

      <p className="note" role="status">
        {mensaje}
      </p>

      {fotoAbierta ? (
        <VisorFoto
          dataUrl={fotoAbierta.dataUrl}
          titulo={fotoAbierta.titulo}
          onCerrar={() => setFotoAbierta(null)}
        />
      ) : null}
    </>
  );
}
