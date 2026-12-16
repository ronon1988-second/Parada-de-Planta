import type { EstadoPunto, Punto, Registro } from '../types';

export const CLASE_ESTADO: Record<EstadoPunto, string> = {
  OK: 'ok',
  Desgaste: 'warn',
  Falla: 'bad',
  'No accesible': 'na',
};

export function BarraProgreso({
  puntos,
  registros,
}: {
  puntos: Punto[];
  registros: Record<string, Registro>;
}) {
  return (
    <div className="strip" aria-hidden="true">
      {puntos.map((p) => {
        const reg = registros[p.id];
        const cl = reg ? CLASE_ESTADO[reg.estado] || '' : '';
        return <i key={p.id} className={cl} />;
      })}
    </div>
  );
}
