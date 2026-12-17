import React, { useRef, useState } from 'react';
import {
  actualizarUsuarioAdmin,
  cerrarParada,
  crearParada,
  importarMaestra,
} from '../data/repositorio';
import type {
  Equipo,
  MaestraJson,
  Parada,
  Punto,
  Registro,
  Usuario,
} from '../types';

function nombreSugerido() {
  const hoy = new Date();
  const y = hoy.getFullYear();
  const m = String(hoy.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function Admin({
  usuario,
  equipos,
  puntos,
  parada,
  usuarios,
  registros,
  pendientesEnvio,
}: {
  usuario: Usuario | null;
  equipos: Equipo[];
  puntos: Punto[];
  parada: Parada | null;
  usuarios: Usuario[];
  registros: Record<string, Registro>;
  pendientesEnvio: number;
}) {
  const [nombreParada, setNombreParada] = useState(nombreSugerido);
  const [confirmarCierre, setConfirmarCierre] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  async function manejarImportar(fuente?: MaestraJson) {
    setOcupado(true);
    setMensaje('Importando equipos y puntos...');
    try {
      const res = await importarMaestra(fuente);
      setMensaje(
        `Maestra actualizada: ${res.equipos} equipos y ${res.puntosNuevos} puntos nuevos agregados.`
      );
    } catch (err: unknown) {
      setMensaje(
        err instanceof Error
          ? err.message
          : 'Error al importar la maestra. Revisá permisos o conexión.'
      );
    } finally {
      setOcupado(false);
    }
  }

  async function manejarArchivoMaestra(
    ev: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const texto = await file.text();
      const parsed = JSON.parse(texto) as MaestraJson;
      await manejarImportar(parsed);
    } catch {
      setMensaje('No se pudo leer el archivo JSON seleccionado.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function manejarCrearParada(ev: React.FormEvent) {
    ev.preventDefault();
    if (parada) return;
    setOcupado(true);
    setMensaje('');
    try {
      await crearParada(nombreParada);
      setMensaje(`Parada "${nombreParada.trim()}" abierta.`);
      setNombreParada(nombreSugerido());
    } catch (err: unknown) {
      setMensaje(
        err instanceof Error ? err.message : 'No se pudo crear la parada.'
      );
    } finally {
      setOcupado(false);
    }
  }

  async function manejarCrearPrueba() {
    if (parada) return;
    setOcupado(true);
    setMensaje('');
    try {
      await crearParada('PRUEBA');
      setMensaje('Parada "PRUEBA" abierta.');
    } catch (err: unknown) {
      setMensaje(
        err instanceof Error ? err.message : 'No se pudo crear PRUEBA.'
      );
    } finally {
      setOcupado(false);
    }
  }

  async function manejarCerrarParada() {
    if (!parada) return;
    if (!confirmarCierre) {
      setConfirmarCierre(true);
      return;
    }
    if (pendientesEnvio > 0) {
      setMensaje(
        'Esperá a que se envíen los cambios pendientes antes de cerrar.'
      );
      setConfirmarCierre(false);
      return;
    }

    setOcupado(true);
    try {
      await cerrarParada(parada.id, puntos, registros);
      setConfirmarCierre(false);
      setMensaje(
        `Parada "${parada.nombre}" cerrada. Quedó en solo lectura.`
      );
    } catch {
      setMensaje('No se pudo cerrar la parada.');
    } finally {
      setOcupado(false);
    }
  }

  async function alternarActivoUsuario(u: Usuario) {
    setOcupado(true);
    try {
      await actualizarUsuarioAdmin(u.uid, { activo: !u.activo });
      setMensaje(
        `${u.nombre} ${!u.activo ? 'habilitado' : 'deshabilitado'}.`
      );
    } catch {
      setMensaje('No se pudo actualizar el usuario.');
    } finally {
      setOcupado(false);
    }
  }

  async function alternarRolUsuario(u: Usuario) {
    setOcupado(true);
    const nuevoRol = u.rol === 'admin' ? 'operario' : 'admin';
    try {
      await actualizarUsuarioAdmin(u.uid, { rol: nuevoRol });
      setMensaje(`${u.nombre} ahora es ${nuevoRol}.`);
    } catch {
      setMensaje('No se pudo cambiar el rol.');
    } finally {
      setOcupado(false);
    }
  }

  const activos = puntos.filter((p) => p.activo !== false).length;

  return (
    <>
      <a className="back" href="#/">
        Centro de Trabajo
      </a>
      <h1>Administrador</h1>
      <p className="sub">Tablero, QR, ciclo de parada, usuarios y maestra</p>

      <div className="card">
        <h2>Herramientas</h2>
        <a className="btn pri" href="#/tablero">
          Tablero en vivo
        </a>
        <a className="btn" href="#/qr">
          Códigos QR (hoja A4)
        </a>
        <a className="btn" href="#/maestra">
          Administrar maestra ({activos} puntos activos)
        </a>
      </div>

      <div className="card">
        <h2>Parada activa</h2>
        {parada ? (
          <>
            <p className="sub" style={{ marginTop: '6px' }}>
              Abierta: <b>{parada.nombre}</b>. Solo puede haber una parada
              abierta a la vez.
            </p>
            <button
              type="button"
              className="btn pri"
              disabled={ocupado}
              onClick={() => void manejarCerrarParada()}
            >
              {confirmarCierre
                ? `Tocá de nuevo para cerrar "${parada.nombre}"`
                : `Cerrar parada "${parada.nombre}"`}
            </button>
            {confirmarCierre ? (
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmarCierre(false)}
              >
                Cancelar cierre
              </button>
            ) : null}
          </>
        ) : (
          <>
            <form onSubmit={(ev) => void manejarCrearParada(ev)}>
              <p className="sub" style={{ marginTop: '6px' }}>
                No hay parada abierta. Sugerido: AAAA-MM.
              </p>
              <input
                type="text"
                placeholder="Ej: 2026-12"
                value={nombreParada}
                onChange={(ev) => setNombreParada(ev.target.value)}
              />
              <button
                type="submit"
                className="btn pri"
                disabled={ocupado || !nombreParada.trim()}
              >
                Abrir nueva parada
              </button>
            </form>
            <button
              type="button"
              className="btn"
              disabled={ocupado}
              onClick={() => void manejarCrearPrueba()}
            >
              Crear parada de prueba "PRUEBA"
            </button>
          </>
        )}
      </div>

      <div className="card">
        <h2>Importación inicial</h2>
        <p className="sub" style={{ marginTop: '6px' }}>
          Cargados en Firestore: {equipos.length} equipos, {puntos.length} puntos
        </p>
        <button
          type="button"
          className="btn"
          disabled={ocupado}
          onClick={() => void manejarImportar()}
        >
          Importar maestra desde JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(ev) => void manejarArchivoMaestra(ev)}
        />
        <button
          type="button"
          className="btn"
          disabled={ocupado}
          onClick={() => fileInputRef.current?.click()}
        >
          Subir maestra.json propio
        </button>
      </div>

      <div className="card">
        <h2>Usuarios ({usuarios.length})</h2>
        {usuarios.length ? (
          usuarios.map((u) => (
            <div key={u.uid} className="pt-admin">
              <div className="eqh">
                <b>{u.nombre}</b>
                <span className={`badge ${u.activo ? 'abierta' : ''}`}>
                  {u.activo ? u.rol : 'Pendiente'}
                </span>
              </div>
              <small style={{ color: 'var(--mut)', display: 'block' }}>
                {u.email || u.uid}
              </small>
              {u.uid !== usuario.uid ? (
                <div className="acts">
                  <button
                    type="button"
                    className={`btn ${!u.activo ? 'pri' : ''}`}
                    disabled={ocupado}
                    onClick={() => void alternarActivoUsuario(u)}
                  >
                    {u.activo ? 'Deshabilitar' : 'Aprobar acceso'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={ocupado}
                    onClick={() => void alternarRolUsuario(u)}
                  >
                    {u.rol === 'admin' ? 'Pasar a operario' : 'Hacer admin'}
                  </button>
                </div>
              ) : null}
            </div>
          ))
        ) : (
          <p className="sub" style={{ margin: 0 }}>
            Sin usuarios registrados.
          </p>
        )}
      </div>

      <p className="note" role="status">
        {mensaje}
      </p>
    </>
  );
}
