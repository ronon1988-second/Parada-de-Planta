import { useEffect, useMemo, useState } from 'react';
import { combinarGruposOperativos } from '../data/gruposOperativos';
import { timestampAMs } from '../data/maestra';
import {
  configurarContextoRepositorio,
  leerPendientesDeParada,
  suscribirseAGrupos,
  suscribirseAMaestra,
  suscribirseAParadas,
  suscribirseARegistros,
  suscribirseAUsuarios,
} from '../data/repositorio';
import type {
  Equipo,
  GrupoOperativo,
  Parada,
  PendienteHeredadoInfo,
  Punto,
  Registro,
  Usuario,
} from '../types';

export function useDatosPlanta(usuario: Usuario | null) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [puntos, setPuntos] = useState<Punto[]>([]);
  const [gruposFirestore, setGruposFirestore] = useState<GrupoOperativo[]>([]);
  const [paradas, setParadas] = useState<Parada[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargandoMaestra, setCargandoMaestra] = useState(true);
  const [cargandoParadas, setCargandoParadas] = useState(true);
  const [errorDatos, setErrorDatos] = useState('');
  const [registros, setRegistros] = useState<Record<string, Registro>>({});
  const [pendientesEnvio, setPendientesEnvio] = useState(0);
  const [pendientesParadaAnterior, setPendientesParadaAnterior] = useState<{
    paradaNombre: string;
    mapa: Record<
      string,
      {
        origen: 'parada';
        detalle: string;
        nombre: string;
        actualizadoEn: Registro['actualizadoEn'];
      }
    >;
  } | null>(null);

  const activo = Boolean(usuario?.activo);
  const esAdmin = activo && usuario?.rol === 'admin';

  useEffect(() => {
    if (!activo) {
      setEquipos([]);
      setPuntos([]);
      setGruposFirestore([]);
      setParadas([]);
      setCargandoMaestra(false);
      setCargandoParadas(false);
      setErrorDatos('');
      return;
    }

    setCargandoMaestra(true);
    setCargandoParadas(true);
    setErrorDatos('');
    let tieneEq = false;
    let tienePt = false;

    const onError = () => {
      setErrorDatos('Error al leer datos desde Firestore. Revisá tu conexión.');
      setCargandoMaestra(false);
      setCargandoParadas(false);
    };

    const unsubMaestra = suscribirseAMaestra(
      (eqs) => {
        setEquipos(eqs);
        tieneEq = true;
        if (tienePt) setCargandoMaestra(false);
      },
      (pts) => {
        setPuntos(pts);
        tienePt = true;
        if (tieneEq) setCargandoMaestra(false);
      },
      onError
    );

    const unsubParadas = suscribirseAParadas((lista) => {
      setParadas(lista);
      setCargandoParadas(false);
    }, onError);

    const unsubGrupos = suscribirseAGrupos(
      (lista) => setGruposFirestore(lista),
      () => {}
    );

    return () => {
      unsubMaestra();
      unsubParadas();
      unsubGrupos();
    };
  }, [activo]);

  useEffect(() => {
    if (!esAdmin) {
      setUsuarios([]);
      return;
    }
    return suscribirseAUsuarios(
      (lista) => setUsuarios(lista),
      () => {}
    );
  }, [esAdmin]);

  const paradaAbierta = useMemo(() => {
    const abiertas = paradas.filter((p) => p.estado === 'abierta');
    if (!abiertas.length) return null;
    return abiertas.sort(
      (a, b) => timestampAMs(b.creadaEn) - timestampAMs(a.creadaEn)
    )[0];
  }, [paradas]);

  const ultimaParadaCerrada = useMemo(() => {
    const cerradas = paradas.filter((p) => p.estado === 'cerrada');
    if (!cerradas.length) return null;
    return cerradas.sort((a, b) => {
      const tb = timestampAMs(b.cerradaEn) || timestampAMs(b.creadaEn);
      const ta = timestampAMs(a.cerradaEn) || timestampAMs(a.creadaEn);
      return tb - ta;
    })[0];
  }, [paradas]);

  useEffect(() => {
    if (!activo || !paradaAbierta?.id || !usuario) {
      configurarContextoRepositorio({ paradaId: null, usuario: null });
      setRegistros({});
      setPendientesEnvio(0);
      return;
    }

    configurarContextoRepositorio({
      paradaId: paradaAbierta.id,
      usuario,
    });

    return suscribirseARegistros(
      paradaAbierta.id,
      (estado) => {
        setRegistros(estado.registros);
        setPendientesEnvio(estado.pendientesEnvio);
      },
      () => {
        setErrorDatos(
          'No se pudieron sincronizar los registros en tiempo real.'
        );
      }
    );
  }, [activo, paradaAbierta?.id, usuario]);

  useEffect(() => {
    let cancelado = false;

    if (
      !activo ||
      cargandoParadas ||
      !paradaAbierta?.id ||
      !ultimaParadaCerrada?.id
    ) {
      setPendientesParadaAnterior(null);
      return;
    }

    leerPendientesDeParada(ultimaParadaCerrada.id)
      .then((mapa) => {
        if (!cancelado) {
          setPendientesParadaAnterior({
            paradaNombre: ultimaParadaCerrada.nombre,
            mapa,
          });
        }
      })
      .catch(() => {
        if (!cancelado) {
          setPendientesParadaAnterior({
            paradaNombre: ultimaParadaCerrada.nombre,
            mapa: {},
          });
        }
      });

    return () => {
      cancelado = true;
    };
  }, [
    activo,
    cargandoParadas,
    paradaAbierta?.id,
    ultimaParadaCerrada?.id,
    ultimaParadaCerrada?.nombre,
  ]);

  const pendientesHeredados = useMemo<Record<string, PendienteHeredadoInfo>>(() => {
    if (ultimaParadaCerrada && pendientesParadaAnterior) {
      const salida: Record<string, PendienteHeredadoInfo> = {};
      for (const [id, item] of Object.entries(pendientesParadaAnterior.mapa)) {
        salida[id] = {
          ...item,
          paradaNombre: pendientesParadaAnterior.paradaNombre,
        };
      }
      return salida;
    }

    if (!cargandoParadas && !ultimaParadaCerrada) {
      const salida: Record<string, PendienteHeredadoInfo> = {};
      for (const p of puntos) {
        if (
          p.activo !== false &&
          p.pendienteHeredado &&
          p.comentarioAnterior
        ) {
          salida[p.id] = {
            origen: 'maestra',
            paradaNombre: '',
            detalle: p.comentarioAnterior,
            nombre: '',
            actualizadoEn: null,
          };
        }
      }
      return salida;
    }

    return {};
  }, [ultimaParadaCerrada, pendientesParadaAnterior, cargandoParadas, puntos]);

  const gruposOperativos = useMemo(
    () => combinarGruposOperativos(gruposFirestore),
    [gruposFirestore]
  );

  return {
    equipos,
    puntos,
    gruposOperativos,
    paradas,
    usuarios,
    paradaAbierta,
    cargandoMaestra,
    cargandoParadas,
    errorDatos,
    registros,
    pendientesEnvio,
    pendientesHeredados,
  };
}
