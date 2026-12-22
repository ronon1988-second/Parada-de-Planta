import { obtenerBranding } from '../config/branding';

export type VarianteLogo = 'hero' | 'header' | 'print';

export function LogoMarca({
  variante = 'header',
  className = '',
}: {
  variante?: VarianteLogo;
  className?: string;
}) {
  const branding = obtenerBranding();

  return (
    <div className={`brand-logo-wrap ${variante} ${className}`.trim()}>
      <img
        src={branding.logoPrincipal}
        alt={`${branding.nombreApp} — ${branding.descripcionApp}`}
        className="brand-logo-img"
      />
    </div>
  );
}
