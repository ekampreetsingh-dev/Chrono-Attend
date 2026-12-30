import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('[ChronoAttend ErrorBoundary]', error, info.componentStack);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '50dvh',
            display: 'grid',
            placeItems: 'center',
            padding: 'var(--space-8)',
          }}
        >
          <div className="ca-card" style={{ maxWidth: 460, padding: 'var(--space-6)', textAlign: 'center' }}>
            <AlertTriangle size={28} style={{ color: 'var(--status-error-text)', marginInline: 'auto' }} aria-hidden="true" />
            <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600, marginTop: 'var(--space-3)' }}>
              Unable to display this view
            </h2>
            <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)', marginTop: 'var(--space-2)' }}>
              {this.state.error.message || 'An unexpected rendering issue occurred.'}
            </p>
            <button type="button" onClick={this.reset} className="ca-btn ca-btn-primary" style={{ marginTop: 'var(--space-5)' }}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Retry view</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
