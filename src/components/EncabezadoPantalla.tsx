import { LogoMarca } from './LogoMarca';

export function EncabezadoPantalla({
  eyebrow,
  titulo,
  subtitulo,
  rutaVolver,
  textoVolver,
}: {
  eyebrow: string;
  titulo: string;
  subtitulo?: string;
  rutaVolver?: string;
  textoVolver?: string;
}) {
  return (
    <>
      {rutaVolver && textoVolver ? (
        <a className="back" href={rutaVolver}>
          {textoVolver}
        </a>
      ) : null}
      <div className="ct-brand-bar">
        <LogoMarca variante="header" />
        <div className="ct-brand-text">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="ct-title" style={{ margin: 0 }}>
            {titulo}
          </h1>
          {subtitulo ? <p className="ct-head-sub">{subtitulo}</p> : null}
        </div>
      </div>
    </>
  );
}
