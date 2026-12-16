import React, { useMemo, useState } from 'react';
import { agruparPuntosPorEquipo } from '../data/maestra';
import {
  agregarPunto,
  calcularSiguienteIdPunto,
  cambiarEstadoPunto,
  editarEtiquetaPunto,
} from '../data/repositorio';
import type { Equipo, Punto, Usuario } from '../types';

export function AdminMaestra({
  usuario,
  equipos,
  puntos,
}: {
  usuario: Usuario | null;
  equipos: Equipo[];
  puntos: Punto[];
}) {
  const [claveEquipo, setClaveEquipo] = useState(
    () => equipos[0]?.clave || 'MOD'
  );
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState('');
  const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');
  const [nuevoSubconjunto, setNuevoSubconjunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const puntosPorEquipo = useMemo(
    () => agruparPuntosPorEquipo(equipos, puntos),
    [equipos, puntos]
  );

  if (usuario?.rol !== 'admin') {
    return (
      <>
        <a className="back" href="#/">
          Equipos
        </a>
        <h1>Acceso restringido</h1>
        <p className="sub">Esta pantalla es solo para administradores.</p>
      </>
    );
  }

  const claveActual = equipos.some((e) => e.clave === claveEquipo)
    ? claveEquipo
    : equipos[0]?.clave || '';
  const ptsEquipo = puntosPorEquipo[claveActual] || [];
  const proximo = claveActual
    ? calcularSiguienteIdPunto(claveActual, ptsEquipo)
    : null;

  async function guardarEdicion(puntoId: string) {
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      await editarEtiquetaPunto(puntoId, textoEdicion);
      setEditandoId(null);
      setMensaje(`Etiqueta de ${puntoId} actualizada.`);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la etiqueta.'
      );
    } finally {
      setOcupado(false);
    }
  }

  async function alternarActivo(punto: Punto) {
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      const nuevoEstado = punto.activo === false;
      await cambiarEstadoPunto(punto.id, nuevoEstado);
      setMensaje(
        `${punto.id} ${nuevoEstado ? 'reactivado' : 'desactivado'}.`
      );
    } catch {
      setError('No se pudo cambiar el estado del punto.');
    } finally {
      setOcupado(false);
    }
  }

  async function crearPuntoNuevo(ev: React.FormEvent) {
    ev.preventDefault();
    if (!claveActual) return;
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      const idCreado = await agregarPunto(claveActual, {
        etiqueta: nuevaEtiqueta,
        subconjunto: nuevoSubconjunto,
      });
      setNuevaEtiqueta('');
      setNuevoSubconjunto('');
      setMensaje(`Punto ${idCreado} agregado.`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo agregar el punto.'
      );
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <a className="back" href="#/admin">
        Admin
      </a>
      <h1>Administrar maestra</h1>
      <p className="sub">
        Editá etiquetas, agregá puntos nuevos o desactivalos sin borrarlos.
      </p>

      <div className="card">
        <label htmlFor="sel-eq">Equipo</label>
        <select
          id="sel-eq"
          value={claveActual}
          onChange={(ev) => {
            setClaveEquipo(ev.target.value);
            setEditandoId(null);
            setMensaje('');
            setError('');
          }}
        >
          {equipos.map((eq) => (
            <option key={eq.clave} value={eq.clave}>
              {eq.nombre} ({eq.clave})
            </option>
          ))}
        </select>
      </div>

      {error ? <p className="err">{error}</p> : null}
      {mensaje ? <p className="note">{mensaje}</p> : null}

      <div className="card">
        <h2>Puntos ({ptsEquipo.length})</h2>
        {ptsEquipo.map((p) => {
          const inactivo = p.activo === false;
          const estaEditando = editandoId === p.id;
          return (
            <div
              key={p.id}
              className={`pt-admin ${inactivo ? 'inactivo' : ''}`}
            >
              <div className="eqh">
                <b>{p.etiqueta}</b>
                <span className="badge">
                  {p.id}
                  {inactivo ? ' · Inactivo' : ''}
                </span>
              </div>

              {estaEditando ? (
                <>
                  <input
                    type="text"
                    value={textoEdicion}
                    onChange={(ev) => setTextoEdicion(ev.target.value)}
                  />
                  <div className="acts">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setEditandoId(null)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn pri"
                      disabled={ocupado}
                      onClick={() => void guardarEdicion(p.id)}
                    >
                      Guardar
                    </button>
                  </div>
                </>
              ) : (
                <div className="acts">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setEditandoId(p.id);
                      setTextoEdicion(p.etiqueta);
                    }}
                  >
                    Editar etiqueta
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={ocupado}
                    onClick={() => void alternarActivo(p)}
                  >
                    {inactivo ? 'Reactivar' : 'Desactivar'}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form className="card" onSubmit={(ev) => void crearPuntoNuevo(ev)}>
        <h2>Agregar punto nuevo</h2>
        <p className="sub" style={{ marginTop: '6px' }}>
          Próximo ID: <b>{proximo ? proximo.id : '-'}</b>
        </p>
        <input
          type="text"
          placeholder="Etiqueta del punto (ej: Correa principal)"
          value={nuevaEtiqueta}
          onChange={(ev) => setNuevaEtiqueta(ev.target.value)}
        />
        <input
          type="text"
          placeholder="Subconjunto (opcional, por defecto General)"
          value={nuevoSubconjunto}
          onChange={(ev) => setNuevoSubconjunto(ev.target.value)}
        />
        <button
          type="submit"
          className="btn pri"
          disabled={ocupado || !nuevaEtiqueta.trim()}
        >
          Agregar punto
        </button>
      </form>
    </>
  );
}
