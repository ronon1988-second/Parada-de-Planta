import { useState } from 'react';
import { Camera } from 'lucide-react';
import { BarraProgreso, CLASE_ESTADO } from '../components/BarraProgreso';
import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { HojaDetalle, type CambioFoto } from '../components/HojaDetalle';
import { obtenerBranding } from '../config/branding';
import {
  agruparPuntosPorEquipo,
  buscarEquipo,
  calcularEstadisticasEquipo,
  filtrarPuntosParaVista,
  formatearFechaHora,
  formatearSap,
} from '../data/maestra';
import {
  GRUPOS_OPERATIVOS,
  obtenerGrupoConfig,
  resolverGrupoOperativo,
  type GrupoOperativoConfig,
} from '../data/gruposOperativos';
import {
  borrarFotoRegistro,
  borrarRegistro,
  guardarFotoRegistro,
  guardarRegistro,
  guardarRegistrosEnLote,
} from '../data/repositorio';
import type {
  Equipo as EquipoTipo,
  Parada,
  PendienteHeredadoInfo,
  Punto,
  Registro,
  RegistroInput,
} from '../types';

export function Equipo({
  clave,
  equipos,
  puntos,
  grupos = GRUPOS_OPERATIVOS,
  parada,
  registros,
  pendientesHeredados = {},
  soloLectura = false,
  rutaVolver,
}: {
  clave: string;
  equipos: EquipoTipo[];
  puntos: Punto[];
  grupos?: GrupoOperativoConfig[];
  parada: Parada | null;
  registros: Record<string, Registro>;
  pendientesHeredados?: Record<string, PendienteHeredadoInfo>;
  soloLectura?: boolean;
  rutaVolver?: string;
}) {
  const [puntoIdAbierto, setPuntoIdAbierto] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState('');
  const equipo = buscarEquipo(equipos, clave);

  if (!parada) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Equipos"
          rutaVolver={rutaVolver || '#/'}
          textoVolver="Equipos"
        />
        <div className="ro-banner">
          Esta parada está cerrada o no hay ninguna parada abierta (solo
          lectura).
        </div>
        <a className="btn" href="#/historial">
          Ir al historial
        </a>
      </>
    );
  }

  if (!equipo) {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Equipo no encontrado"
          subtitulo={`No existe un equipo con código "${clave}".`}
          rutaVolver={rutaVolver || '#/'}
          textoVolver="Equipos"
        />
      </>
    );
  }

  const esSoloLectura = soloLectura || parada.estado === 'cerrada';
  const grupo = obtenerGrupoConfig(
    resolverGrupoOperativo(equipo, grupos),
    grupos
  );
  const destinoVolver =
    rutaVolver || (grupo ? `#/grupo/${grupo.id}` : '#/');
  const puntosPorEquipo = agruparPuntosPorEquipo(equipos, puntos);
  const pts = filtrarPuntosParaVista(
    puntosPorEquipo[equipo.clave] || [],
    registros
  );
  const s = calcularEstadisticasEquipo(pts, registros);
  const faltantes = s.total - s.revisados;

  const puntoAbierto = puntoIdAbierto
    ? pts.find((p) => p.id === puntoIdAbierto) || null
    : null;

  async function toggleOk(punto: Punto) {
    if (esSoloLectura || !equipo) return;
    setErrorAccion('');
    const actual = registros[punto.id];
    try {
      if (actual && actual.estado === 'OK') {
        await borrarRegistro(punto.id);
      } else {
        await guardarRegistro(punto.id, {
          equipo: equipo.clave,
          estado: 'OK',
          accion: 'Ninguna',
          observacion: '',
          codigoRepuesto: '',
          repuesto: '',
          cantidad: null,
          horas: null,
          pendiente: false,
          detalle: '',
          tieneFoto: false,
        });
        if (actual?.tieneFoto) {
          await borrarFotoRegistro(punto.id);
        }
      }
    } catch {
      setErrorAccion(
        'No se pudo guardar el cambio. La parada puede estar cerrada.'
      );
    }
  }

  async function marcarFaltantesOk() {
    if (esSoloLectura || !equipo) return;
    setErrorAccion('');
    const entradas: [string, RegistroInput][] = pts
      .filter((p) => !registros[p.id])
      .map((p) => [
        p.id,
        {
          equipo: equipo.clave,
          estado: 'OK',
          accion: 'Ninguna',
          observacion: '',
          codigoRepuesto: '',
          repuesto: '',
          cantidad: null,
          horas: null,
          pendiente: false,
          detalle: '',
        },
      ]);
    if (entradas.length) {
      try {
        await guardarRegistrosEnLote(entradas);
      } catch {
        setErrorAccion(
          'No se pudieron marcar los puntos. La parada puede estar cerrada.'
        );
      }
    }
  }

  const porcentajeEquipo = s.total
    ? Math.round((s.revisados / s.total) * 100)
    : 0;

  return (
    <>
      <EncabezadoPantalla
        eyebrow={`${obtenerBranding().nombreApp} · ${
          grupo ? grupo.nombre : `Parada ${parada.nombre}`
        }`}
        titulo={equipo.nombre}
        subtitulo={`Sector físico: ${equipo.sector} · ${formatearSap(equipo)} · ${
          s.total
        } puntos`}
        rutaVolver={destinoVolver}
        textoVolver={
          esSoloLectura
            ? 'Volver al resumen'
            : grupo
            ? grupo.nombre
            : 'Centro de Trabajo'
        }
      />

      {esSoloLectura ? (
        <div className="ro-banner">
          Parada cerrada (solo lectura). Los operarios no pueden escribir ni
          borrar registros.
        </div>
      ) : null}

      {errorAccion ? (
        <p className="err" role="alert">
          {errorAccion}
        </p>
      ) : null}

      <div className="ct-hero">
        <div className="eqh">
          <b>Avance del equipo</b>
          <span className="gt-hero-pct">
            {porcentajeEquipo}% ({s.revisados}/{s.total} pts)
          </span>
        </div>
        <BarraProgreso puntos={pts} registros={registros} />
      </div>

      <div className="rows">
        {pts.map((p) => {
          const c = registros[p.id];
          const cl = c ? CLASE_ESTADO[c.estado] || '' : '';
          const heredado = pendientesHeredados[p.id] || null;
          const fechaHeredado = formatearFechaHora(heredado?.actualizadoEn);
          const etiquetaEstado = c
            ? c.estado === 'OK'
              ? 'OK'
              : c.estado +
                (c.accion && c.accion !== 'Ninguna'
                  ? ', ' + c.accion.toLowerCase()
                  : '')
            : 'Sin revisar';

          return (
            <div key={p.id} className={`row ${cl}`}>
              <button
                type="button"
                disabled={esSoloLectura}
                className={`okb ${cl === 'ok' ? 'on' : ''}`}
                onClick={() => void toggleOk(p)}
                aria-label={`Marcar OK: ${p.etiqueta}`}
              >
                ✓
              </button>

              <button
                type="button"
                className="nm"
                onClick={() => setPuntoIdAbierto(p.id)}
              >
                <b>{p.etiqueta}</b>
                {c && c.observacion ? <small>{c.observacion}</small> : null}
                {c && (c.codigoRepuesto || c.repuesto) ? (
                  <small>
                    {[
                      c.codigoRepuesto ? `Cód. ${c.codigoRepuesto}` : '',
                      c.repuesto || '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    {c.cantidad !== null && c.cantidad !== undefined
                      ? ` x${c.cantidad}`
                      : ''}
                  </small>
                ) : null}
                {c && c.tieneFoto ? (
                  <span className="foto-tag">
                    <Camera size={12} aria-hidden="true" /> Foto
                  </span>
                ) : null}
                {heredado ? (
                  <small className="ph">
                    Anterior
                    {heredado.paradaNombre ? ` (${heredado.paradaNombre})` : ''}
                    : {heredado.detalle}
                    {heredado.nombre ? ` · ${heredado.nombre}` : ''}
                    {fechaHeredado ? ` (${fechaHeredado})` : ''}
                  </small>
                ) : null}
              </button>

              <span className={`chip ${cl}`}>
                {etiquetaEstado}
                {c && c.pendiente ? ', pendiente' : ''}
              </span>
            </div>
          );
        })}
      </div>

      {!esSoloLectura ? (
        <div style={{ marginTop: '14px' }}>
          {faltantes > 0 ? (
            <button
              type="button"
              className="btn pri"
              style={{ margin: 0 }}
              onClick={() => void marcarFaltantesOk()}
            >
              Marcar lo que falta como OK ({faltantes})
            </button>
          ) : (
            <>
              <p className="bar-ok">
                Equipo completo ({s.revisados} de {s.total})
              </p>
              <div className="acts" style={{ marginTop: 0 }}>
                <a className="btn" style={{ margin: 0 }} href={destinoVolver}>
                  Volver a {grupo ? grupo.nombre : 'equipos'}
                </a>
                <a
                  className="btn pri"
                  style={{ margin: 0 }}
                  href={grupo ? `#/resumen/${grupo.id}` : '#/resumen'}
                >
                  Ir al resumen
                </a>
              </div>
            </>
          )}
        </div>
      ) : null}

      {puntoAbierto ? (
        <HojaDetalle
          paradaId={parada.id}
          equipo={equipo}
          punto={puntoAbierto}
          registroActual={registros[puntoAbierto.id] || null}
          pendienteHeredado={pendientesHeredados[puntoAbierto.id] || null}
          soloLectura={esSoloLectura}
          onCerrar={() => setPuntoIdAbierto(null)}
          onGuardar={async (id, datos, cambioFoto?: CambioFoto) => {
            if (cambioFoto?.tipo === 'guardar') {
              await guardarFotoRegistro(id, cambioFoto.foto);
            }
            await guardarRegistro(id, datos);
            if (cambioFoto?.tipo === 'borrar') {
              await borrarFotoRegistro(id);
            }
            setPuntoIdAbierto(null);
          }}
          onBorrar={async (id) => {
            const teniaFoto = Boolean(registros[id]?.tieneFoto);
            await borrarRegistro(id);
            if (teniaFoto) {
              await borrarFotoRegistro(id);
            }
            setPuntoIdAbierto(null);
          }}
        />
      ) : null}
    </>
  );
}
