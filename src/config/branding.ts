export interface BrandingConfig {
  empresa: string;
  nombreApp: string;
  descripcionApp: string;
  nombrePlanta: string;
  logoPrincipal: string;
  iconoApp: string;
  colores: {
    primario: string;
    primarioMedio: string;
    primarioClaro: string;
    secundario: string;
    blanco: string;
    fondoClaro: string;
    fondoOscuro: string;
  };
}

/**
 * Identidad visual predeterminada de RC Mant.
 * Estructura preparada para futura personalización por empresa/planta
 * sin modificar la lógica de inspecciones ni Firebase por ahora.
 */
export const BRANDING_DEFAULT: BrandingConfig = {
  empresa: 'Galletitas RC',
  nombreApp: 'RC Mant',
  descripcionApp: 'Control de Trabajos e Inspecciones',
  nombrePlanta: 'Línea 1',
  logoPrincipal: '/branding/rc-mant-logo.png',
  iconoApp: '/branding/pwa-192x192.png',
  colores: {
    primario: '#032966',
    primarioMedio: '#0f3b7d',
    primarioClaro: '#154587',
    secundario: '#e81a19',
    blanco: '#ffffff',
    fondoClaro: '#eef1f5',
    fondoOscuro: '#0d1420',
  },
};

export function obtenerBranding(): BrandingConfig {
  return BRANDING_DEFAULT;
}
