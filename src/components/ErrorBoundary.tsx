import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Something went wrong.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FFF9FB] p-6 text-[#1E1318]">
          <div className="w-full max-w-md rounded-2xl border border-[#F0D5DF] bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-bold text-[#1E1318]">Something went sideways</h1>
            <p className="mt-2 text-sm text-[#6E5660]">
              We hit an unexpected issue loading the storefront. Refreshing usually clears it right
              up.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-[#BE185D] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D]"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
