import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
        errorInfo: null,
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error, errorInfo: null };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Uncaught error:', error, errorInfo);
        this.setState({ errorInfo });
    }

    public render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    padding: '2rem',
                    backgroundColor: '#fef2f2',
                    color: '#991b1b',
                    height: '100vh',
                    fontFamily: 'monospace',
                    overflow: 'auto'
                }}>
                    <h1>⚠️ Something went wrong</h1>
                    <div style={{ marginBottom: '1rem' }}>
                        <strong>Error:</strong> {this.state.error?.toString()}
                    </div>
                    <details style={{ whiteSpace: 'pre-wrap', backgroundColor: '#fff', padding: '1rem', borderRadius: '4px' }}>
                        <summary>Component Stack</summary>
                        {this.state.errorInfo?.componentStack}
                    </details>
                    <div style={{ marginTop: '2rem' }}>
                        <strong>Debug Info:</strong>
                        <ul>
                            <li>API URL: {import.meta.env.VITE_API_URL || '(default)'}</li>
                            <li>Mode: {import.meta.env.MODE}</li>
                        </ul>
                    </div>
                    <button
                        onClick={() => window.location.reload()}
                        style={{
                            marginTop: '1rem',
                            padding: '0.5rem 1rem',
                            backgroundColor: '#ef4444',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer'
                        }}
                    >
                        Reload Page
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
