import { useEffect, useState } from 'react';
import { AvisoActualizacion } from './components/AvisoActualizacion';
import { BarraEstado } from './components/BarraEstado';
import { useAuth } from './hooks/useAuth';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useDatosPlanta } from './hooks/useRegistros';
import { Admin } from './pages/Admin';
import { AdminMaestra } from './pages/AdminMaestra';
import { CodigoQR } from './pages/CodigoQR';
import { Equipo } from './pages/Equipo';
import { EsperaAprobacion } from './pages/EsperaAprobacion';
import { DetalleParadaCerrada, Historial } from './pages/Historial';
import { Inicio } from './pages/Inicio';
import { Login } from './pages/Login';
import { Resumen } from './pages/Resumen';
import { Tablero } from './pages/Tablero';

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
  | { vista: 'resumen' }
  | { vista: 'admin' }
  | { vista: 'tablero' }
  | { vista: 'qr' }
  | { vista: 'maestra' }
  | { vista: 'historial' }
  | { vista: 'historial-detalle'; paradaId: string }
  | { vista: 'equipo'; clave: string };

function parsearRuta(hash: string): Ruta {
  const limpio = (hash || '').replace(/^#\/?/, '');
  if (!limpio) return { vista: 'inicio' };
  if (limpio === 'resumen') return { vista: 'resumen' };
  if (limpio === 'admin') return { vista: 'admin' };
  if (limpio === 'tablero') return { vista: 'tablero' };
  if (limpio === 'qr') return { vista: 'qr' };
  if (limpio === 'maestra') return { vista: 'maestra' };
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
    return (
      <main className="wrap">
        <AvisoActualizacion />
        <h1>Parada L1</h1>
        <p className="sub">Verificando sesión...</p>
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

  const ruta = parsearRuta(hash);
  const esAncho = ruta.vista === 'qr' || ruta.vista === 'tablero';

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
          usuario={usuario}
          equipos={equipos}
          puntos={puntos}
          parada={paradaAbierta}
          registros={registros}
        />
      ) : ruta.vista === 'qr' ? (
        <CodigoQR usuario={usuario} equipos={equipos} />
      ) : ruta.vista === 'maestra' ? (
        <AdminMaestra usuario={usuario} equipos={equipos} puntos={puntos} />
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
          parada={paradaAbierta}
          registros={registros}
          pendientesHeredados={pendientesHeredados}
        />
      ) : ruta.vista === 'resumen' ? (
        <Resumen
          equipos={equipos}
          puntos={puntos}
          parada={paradaAbierta}
          registros={registros}
        />
      ) : (
        <Inicio
          usuario={usuario}
          equipos={equipos}
          puntos={puntos}
          parada={paradaAbierta}
          cargandoMaestra={cargandoMaestra}
          registros={registros}
        />
      )}
    </main>
  );
}
