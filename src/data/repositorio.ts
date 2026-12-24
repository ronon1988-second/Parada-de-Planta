import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import type {
  Equipo,
  FotoRegistro,
  GrupoOperativo,
  MaestraJson,
  Parada,
  Punto,
  Registro,
  RegistroInput,
  RolUsuario,
  SapCruce,
  Usuario,
} from '../types';
import { calcularResumenParada, timestampAMs } from './maestra';
import maestraDefaultJson from './maestra.json';

interface ContextoRepositorio {
  paradaId: string | null;
  usuario: Usuario | null;
}

export interface EstadoRegistros {
  registros: Record<string, Registro>;
  pendientesEnvio: number;
}

let contexto: ContextoRepositorio = {
  paradaId: null,
  usuario: null,
};

let cacheRegistros: Record<string, Registro> = {};
let cachePendientesEnvio = 0;
const suscriptores = new Set<(estado: EstadoRegistros) => void>();

function notificar() {
  for (const cb of suscriptores) {
    cb({
      registros: cacheRegistros,
      pendientesEnvio: cachePendientesEnvio,
    });
  }
}

export function configurarContextoRepositorio(nuevo: ContextoRepositorio) {
  contexto = nuevo;
}

export function leerRegistros(): Record<string, Registro> {
  return cacheRegistros;
}

function normalizarNumero(valor: string | number | null | undefined): number | null {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim().replace(',', '.');
  if (!texto) return null;
  const num = Number(texto);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function construirPayload(puntoId: string, datos: RegistroInput) {
  if (!contexto.usuario) {
    throw new Error('No hay usuario autenticado.');
  }
  return {
    puntoId,
    equipo: datos.equipo,
    estado: datos.estado,
    accion: datos.accion || 'Ninguna',
    observacion: (datos.observacion || '').trim().slice(0, 500),
    codigoRepuesto: (datos.codigoRepuesto || '').trim().slice(0, 60),
    repuesto: (datos.repuesto || '').trim().slice(0, 200),
    cantidad: normalizarNumero(datos.cantidad),
    horas: normalizarNumero(datos.horas),
    pendiente: Boolean(datos.pendiente),
    detalle: (datos.detalle || '').trim().slice(0, 500),
    tieneFoto: Boolean(datos.tieneFoto),
    uid: contexto.usuario.uid,
    nombre: (contexto.usuario.nombre || 'Operario').slice(0, 120),
    actualizadoEn: serverTimestamp(),
  };
}

export async function guardarRegistro(
  puntoId: string,
  datos: RegistroInput
): Promise<void> {
  if (!contexto.paradaId) {
    throw new Error('No hay parada abierta.');
  }
  const path = `paradas/${contexto.paradaId}/registros/${puntoId}`;
  try {
    const ref = doc(db, 'paradas', contexto.paradaId, 'registros', puntoId);
    await setDoc(ref, construirPayload(puntoId, datos));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function guardarRegistrosEnLote(
  entradas: [string, RegistroInput][]
): Promise<void> {
  if (!contexto.paradaId) {
    throw new Error('No hay parada abierta.');
  }
  if (!entradas.length) return;
  const path = `paradas/${contexto.paradaId}/registros`;
  try {
    for (let i = 0; i < entradas.length; i += 500) {
      const batch = writeBatch(db);
      for (const [puntoId, datos] of entradas.slice(i, i + 500)) {
        const ref = doc(db, 'paradas', contexto.paradaId, 'registros', puntoId);
        batch.set(ref, construirPayload(puntoId, datos));
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function borrarRegistro(puntoId: string): Promise<void> {
  if (!contexto.paradaId) {
    throw new Error('No hay parada abierta.');
  }
  const path = `paradas/${contexto.paradaId}/registros/${puntoId}`;
  try {
    const ref = doc(db, 'paradas', contexto.paradaId, 'registros', puntoId);
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function leerFotoRegistro(
  paradaId: string,
  puntoId: string
): Promise<FotoRegistro | null> {
  const path = `paradas/${paradaId}/fotos/${puntoId}`;
  try {
    const snap = await getDoc(doc(db, 'paradas', paradaId, 'fotos', puntoId));
    if (!snap.exists()) return null;
    return snap.data() as FotoRegistro;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function guardarFotoRegistro(
  puntoId: string,
  foto: { dataUrl: string; ancho: number; alto: number; bytes: number },
  paradaIdOverride?: string
): Promise<void> {
  const paradaId = paradaIdOverride || contexto.paradaId;
  if (!paradaId) {
    throw new Error('No hay parada abierta.');
  }
  if (!contexto.usuario) {
    throw new Error('No hay usuario autenticado.');
  }
  const path = `paradas/${paradaId}/fotos/${puntoId}`;
  try {
    await setDoc(doc(db, 'paradas', paradaId, 'fotos', puntoId), {
      puntoId,
      dataUrl: foto.dataUrl,
      ancho: Math.round(foto.ancho),
      alto: Math.round(foto.alto),
      bytes: Math.round(foto.bytes),
      uid: contexto.usuario.uid,
      nombre: (contexto.usuario.nombre || 'Operario').slice(0, 120),
      actualizadoEn: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function borrarFotoRegistro(
  puntoId: string,
  paradaIdOverride?: string
): Promise<void> {
  const paradaId = paradaIdOverride || contexto.paradaId;
  if (!paradaId) {
    throw new Error('No hay parada abierta.');
  }
  const path = `paradas/${paradaId}/fotos/${puntoId}`;
  try {
    await deleteDoc(doc(db, 'paradas', paradaId, 'fotos', puntoId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function suscribirseARegistros(
  paradaId: string | null,
  callback: (estado: EstadoRegistros) => void,
  onError?: (error: unknown) => void
): () => void {
  suscriptores.add(callback);

  if (!paradaId) {
    cacheRegistros = {};
    cachePendientesEnvio = 0;
    callback({
      registros: cacheRegistros,
      pendientesEnvio: cachePendientesEnvio,
    });
    return () => {
      suscriptores.delete(callback);
    };
  }

  const path = `paradas/${paradaId}/registros`;
  const colRef = collection(db, 'paradas', paradaId, 'registros');
  const unsub = onSnapshot(
    colRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      const mapa: Record<string, Registro> = {};
      let pendientes = 0;

      for (const d of snapshot.docs) {
        const data = d.data({ serverTimestamps: 'estimate' }) as Registro;
        mapa[d.id] = {
          ...data,
          puntoId: data.puntoId || d.id,
        };
        if (d.metadata.hasPendingWrites) {
          pendientes++;
        }
      }

      if (pendientes === 0 && snapshot.metadata.hasPendingWrites) {
        pendientes = 1;
      }

      cacheRegistros = mapa;
      cachePendientesEnvio = pendientes;
      notificar();
    },
    (err) => {
      if (onError) onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Already logged structured error info
      }
    }
  );

  return () => {
    suscriptores.delete(callback);
    unsub();
  };
}

export function suscribirseAMaestra(
  onEquipos: (equipos: Equipo[]) => void,
  onPuntos: (puntos: Punto[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const qEquipos = query(collection(db, 'equipos'), orderBy('orden'));
  const qPuntos = query(collection(db, 'puntos'), orderBy('orden'));

  const unsubEq = onSnapshot(
    qEquipos,
    (snap) => {
      onEquipos(snap.docs.map((d) => d.data() as Equipo));
    },
    (err) => {
      if (onError) onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, 'equipos');
      } catch {
        // Logged
      }
    }
  );

  const unsubPt = onSnapshot(
    qPuntos,
    (snap) => {
      onPuntos(
        snap.docs.map((d) => {
          const data = d.data() as Punto;
          return {
            ...data,
            activo: data.activo !== false,
          };
        })
      );
    },
    (err) => {
      if (onError) onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, 'puntos');
      } catch {
        // Logged
      }
    }
  );

  return () => {
    unsubEq();
    unsubPt();
  };
}

export function suscribirseAGrupos(
  onGrupos: (grupos: GrupoOperativo[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const qGrupos = query(collection(db, 'grupos'), orderBy('orden'));
  return onSnapshot(
    qGrupos,
    (snap) => {
      onGrupos(
        snap.docs.map((d) => {
          const data = d.data() as GrupoOperativo;
          return {
            ...data,
            id: data.id || d.id,
          };
        })
      );
    },
    (err) => {
      if (onError) onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, 'grupos');
      } catch {
        // Logged
      }
    }
  );
}

export function suscribirseAParadas(
  callback: (paradas: Parada[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'paradas'),
    (snap) => {
      const lista = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data({ serverTimestamps: 'estimate' }) as Omit<Parada, 'id'>),
        }))
        .sort((a, b) => {
          const ta = timestampAMs(a.cerradaEn) || timestampAMs(a.creadaEn);
          const tb = timestampAMs(b.cerradaEn) || timestampAMs(b.creadaEn);
          return tb - ta;
        });
      callback(lista);
    },
    (err) => {
      if (onError) onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, 'paradas');
      } catch {
        // Logged
      }
    }
  );
}

export function suscribirseAUsuarios(
  callback: (usuarios: Usuario[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'usuarios'),
    (snap) => {
      const lista = snap.docs
        .map((d) => {
          const data = d.data() as Partial<Usuario>;
          return {
            uid: d.id,
            email: data.email || '',
            nombre: data.nombre || 'Operario',
            rol: (data.rol as RolUsuario) || 'operario',
            activo: Boolean(data.activo),
          };
        })
        .sort((a, b) => Number(a.activo) - Number(b.activo));
      callback(lista);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function actualizarUsuarioAdmin(
  uid: string,
  cambios: { activo?: boolean; rol?: RolUsuario }
): Promise<void> {
  const path = `usuarios/${uid}`;
  try {
    await updateDoc(doc(db, 'usuarios', uid), cambios);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function leerPendientesDeParada(paradaId: string) {
  const path = `paradas/${paradaId}/registros`;
  try {
    const q = query(
      collection(db, 'paradas', paradaId, 'registros'),
      where('pendiente', '==', true)
    );
    const snap = await getDocs(q);
    const mapa: Record<
      string,
      {
        origen: 'parada';
        detalle: string;
        nombre: string;
        actualizadoEn: Registro['actualizadoEn'];
      }
    > = {};
    for (const d of snap.docs) {
      const data = d.data() as Registro;
      mapa[d.id] = {
        origen: 'parada',
        detalle: data.detalle || 'Sin detalle',
        nombre: data.nombre || '',
        actualizadoEn: data.actualizadoEn || null,
      };
    }
    return mapa;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function leerRegistrosDeParada(
  paradaId: string
): Promise<Record<string, Registro>> {
  const path = `paradas/${paradaId}/registros`;
  try {
    const snap = await getDocs(collection(db, 'paradas', paradaId, 'registros'));
    const mapa: Record<string, Registro> = {};
    for (const d of snap.docs) {
      const data = d.data() as Registro;
      mapa[d.id] = {
        ...data,
        puntoId: data.puntoId || d.id,
      };
    }
    return mapa;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function importarMaestra(
  fuente?: MaestraJson
): Promise<{ equipos: number; puntosNuevos: number }> {
  const dataMaestra = fuente || (maestraDefaultJson as MaestraJson);
  if (
    !dataMaestra ||
    !Array.isArray(dataMaestra.equipos) ||
    !Array.isArray(dataMaestra.puntos)
  ) {
    throw new Error('El archivo maestra.json no tiene el formato esperado.');
  }

  try {
    const existentesSnap = await getDocs(collection(db, 'puntos'));
    const existentes = new Set(existentesSnap.docs.map((d) => d.id));

    const operaciones = [
      ...dataMaestra.equipos.map((eq) => ({
        ref: doc(db, 'equipos', eq.clave),
        data: {
          clave: eq.clave,
          nombre: eq.nombre,
          sector: eq.sector,
          planta: eq.planta || 'Línea 1',
          sapCodigo: eq.sapCodigo ?? null,
          sapCruce: eq.sapCruce || 'Sin código SAP',
          orden: eq.orden,
        },
        merge: true,
      })),
      ...dataMaestra.puntos
        .filter((p) => !existentes.has(p.id))
        .map((p) => ({
          ref: doc(db, 'puntos', p.id),
          data: {
            id: p.id,
            equipo: p.equipo,
            orden: p.orden,
            subconjunto: p.subconjunto || 'General',
            componente: p.componente || p.etiqueta,
            etiqueta: p.etiqueta,
            comentarioAnterior: p.comentarioAnterior || '',
            pendienteHeredado: Boolean(p.pendienteHeredado),
            activo: p.activo !== false,
          },
          merge: false,
        })),
    ];

    for (let i = 0; i < operaciones.length; i += 500) {
      const batch = writeBatch(db);
      for (const op of operaciones.slice(i, i + 500)) {
        if (op.merge) {
          batch.set(op.ref, op.data, { merge: true });
        } else {
          batch.set(op.ref, op.data);
        }
      }
      await batch.commit();
    }

    return {
      equipos: dataMaestra.equipos.length,
      puntosNuevos: dataMaestra.puntos.filter((p) => !existentes.has(p.id))
        .length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'equipos/puntos');
  }
}

export async function crearParada(nombre: string): Promise<string> {
  const nombreLimpio = (nombre || '').trim().slice(0, 80);
  if (!nombreLimpio) {
    throw new Error('Ingresá un nombre para la parada.');
  }

  try {
    const abiertas = await getDocs(
      query(collection(db, 'paradas'), where('estado', '==', 'abierta'))
    );
    if (!abiertas.empty) {
      throw new Error(
        'Ya existe una parada abierta. Cerrala antes de abrir otra.'
      );
    }

    const slug =
      nombreLimpio
        .toUpperCase()
        .replace(/[^A-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'PARADA';
    const id = `${slug}-${Date.now().toString(36)}`;

    await setDoc(doc(db, 'paradas', id), {
      nombre: nombreLimpio,
      linea: 'L1',
      estado: 'abierta',
      creadaEn: serverTimestamp(),
      cerradaEn: null,
    });

    return id;
  } catch (err) {
    if (err instanceof Error && err.message.includes('Ya existe una parada')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, 'paradas');
  }
}

export async function cerrarParada(
  paradaId: string,
  puntos: Punto[],
  registros: Record<string, Registro>
): Promise<void> {
  const path = `paradas/${paradaId}`;
  try {
    const resumen = calcularResumenParada(puntos, registros);
    await updateDoc(doc(db, 'paradas', paradaId), {
      estado: 'cerrada',
      cerradaEn: serverTimestamp(),
      resumen,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function borrarParadaCerrada(paradaId: string): Promise<void> {
  const path = `paradas/${paradaId}`;
  try {
    const regsSnap = await getDocs(
      collection(db, 'paradas', paradaId, 'registros')
    );
    const fotosSnap = await getDocs(
      collection(db, 'paradas', paradaId, 'fotos')
    );
    const docs = [...regsSnap.docs, ...fotosSnap.docs];
    for (let i = 0; i < docs.length; i += 500) {
      const batch = writeBatch(db);
      for (const d of docs.slice(i, i + 500)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'paradas', paradaId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function editarEtiquetaPunto(
  puntoId: string,
  nuevaEtiqueta: string
): Promise<void> {
  const texto = (nuevaEtiqueta || '').trim().slice(0, 160);
  if (!texto) {
    throw new Error('La etiqueta no puede quedar vacía.');
  }
  try {
    await updateDoc(doc(db, 'puntos', puntoId), {
      etiqueta: texto,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `puntos/${puntoId}`);
  }
}

export async function cambiarEstadoPunto(
  puntoId: string,
  activo: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'puntos', puntoId), {
      activo: Boolean(activo),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `puntos/${puntoId}`);
  }
}

export function calcularSiguienteIdPunto(
  equipoClave: string,
  puntosDelEquipo: Punto[]
): { id: string; orden: number } {
  let maxNum = 0;
  let maxOrden = 0;
  for (const p of puntosDelEquipo) {
    const partes = String(p.id || '').split('-');
    const num = parseInt(partes[partes.length - 1], 10);
    if (Number.isFinite(num) && num > maxNum) maxNum = num;
    if (typeof p.orden === 'number' && p.orden > maxOrden) maxOrden = p.orden;
  }
  const siguienteNum = maxNum + 1;
  return {
    id: `L1-${equipoClave}-${String(siguienteNum).padStart(3, '0')}`,
    orden: maxOrden + 1,
  };
}

export async function agregarPunto(
  equipoClave: string,
  { etiqueta, subconjunto }: { etiqueta: string; subconjunto?: string }
): Promise<string> {
  const etiquetaLimpia = (etiqueta || '').trim().slice(0, 160);
  if (!etiquetaLimpia) {
    throw new Error('Ingresá el nombre o etiqueta del punto.');
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'puntos'), where('equipo', '==', equipoClave))
    );
    const existentes = snap.docs.map((d) => d.data() as Punto);
    const { id, orden } = calcularSiguienteIdPunto(equipoClave, existentes);

    await setDoc(doc(db, 'puntos', id), {
      id,
      equipo: equipoClave,
      orden,
      subconjunto: (subconjunto || '').trim().slice(0, 120) || 'General',
      componente: etiquetaLimpia,
      etiqueta: etiquetaLimpia,
      comentarioAnterior: '',
      pendienteHeredado: false,
      activo: true,
    });

    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'puntos');
  }
}

export interface EquipoInput {
  clave: string;
  nombre: string;
  sector: string;
  planta: string;
  sapCodigo: string | number | null;
  sapCruce: SapCruce;
  grupoId?: string | null;
}

const SAP_CRUCES_VALIDOS: SapCruce[] = [
  'Directo',
  'A confirmar',
  'Sin código SAP',
];

function normalizarClaveEquipo(raw: string): string {
  return (raw || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

function normalizarGrupoId(raw?: string | null): string | null {
  if (!raw) return null;
  const limpio = String(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return limpio || null;
}

function normalizarSapCodigo(
  valor: string | number | null | undefined
): number | null {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  const num = Number(texto);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('El código SAP debe ser un número válido.');
  }
  return Math.trunc(num);
}

export async function agregarEquipo(
  datos: EquipoInput,
  equiposExistentes: Equipo[]
): Promise<string> {
  const clave = normalizarClaveEquipo(datos.clave);
  if (!clave) {
    throw new Error(
      'Ingresá una clave corta válida (solo letras, números, guión o guión bajo).'
    );
  }
  if (equiposExistentes.some((e) => e.clave.toUpperCase() === clave)) {
    throw new Error(`Ya existe un equipo con la clave "${clave}".`);
  }

  const nombre = (datos.nombre || '').trim().slice(0, 120);
  if (!nombre) {
    throw new Error('Ingresá el nombre del equipo.');
  }

  const sector = (datos.sector || '').trim().slice(0, 60);
  if (!sector) {
    throw new Error('Ingresá o elegí el sector físico.');
  }

  const planta = (datos.planta || '').trim().slice(0, 60) || 'S/D';
  const sapCodigo = normalizarSapCodigo(datos.sapCodigo);
  const sapCruce: SapCruce =
    sapCodigo === null
      ? 'Sin código SAP'
      : SAP_CRUCES_VALIDOS.includes(datos.sapCruce) &&
        datos.sapCruce !== 'Sin código SAP'
      ? datos.sapCruce
      : 'A confirmar';
  const grupoId = normalizarGrupoId(datos.grupoId);

  let maxOrden = 0;
  for (const eq of equiposExistentes) {
    if (typeof eq.orden === 'number' && eq.orden > maxOrden) {
      maxOrden = eq.orden;
    }
  }

  const payload: Equipo = {
    clave,
    nombre,
    sector,
    planta,
    sapCodigo,
    sapCruce,
    orden: maxOrden + 1,
    grupoId,
  };

  try {
    await setDoc(doc(db, 'equipos', clave), payload);
    return clave;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `equipos/${clave}`);
  }
}

export async function editarEquipo(
  clave: string,
  datos: Omit<EquipoInput, 'clave'>,
  ordenActual: number
): Promise<void> {
  const nombre = (datos.nombre || '').trim().slice(0, 120);
  if (!nombre) {
    throw new Error('El nombre del equipo no puede quedar vacío.');
  }

  const sector = (datos.sector || '').trim().slice(0, 60);
  if (!sector) {
    throw new Error('El sector físico no puede quedar vacío.');
  }

  const planta = (datos.planta || '').trim().slice(0, 60) || 'S/D';
  const sapCodigo = normalizarSapCodigo(datos.sapCodigo);
  const sapCruce: SapCruce =
    sapCodigo === null
      ? 'Sin código SAP'
      : SAP_CRUCES_VALIDOS.includes(datos.sapCruce) &&
        datos.sapCruce !== 'Sin código SAP'
      ? datos.sapCruce
      : 'A confirmar';
  const grupoId = normalizarGrupoId(datos.grupoId);

  const payload: Equipo = {
    clave,
    nombre,
    sector,
    planta,
    sapCodigo,
    sapCruce,
    orden: Number.isFinite(ordenActual) ? ordenActual : 1,
    grupoId,
  };

  try {
    await setDoc(doc(db, 'equipos', clave), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `equipos/${clave}`);
  }
}

export interface GrupoOperativoInput {
  id?: string;
  nombre: string;
  descripcion: string;
  integrantesTexto: string;
  orden?: number;
}

export async function guardarGrupoOperativo(
  datos: GrupoOperativoInput,
  gruposExistentes: { id: string; orden: number }[],
  esNuevo: boolean
): Promise<string> {
  const nombre = (datos.nombre || '').trim().slice(0, 80);
  if (!nombre) {
    throw new Error('Ingresá el nombre del grupo operativo.');
  }

  const id = normalizarGrupoId(datos.id || nombre);
  if (!id) {
    throw new Error(
      'Ingresá un identificador válido para el grupo (letras, números o guión).'
    );
  }

  if (esNuevo && gruposExistentes.some((g) => g.id === id)) {
    throw new Error(`Ya existe un grupo operativo con identificador "${id}".`);
  }

  let maxOrden = 0;
  for (const g of gruposExistentes) {
    if (typeof g.orden === 'number' && g.orden > maxOrden) {
      maxOrden = g.orden;
    }
  }

  const orden =
    typeof datos.orden === 'number' &&
    Number.isFinite(datos.orden) &&
    datos.orden >= 0
      ? Math.trunc(datos.orden)
      : maxOrden + 1;

  const payload: GrupoOperativo = {
    id,
    nombre,
    descripcion: (datos.descripcion || '').trim().slice(0, 240),
    integrantesTexto: (datos.integrantesTexto || '').trim().slice(0, 200),
    orden,
  };

  try {
    await setDoc(doc(db, 'grupos', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      esNuevo ? OperationType.CREATE : OperationType.UPDATE,
      `grupos/${id}`
    );
  }
}
