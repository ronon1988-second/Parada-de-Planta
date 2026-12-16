import { useEffect, useState } from 'react';
import { formatearFechaHora } from '../data/maestra';
import type {
  AccionPunto,
  Equipo,
  EstadoPunto,
  PendienteHeredadoInfo,
  Punto,
  Registro,
  RegistroInput,
} from '../types';
import { CLASE_ESTADO } from './BarraProgreso';

const ESTADOS: EstadoPunto[] = ['OK', 'Desgaste', 'Falla', 'No accesible'];
const ACCIONES: AccionPunto[] = ['Ninguna', 'Ajustado', 'Reparado', 'Cambiado'];

export function HojaDetalle({
  equipo,
  punto,
  registroActual,
  pendienteHeredado,
  soloLectura = false,
  onCerrar,
  onGuardar,
  onBorrar,
}: {
  equipo: Equipo;
  punto: Punto;
  registroActual: Registro | null;
  pendienteHeredado: PendienteHeredadoInfo | null;
  soloLectura?: boolean;
  onCerrar: () => void;
  onGuardar: (id: string, datos: RegistroInput) => Promise<void>;
  onBorrar: (id: string) => Promise<void>;
}) {
  const [borrador, setBorrador] = useState<{
    estado: EstadoPunto | '';
    accion: AccionPunto | '';
    repuesto: string;
    cantidad: string;
    horas: string;
    pendiente: boolean;
    detalle: string;
  }>(() =>
    registroActual
      ? {
          estado: registroActual.estado || '',
          accion: registroActual.accion || '',
          repuesto: registroActual.repuesto || '',
          cantidad:
            registroActual.cantidad !== null &&
            registroActual.cantidad !== undefined
              ? String(registroActual.cantidad)
              : '',
          horas:
            registroActual.horas !== null &&
            registroActual.horas !== undefined
              ? String(registroActual.horas)
              : '',
          pendiente: Boolean(registroActual.pendiente),
          detalle: registroActual.detalle || '',
        }
      : {
          estado: '',
          accion: '',
          repuesto: '',
          cantidad: '',
          horas: '',
          pendiente: false,
          detalle: '',
        }
  );
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCerrar]);

  const mostrarAccion = Boolean(borrador.estado && borrador.estado !== 'OK');
  const mostrarRepuesto =
    mostrarAccion &&
    (borrador.accion === 'Reparado' || borrador.accion === 'Cambiado');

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
    const llevaRepuesto =
      accionFinal === 'Reparado' || accionFinal === 'Cambiado';

    setGuardando(true);
    setError('');
    try {
      await onGuardar(punto.id, {
        equipo: equipo.clave,
        estado: borrador.estado,
        accion: accionFinal,
        repuesto: llevaRepuesto ? borrador.repuesto : '',
        cantidad: llevaRepuesto ? borrador.cantidad : '',
        horas: borrador.estado !== 'OK' ? borrador.horas : '',
        pendiente: borrador.pendiente,
        detalle: borrador.pendiente ? borrador.detalle : '',
      });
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

        {mostrarAccion ? (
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
          </>
        ) : null}

        {mostrarRepuesto ? (
          <>
            <h3>Repuesto</h3>
            <div className="two">
              <input
                type="text"
                disabled={soloLectura}
                placeholder="Código o descripción"
                value={borrador.repuesto}
                onChange={(ev) =>
                  setBorrador((prev) => ({
                    ...prev,
                    repuesto: ev.target.value,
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
          </>
        ) : null}

        {mostrarAccion ? (
          <>
            <h3>Tiempo</h3>
            <input
              type="text"
              disabled={soloLectura}
              inputMode="decimal"
              placeholder="Horas dedicadas (opcional)"
              value={borrador.horas}
              onChange={(ev) =>
                setBorrador((prev) => ({ ...prev, horas: ev.target.value }))
              }
            />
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
                disabled={guardando}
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
    </div>
  );
}
