import type { Timestamp } from 'firebase/firestore';

export type RolUsuario = 'operario' | 'admin';

export interface Usuario {
  uid: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
}

export type SapCruce = 'Directo' | 'A confirmar' | 'Sin código SAP';

export interface Equipo {
  clave: string;
  nombre: string;
  sector: string;
  planta: string;
  sapCodigo: number | null;
  sapCruce: SapCruce;
  orden: number;
  grupoId?: string | null;
}

export interface GrupoOperativo {
  id: string;
  nombre: string;
  descripcion: string;
  integrantesTexto: string;
  orden: number;
}

export interface Punto {
  id: string;
  equipo: string;
  orden: number;
  subconjunto: string;
  componente: string;
  etiqueta: string;
  comentarioAnterior: string;
  pendienteHeredado: boolean;
  activo?: boolean;
}

export interface MaestraJson {
  linea: string;
  equipos: Equipo[];
  puntos: Punto[];
}

export interface ParadaResumen {
  total: number;
  revisados: number;
  novedades: number;
  pendientes: number;
  cobertura: number;
}

export interface Parada {
  id: string;
  nombre: string;
  linea: 'L1';
  estado: 'abierta' | 'cerrada';
  creadaEn: Timestamp | null;
  cerradaEn: Timestamp | null;
  resumen?: ParadaResumen;
}

export type EstadoPunto = 'OK' | 'Desgaste' | 'Falla' | 'No accesible';
export type AccionPunto = 'Ninguna' | 'Ajustado' | 'Reparado' | 'Cambiado';

export interface Registro {
  puntoId: string;
  equipo: string;
  estado: EstadoPunto;
  accion: AccionPunto;
  observacion?: string;
  codigoRepuesto?: string;
  repuesto: string;
  cantidad: number | null;
  horas?: number | null;
  pendiente: boolean;
  detalle: string;
  tieneFoto?: boolean;
  uid: string;
  nombre: string;
  actualizadoEn: Timestamp | null;
}

export interface RegistroInput {
  equipo: string;
  estado: EstadoPunto;
  accion: AccionPunto;
  observacion?: string;
  codigoRepuesto?: string;
  repuesto: string;
  cantidad: string | number | null;
  horas?: string | number | null;
  pendiente: boolean;
  detalle: string;
  tieneFoto?: boolean;
}

export interface FotoRegistro {
  puntoId: string;
  dataUrl: string;
  ancho: number;
  alto: number;
  bytes: number;
  uid: string;
  nombre: string;
  actualizadoEn: Timestamp | null;
}

export interface PendienteHeredadoInfo {
  origen: 'parada' | 'maestra';
  paradaNombre: string;
  detalle: string;
  nombre: string;
  actualizadoEn: Timestamp | null;
}
