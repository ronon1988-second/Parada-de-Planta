import type { Timestamp } from 'firebase/firestore';
import type {
  Equipo,
  EstadoPunto,
  GrupoOperativo,
  Punto,
  Registro,
  Usuario,
} from '../types';
import {
  calcularEstadisticasEquipo,
  filtrarPuntosParaVista,
  timestampAMs,
} from './maestra';

export type GrupoOperativoId = string;

export interface GrupoOperativoConfig {
  id: GrupoOperativoId;
  nombre: string;
  descripcion: string;
  integrantesFijos: string[];
  incluyeUsuarioActual: boolean;
  orden: number;
  integrantesTexto?: string;
}

export const GRUPOS_OPERATIVOS: GrupoOperativoConfig[] = [
  {
    id: 'envasado',
    nombre: 'Envasado',
    descripcion:
      'Envasadoras Modulus, Alipack y Masipack, sus cargadores, robot y final de línea / armadora de cajas.',
    integrantesFijos: ['Beto'],
    incluyeUsuarioActual: true,
    orden: 1,
    integrantesTexto: 'Beto',
  },
  {
    id: 'laminado-horneado',
    nombre: 'Laminado y Horneado',
    descripcion:
      'Creadora, calibres, plegadora, moldes, hornos, curvas y resto de línea.',
    integrantesFijos: ['Adrián', 'Braian'],
    incluyeUsuarioActual: false,
    orden: 2,
    integrantesTexto: 'Adrián, Braian',
  },
];

function parsearIntegrantes(texto: string): string[] {
  return (texto || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Combina los grupos operativos base con los guardados en Firestore.
 * Si un grupo base fue editado en Firestore, prevalecen sus datos nuevos.
 */
export function combinarGruposOperativos(
  gruposFirestore: GrupoOperativo[]
): GrupoOperativoConfig[] {
  const mapa = new Map<string, GrupoOperativoConfig>();

  for (const base of GRUPOS_OPERATIVOS) {
    mapa.set(base.id, base);
  }

  for (const g of gruposFirestore) {
    const base = mapa.get(g.id);
    const integrantes = parsearIntegrantes(g.integrantesTexto);
    mapa.set(g.id, {
      id: g.id,
      nombre: g.nombre,
      descripcion: g.descripcion || '',
      integrantesFijos: integrantes,
      incluyeUsuarioActual: base ? base.incluyeUsuarioActual : false,
      orden: typeof g.orden === 'number' ? g.orden : 99,
      integrantesTexto: g.integrantesTexto || '',
    });
  }

  return Array.from(mapa.values()).sort((a, b) => a.orden - b.orden);
}

export function obtenerGrupoConfig(
  id?: string | null,
  grupos: GrupoOperativoConfig[] = GRUPOS_OPERATIVOS
): GrupoOperativoConfig | null {
  if (!id) return null;
  return grupos.find((g) => g.id === id) || null;
}

function normalizarTexto(texto: string): string {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const CLAVES_ENVASADO = new Set([
  'ALI',
  'ENV1',
  'ENV2',
  'COD',
  'DET',
  'PES',
  'ENC',
  'CEL',
  'PAL',
  'ROB',
  'ARM',
  'FIN',
]);

const CLAVES_LAMINADO_HORNEADO = new Set([
  'AMA',
  'VOL',
  'PRE',
  'CAL',
  'COR',
  'MOD',
  'CAR',
  'HOR',
  'EXT',
  'ENF',
  'API',
]);

function resolverGrupoAutomatico(equipo: Equipo): string {
  const clave = (equipo.clave || '').toUpperCase().trim();
  const nombre = normalizarTexto(equipo.nombre || '');
  const sector = normalizarTexto(equipo.sector || '');
  const texto = `${normalizarTexto(clave)} ${nombre}`;

  const esHorno =
    nombre.includes('horno') ||
    nombre.includes('vapores') ||
    nombre.includes('enfriamiento');

  if (
    !esHorno &&
    (nombre.includes('modulus') ||
      nombre.includes('masipack') ||
      nombre.includes('alipack') ||
      nombre.includes('envasadora') ||
      nombre.includes('cargador') ||
      nombre.includes('carg.') ||
      nombre.includes('alimentador') ||
      nombre.includes('robot') ||
      nombre.includes('final de linea') ||
      nombre.includes('fin de linea') ||
      nombre.includes('final linea') ||
      nombre.includes('fin linea') ||
      nombre.includes('armadora') ||
      nombre.includes('arm. cajas') ||
      nombre.includes('cajas') ||
      nombre.includes('encajonadora') ||
      nombre.includes('precintadora') ||
      nombre.includes('formadora') ||
      nombre.includes('paletizador') ||
      nombre.includes('pallet') ||
      nombre.includes('codificadora') ||
      nombre.includes('detector') ||
      nombre.includes('controladora de peso'))
  ) {
    return 'envasado';
  }

  if (
    esHorno ||
    nombre.includes('creadora') ||
    nombre.includes('calibre') ||
    nombre.includes('calibradora') ||
    nombre.includes('plegadora') ||
    nombre.includes('molde') ||
    nombre.includes('curva') ||
    nombre.includes('amasadora') ||
    nombre.includes('volcadora') ||
    nombre.includes('prelaminadora') ||
    nombre.includes('cortadora') ||
    nombre.includes('apilador') ||
    nombre.includes('extractor')
  ) {
    return 'laminado-horneado';
  }

  if (
    sector.includes('envas') ||
    sector.includes('empaq') ||
    sector.includes('final') ||
    sector.includes('fin de linea') ||
    sector.includes('robot') ||
    sector.includes('caja') ||
    sector.includes('palet')
  ) {
    return 'envasado';
  }

  if (
    sector.includes('lamin') ||
    sector.includes('horne') ||
    sector.includes('masa') ||
    sector.includes('amas')
  ) {
    return 'laminado-horneado';
  }

  if (CLAVES_ENVASADO.has(clave) || texto.includes('env')) {
    return 'envasado';
  }
  if (CLAVES_LAMINADO_HORNEADO.has(clave)) {
    return 'laminado-horneado';
  }

  return 'laminado-horneado';
}

/**
 * Asocia cada equipo a un grupo operativo sin modificar su sector físico (`equipo.sector`).
 * Si el equipo tiene `grupoId` asignado manualmente y ese grupo existe, prevalece sobre la regla automática.
 */
export function resolverGrupoOperativo(
  equipo: Equipo,
  grupos: GrupoOperativoConfig[] = GRUPOS_OPERATIVOS
): GrupoOperativoId {
  if (equipo.grupoId && grupos.some((g) => g.id === equipo.grupoId)) {
    return equipo.grupoId;
  }

  const auto = resolverGrupoAutomatico(equipo);
  if (grupos.some((g) => g.id === auto)) {
    return auto;
  }

  return grupos[0]?.id || auto;
}

export function obtenerIntegrantesGrupo(
  grupoId: GrupoOperativoId,
  usuario: Usuario | null,
  grupos: GrupoOperativoConfig[] = GRUPOS_OPERATIVOS
): string[] {
  const cfg = obtenerGrupoConfig(grupoId, grupos);
  const nombreUsuario = (usuario?.nombre || '').trim();
  const norm = normalizarTexto(nombreUsuario);

  if (cfg && grupoId !== 'envasado' && grupoId !== 'laminado-horneado') {
    if (cfg.integrantesFijos.length) {
      return cfg.integrantesFijos.map((nombre) => {
        const n = normalizarTexto(nombre);
        return norm && n === norm ? `${nombre} (vos)` : nombre;
      });
    }
    return nombreUsuario ? [`${nombreUsuario} (vos)`] : ['Sin asignar'];
  }

  if (grupoId === 'envasado') {
    const fijos = cfg?.integrantesFijos.length
      ? cfg.integrantesFijos
      : ['Beto'];
    if (fijos.length > 1) {
      return fijos.map((nombre) =>
        norm && normalizarTexto(nombre) === norm ? `${nombre} (vos)` : nombre
      );
    }
    const primero = fijos[0];
    if (!nombreUsuario) {
      return [primero, 'Usuario actual en turno'];
    }
    if (norm === normalizarTexto(primero)) {
      return [`${primero} (vos)`, 'Equipo de Envasado'];
    }
    if (norm.includes('adrian') || norm.includes('braian')) {
      return [primero, 'Operario asignado de Envasado'];
    }
    return [primero, `${nombreUsuario} (vos)`];
  }

  const lista = cfg?.integrantesFijos.length
    ? cfg.integrantesFijos
    : ['Adrián', 'Braian'];
  return lista.map((nombre) => {
    const n = normalizarTexto(nombre);
    return norm && (norm.includes(n) || n.includes(norm))
      ? `${nombre} (vos)`
      : nombre;
  });
}

export interface ActividadOperarioGrupo {
  nombre: string;
  cantidadPuntos: number;
  ultimoEquipoNombre: string;
  ultimoPuntoEtiqueta: string;
  ultimoTimestampMs: number;
  actualizadoEn: Timestamp | null;
}

export interface EstadisticasGrupo {
  grupo: GrupoOperativoConfig;
  equipos: Equipo[];
  totalPuntos: number;
  revisados: number;
  porcentajeInspeccion: number;
  equiposCompletos: number;
  equiposPendientes: number;
  novedades: number;
  pendientesResolucion: number;
  ultimaActividad: {
    nombre: string;
    equipoNombre: string;
    puntoEtiqueta: string;
    estado: EstadoPunto;
    actualizadoEn: Timestamp | null;
  } | null;
  operariosActivos: ActividadOperarioGrupo[];
}

export function calcularEstadisticasGrupo(
  grupo: GrupoOperativoConfig,
  equipos: Equipo[],
  puntosPorEquipo: Record<string, Punto[]>,
  registros: Record<string, Registro>,
  grupos: GrupoOperativoConfig[] = GRUPOS_OPERATIVOS
): EstadisticasGrupo {
  const equiposGrupo = equipos.filter(
    (eq) => resolverGrupoOperativo(eq, grupos) === grupo.id
  );

  let totalPuntos = 0;
  let revisados = 0;
  let equiposCompletos = 0;
  let equiposPendientes = 0;
  let novedades = 0;
  let pendientesResolucion = 0;

  let ultimaActividad: EstadisticasGrupo['ultimaActividad'] = null;
  let ultimoMsGlobal = -1;
  const mapaOperarios = new Map<string, ActividadOperarioGrupo>();

  for (const eq of equiposGrupo) {
    const pts = filtrarPuntosParaVista(
      puntosPorEquipo[eq.clave] || [],
      registros
    );
    const s = calcularEstadisticasEquipo(pts, registros);
    totalPuntos += s.total;
    revisados += s.revisados;
    novedades += s.novedades;
    pendientesResolucion += s.pendientes;

    if (s.total > 0 && s.revisados >= s.total) {
      equiposCompletos++;
    } else {
      equiposPendientes++;
    }

    for (const p of pts) {
      const reg = registros[p.id];
      if (!reg) continue;
      const ms = timestampAMs(reg.actualizadoEn);
      const nombreOp = (reg.nombre || 'Operario').trim();
      const claveOp = reg.uid || normalizarTexto(nombreOp) || 'operario';

      if (ms >= ultimoMsGlobal) {
        ultimoMsGlobal = ms;
        ultimaActividad = {
          nombre: nombreOp,
          equipoNombre: eq.nombre,
          puntoEtiqueta: p.etiqueta,
          estado: reg.estado,
          actualizadoEn: reg.actualizadoEn || null,
        };
      }

      const existente = mapaOperarios.get(claveOp);
      if (!existente) {
        mapaOperarios.set(claveOp, {
          nombre: nombreOp,
          cantidadPuntos: 1,
          ultimoEquipoNombre: eq.nombre,
          ultimoPuntoEtiqueta: p.etiqueta,
          ultimoTimestampMs: ms,
          actualizadoEn: reg.actualizadoEn || null,
        });
      } else {
        existente.cantidadPuntos++;
        if (ms >= existente.ultimoTimestampMs) {
          existente.ultimoTimestampMs = ms;
          existente.ultimoEquipoNombre = eq.nombre;
          existente.ultimoPuntoEtiqueta = p.etiqueta;
          existente.actualizadoEn = reg.actualizadoEn || null;
        }
      }
    }
  }

  const operariosActivos = Array.from(mapaOperarios.values()).sort(
    (a, b) => b.ultimoTimestampMs - a.ultimoTimestampMs
  );

  return {
    grupo,
    equipos: equiposGrupo,
    totalPuntos,
    revisados,
    porcentajeInspeccion: totalPuntos
      ? Math.round((revisados / totalPuntos) * 100)
      : 0,
    equiposCompletos,
    equiposPendientes,
    novedades,
    pendientesResolucion,
    ultimaActividad,
    operariosActivos,
  };
}
