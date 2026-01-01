import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

// Pages
import Auth from "./pages/Auth";
import Home from "./pages/Home";
import Map from "./pages/Map";
import Circles from "./pages/Circles";
import Schedule from "./pages/Schedule";
import OAuthCallback from "./pages/OAuthCallback";
import NotFound from "./pages/NotFound";

// Components
import Navigation from "./components/Navigation";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { GuidedTour } from "./components/GuidedTour";
import { DemoModeBanner } from "./components/DemoModeButton";

// Context
import { DemoProvider, useDemo, DEMO_USER } from "./contexts/DemoContext";

// Configure React Query with retry and error handling for demos
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      staleTime: 1000 * 60, // 1 minute
      refetchOnWindowFocus: false,
    },
  },
});

// Protected route wrapper that handles demo mode
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isDemo } = useDemo();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading && !isDemo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/planit_logo.png"
            alt="PlanIt Logo"
            className="h-16 w-auto animate-pulse"
          />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Allow access in demo mode OR if user is authenticated
  if (isDemo || user) {
    return (
      <>
        {isDemo && <DemoModeBanner />}
        <ErrorBoundary showDemoOption>
          {children}
        </ErrorBoundary>
        <Navigation />
      </>
    );
  }

  return <Navigate to="/auth" replace />;
}

// Auth route that allows demo mode entry
function AuthRoute() {
  const { isDemo } = useDemo();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/planit_logo.png"
            alt="PlanIt Logo"
            className="h-16 w-auto animate-pulse"
          />
        </div>
      </div>
    );
  }

  // Redirect to home if already authenticated or in demo mode
  if (user || isDemo) {
    return <Navigate to="/home" replace />;
  }

  return <Auth />;
}

// Main app content with routing
function AppContent() {
  return (
    <BrowserRouter>
      {/* Guided tour overlay */}
      <GuidedTour />
      
      <Routes>
        <Route path="/" element={<AuthRoute />} />
        <Route path="/auth" element={<AuthRoute />} />
        
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/map"
          element={
            <ProtectedRoute>
              <Map />
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/circles"
          element={
            <ProtectedRoute>
              <Circles />
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/schedule"
          element={
            <ProtectedRoute>
              <Schedule />
            </ProtectedRoute>
          }
        />
        
        <Route path="/auth/callback" element={<OAuthCallback />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

const App = () => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <DemoProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <AppContent />
          </TooltipProvider>
        </DemoProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
