import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '예기치 않은 오류가 발생했습니다.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-light-surface px-4">
          <article className="max-w-md w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md text-center">
            <span className="inline-flex items-center justify-center w-12 h-12 mx-auto rounded-full bg-light-error-container text-light-on-error-container">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                error
              </span>
            </span>
            <h1 className="font-headline text-title-lg text-light-on-surface">
              화면을 불러오는 중 문제가 발생했습니다
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-gutter-lg py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors"
            >
              페이지 새로고침
            </button>
          </article>
        </div>
      );
    }

    return this.props.children;
  }
}
