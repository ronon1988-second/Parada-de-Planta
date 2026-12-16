import { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import type { Usuario } from '../types';

export type EstadoAuth = 'cargando' | 'anonimo' | 'pendiente' | 'activo';

const BOOTSTRAPPED_ADMIN_EMAIL = 'maurofbordon@gmail.com';
let registroEnCurso = false;

export function useAuth() {
  const [estado, setEstado] = useState<EstadoAuth>('cargando');
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [errorAuth, setErrorAuth] = useState('');

  useEffect(() => {
    let unsubPerfil: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubPerfil) {
        unsubPerfil();
        unsubPerfil = null;
      }

      if (!user) {
        setUsuario(null);
        setEstado('anonimo');
        return;
      }

      setEstado('cargando');
      const ref = doc(db, 'usuarios', user.uid);

      unsubPerfil = onSnapshot(
        ref,
        { includeMetadataChanges: true },
        async (snap) => {
          if (!snap.exists()) {
            if (!registroEnCurso && !snap.metadata.fromCache) {
              const esAdminBootstrap =
                user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
                user.emailVerified;
              try {
                await setDoc(ref, {
                  nombre:
                    user.displayName ||
                    user.email?.split('@')[0] ||
                    'Operario',
                  email: user.email || '',
                  rol: esAdminBootstrap ? 'admin' : 'operario',
                  activo: esAdminBootstrap,
                });
              } catch {
                setErrorAuth('No se pudo crear el perfil de usuario.');
                setEstado('pendiente');
              }
            }
            return;
          }

          const data = snap.data();
          const perfil: Usuario = {
            uid: user.uid,
            email: user.email || data.email || '',
            nombre: data.nombre || user.email || 'Operario',
            rol: data.rol === 'admin' ? 'admin' : 'operario',
            activo: Boolean(data.activo),
          };
          setErrorAuth('');
          setUsuario(perfil);
          setEstado(perfil.activo ? 'activo' : 'pendiente');
        },
        () => {
          setErrorAuth('No se pudo validar tu perfil en la base de datos.');
          setEstado('pendiente');
        }
      );
    });

    return () => {
      if (unsubPerfil) unsubPerfil();
      unsubAuth();
    };
  }, []);

  async function iniciarSesion(email: string, password: string) {
    setErrorAuth('');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }

  async function crearCuenta(nombre: string, email: string, password: string) {
    setErrorAuth('');
    registroEnCurso = true;
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const nombreLimpio = nombre.trim();
      await updateProfile(cred.user, { displayName: nombreLimpio });
      await setDoc(doc(db, 'usuarios', cred.user.uid), {
        nombre: nombreLimpio,
        email: cred.user.email || email.trim(),
        rol: 'operario',
        activo: false,
      });
    } finally {
      registroEnCurso = false;
    }
  }

  async function iniciarConGoogle() {
    setErrorAuth('');
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }

  async function cerrarSesion() {
    setErrorAuth('');
    await signOut(auth);
  }

  return {
    estado,
    usuario,
    errorAuth,
    iniciarSesion,
    crearCuenta,
    iniciarConGoogle,
    cerrarSesion,
  };
}
