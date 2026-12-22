import React, { useState } from 'react';
import { LogoMarca } from '../components/LogoMarca';
import { obtenerBranding } from '../config/branding';

const ERRORES_FIREBASE: Record<string, string> = {
  'auth/invalid-credential': 'Email o contraseña incorrectos.',
  'auth/user-not-found': 'No existe una cuenta con ese email.',
  'auth/wrong-password': 'Email o contraseña incorrectos.',
  'auth/email-already-in-use': 'Ya existe una cuenta con ese email.',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/invalid-email': 'Ingresá un email válido.',
  'auth/operation-not-allowed':
    'Habilitá Email/Password en Firebase Console → Authentication → Sign-in method, o ingresá con Google.',
  'auth/popup-closed-by-user': 'Se cerró la ventana de Google antes de completar el ingreso.',
};

export function Login({
  destinoPendiente,
  onIniciarSesion,
  onCrearCuenta,
  onIniciarConGoogle,
}: {
  destinoPendiente: string;
  onIniciarSesion: (email: string, password: string) => Promise<void>;
  onCrearCuenta: (
    nombre: string,
    email: string,
    password: string
  ) => Promise<void>;
  onIniciarConGoogle: () => Promise<void>;
}) {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function manejarSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setError('');

    if (modoRegistro && !nombre.trim()) {
      setError('Ingresá tu nombre y apellido.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Completá email y contraseña.');
      return;
    }

    setEnviando(true);
    try {
      if (modoRegistro) {
        await onCrearCuenta(nombre, email, password);
      } else {
        await onIniciarSesion(email, password);
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      setError(
        ERRORES_FIREBASE[code] ||
          'No se pudo ingresar. Verificá los datos y la conexión.'
      );
      setEnviando(false);
    }
  }

  async function manejarGoogle() {
    setError('');
    setEnviando(true);
    try {
      await onIniciarConGoogle();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      setError(
        ERRORES_FIREBASE[code] ||
          'No se pudo ingresar con Google. Verificá tu conexión.'
      );
      setEnviando(false);
    }
  }

  const claveDestino = destinoPendiente?.startsWith('#/equipo/')
    ? destinoPendiente.slice('#/equipo/'.length)
    : '';

  const branding = obtenerBranding();

  return (
    <>
      <div className="brand-auth-head">
        <LogoMarca variante="hero" />
        <h1>{branding.nombreApp}</h1>
        <p className="brand-tagline">{branding.descripcionApp}</p>
        <p className="sub" style={{ marginBottom: 0 }}>
          {claveDestino
            ? `Ingresá para ir directo al equipo ${claveDestino}`
            : modoRegistro
            ? 'Creá tu cuenta de operario'
            : 'Ingresá con tu email y contraseña'}
        </p>
      </div>

      <form className="card" onSubmit={(ev) => void manejarSubmit(ev)}>
        {modoRegistro ? (
          <input
            type="text"
            autoComplete="name"
            placeholder="Nombre y apellido"
            value={nombre}
            onChange={(ev) => setNombre(ev.target.value)}
          />
        ) : null}

        <input
          type="email"
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(ev) => setEmail(ev.target.value)}
        />

        <input
          type="password"
          autoComplete={modoRegistro ? 'new-password' : 'current-password'}
          placeholder="Contraseña"
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
        />

        <p className="err" role="alert">
          {error}
        </p>

        <button type="submit" className="btn pri" disabled={enviando}>
          {enviando
            ? 'Procesando...'
            : modoRegistro
            ? 'Crear cuenta'
            : 'Ingresar'}
        </button>

        <button
          type="button"
          className="btn"
          disabled={enviando}
          onClick={() => {
            setError('');
            setModoRegistro((v) => !v);
          }}
        >
          {modoRegistro
            ? 'Ya tengo cuenta, ingresar'
            : 'Soy nuevo, crear cuenta'}
        </button>

        <button
          type="button"
          className="btn"
          disabled={enviando}
          onClick={() => void manejarGoogle()}
        >
          Ingresar con Google
        </button>
      </form>
    </>
  );
}
