import React, { useEffect, useRef, useState } from 'react';
import { EncabezadoPantalla } from '../components/EncabezadoPantalla';
import { obtenerBranding } from '../config/branding';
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

export type SeccionAdmin =
  | 'menu'
  | 'parada'
  | 'usuarios'
  | 'herramientas'
  | 'importacion';

function nombreSugerido() {
  const hoy = new Date();
  const y = hoy.getFullYear();
  const m = String(hoy.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function Admin({
  seccion = 'menu',
  usuario,
  equipos,
  puntos,
  parada,
  usuarios,
  registros,
  pendientesEnvio,
}: {
  seccion?: SeccionAdmin;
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

  useEffect(() => {
    setMensaje('');
    setConfirmarCierre(false);
  }, [seccion]);

  if (usuario?.rol !== 'admin') {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={obtenerBranding().nombreApp}
          titulo="Acceso restringido"
          subtitulo="Esta pantalla es solo para administradores."
          rutaVolver="#/"
          textoVolver="Centro de Trabajo"
        />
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
  const pendientesAprobacion = usuarios.filter((u) => !u.activo).length;

  if (seccion === 'parada') {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · Administrador`}
          titulo="Parada activa"
          subtitulo="Abrí una nueva parada o cerrá la parada actual."
          rutaVolver="#/admin"
          textoVolver="Admin"
        />

        <div className="card">
          {parada ? (
            <>
              <div className="eqh" style={{ marginBottom: '6px' }}>
                <h2>{parada.nombre}</h2>
                <span className="badge abierta">Abierta</span>
              </div>
              <p className="sub" style={{ marginTop: '6px' }}>
                Solo puede haber una parada abierta a la vez. Al cerrarla queda
                en solo lectura en el historial.
              </p>
              <button
                type="button"
                className={`btn ${confirmarCierre ? 'danger-solid' : 'pri'}`}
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
                <p className="sub" style={{ marginTop: '2px' }}>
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

        <p className="note" role="status">
          {mensaje}
        </p>
      </>
    );
  }

  if (seccion === 'usuarios') {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · Administrador`}
          titulo="Usuarios"
          subtitulo={`${usuarios.length} registrados${
            pendientesAprobacion > 0
              ? ` · ${pendientesAprobacion} ${
                  pendientesAprobacion === 1 ? 'pendiente' : 'pendientes'
                } de aprobación`
              : ''
          }`}
          rutaVolver="#/admin"
          textoVolver="Admin"
        />

        <div className="card">
          {usuarios.length ? (
            usuarios.map((u) => (
              <div key={u.uid} className="pt-admin">
                <div className="eqh">
                  <b>{u.nombre}</b>
                  <span
                    className={`badge ${u.activo ? 'abierta' : 'warn'}`}
                  >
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

  if (seccion === 'herramientas') {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · Administrador`}
          titulo="Herramientas"
          subtitulo="Maestra, grupos operativos y códigos QR."
          rutaVolver="#/admin"
          textoVolver="Admin"
        />

        <div className="admin-menu">
          <a className="ct-grupo" href="#/maestra">
            <div className="eqh">
              <b>Administrar maestra</b>
              <span className="admin-menu-right">
                <span className="badge">{activos} activos</span>
                <span className="admin-menu-chev" aria-hidden="true">
                  ›
                </span>
              </span>
            </div>
            <small>
              Crear y editar grupos operativos, equipos y puntos de revisión.
            </small>
          </a>

          <a className="ct-grupo" href="#/qr">
            <div className="eqh">
              <b>Códigos QR (hoja A4)</b>
              <span className="admin-menu-right">
                <span className="badge">{equipos.length} eq.</span>
                <span className="admin-menu-chev" aria-hidden="true">
                  ›
                </span>
              </span>
            </div>
            <small>
              Generar e imprimir etiquetas QR para cada equipo de la planta.
            </small>
          </a>
        </div>
      </>
    );
  }

  if (seccion === 'importacion') {
    return (
      <>
        <EncabezadoPantalla
          eyebrow={`${obtenerBranding().nombreApp} · Administrador`}
          titulo="Importación inicial"
          subtitulo={`${equipos.length} equipos · ${puntos.length} puntos en Firestore`}
          rutaVolver="#/admin"
          textoVolver="Admin"
        />

        <div className="card">
          <p className="admin-info-note" style={{ marginTop: 0 }}>
            Importar agrega los equipos y puntos nuevos del archivo JSON sin
            borrar el historial ni modificar los grupos operativos ya asignados.
          </p>
          <button
            type="button"
            className="btn pri"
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

        <p className="note" role="status">
          {mensaje}
        </p>
      </>
    );
  }

  return (
    <>
      <EncabezadoPantalla
        eyebrow={`${obtenerBranding().nombreApp} · Gestión de planta`}
        titulo="Administrador"
        rutaVolver="#/"
        textoVolver="Centro de Trabajo"
      />
      <h3 className="ct-subhead">Secciones</h3>

      <div className="admin-menu">
        <a className="ct-grupo" href="#/admin/parada">
          <div className="eqh">
            <b>Parada activa</b>
            <span className="admin-menu-right">
              <span className={`badge ${parada ? 'abierta' : ''}`}>
                {parada ? `Abierta: ${parada.nombre}` : 'Sin parada'}
              </span>
              <span className="admin-menu-chev" aria-hidden="true">
                ›
              </span>
            </span>
          </div>
          <small>
            {parada
              ? 'Ver estado actual o cerrar la parada en curso.'
              : 'Abrir una nueva parada o crear una de prueba.'}
          </small>
        </a>

        <a className="ct-grupo" href="#/admin/usuarios">
          <div className="eqh">
            <b>Usuarios</b>
            <span className="admin-menu-right">
              {pendientesAprobacion > 0 ? (
                <span className="badge warn">
                  {pendientesAprobacion}{' '}
                  {pendientesAprobacion === 1 ? 'pendiente' : 'pendientes'}
                </span>
              ) : (
                <span className="badge">{usuarios.length}</span>
              )}
              <span className="admin-menu-chev" aria-hidden="true">
                ›
              </span>
            </span>
          </div>
          <small>
            {pendientesAprobacion > 0
              ? `${usuarios.length} registrados · Revisar solicitudes de acceso.`
              : `${usuarios.length} registrados · Aprobar acceso y roles.`}
          </small>
        </a>

        <a className="ct-grupo" href="#/admin/herramientas">
          <div className="eqh">
            <b>Herramientas</b>
            <span className="admin-menu-right">
              <span className="badge">{equipos.length} eq.</span>
              <span className="admin-menu-chev" aria-hidden="true">
                ›
              </span>
            </span>
          </div>
          <small>
            Maestra, grupos operativos y códigos QR · {activos} puntos activos.
          </small>
        </a>

        <a className="ct-grupo" href="#/admin/importacion">
          <div className="eqh">
            <b>Importación inicial</b>
            <span className="admin-menu-right">
              <span className="badge">{puntos.length} pts</span>
              <span className="admin-menu-chev" aria-hidden="true">
                ›
              </span>
            </span>
          </div>
          <small>
            Cargar o actualizar maestra JSON ({equipos.length} equipos,{' '}
            {puntos.length} puntos).
          </small>
        </a>
      </div>
    </>
  );
}
