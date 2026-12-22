import React from 'react';
import { obtenerBranding } from '../config/branding';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Error inesperado en la aplicación.',
    };
  }

  render() {
    if (this.state.hasError) {
      const branding = obtenerBranding();
      return (
        <main className="wrap">
          <h1>{branding.nombreApp}</h1>
          <div className="err-banner" role="alert">
            Ocurrió un problema: {this.state.message}
          </div>
          <button
            type="button"
            className="btn pri"
            onClick={() => window.location.reload()}
          >
            Recargar aplicación
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
