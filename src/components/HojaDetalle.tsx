import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Image as ImageIcon, Trash2 } from 'lucide-react';
import { formatearFechaHora } from '../data/maestra';
import { leerFotoRegistro } from '../data/repositorio';
import type {
  AccionPunto,
  Equipo,
  EstadoPunto,
  FotoRegistro,
  PendienteHeredadoInfo,
  Punto,
  Registro,
  RegistroInput,
} from '../types';
import {
  comprimirFoto,
  formatearTamanoKb,
  type FotoComprimida,
} from '../utils/comprimirFoto';
import { CLASE_ESTADO } from './BarraProgreso';
import { VisorFoto } from './VisorFoto';

export type CambioFoto =
  | { tipo: 'mantener' }
  | { tipo: 'guardar'; foto: FotoComprimida }
  | { tipo: 'borrar' };

const ESTADOS: EstadoPunto[] = ['OK', 'Desgaste', 'Falla', 'No accesible'];
const ACCIONES: AccionPunto[] = ['Ninguna', 'Ajustado', 'Reparado', 'Cambiado'];

export function HojaDetalle({
  paradaId,
  equipo,
  punto,
  registroActual,
  pendienteHeredado,
  soloLectura = false,
  onCerrar,
  onGuardar,
  onBorrar,
}: {
  paradaId?: string;
  equipo: Equipo;
  punto: Punto;
  registroActual: Registro | null;
  pendienteHeredado: PendienteHeredadoInfo | null;
  soloLectura?: boolean;
  onCerrar: () => void;
  onGuardar: (
    id: string,
    datos: RegistroInput,
    cambioFoto?: CambioFoto
  ) => Promise<void>;
  onBorrar: (id: string) => Promise<void>;
}) {
  const [borrador, setBorrador] = useState<{
    estado: EstadoPunto | '';
    accion: AccionPunto | '';
    observacion: string;
    codigoRepuesto: string;
    repuesto: string;
    cantidad: string;
    pendiente: boolean;
    detalle: string;
  }>(() =>
    registroActual
      ? {
          estado: registroActual.estado || '',
          accion: registroActual.accion || '',
          observacion: registroActual.observacion || '',
          codigoRepuesto: registroActual.codigoRepuesto || '',
          repuesto: registroActual.repuesto || '',
          cantidad:
            registroActual.cantidad !== null &&
            registroActual.cantidad !== undefined
              ? String(registroActual.cantidad)
              : '',
          pendiente: Boolean(registroActual.pendiente),
          detalle: registroActual.detalle || '',
        }
      : {
          estado: '',
          accion: '',
          observacion: '',
          codigoRepuesto: '',
          repuesto: '',
          cantidad: '',
          pendiente: false,
          detalle: '',
        }
  );
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [fotoExistente, setFotoExistente] = useState<FotoRegistro | null>(null);
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState('');
  const [fotoNueva, setFotoNueva] = useState<FotoComprimida | null>(null);
  const [quitarFotoExistente, setQuitarFotoExistente] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [visorAbierto, setVisorAbierto] = useState(false);
  const camaraRef = useRef<HTMLInputElement | null>(null);
  const galeriaRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !visorAbierto) onCerrar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCerrar, visorAbierto]);

  useEffect(() => {
    if (!paradaId || !registroActual?.tieneFoto) {
      setFotoExistente(null);
      setCargandoFoto(false);
      return;
    }

    let cancelado = false;
    setCargandoFoto(true);
    setErrorFoto('');
    leerFotoRegistro(paradaId, punto.id)
      .then((foto) => {
        if (!cancelado) setFotoExistente(foto);
      })
      .catch(() => {
        if (!cancelado) {
          setErrorFoto('No se pudo cargar la foto guardada.');
        }
      })
      .finally(() => {
        if (!cancelado) setCargandoFoto(false);
      });

    return () => {
      cancelado = true;
    };
  }, [paradaId, punto.id, registroActual?.tieneFoto]);

  const mostrarNovedad = Boolean(borrador.estado && borrador.estado !== 'OK');
  const fotoActiva = fotoNueva
    ? {
        dataUrl: fotoNueva.dataUrl,
        bytes: fotoNueva.bytes,
        etiqueta: `Nueva · ${formatearTamanoKb(fotoNueva.bytes)}`,
      }
    : !quitarFotoExistente && fotoExistente
    ? {
        dataUrl: fotoExistente.dataUrl,
        bytes: fotoExistente.bytes,
        etiqueta: formatearTamanoKb(fotoExistente.bytes) || 'Foto guardada',
      }
    : null;

  function elegirEstado(estado: EstadoPunto) {
    if (soloLectura) return;
    setError('');
    setBorrador((prev) => ({
      ...prev,
      estado,
      accion: estado === 'OK' ? 'Ninguna' : prev.accion,
    }));
  }

  function elegirAccion(accion: AccionPunto) {
    if (soloLectura) return;
    setBorrador((prev) => ({ ...prev, accion }));
  }

  async function manejarArchivoFoto(ev: ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file || soloLectura) return;

    setProcesandoFoto(true);
    setErrorFoto('');
    try {
      const comprimida = await comprimirFoto(file);
      setFotoNueva(comprimida);
      setQuitarFotoExistente(false);
    } catch (err) {
      setErrorFoto(
        err instanceof Error
          ? err.message
          : 'No se pudo procesar la foto seleccionada.'
      );
    } finally {
      setProcesandoFoto(false);
    }
  }

  function quitarFoto() {
    if (soloLectura) return;
    setErrorFoto('');
    setFotoNueva(null);
    if (registroActual?.tieneFoto || fotoExistente) {
      setQuitarFotoExistente(true);
    }
  }

  async function guardar() {
    if (soloLectura) return;
    if (!borrador.estado) {
      setError('Elegí un estado.');
      return;
    }

    const accionFinal: AccionPunto =
      borrador.estado === 'OK' || !borrador.accion
        ? 'Ninguna'
        : borrador.accion;
    const conNovedad = borrador.estado !== 'OK';
    const teniaFoto = Boolean(registroActual?.tieneFoto);

    let cambioFoto: CambioFoto = { tipo: 'mantener' };
    let tieneFotoFinal = false;

    if (!conNovedad) {
      cambioFoto = teniaFoto ? { tipo: 'borrar' } : { tipo: 'mantener' };
      tieneFotoFinal = false;
    } else if (fotoNueva) {
      cambioFoto = { tipo: 'guardar', foto: fotoNueva };
      tieneFotoFinal = true;
    } else if (quitarFotoExistente) {
      cambioFoto = teniaFoto ? { tipo: 'borrar' } : { tipo: 'mantener' };
      tieneFotoFinal = false;
    } else {
      cambioFoto = { tipo: 'mantener' };
      tieneFotoFinal = teniaFoto;
    }

    setGuardando(true);
    setError('');
    try {
      await onGuardar(
        punto.id,
        {
          equipo: equipo.clave,
          estado: borrador.estado,
          accion: accionFinal,
          observacion: conNovedad ? borrador.observacion : '',
          codigoRepuesto: conNovedad ? borrador.codigoRepuesto : '',
          repuesto: conNovedad ? borrador.repuesto : '',
          cantidad: conNovedad ? borrador.cantidad : '',
          horas: null,
          pendiente: borrador.pendiente,
          detalle: borrador.pendiente ? borrador.detalle : '',
          tieneFoto: tieneFotoFinal,
        },
        cambioFoto
      );
    } catch {
      setError(
        'No se pudo guardar. Verificá si la parada sigue abierta o tu conexión.'
      );
      setGuardando(false);
    }
  }

  const fechaUltimaMod = formatearFechaHora(registroActual?.actualizadoEn);
  const fechaPendienteHeredado = formatearFechaHora(
    pendienteHeredado?.actualizadoEn
  );

  return (
    <div
      className="ov"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onCerrar();
      }}
    >
      <div className="panel" role="dialog" aria-modal="true">
        <h2>{punto.etiqueta}</h2>
        <p className="sub">
          {equipo.nombre}, {punto.id}
        </p>

        {soloLectura ? (
          <div className="ro-banner">
            Parada cerrada (solo lectura). No se pueden guardar ni borrar
            cambios.
          </div>
        ) : null}

        {registroActual ? (
          <p
            className="note"
            style={{ marginTop: '-6px', marginBottom: '10px' }}
          >
            Última modificación: {registroActual.nombre || 'Sin nombre'}
            {fechaUltimaMod ? ` · ${fechaUltimaMod}` : ''}
          </p>
        ) : null}

        {pendienteHeredado ? (
          <p className="sub ph">
            Pendiente anterior
            {pendienteHeredado.paradaNombre
              ? ` (${pendienteHeredado.paradaNombre})`
              : ''}
            : {pendienteHeredado.detalle}
            {pendienteHeredado.nombre ? ` · ${pendienteHeredado.nombre}` : ''}
            {fechaPendienteHeredado ? ` (${fechaPendienteHeredado})` : ''}
          </p>
        ) : null}

        <h3>Estado</h3>
        <div className="seg">
          {ESTADOS.map((estado) => (
            <button
              key={estado}
              type="button"
              disabled={soloLectura}
              onClick={() => elegirEstado(estado)}
              className={
                (borrador.estado === estado ? 'on ' : '') +
                (CLASE_ESTADO[estado] || '')
              }
            >
              {estado}
            </button>
          ))}
        </div>

        {mostrarNovedad ? (
          <>
            <h3>Qué se hizo</h3>
            <div className="seg">
              {ACCIONES.map((accion) => (
                <button
                  key={accion}
                  type="button"
                  disabled={soloLectura}
                  onClick={() => elegirAccion(accion)}
                  className={(borrador.accion === accion ? 'on ' : '') + 'ac'}
                >
                  {accion}
                </button>
              ))}
            </div>

            <h3>Descripción del trabajo o hallazgo</h3>
            <textarea
              className="obs"
              disabled={soloLectura}
              maxLength={500}
              placeholder="Qué se encontró o qué se hizo (opcional)"
              value={borrador.observacion}
              onChange={(ev) =>
                setBorrador((prev) => ({
                  ...prev,
                  observacion: ev.target.value,
                }))
              }
            />

            <h3>Repuesto (opcional)</h3>
            <div className="two">
              <input
                type="text"
                disabled={soloLectura}
                maxLength={60}
                placeholder="Código de repuesto"
                value={borrador.codigoRepuesto}
                onChange={(ev) =>
                  setBorrador((prev) => ({
                    ...prev,
                    codigoRepuesto: ev.target.value,
                  }))
                }
              />
              <input
                type="text"
                disabled={soloLectura}
                inputMode="numeric"
                placeholder="Cant."
                value={borrador.cantidad}
                onChange={(ev) =>
                  setBorrador((prev) => ({
                    ...prev,
                    cantidad: ev.target.value,
                  }))
                }
              />
            </div>
            <input
              type="text"
              disabled={soloLectura}
              maxLength={200}
              placeholder="Descripción del repuesto (opcional)"
              value={borrador.repuesto}
              onChange={(ev) =>
                setBorrador((prev) => ({
                  ...prev,
                  repuesto: ev.target.value,
                }))
              }
            />

            {!soloLectura || registroActual?.tieneFoto || fotoActiva ? (
              <div className="foto-box">
                <h3>Foto (opcional)</h3>

                {!soloLectura ? (
                  <>
                    <input
                      ref={camaraRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      hidden
                      onChange={(ev) => void manejarArchivoFoto(ev)}
                    />
                    <input
                      ref={galeriaRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(ev) => void manejarArchivoFoto(ev)}
                    />
                    <div className="foto-acts">
                      <button
                        type="button"
                        className="btn"
                        disabled={procesandoFoto || guardando}
                        onClick={() => camaraRef.current?.click()}
                      >
                        <Camera size={18} aria-hidden="true" />
                        Sacar foto
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={procesandoFoto || guardando}
                        onClick={() => galeriaRef.current?.click()}
                      >
                        <ImageIcon size={18} aria-hidden="true" />
                        Galería
                      </button>
                    </div>
                  </>
                ) : null}

                {procesandoFoto ? (
                  <p className="note" style={{ marginTop: '8px' }}>
                    Optimizando foto...
                  </p>
                ) : null}

                {cargandoFoto && !fotoNueva ? (
                  <p className="note" style={{ marginTop: '8px' }}>
                    Cargando foto...
                  </p>
                ) : null}

                {errorFoto ? (
                  <p
                    className="err"
                    role="alert"
                    style={{ marginTop: '6px', minHeight: 0 }}
                  >
                    {errorFoto}
                  </p>
                ) : null}

                {fotoActiva ? (
                  <div
                    className="foto-preview-card"
                    style={{ marginTop: '8px' }}
                  >
                    <button
                      type="button"
                      className="foto-thumb-btn"
                      onClick={() => setVisorAbierto(true)}
                      aria-label="Ampliar foto"
                    >
                      <img
                        className="foto-thumb"
                        src={fotoActiva.dataUrl}
                        alt={`Foto de ${punto.etiqueta}`}
                      />
                    </button>
                    <div className="foto-meta-row">
                      <small>{fotoActiva.etiqueta}</small>
                      {!soloLectura ? (
                        <button
                          type="button"
                          className="foto-remove-btn"
                          disabled={procesandoFoto || guardando}
                          onClick={quitarFoto}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Quitar
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        <button
          type="button"
          disabled={soloLectura}
          className={'tg ' + (borrador.pendiente ? 'on' : '')}
          onClick={() =>
            setBorrador((prev) => ({ ...prev, pendiente: !prev.pendiente }))
          }
        >
          {borrador.pendiente
            ? 'Queda pendiente para la próxima parada'
            : 'Marcar como pendiente para la próxima parada'}
        </button>

        {borrador.pendiente ? (
          <input
            type="text"
            disabled={soloLectura}
            placeholder="Qué falta hacer"
            value={borrador.detalle}
            onChange={(ev) =>
              setBorrador((prev) => ({ ...prev, detalle: ev.target.value }))
            }
          />
        ) : null}

        <p className="err" role="alert">
          {error}
        </p>

        {soloLectura ? (
          <button type="button" className="btn pri" onClick={onCerrar}>
            Cerrar
          </button>
        ) : (
          <>
            <div className="acts">
              <button type="button" className="btn" onClick={onCerrar}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn pri"
                disabled={guardando || procesandoFoto}
                onClick={() => void guardar()}
              >
                {guardando ? 'Guardando...' : 'Guardar'}
              </button>
            </div>

            {registroActual ? (
              <button
                type="button"
                className="btn"
                onClick={() => void onBorrar(punto.id)}
              >
                Borrar esta carga
              </button>
            ) : null}
          </>
        )}
      </div>

      {visorAbierto && fotoActiva ? (
        <VisorFoto
          dataUrl={fotoActiva.dataUrl}
          titulo={`${equipo.nombre}, ${punto.etiqueta}`}
          onCerrar={() => setVisorAbierto(false)}
        />
      ) : null}
    </div>
  );
}
