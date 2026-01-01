/**
 * Demo Mode Button - Entry point for demo mode
 * Hidden gesture: 5 taps on logo, or visible button
 */

import { useState, useRef, useCallback } from "react";
import { Play, Database, RefreshCw, LogOut, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useDemo } from "@/contexts/DemoContext";
import { useNavigate } from "react-router-dom";

/**
 * Main Demo Mode Button - Visible on login screen
 */
export function DemoModeButton() {
  const { isDemo, isLoading, enterDemoMode } = useDemo();
  const navigate = useNavigate();
  const [showDialog, setShowDialog] = useState(false);

  const handleEnterDemo = async () => {
    await enterDemoMode();
    setShowDialog(false);
    navigate("/home");
  };

  if (isDemo) return null;

  return (
    <Dialog open={showDialog} onOpenChange={setShowDialog}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          className="gap-2 border-dashed border-accent/50 text-accent hover:bg-accent/10"
        >
          <Play className="w-4 h-4" />
          Try Demo
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Database className="w-5 h-5 text-accent" />
            Demo Mode
          </DialogTitle>
          <DialogDescription>
            Experience PlanIt with pre-loaded sample data. No account required.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 pt-4">
          <Card className="p-4 bg-accent/5 border-accent/20">
            <h4 className="font-medium text-foreground mb-2">What you'll see:</h4>
            <ul className="text-sm text-muted-foreground space-y-1.5">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-accent rounded-full" />
                Sample trips with network overlaps
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-accent rounded-full" />
                AI-powered location predictions
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-accent rounded-full" />
                Interactive map with time slider
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-accent rounded-full" />
                Privacy controls in action
              </li>
            </ul>
          </Card>

          <p className="text-xs text-muted-foreground">
            Demo mode uses sample data only. No real user information is accessed or stored.
          </p>

          <Button 
            className="w-full" 
            onClick={handleEnterDemo}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Loading demo...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Enter Demo Mode
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Hidden Demo Trigger - 5 taps on an element to enter demo mode
 */
export function HiddenDemoTrigger({ children }: { children: React.ReactNode }) {
  const { enterDemoMode } = useDemo();
  const navigate = useNavigate();
  const tapCount = useRef(0);
  const lastTap = useRef(0);

  const handleTap = useCallback(async () => {
    const now = Date.now();
    
    // Reset if more than 1 second since last tap
    if (now - lastTap.current > 1000) {
      tapCount.current = 0;
    }
    
    lastTap.current = now;
    tapCount.current++;

    if (tapCount.current >= 5) {
      tapCount.current = 0;
      await enterDemoMode();
      navigate("/home");
    }
  }, [enterDemoMode, navigate]);

  return (
    <div onClick={handleTap} className="cursor-pointer">
      {children}
    </div>
  );
}

/**
 * Demo Mode Banner - Shows when in demo mode
 */
export function DemoModeBanner() {
  const { isDemo, exitDemoMode, resetDemo, isLoading, startTour } = useDemo();
  const navigate = useNavigate();

  if (!isDemo) return null;

  const handleExit = () => {
    exitDemoMode();
    navigate("/auth");
  };

  return (
    <div className="bg-accent/10 border-b border-accent/20 px-4 py-2">
      <div className="max-w-2xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="bg-accent/20 text-accent border-accent/30">
            <Database className="w-3 h-3 mr-1" />
            Demo Mode
          </Badge>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            Using sample data
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={startTour}
          >
            <Play className="w-3 h-3 mr-1" />
            Tour
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={resetDemo}
            disabled={isLoading}
          >
            <RefreshCw className={`w-3 h-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            Reset
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-destructive hover:text-destructive"
            onClick={handleExit}
          >
            <LogOut className="w-3 h-3 mr-1" />
            Exit
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Demo Settings Panel - For admin/debug purposes
 */
export function DemoSettingsPanel() {
  const { isDemo, demoData, resetDemo, isLoading, error } = useDemo();

  if (!isDemo) return null;

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <Settings className="w-4 h-4 text-muted-foreground" />
        <h3 className="font-medium">Demo Settings</h3>
      </div>

      <div className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Status</span>
          <Badge variant={error ? "destructive" : "default"}>
            {error ? "Error" : "Active"}
          </Badge>
        </div>

        {demoData && (
          <>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Users</span>
              <span>{demoData.users.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Trips</span>
              <span>{demoData.trips.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Overlaps</span>
              <span>{demoData.overlaps?.length || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Predictions</span>
              <span>{demoData.predictions.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Events</span>
              <span>{demoData.events.length}</span>
            </div>
          </>
        )}

        {error && (
          <p className="text-xs text-destructive">{error}</p>
        )}

        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={resetDemo}
          disabled={isLoading}
        >
          {isLoading ? (
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4 mr-2" />
          )}
          Reset Demo Data
        </Button>
      </div>
    </Card>
  );
}

export default DemoModeButton;

