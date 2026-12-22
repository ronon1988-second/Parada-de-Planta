import React, { useMemo, useState } from 'react';
import {
  GRUPOS_OPERATIVOS,
  obtenerGrupoConfig,
  resolverGrupoOperativo,
  type GrupoOperativoConfig,
} from '../data/gruposOperativos';
import { agruparPuntosPorEquipo, formatearSap } from '../data/maestra';
import {
  agregarEquipo,
  agregarPunto,
  calcularSiguienteIdPunto,
  cambiarEstadoPunto,
  editarEquipo,
  editarEtiquetaPunto,
  guardarGrupoOperativo,
} from '../data/repositorio';
import type { Equipo, Punto, SapCruce, Usuario } from '../types';

const SECTORES_BASE = ['Envasado', 'Horneado', 'Laminado'];
const PLANTAS_BASE = ['RONDEAU', 'MAGALLANES', 'S/D'];

interface FormEquipoState {
  clave: string;
  nombre: string;
  sector: string;
  planta: string;
  sapCodigo: string;
  sapCruce: SapCruce;
  grupoId: string;
}

const FORM_EQUIPO_VACIO: FormEquipoState = {
  clave: '',
  nombre: '',
  sector: 'Envasado',
  planta: 'RONDEAU',
  sapCodigo: '',
  sapCruce: 'Sin código SAP',
  grupoId: '',
};

interface FormGrupoState {
  id: string;
  nombre: string;
  descripcion: string;
  integrantesTexto: string;
  orden: number | null;
}

const FORM_GRUPO_VACIO: FormGrupoState = {
  id: '',
  nombre: '',
  descripcion: '',
  integrantesTexto: '',
  orden: null,
};

function limpiarClaveInput(raw: string): string {
  return raw
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

function slugGrupoInput(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 40);
}

export function AdminMaestra({
  usuario,
  equipos,
  puntos,
  grupos = GRUPOS_OPERATIVOS,
}: {
  usuario: Usuario | null;
  equipos: Equipo[];
  puntos: Punto[];
  grupos?: GrupoOperativoConfig[];
}) {
  const [claveEquipo, setClaveEquipo] = useState(
    () => equipos[0]?.clave || 'MOD'
  );
  const [modoEquipo, setModoEquipo] = useState<'ninguno' | 'nuevo' | 'editar'>(
    'ninguno'
  );
  const [formEquipo, setFormEquipo] =
    useState<FormEquipoState>(FORM_EQUIPO_VACIO);

  const [modoGrupo, setModoGrupo] = useState<'ninguno' | 'nuevo' | 'editar'>(
    'ninguno'
  );
  const [formGrupo, setFormGrupo] = useState<FormGrupoState>(FORM_GRUPO_VACIO);
  const [idEditadoManual, setIdEditadoManual] = useState(false);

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

  const conteoPorGrupo = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const g of grupos) mapa[g.id] = 0;
    for (const eq of equipos) {
      const gid = resolverGrupoOperativo(eq, grupos);
      mapa[gid] = (mapa[gid] || 0) + 1;
    }
    return mapa;
  }, [equipos, grupos]);

  const sectoresSugeridos = useMemo(() => {
    const set = new Set(SECTORES_BASE);
    for (const eq of equipos) {
      if (eq.sector) set.add(eq.sector);
    }
    return Array.from(set);
  }, [equipos]);

  const plantasSugeridas = useMemo(() => {
    const set = new Set(PLANTAS_BASE);
    for (const eq of equipos) {
      if (eq.planta) set.add(eq.planta);
    }
    return Array.from(set);
  }, [equipos]);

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

  const equipoActual =
    equipos.find((e) => e.clave === claveEquipo) || equipos[0] || null;
  const claveActual = equipoActual?.clave || '';
  const ptsEquipo = claveActual ? puntosPorEquipo[claveActual] || [] : [];
  const proximo = claveActual
    ? calcularSiguienteIdPunto(claveActual, ptsEquipo)
    : null;

  const grupoPreview = obtenerGrupoConfig(
    resolverGrupoOperativo(
      {
        clave: formEquipo.clave || 'NUEVO',
        nombre: formEquipo.nombre || '',
        sector: formEquipo.sector || '',
        planta: formEquipo.planta || '',
        sapCodigo: null,
        sapCruce: 'Sin código SAP',
        orden: 0,
        grupoId: formEquipo.grupoId || null,
      },
      grupos
    ),
    grupos
  );

  function abrirNuevoEquipo() {
    setError('');
    setMensaje('');
    setFormEquipo(FORM_EQUIPO_VACIO);
    setModoEquipo((prev) => (prev === 'nuevo' ? 'ninguno' : 'nuevo'));
  }

  function abrirEditarEquipo() {
    if (!equipoActual) return;
    setError('');
    setMensaje('');
    setFormEquipo({
      clave: equipoActual.clave,
      nombre: equipoActual.nombre,
      sector: equipoActual.sector,
      planta: equipoActual.planta || 'S/D',
      sapCodigo:
        equipoActual.sapCodigo !== null && equipoActual.sapCodigo !== undefined
          ? String(equipoActual.sapCodigo)
          : '',
      sapCruce: equipoActual.sapCruce || 'Sin código SAP',
      grupoId: equipoActual.grupoId || '',
    });
    setModoEquipo((prev) => (prev === 'editar' ? 'ninguno' : 'editar'));
  }

  function abrirNuevoGrupo() {
    setError('');
    setMensaje('');
    setFormGrupo(FORM_GRUPO_VACIO);
    setIdEditadoManual(false);
    setModoGrupo((prev) => (prev === 'nuevo' ? 'ninguno' : 'nuevo'));
  }

  function abrirEditarGrupo(grupo: GrupoOperativoConfig) {
    setError('');
    setMensaje('');
    setFormGrupo({
      id: grupo.id,
      nombre: grupo.nombre,
      descripcion: grupo.descripcion || '',
      integrantesTexto:
        grupo.integrantesTexto ?? grupo.integrantesFijos.join(', '),
      orden: grupo.orden,
    });
    setIdEditadoManual(true);
    setModoGrupo('editar');
  }

  function actualizarSapCodigo(valor: string) {
    const limpio = valor.replace(/[^\d]/g, '');
    setFormEquipo((prev) => ({
      ...prev,
      sapCodigo: limpio,
      sapCruce: !limpio
        ? 'Sin código SAP'
        : prev.sapCruce === 'Sin código SAP'
        ? 'Directo'
        : prev.sapCruce,
    }));
  }

  async function guardarEquipoForm(ev: React.FormEvent) {
    ev.preventDefault();
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      const grupoIdEnviar = formEquipo.grupoId || null;
      if (modoEquipo === 'nuevo') {
        const claveCreada = await agregarEquipo(
          {
            clave: formEquipo.clave,
            nombre: formEquipo.nombre,
            sector: formEquipo.sector,
            planta: formEquipo.planta,
            sapCodigo: formEquipo.sapCodigo,
            sapCruce: formEquipo.sapCruce,
            grupoId: grupoIdEnviar,
          },
          equipos
        );
        setClaveEquipo(claveCreada);
        setModoEquipo('ninguno');
        setFormEquipo(FORM_EQUIPO_VACIO);
        setMensaje(
          `Equipo "${formEquipo.nombre.trim()}" (${claveCreada}) creado. Ya podés agregar sus puntos de revisión abajo.`
        );
      } else if (modoEquipo === 'editar' && equipoActual) {
        await editarEquipo(
          equipoActual.clave,
          {
            nombre: formEquipo.nombre,
            sector: formEquipo.sector,
            planta: formEquipo.planta,
            sapCodigo: formEquipo.sapCodigo,
            sapCruce: formEquipo.sapCruce,
            grupoId: grupoIdEnviar,
          },
          equipoActual.orden
        );
        setModoEquipo('ninguno');
        setMensaje(
          `Datos del equipo "${formEquipo.nombre.trim()}" (${equipoActual.clave}) actualizados.`
        );
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el equipo. Revisá los datos.'
      );
    } finally {
      setOcupado(false);
    }
  }

  async function guardarGrupoForm(ev: React.FormEvent) {
    ev.preventDefault();
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      const esNuevo = modoGrupo === 'nuevo';
      const idGuardado = await guardarGrupoOperativo(
        {
          id: formGrupo.id || formGrupo.nombre,
          nombre: formGrupo.nombre,
          descripcion: formGrupo.descripcion,
          integrantesTexto: formGrupo.integrantesTexto,
          orden: formGrupo.orden ?? undefined,
        },
        grupos,
        esNuevo
      );
      setModoGrupo('ninguno');
      setFormGrupo(FORM_GRUPO_VACIO);
      setIdEditadoManual(false);
      setMensaje(
        esNuevo
          ? `Grupo operativo "${formGrupo.nombre.trim()}" (${idGuardado}) creado.`
          : `Grupo operativo "${formGrupo.nombre.trim()}" actualizado.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el grupo operativo.'
      );
    } finally {
      setOcupado(false);
    }
  }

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

  const grupoActual = equipoActual
    ? obtenerGrupoConfig(resolverGrupoOperativo(equipoActual, grupos), grupos)
    : null;

  return (
    <>
      <a className="back" href="#/admin/herramientas">
        Herramientas
      </a>
      <h1>Administrar maestra</h1>
      <p className="sub">
        Administrá grupos operativos, equipos y puntos de revisión sin borrar el
        historial.
      </p>

      <div className="card">
        <div className="eqh">
          <h2>Grupos operativos ({grupos.length})</h2>
          <button
            type="button"
            className="btn"
            style={{ width: 'auto', minHeight: '42px', margin: 0, padding: '6px 12px', fontSize: '15px' }}
            disabled={ocupado}
            onClick={abrirNuevoGrupo}
          >
            {modoGrupo === 'nuevo' ? 'Cerrar' : '+ Nuevo grupo'}
          </button>
        </div>

        <div style={{ marginTop: '10px' }}>
          {grupos.map((g) => (
            <div key={g.id} className="pt-admin">
              <div className="eqh">
                <b>{g.nombre}</b>
                <span className="badge">
                  {conteoPorGrupo[g.id] || 0} eq.
                </span>
              </div>
              {g.descripcion ? (
                <small
                  style={{
                    display: 'block',
                    color: 'var(--mut)',
                    marginTop: '2px',
                  }}
                >
                  {g.descripcion}
                </small>
              ) : null}
              <small
                style={{
                  display: 'block',
                  color: 'var(--mut)',
                  marginTop: '2px',
                }}
              >
                Integrantes:{' '}
                {(g.integrantesTexto ?? g.integrantesFijos.join(', ')) ||
                  'Sin definir'}{' '}
                · ID: {g.id}
              </small>
              <button
                type="button"
                className="btn"
                style={{ marginTop: '8px', minHeight: '46px' }}
                disabled={ocupado}
                onClick={() => abrirEditarGrupo(g)}
              >
                Editar grupo
              </button>
            </div>
          ))}
        </div>

        {modoGrupo !== 'ninguno' ? (
          <form
            style={{
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '2px solid var(--line)',
            }}
            onSubmit={(ev) => void guardarGrupoForm(ev)}
          >
            <h3>
              {modoGrupo === 'nuevo'
                ? 'Crear grupo operativo'
                : `Editar grupo (${formGrupo.id})`}
            </h3>

            <label
              htmlFor="gr-nombre"
              style={{ display: 'block', marginTop: '8px', fontWeight: 600 }}
            >
              Nombre del grupo
            </label>
            <input
              id="gr-nombre"
              type="text"
              maxLength={80}
              placeholder="Ej: Final de línea"
              value={formGrupo.nombre}
              onChange={(ev) => {
                const nombre = ev.target.value;
                setFormGrupo((prev) => ({
                  ...prev,
                  nombre,
                  id:
                    modoGrupo === 'nuevo' && !idEditadoManual
                      ? slugGrupoInput(nombre)
                      : prev.id,
                }));
              }}
            />

            {modoGrupo === 'nuevo' ? (
              <>
                <label
                  htmlFor="gr-id"
                  style={{
                    display: 'block',
                    marginTop: '10px',
                    fontWeight: 600,
                  }}
                >
                  Identificador corto (URL)
                </label>
                <input
                  id="gr-id"
                  type="text"
                  maxLength={40}
                  placeholder="Ej: final-de-linea"
                  value={formGrupo.id}
                  onChange={(ev) => {
                    setIdEditadoManual(true);
                    setFormGrupo((prev) => ({
                      ...prev,
                      id: slugGrupoInput(ev.target.value),
                    }));
                  }}
                />
              </>
            ) : null}

            <label
              htmlFor="gr-desc"
              style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
            >
              Descripción (opcional)
            </label>
            <input
              id="gr-desc"
              type="text"
              maxLength={240}
              placeholder="Ej: Robot, armadora de cajas y paletizado"
              value={formGrupo.descripcion}
              onChange={(ev) =>
                setFormGrupo((prev) => ({
                  ...prev,
                  descripcion: ev.target.value,
                }))
              }
            />

            <label
              htmlFor="gr-int"
              style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
            >
              Integrantes (separados por coma)
            </label>
            <input
              id="gr-int"
              type="text"
              maxLength={200}
              placeholder="Ej: Beto, Juan"
              value={formGrupo.integrantesTexto}
              onChange={(ev) =>
                setFormGrupo((prev) => ({
                  ...prev,
                  integrantesTexto: ev.target.value,
                }))
              }
            />

            <div className="acts" style={{ marginTop: '12px' }}>
              <button
                type="button"
                className="btn"
                style={{ margin: 0 }}
                disabled={ocupado}
                onClick={() => {
                  setModoGrupo('ninguno');
                  setFormGrupo(FORM_GRUPO_VACIO);
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn pri"
                style={{ margin: 0 }}
                disabled={
                  ocupado ||
                  !formGrupo.nombre.trim() ||
                  (modoGrupo === 'nuevo' && !formGrupo.id.trim())
                }
              >
                {ocupado
                  ? 'Guardando...'
                  : modoGrupo === 'nuevo'
                  ? 'Crear grupo'
                  : 'Guardar grupo'}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <div className="card">
        <label htmlFor="sel-eq">Equipo</label>
        <select
          id="sel-eq"
          value={claveActual}
          disabled={!equipos.length}
          onChange={(ev) => {
            setClaveEquipo(ev.target.value);
            setEditandoId(null);
            setModoEquipo('ninguno');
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

        {equipoActual ? (
          <p className="note" style={{ marginTop: '8px', marginBottom: '4px' }}>
            Sector físico: <b>{equipoActual.sector}</b> · Planta:{' '}
            <b>{equipoActual.planta}</b> · {formatearSap(equipoActual)}
            {grupoActual ? (
              <>
                {' '}
                · Grupo operativo: <b>{grupoActual.nombre}</b>
                {!equipoActual.grupoId ? ' (auto)' : ''}
              </>
            ) : null}
          </p>
        ) : null}

        <div className="acts" style={{ marginTop: '10px' }}>
          <button
            type="button"
            className={`btn ${modoEquipo === 'nuevo' ? '' : 'pri'}`}
            style={{ margin: 0 }}
            disabled={ocupado}
            onClick={abrirNuevoEquipo}
          >
            {modoEquipo === 'nuevo' ? 'Cerrar' : '+ Nuevo equipo'}
          </button>
          <button
            type="button"
            className="btn"
            style={{ margin: 0 }}
            disabled={ocupado || !equipoActual}
            onClick={abrirEditarEquipo}
          >
            {modoEquipo === 'editar' ? 'Cerrar' : 'Editar equipo'}
          </button>
        </div>
      </div>

      {modoEquipo !== 'ninguno' ? (
        <form className="card" onSubmit={(ev) => void guardarEquipoForm(ev)}>
          <h2>
            {modoEquipo === 'nuevo'
              ? 'Nuevo equipo'
              : `Editar equipo (${equipoActual?.clave})`}
          </h2>

          {modoEquipo === 'nuevo' ? (
            <>
              <label
                htmlFor="eq-clave"
                style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
              >
                Clave corta (única, ej: ROB, ARM, ENV3)
              </label>
              <input
                id="eq-clave"
                type="text"
                maxLength={32}
                placeholder="Ej: ROB"
                value={formEquipo.clave}
                onChange={(ev) =>
                  setFormEquipo((prev) => ({
                    ...prev,
                    clave: limpiarClaveInput(ev.target.value),
                  }))
                }
              />
            </>
          ) : null}

          <label
            htmlFor="eq-nombre"
            style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
          >
            Nombre del equipo
          </label>
          <input
            id="eq-nombre"
            type="text"
            maxLength={120}
            placeholder="Ej: Robot de final de línea"
            value={formEquipo.nombre}
            onChange={(ev) =>
              setFormEquipo((prev) => ({ ...prev, nombre: ev.target.value }))
            }
          />

          <label
            htmlFor="eq-grupo"
            style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
          >
            Grupo operativo
          </label>
          <select
            id="eq-grupo"
            value={formEquipo.grupoId}
            onChange={(ev) =>
              setFormEquipo((prev) => ({ ...prev, grupoId: ev.target.value }))
            }
          >
            <option value="">Automático según nombre/sector</option>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nombre}
              </option>
            ))}
          </select>
          {grupoPreview ? (
            <small
              style={{ display: 'block', color: 'var(--mut)', marginTop: '4px' }}
            >
              Se mostrará en: <b>{grupoPreview.nombre}</b>
              {!formEquipo.grupoId ? ' (asignación automática)' : ''}
            </small>
          ) : null}

          <label
            htmlFor="eq-sector"
            style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
          >
            Sector físico
          </label>
          <input
            id="eq-sector"
            type="text"
            list="lista-sectores"
            maxLength={60}
            placeholder="Envasado, Horneado o Laminado"
            value={formEquipo.sector}
            onChange={(ev) =>
              setFormEquipo((prev) => ({ ...prev, sector: ev.target.value }))
            }
          />
          <datalist id="lista-sectores">
            {sectoresSugeridos.map((sec) => (
              <option key={sec} value={sec} />
            ))}
          </datalist>

          <label
            htmlFor="eq-planta"
            style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
          >
            Planta / ubicación
          </label>
          <input
            id="eq-planta"
            type="text"
            list="lista-plantas"
            maxLength={60}
            placeholder="RONDEAU, MAGALLANES o S/D"
            value={formEquipo.planta}
            onChange={(ev) =>
              setFormEquipo((prev) => ({ ...prev, planta: ev.target.value }))
            }
          />
          <datalist id="lista-plantas">
            {plantasSugeridas.map((pl) => (
              <option key={pl} value={pl} />
            ))}
          </datalist>

          <label
            htmlFor="eq-sap"
            style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
          >
            Código SAP (opcional)
          </label>
          <input
            id="eq-sap"
            type="text"
            inputMode="numeric"
            placeholder="Ej: 10071 (vacío si no tiene)"
            value={formEquipo.sapCodigo}
            onChange={(ev) => actualizarSapCodigo(ev.target.value)}
          />

          <label
            htmlFor="eq-cruce"
            style={{ display: 'block', marginTop: '10px', fontWeight: 600 }}
          >
            Estado código SAP
          </label>
          <select
            id="eq-cruce"
            value={formEquipo.sapCruce}
            disabled={!formEquipo.sapCodigo.trim()}
            onChange={(ev) =>
              setFormEquipo((prev) => ({
                ...prev,
                sapCruce: ev.target.value as SapCruce,
              }))
            }
          >
            <option value="Directo">Directo</option>
            <option value="A confirmar">A confirmar</option>
            <option value="Sin código SAP">Sin código SAP</option>
          </select>

          <div className="acts" style={{ marginTop: '12px' }}>
            <button
              type="button"
              className="btn"
              style={{ margin: 0 }}
              disabled={ocupado}
              onClick={() => setModoEquipo('ninguno')}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn pri"
              style={{ margin: 0 }}
              disabled={
                ocupado ||
                !formEquipo.nombre.trim() ||
                !formEquipo.sector.trim() ||
                (modoEquipo === 'nuevo' && !formEquipo.clave.trim())
              }
            >
              {ocupado
                ? 'Guardando...'
                : modoEquipo === 'nuevo'
                ? 'Crear equipo'
                : 'Guardar cambios'}
            </button>
          </div>
        </form>
      ) : null}

      {error ? <p className="err">{error}</p> : null}
      {mensaje ? <p className="note">{mensaje}</p> : null}

      {equipoActual ? (
        <>
          <div className="card">
            <h2>Puntos ({ptsEquipo.length})</h2>
            {ptsEquipo.length ? (
              ptsEquipo.map((p) => {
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
              })
            ) : (
              <p className="sub" style={{ margin: '8px 0 0' }}>
                Este equipo todavía no tiene puntos cargados. Agregalos abajo.
              </p>
            )}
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
      ) : null}
    </>
  );
}
