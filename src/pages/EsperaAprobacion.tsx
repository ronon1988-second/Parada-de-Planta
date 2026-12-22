import { LogoMarca } from '../components/LogoMarca';
import { obtenerBranding } from '../config/branding';
import type { Usuario } from '../types';

export function EsperaAprobacion({
  usuario,
  errorAuth,
  onCerrarSesion,
}: {
  usuario: Usuario | null;
  errorAuth: string;
  onCerrarSesion: () => void;
}) {
  const branding = obtenerBranding();

  return (
    <>
      <div className="brand-auth-head">
        <LogoMarca variante="hero" />
        <h1>{branding.nombreApp}</h1>
        <p className="brand-tagline">{branding.descripcionApp}</p>
      </div>
      <div className="card">
        <h2>Cuenta pendiente</h2>
        <p className="sub" style={{ marginTop: '8px' }}>
          Tu cuenta espera aprobación del administrador
        </p>
        {errorAuth ? <p className="err">{errorAuth}</p> : null}
        {usuario ? (
          <p className="note">
            {usuario.nombre} ({usuario.email})
          </p>
        ) : null}
        <button type="button" className="btn" onClick={onCerrarSesion}>
          Cerrar sesión
        </button>
      </div>
    </>
  );
}
