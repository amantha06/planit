/**
 * Error Boundary - Graceful error handling for demos
 * Never shows raw stack traces or blank screens
 */

import { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw, Database, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
  showDemoOption?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    
    // Log to console in development
    console.error("ErrorBoundary caught error:", error);
    console.error("Component stack:", errorInfo.componentStack);
    
    // In production, you'd send to Sentry here
    // if (typeof window !== 'undefined' && (window as any).Sentry) {
    //   (window as any).Sentry.captureException(error, { extra: errorInfo });
    // }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
  };

  handleSwitchToDemo = () => {
    // Dispatch custom event to trigger demo mode
    window.dispatchEvent(new CustomEvent("enterDemoMode"));
    this.handleRetry();
  };

  handleGoHome = () => {
    window.location.href = "/home";
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default error UI
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6">
          <Card className="max-w-md w-full p-6 text-center">
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-warning/10 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-warning" />
            </div>
            
            <h2 className="text-lg font-semibold text-foreground mb-2">
              Something went wrong
            </h2>
            
            <p className="text-sm text-muted-foreground mb-6">
              {this.state.error?.message || "An unexpected error occurred"}
            </p>
            
            <div className="flex flex-col gap-2">
              <Button onClick={this.handleRetry} className="w-full">
                <RefreshCw className="w-4 h-4 mr-2" />
                Try again
              </Button>
              
              {this.props.showDemoOption && (
                <Button 
                  variant="outline" 
                  onClick={this.handleSwitchToDemo}
                  className="w-full"
                >
                  <Database className="w-4 h-4 mr-2" />
                  Switch to demo data
                </Button>
              )}
              
              <Button 
                variant="ghost" 
                onClick={this.handleGoHome}
                className="w-full"
              >
                <Home className="w-4 h-4 mr-2" />
                Go to home
              </Button>
            </div>
            
            {/* Show minimal error info in development */}
            {import.meta.env.DEV && this.state.error && (
              <details className="mt-4 text-left">
                <summary className="text-xs text-muted-foreground cursor-pointer">
                  Technical details
                </summary>
                <pre className="mt-2 p-2 bg-secondary rounded text-xs overflow-auto max-h-32">
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Async Error Fallback - For Suspense/React Query errors
 */
interface AsyncErrorFallbackProps {
  error: Error;
  resetErrorBoundary: () => void;
  showDemoOption?: boolean;
}

export function AsyncErrorFallback({ 
  error, 
  resetErrorBoundary,
  showDemoOption = true
}: AsyncErrorFallbackProps) {
  const handleSwitchToDemo = () => {
    window.dispatchEvent(new CustomEvent("enterDemoMode"));
    resetErrorBoundary();
  };

  return (
    <Card className="p-6 text-center max-w-md mx-auto my-8">
      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
        <AlertTriangle className="w-6 h-6 text-destructive" />
      </div>
      
      <h3 className="font-semibold mb-2">Failed to load data</h3>
      
      <p className="text-sm text-muted-foreground mb-4">
        {error.message || "Network error or server unavailable"}
      </p>
      
      <div className="flex flex-col gap-2">
        <Button onClick={resetErrorBoundary} size="sm">
          <RefreshCw className="w-4 h-4 mr-2" />
          Retry
        </Button>
        
        {showDemoOption && (
          <Button variant="outline" size="sm" onClick={handleSwitchToDemo}>
            <Database className="w-4 h-4 mr-2" />
            Use demo data
          </Button>
        )}
      </div>
    </Card>
  );
}

/**
 * Network Error Card - Inline error display
 */
interface NetworkErrorCardProps {
  message?: string;
  onRetry?: () => void;
  onUseDemo?: () => void;
  isRetrying?: boolean;
}

export function NetworkErrorCard({
  message = "Connection failed",
  onRetry,
  onUseDemo,
  isRetrying = false,
}: NetworkErrorCardProps) {
  return (
    <Card className="p-4 bg-destructive/5 border-destructive/20">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center flex-shrink-0">
          <AlertTriangle className="w-4 h-4 text-destructive" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground text-sm">{message}</p>
          <p className="text-xs text-muted-foreground mt-1">
            Using cached data if available
          </p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          {onRetry && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={onRetry}
              disabled={isRetrying}
            >
              {isRetrying ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                "Retry"
              )}
            </Button>
          )}
          {onUseDemo && (
            <Button variant="secondary" size="sm" onClick={onUseDemo}>
              Demo
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export default ErrorBoundary;

