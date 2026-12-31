import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RuntimeErrorPage } from './ErrorPage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  details: string;
  isChunkError: boolean;
}

function isDynamicChunkError(error: Error): boolean {
  const msg = `${error.name} ${error.message}`.toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('loading chunk') ||
    msg.includes('importing a module script failed') ||
    msg.includes('chunkloaderror') ||
    msg.includes("reading 'usestate'") ||
    msg.includes("reading 'useeffect'") ||
    msg.includes("reading 'usecontext'") ||
    msg.includes("reading 'useref'") ||
    msg.includes("reading 'usememo'")
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '', details: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const chunkErr = isDynamicChunkError(error);
    let display = error.message || 'An unexpected error occurred while rendering this page.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        if (parsed.error.includes('Quota exceeded')) {
          display = 'Daily cloud sync quota has been reached. All local document tools remain fully available.';
        } else if (parsed.error.includes('Missing or insufficient permissions')) {
          display = 'Your account session does not have permission for this action. Please sign out and sign in again.';
        } else {
          display = parsed.error;
        }
      }
    } catch {
      // Standard runtime error message
    }
    return {
      hasError: true,
      message: display,
      details: error.stack || error.message || '',
      isChunkError: chunkErr,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '', details: '', isChunkError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <RuntimeErrorPage
          message={this.state.message}
          details={this.state.details}
          isChunkError={this.state.isChunkError}
          onRetry={this.handleReset}
        />
      );
    }

    return this.props.children;
  }
}
