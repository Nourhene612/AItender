import React from 'react'
import Link from 'next/link'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true }
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      error,
      errorInfo,
    })

    // Log to console in development only
    if (process.env.NODE_ENV === 'development') {
      console.error('Error caught by boundary:', error)
      console.error('Error info:', errorInfo)
    }
  }

  resetErrorBoundary = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    })
  }

  render() {
    if (this.state.hasError) {
      // Use custom fallback if provided, otherwise use default
      if (this.props.fallback) {
        return this.props.fallback(
          this.state.error,
          this.resetErrorBoundary
        )
      }

      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
          <div className="max-w-md w-full text-center">
            {/* Error Icon */}
            <div className="mb-6 flex justify-center">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-red-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            </div>

            {/* Error Message */}
            <h1 className="text-2xl font-bold text-white mb-2">
              Une erreur est survenue
            </h1>
            <p className="text-slate-400 mb-6">
              {this.state.error?.toString() ||
                'Une erreur inattendue s\'est produite. Veuillez réessayer.'}
            </p>

            {/* Buttons */}
            <div className="space-y-3">
              <button
                onClick={this.resetErrorBoundary}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
              >
                Réessayer
              </button>
              <Link
                href="/dashboard"
                className="block w-full bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
              >
                Retour au dashboard
              </Link>
            </div>

            {/* Debug Info (development only) */}
            {process.env.NODE_ENV === 'development' &&
              this.state.errorInfo && (
                <div className="mt-8 pt-6 border-t border-slate-700">
                  <details className="text-start">
                    <summary className="text-sm text-slate-400 cursor-pointer hover:text-slate-300">
                      Détails techniques
                    </summary>
                    <pre className="mt-2 text-xs bg-slate-900 p-3 rounded overflow-auto text-slate-300 max-h-48">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  </details>
                </div>
              )}
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
