import { BarChart3, History, LayoutGrid } from 'lucide-react';

export type TabPrincipal = 'centro' | 'tablero' | 'historial';

export function BarraNavegacion({ tabActiva }: { tabActiva: TabPrincipal }) {
  return (
    <nav
      className="bnav no-print"
      aria-label="Navegación principal"
    >
      <div className="bnav-grid">
        <a
          href="#/"
          className={`bnav-item ${tabActiva === 'centro' ? 'on' : ''}`}
          aria-current={tabActiva === 'centro' ? 'page' : undefined}
        >
          <LayoutGrid size={20} strokeWidth={2.2} aria-hidden="true" />
          <span>Centro de Trabajo</span>
        </a>

        <a
          href="#/tablero"
          className={`bnav-item ${tabActiva === 'tablero' ? 'on' : ''}`}
          aria-current={tabActiva === 'tablero' ? 'page' : undefined}
        >
          <BarChart3 size={20} strokeWidth={2.2} aria-hidden="true" />
          <span>Tablero</span>
        </a>

        <a
          href="#/historial"
          className={`bnav-item ${tabActiva === 'historial' ? 'on' : ''}`}
          aria-current={tabActiva === 'historial' ? 'page' : undefined}
        >
          <History size={20} strokeWidth={2.2} aria-hidden="true" />
          <span>Historial</span>
        </a>
      </div>
    </nav>
  );
}
