import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NUMBER 20 ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendly = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message);
      if (parsed && typeof parsed.error === 'string') {
        friendly = `Access error (${parsed.operationType} on ${parsed.path}): ${parsed.error}`;
      }
    } catch {
      // plain text error
    }

    return (
      <div className="min-h-screen bg-[#09080D] text-[#F5F2FA] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#110E18] border border-[#D4AF37]/25 p-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#6D28D9]/20 flex items-center justify-center text-[#E8C964]">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-semibold tracking-wide text-[#F5DF96]">
            Something went wrong
          </h1>
          <p className="text-sm text-[#B8B0C8] break-words">{friendly}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#09080D] text-sm font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reload App
          </button>
        </div>
      </div>
    );
  }
}
