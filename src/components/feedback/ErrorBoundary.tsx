import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertOctagon } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { api } from '@/services/api';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches render failures so a single broken panel cannot take down the whole
 * operator workspace mid-service. Details are logged to the main-process log file.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    void api.app
      .logRendererError(error.message, `${error.stack ?? ''}\n${info.componentStack ?? ''}`)
      .catch(() => undefined);
  }

  private reload = (): void => {
    this.setState({ error: null });
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;

    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-live-500/15 text-live-400">
          <AlertOctagon size={26} />
        </div>
        <div>
          <h2 className="text-lg font-semibold">This screen hit a problem</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-content-muted">
            The rest of the application is still running, and your songs and service plans are safe.
            Reload the window to continue.
          </p>
          <p className="mt-2 font-mono text-xs text-content-faint">{this.state.error.message}</p>
        </div>
        <Button variant="primary" onClick={this.reload}>
          Reload window
        </Button>
      </div>
    );
  }
}
