/**
 * Guided Tour - Story Mode UI for demos
 * Walks users through key features with highlighted UI targets
 */

import { useEffect, useState, useCallback } from "react";
import { X, ChevronRight, ChevronLeft, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDemo } from "@/contexts/DemoContext";
import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

// Tour step configuration
export interface TourStep {
  id: string;
  title: string;
  description: string;
  target?: string; // CSS selector for highlighted element
  route?: string; // Route to navigate to
  position?: "top" | "bottom" | "left" | "right" | "center";
  action?: "click" | "observe" | "interact";
  highlightPadding?: number;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to PlanIt! 👋",
    description: "Let me show you how to discover when your network will be in the same place as you.",
    route: "/home",
    position: "center",
  },
  {
    id: "network-overlaps",
    title: "Network Overlaps",
    description: "This is the magic ✨ — PlanIt shows when people in your network will be in the same city as you. No more 'I wish I'd known you were in town!'",
    route: "/home",
    target: "[data-tour='overlaps']",
    position: "bottom",
  },
  {
    id: "add-trip",
    title: "Add Your Trips",
    description: "Tell PlanIt where you're going. We'll find connections in your network who'll be there too.",
    route: "/home",
    target: "[data-tour='add-trip']",
    position: "bottom",
    action: "click",
  },
  {
    id: "map-view",
    title: "Interactive Map",
    description: "See your past, present, and future locations on the map. Scrub through time to see predictions.",
    route: "/map",
    position: "center",
  },
  {
    id: "time-slider",
    title: "Time Travel ⏰",
    description: "Use this slider to explore where you (and your network) will be at any time. Slide to the future to see AI predictions.",
    route: "/map",
    target: "[data-tour='time-slider']",
    position: "top",
    action: "interact",
  },
  {
    id: "predictions",
    title: "AI Predictions",
    description: "The colored markers show predicted locations. Solid = confirmed, dashed = likely, dotted = possible.",
    route: "/map",
    target: "[data-tour='predictions']",
    position: "bottom",
  },
  {
    id: "circles",
    title: "Circles",
    description: "Create groups to share location with specific people. You control who sees what.",
    route: "/circles",
    position: "center",
  },
  {
    id: "privacy",
    title: "Privacy Controls",
    description: "You're always in control. Toggle what you share, set time restrictions, and require approval for predictions.",
    route: "/circles",
    target: "[data-tour='privacy']",
    position: "bottom",
  },
  {
    id: "schedule",
    title: "Your Schedule",
    description: "Add events with locations to improve predictions. Connect Google Calendar for automatic sync.",
    route: "/schedule",
    position: "center",
  },
  {
    id: "complete",
    title: "You're All Set! 🎉",
    description: "Start by adding a trip to discover network overlaps. PlanIt gets smarter as you use it.",
    route: "/home",
    position: "center",
  },
];

export function GuidedTour() {
  const { tourActive, tourStep, nextTourStep, prevTourStep, skipTour, completeTour } = useDemo();
  const navigate = useNavigate();
  const location = useLocation();
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);

  const currentStep = TOUR_STEPS[tourStep];
  const isLastStep = tourStep === TOUR_STEPS.length - 1;
  const isFirstStep = tourStep === 0;

  // Navigate to step's route if needed
  useEffect(() => {
    if (!tourActive || !currentStep?.route) return;
    
    if (location.pathname !== currentStep.route) {
      setIsNavigating(true);
      navigate(currentStep.route);
      
      // Wait for navigation to complete
      setTimeout(() => setIsNavigating(false), 300);
    }
  }, [tourActive, tourStep, currentStep, navigate, location.pathname]);

  // Find and highlight target element
  useEffect(() => {
    if (!tourActive || !currentStep?.target || isNavigating) {
      setHighlightRect(null);
      return;
    }

    const findTarget = () => {
      const element = document.querySelector(currentStep.target!);
      if (element) {
        const rect = element.getBoundingClientRect();
        const padding = currentStep.highlightPadding || 8;
        setHighlightRect(new DOMRect(
          rect.x - padding,
          rect.y - padding,
          rect.width + padding * 2,
          rect.height + padding * 2
        ));
      } else {
        setHighlightRect(null);
      }
    };

    // Initial find
    findTarget();

    // Retry a few times in case element isn't rendered yet
    const retries = [100, 300, 500, 1000];
    const timers = retries.map(delay => 
      setTimeout(findTarget, delay)
    );

    // Update on scroll/resize
    window.addEventListener("scroll", findTarget);
    window.addEventListener("resize", findTarget);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", findTarget);
      window.removeEventListener("resize", findTarget);
    };
  }, [tourActive, currentStep, isNavigating]);

  // Keyboard navigation
  useEffect(() => {
    if (!tourActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") skipTour();
      if (e.key === "ArrowRight" && !isLastStep) nextTourStep();
      if (e.key === "ArrowLeft" && !isFirstStep) prevTourStep();
      if (e.key === "Enter" && isLastStep) completeTour();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tourActive, isLastStep, isFirstStep, nextTourStep, prevTourStep, skipTour, completeTour]);

  if (!tourActive || !currentStep) return null;

  // Calculate tooltip position
  const getTooltipStyle = (): React.CSSProperties => {
    if (!highlightRect || currentStep.position === "center") {
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      };
    }

    const margin = 16;
    
    switch (currentStep.position) {
      case "top":
        return {
          bottom: `${window.innerHeight - highlightRect.top + margin}px`,
          left: `${highlightRect.left + highlightRect.width / 2}px`,
          transform: "translateX(-50%)",
        };
      case "bottom":
        return {
          top: `${highlightRect.bottom + margin}px`,
          left: `${highlightRect.left + highlightRect.width / 2}px`,
          transform: "translateX(-50%)",
        };
      case "left":
        return {
          top: `${highlightRect.top + highlightRect.height / 2}px`,
          right: `${window.innerWidth - highlightRect.left + margin}px`,
          transform: "translateY(-50%)",
        };
      case "right":
        return {
          top: `${highlightRect.top + highlightRect.height / 2}px`,
          left: `${highlightRect.right + margin}px`,
          transform: "translateY(-50%)",
        };
      default:
        return {
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
        };
    }
  };

  return (
    <>
      {/* Backdrop overlay */}
      <div 
        className="fixed inset-0 z-[9998] pointer-events-none"
        style={{
          background: highlightRect 
            ? `radial-gradient(circle at ${highlightRect.left + highlightRect.width/2}px ${highlightRect.top + highlightRect.height/2}px, transparent ${Math.max(highlightRect.width, highlightRect.height)/2}px, rgba(0,0,0,0.7) ${Math.max(highlightRect.width, highlightRect.height)/2 + 100}px)`
            : "rgba(0,0,0,0.7)",
        }}
      />

      {/* Highlight ring around target */}
      {highlightRect && (
        <div
          className="fixed z-[9999] pointer-events-none rounded-lg ring-2 ring-primary ring-offset-2 ring-offset-background"
          style={{
            top: highlightRect.top,
            left: highlightRect.left,
            width: highlightRect.width,
            height: highlightRect.height,
          }}
        />
      )}

      {/* Tour tooltip card */}
      <Card
        className={cn(
          "fixed z-[10000] p-5 w-80 shadow-lg animate-fade-in",
          currentStep.position === "center" && "max-w-sm"
        )}
        style={getTooltipStyle()}
      >
        {/* Header with close button */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground bg-secondary px-2 py-0.5 rounded">
              {tourStep + 1} / {TOUR_STEPS.length}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 -mr-2 -mt-2"
            onClick={skipTour}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Content */}
        <h3 className="font-semibold text-foreground mb-2">
          {currentStep.title}
        </h3>
        <p className="text-sm text-muted-foreground mb-4">
          {currentStep.description}
        </p>

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={skipTour}
            className="text-muted-foreground"
          >
            <SkipForward className="w-4 h-4 mr-1" />
            Skip
          </Button>

          <div className="flex gap-2">
            {!isFirstStep && (
              <Button
                variant="outline"
                size="sm"
                onClick={prevTourStep}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
            )}
            
            {isLastStep ? (
              <Button size="sm" onClick={completeTour}>
                Get Started
              </Button>
            ) : (
              <Button size="sm" onClick={nextTourStep}>
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        </div>

        {/* Progress dots */}
        <div className="flex justify-center gap-1 mt-4">
          {TOUR_STEPS.map((_, i) => (
            <div
              key={i}
              className={cn(
                "w-1.5 h-1.5 rounded-full transition-colors",
                i === tourStep ? "bg-primary" : "bg-muted"
              )}
            />
          ))}
        </div>
      </Card>
    </>
  );
}

export default GuidedTour;

