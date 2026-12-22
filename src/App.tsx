import { useEffect, useState } from 'react';
import { AvisoActualizacion } from './components/AvisoActualizacion';
import { BarraEstado } from './components/BarraEstado';
import {
  BarraNavegacion,
  type TabPrincipal,
} from './components/BarraNavegacion';
import { LogoMarca } from './components/LogoMarca';
import { obtenerBranding } from './config/branding';
import { useAuth } from './hooks/useAuth';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useDatosPlanta } from './hooks/useRegistros';
import { Admin, type SeccionAdmin } from './pages/Admin';
import { AdminMaestra, type SeccionMaestra } from './pages/AdminMaestra';
import { CodigoQR } from './pages/CodigoQR';
import { Equipo } from './pages/Equipo';
import { EsperaAprobacion } from './pages/EsperaAprobacion';
import { GrupoActividad, GrupoTrabajo } from './pages/GrupoTrabajo';
import { DetalleParadaCerrada, Historial } from './pages/Historial';
import { Inicio } from './pages/Inicio';
import { Login } from './pages/Login';
import { Resumen } from './pages/Resumen';
import { Tablero } from './pages/Tablero';
import {
  obtenerGrupoConfig,
  type GrupoOperativoConfig,
  type GrupoOperativoId,
} from './data/gruposOperativos';

const DESTINO_KEY = 'parada-l1-destino';

function guardarDestinoSiCorresponde(hash: string) {
  if (hash && hash.startsWith('#/equipo/')) {
    try {
      sessionStorage.setItem(DESTINO_KEY, hash);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
}

function leerDestinoGuardado(): string {
  try {
    return sessionStorage.getItem(DESTINO_KEY) || '';
  } catch {
    return '';
  }
}

function limpiarDestinoGuardado() {
  try {
    sessionStorage.removeItem(DESTINO_KEY);
  } catch {
    // Ignore
  }
}

type Ruta =
  | { vista: 'inicio' }
  | { vista: 'grupo'; grupoId: string }
  | { vista: 'grupo-actividad'; grupoId: string }
  | { vista: 'resumen'; grupoId?: GrupoOperativoId }
  | { vista: 'admin'; seccion: SeccionAdmin }
  | { vista: 'tablero' }
  | { vista: 'qr' }
  | { vista: 'maestra'; seccion: SeccionMaestra; equipoClave?: string }
  | { vista: 'historial' }
  | { vista: 'historial-detalle'; paradaId: string }
  | { vista: 'equipo'; clave: string };

function parsearRuta(
  hash: string,
  grupos: GrupoOperativoConfig[]
): Ruta {
  const limpio = (hash || '').replace(/^#\/?/, '');
  if (!limpio) return { vista: 'inicio' };
  if (limpio === 'resumen') return { vista: 'resumen' };
  if (limpio.startsWith('resumen/')) {
    const id = decodeURIComponent(limpio.slice('resumen/'.length));
    const cfg = obtenerGrupoConfig(id, grupos);
    return cfg ? { vista: 'resumen', grupoId: cfg.id } : { vista: 'resumen' };
  }
  if (limpio.startsWith('grupo/')) {
    const resto = limpio.slice('grupo/'.length);
    if (resto.endsWith('/actividad')) {
      const grupoId = decodeURIComponent(
        resto.slice(0, -'/actividad'.length)
      );
      return { vista: 'grupo-actividad', grupoId };
    }
    const grupoId = decodeURIComponent(resto);
    return { vista: 'grupo', grupoId };
  }
  if (limpio === 'admin') return { vista: 'admin', seccion: 'menu' };
  if (limpio === 'admin/parada') return { vista: 'admin', seccion: 'parada' };
  if (limpio === 'admin/usuarios') return { vista: 'admin', seccion: 'usuarios' };
  if (limpio === 'admin/herramientas') {
    return { vista: 'admin', seccion: 'herramientas' };
  }
  if (limpio === 'admin/importacion') {
    return { vista: 'admin', seccion: 'importacion' };
  }
  if (limpio === 'tablero') return { vista: 'tablero' };
  if (limpio === 'qr') return { vista: 'qr' };
  if (limpio === 'maestra') return { vista: 'maestra', seccion: 'menu' };
  if (limpio === 'maestra/grupos') {
    return { vista: 'maestra', seccion: 'grupos' };
  }
  if (limpio === 'maestra/equipos') {
    return { vista: 'maestra', seccion: 'equipos' };
  }
  if (limpio === 'maestra/puntos') {
    return { vista: 'maestra', seccion: 'puntos' };
  }
  if (limpio.startsWith('maestra/puntos/')) {
    const equipoClave = decodeURIComponent(
      limpio.slice('maestra/puntos/'.length)
    );
    return { vista: 'maestra', seccion: 'puntos', equipoClave };
  }
  if (limpio === 'historial') return { vista: 'historial' };
  if (limpio.startsWith('historial/')) {
    const paradaId = decodeURIComponent(limpio.slice('historial/'.length));
    return { vista: 'historial-detalle', paradaId };
  }
  if (limpio.startsWith('equipo/')) {
    const clave = decodeURIComponent(limpio.slice('equipo/'.length));
    return { vista: 'equipo', clave };
  }
  return { vista: 'inicio' };
}

export default function App() {
  const [hash, setHash] = useState(() => {
    guardarDestinoSiCorresponde(window.location.hash);
    return window.location.hash;
  });

  const {
    estado,
    usuario,
    errorAuth,
    iniciarSesion,
    crearCuenta,
    iniciarConGoogle,
    cerrarSesion,
  } = useAuth();
  const { puedeInstalar, mostrarGuiaIOS, instalar } = useInstallPrompt();

  const {
    equipos,
    puntos,
    gruposOperativos,
    paradas,
    usuarios,
    paradaAbierta,
    cargandoMaestra,
    errorDatos,
    registros,
    pendientesEnvio,
    pendientesHeredados,
  } = useDatosPlanta(estado === 'activo' ? usuario : null);

  useEffect(() => {
    const onHashChange = () => {
      guardarDestinoSiCorresponde(window.location.hash);
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (estado === 'activo') {
      const destino = leerDestinoGuardado();
      if (destino && destino !== window.location.hash) {
        limpiarDestinoGuardado();
        window.location.hash = destino;
      } else if (destino) {
        limpiarDestinoGuardado();
      }
    }
  }, [estado]);

  if (estado === 'cargando') {
    const branding = obtenerBranding();
    return (
      <main className="wrap">
        <AvisoActualizacion />
        <div className="brand-auth-head">
          <LogoMarca variante="hero" />
          <h1>{branding.nombreApp}</h1>
          <p className="brand-tagline">{branding.descripcionApp}</p>
        </div>
        <p className="sub" style={{ textAlign: 'center' }}>
          Verificando sesión...
        </p>
      </main>
    );
  }

  if (estado === 'anonimo') {
    const destino = leerDestinoGuardado();
    return (
      <main className="wrap">
        <AvisoActualizacion />
        <Login
          destinoPendiente={destino}
          onIniciarSesion={iniciarSesion}
          onCrearCuenta={crearCuenta}
          onIniciarConGoogle={iniciarConGoogle}
        />
      </main>
    );
  }

  if (estado === 'pendiente') {
    return (
      <main className="wrap">
        <AvisoActualizacion />
        <EsperaAprobacion
          usuario={usuario}
          errorAuth={errorAuth}
          onCerrarSesion={() => void cerrarSesion()}
        />
      </main>
    );
  }

  const ruta = parsearRuta(hash, gruposOperativos);
  const esAncho = ruta.vista === 'qr' || ruta.vista === 'tablero';
  const tabActiva: TabPrincipal =
    ruta.vista === 'tablero'
      ? 'tablero'
      : ruta.vista === 'historial' || ruta.vista === 'historial-detalle'
      ? 'historial'
      : 'centro';

  return (
    <main className={`wrap ${esAncho ? 'wide' : ''}`}>
      <AvisoActualizacion />

      <BarraEstado
        usuario={usuario}
        parada={paradaAbierta}
        pendientesEnvio={pendientesEnvio}
        puedeInstalar={puedeInstalar}
        mostrarGuiaIOS={mostrarGuiaIOS}
        onInstalar={() => void instalar()}
        onCerrarSesion={() => void cerrarSesion()}
      />

      {errorDatos ? (
        <div className="err-banner no-print" role="alert">
          {errorDatos}
        </div>
      ) : null}

      {ruta.vista === 'admin' ? (
        <Admin
          seccion={ruta.seccion}
          usuario={usuario}
          equipos={equipos}
          puntos={puntos}
          parada={paradaAbierta}
          usuarios={usuarios}
          registros={registros}
          pendientesEnvio={pendientesEnvio}
        />
      ) : ruta.vista === 'tablero' ? (
        <Tablero
          equipos={equipos}
          puntos={puntos}
          grupos={gruposOperativos}
          parada={paradaAbierta}
          registros={registros}
        />
      ) : ruta.vista === 'qr' ? (
        <CodigoQR usuario={usuario} equipos={equipos} />
      ) : ruta.vista === 'maestra' ? (
        <AdminMaestra
          seccion={ruta.seccion}
          equipoClaveInicial={ruta.equipoClave}
          usuario={usuario}
          equipos={equipos}
          puntos={puntos}
          grupos={gruposOperativos}
        />
      ) : ruta.vista === 'historial' ? (
        <Historial paradas={paradas} usuario={usuario} />
      ) : ruta.vista === 'historial-detalle' ? (
        <DetalleParadaCerrada
          paradaId={ruta.paradaId}
          paradas={paradas}
          equipos={equipos}
          puntos={puntos}
          usuario={usuario}
        />
      ) : ruta.vista === 'equipo' ? (
        <Equipo
          clave={ruta.clave}
          equipos={equipos}
          puntos={puntos}
          grupos={gruposOperativos}
          parada={paradaAbierta}
          registros={registros}
          pendientesHeredados={pendientesHeredados}
        />
      ) : ruta.vista === 'grupo' ? (
        <GrupoTrabajo
          grupoId={ruta.grupoId}
          usuario={usuario}
          equipos={equipos}
          puntos={puntos}
          grupos={gruposOperativos}
          parada={paradaAbierta}
          cargandoMaestra={cargandoMaestra}
          registros={registros}
        />
      ) : ruta.vista === 'grupo-actividad' ? (
        <GrupoActividad
          grupoId={ruta.grupoId}
          usuario={usuario}
          equipos={equipos}
          puntos={puntos}
          grupos={gruposOperativos}
          parada={paradaAbierta}
          cargandoMaestra={cargandoMaestra}
          registros={registros}
        />
      ) : ruta.vista === 'resumen' ? (
        <Resumen
          equipos={equipos}
          puntos={puntos}
          grupos={gruposOperativos}
          parada={paradaAbierta}
          registros={registros}
          grupoId={ruta.grupoId}
        />
      ) : (
        <Inicio
          usuario={usuario}
          equipos={equipos}
          puntos={puntos}
          grupos={gruposOperativos}
          parada={paradaAbierta}
          cargandoMaestra={cargandoMaestra}
          registros={registros}
        />
      )}

      <BarraNavegacion tabActiva={tabActiva} />
    </main>
  );
}
