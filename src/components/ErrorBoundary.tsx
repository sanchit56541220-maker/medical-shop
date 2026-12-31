import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = parsed.error.includes('permission') || parsed.error.includes('Permission')
          ? `Access denied (${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'database'}). Please sign in with the authorized store owner account.`
          : parsed.error;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f2f7f4] text-[#0f261f] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#d4e4dc] rounded-2xl p-8">
            <h1 className="text-xl font-bold text-[#072e23] mb-2">Something went wrong</h1>
            <p className="text-sm text-[#466159] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 bg-[#0b6b4f] text-white text-sm font-semibold rounded-lg hover:bg-[#08563f] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
