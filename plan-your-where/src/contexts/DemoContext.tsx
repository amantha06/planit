/**
 * Demo Mode Context - Provides demo data and controls throughout the app
 * Enables reliable demos without real user data
 */

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useToast } from "@/hooks/use-toast";

const AI_BACKEND_URL = import.meta.env.VITE_AI_BACKEND_URL || "http://localhost:8000";

// Demo user info
export const DEMO_USER = {
  id: "demo-user-00000000-0000-0000-0000-000000000001",
  email: "alex@planit-demo.com",
  name: "Alex Chen",
};

export const DEMO_TOKEN = "demo-auth-token-planit-2024";

// Types
export interface DemoNotification {
  id: string;
  type: "network_overlap" | "friend_request" | "prediction_ready" | "trip_reminder";
  title: string;
  message: string;
  data?: Record<string, any>;
  is_read: boolean;
  created_at: string;
}

export interface DemoOverlap {
  overlap_city: string;
  overlap_start: string;
  overlap_end: string;
  overlap_days: number;
  contact_email: string;
  contact_name?: string;
}

export interface DemoData {
  users: any[];
  circles: any[];
  circle_members: any[];
  friends: any[];
  trips: any[];
  events: any[];
  locations: any[];
  predictions: any[];
  sharing_preferences: any[];
  notifications: DemoNotification[];
  overlaps: DemoOverlap[];
}

interface DemoContextValue {
  // State
  isDemo: boolean;
  demoData: DemoData | null;
  isLoading: boolean;
  error: string | null;
  
  // Notifications
  notifications: DemoNotification[];
  unreadCount: number;
  
  // Privacy simulator
  privacySettings: {
    shareLiveLocation: boolean;
    sharePredictions: boolean;
    requireApproval: boolean;
    locationGranularity: "exact" | "neighborhood" | "city";
  };
  
  // Actions
  enterDemoMode: () => Promise<void>;
  exitDemoMode: () => void;
  resetDemo: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  addNotification: (notification: Omit<DemoNotification, "id" | "created_at">) => void;
  updatePrivacySettings: (settings: Partial<DemoContextValue["privacySettings"]>) => void;
  
  // Tour
  tourStep: number;
  tourActive: boolean;
  startTour: () => void;
  nextTourStep: () => void;
  prevTourStep: () => void;
  skipTour: () => void;
  completeTour: () => void;
}

const DemoContext = createContext<DemoContextValue | undefined>(undefined);

const DEMO_STORAGE_KEY = "planit_demo_mode";
const TOUR_COMPLETED_KEY = "planit_tour_completed";

export function DemoProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  
  // Core state
  const [isDemo, setIsDemo] = useState(() => {
    return localStorage.getItem(DEMO_STORAGE_KEY) === "true";
  });
  const [demoData, setDemoData] = useState<DemoData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Notifications state
  const [notifications, setNotifications] = useState<DemoNotification[]>([]);
  
  // Privacy simulator state
  const [privacySettings, setPrivacySettings] = useState({
    shareLiveLocation: true,
    sharePredictions: true,
    requireApproval: true,
    locationGranularity: "exact" as const,
  });
  
  // Tour state
  const [tourStep, setTourStep] = useState(0);
  const [tourActive, setTourActive] = useState(false);
  
  // Computed
  const unreadCount = notifications.filter(n => !n.is_read).length;
  
  // Load demo data on mount if in demo mode
  useEffect(() => {
    if (isDemo && !demoData) {
      loadDemoData();
    }
  }, [isDemo]);
  
  // Load demo data from backend
  const loadDemoData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`${AI_BACKEND_URL}/demo/bootstrap`);
      
      if (!response.ok) {
        throw new Error("Failed to load demo data");
      }
      
      const data = await response.json();
      setDemoData(data);
      setNotifications(data.notifications || []);
      
      console.log("✅ Demo mode loaded:", {
        users: data.users?.length,
        trips: data.trips?.length,
        overlaps: data.overlaps?.length,
        predictions: data.predictions?.length,
      });
    } catch (err: any) {
      console.error("Error loading demo data:", err);
      setError(err.message);
      
      // Fallback: Use minimal local demo data
      setDemoData(getMinimalDemoData());
      setNotifications(getMinimalDemoData().notifications);
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  // Enter demo mode
  const enterDemoMode = useCallback(async () => {
    setIsDemo(true);
    localStorage.setItem(DEMO_STORAGE_KEY, "true");
    await loadDemoData();
    
    toast({
      title: "Demo Mode Activated",
      description: "You're now viewing demo data. No real user data is used.",
    });
    
    // Start tour if not completed before
    const tourCompleted = localStorage.getItem(TOUR_COMPLETED_KEY);
    if (!tourCompleted) {
      setTourActive(true);
      setTourStep(0);
    }
  }, [loadDemoData, toast]);
  
  // Exit demo mode
  const exitDemoMode = useCallback(() => {
    setIsDemo(false);
    setDemoData(null);
    setNotifications([]);
    localStorage.removeItem(DEMO_STORAGE_KEY);
    
    toast({
      title: "Demo Mode Deactivated",
      description: "Returning to normal mode.",
    });
  }, [toast]);
  
  // Reset demo data
  const resetDemo = useCallback(async () => {
    setIsLoading(true);
    
    try {
      const response = await fetch(`${AI_BACKEND_URL}/demo/reset`, {
        method: "POST",
      });
      
      if (!response.ok) {
        throw new Error("Failed to reset demo");
      }
      
      await loadDemoData();
      
      toast({
        title: "Demo Reset",
        description: "Demo data has been reset to initial state.",
      });
    } catch (err: any) {
      console.error("Error resetting demo:", err);
      setError(err.message);
      
      toast({
        title: "Reset Failed",
        description: "Using cached demo data instead.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [loadDemoData, toast]);
  
  // Mark notification as read
  const markNotificationRead = useCallback((id: string) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, is_read: true } : n)
    );
  }, []);
  
  // Add new notification (for demo simulations)
  const addNotification = useCallback((notification: Omit<DemoNotification, "id" | "created_at">) => {
    const newNotification: DemoNotification = {
      ...notification,
      id: `notif-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    
    setNotifications(prev => [newNotification, ...prev]);
    
    toast({
      title: notification.title,
      description: notification.message,
    });
  }, [toast]);
  
  // Update privacy settings
  const updatePrivacySettings = useCallback((settings: Partial<DemoContextValue["privacySettings"]>) => {
    setPrivacySettings(prev => ({ ...prev, ...settings }));
  }, []);
  
  // Tour controls
  const startTour = useCallback(() => {
    setTourActive(true);
    setTourStep(0);
  }, []);
  
  const nextTourStep = useCallback(() => {
    setTourStep(prev => prev + 1);
  }, []);
  
  const prevTourStep = useCallback(() => {
    setTourStep(prev => Math.max(0, prev - 1));
  }, []);
  
  const skipTour = useCallback(() => {
    setTourActive(false);
    localStorage.setItem(TOUR_COMPLETED_KEY, "true");
  }, []);
  
  const completeTour = useCallback(() => {
    setTourActive(false);
    localStorage.setItem(TOUR_COMPLETED_KEY, "true");
    
    toast({
      title: "Tour Complete! 🎉",
      description: "You're ready to explore PlanIt.",
    });
  }, [toast]);
  
  const value: DemoContextValue = {
    isDemo,
    demoData,
    isLoading,
    error,
    notifications,
    unreadCount,
    privacySettings,
    enterDemoMode,
    exitDemoMode,
    resetDemo,
    markNotificationRead,
    addNotification,
    updatePrivacySettings,
    tourStep,
    tourActive,
    startTour,
    nextTourStep,
    prevTourStep,
    skipTour,
    completeTour,
  };
  
  return (
    <DemoContext.Provider value={value}>
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) {
    throw new Error("useDemo must be used within DemoProvider");
  }
  return context;
}

// Minimal fallback data if backend fails
function getMinimalDemoData(): DemoData {
  const now = new Date();
  
  return {
    users: [
      { id: DEMO_USER.id, email: DEMO_USER.email, raw_user_meta_data: { name: DEMO_USER.name } },
    ],
    circles: [
      { id: "demo-circle-1", name: "Tech Network", created_by: DEMO_USER.id },
    ],
    circle_members: [
      { circle_id: "demo-circle-1", user_id: DEMO_USER.id, role: "owner" },
    ],
    friends: [],
    trips: [
      {
        id: "demo-trip-1",
        user_id: DEMO_USER.id,
        title: "TechCrunch Disrupt",
        destination_city: "San Francisco",
        start_date: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        end_date: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000).toISOString(),
        is_public: false,
        share_with_circles: true,
      },
    ],
    events: [
      {
        id: "demo-event-1",
        user_id: DEMO_USER.id,
        title: "Team Standup",
        start_time: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
        end_time: new Date(now.getTime() + 90 * 60 * 1000).toISOString(),
        location_name: "Notion HQ, San Francisco",
        location_latitude: 37.7849,
        location_longitude: -122.4094,
        calendar_source: "planit",
      },
    ],
    locations: [
      {
        user_id: DEMO_USER.id,
        latitude: 37.7849,
        longitude: -122.4094,
        timestamp: now.toISOString(),
        is_predicted: false,
      },
    ],
    predictions: [
      {
        id: "demo-pred-1",
        user_id: DEMO_USER.id,
        predicted_time: new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString(),
        latitude: 37.7849,
        longitude: -122.4094,
        confidence: 95,
        confidence_label: "confirmed",
        location_name: "Notion HQ",
        reasoning: "Based on calendar event: Team Standup",
        is_approved: true,
      },
    ],
    sharing_preferences: [],
    notifications: [
      {
        id: "demo-notif-1",
        type: "network_overlap",
        title: "Network Overlap Detected!",
        message: "Sarah Kim will be in San Francisco. 3 days overlap!",
        is_read: false,
        created_at: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
      },
    ],
    overlaps: [
      {
        overlap_city: "San Francisco",
        overlap_start: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString(),
        overlap_end: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000).toISOString(),
        overlap_days: 3,
        contact_email: "sarah@planit-demo.com",
        contact_name: "Sarah Kim",
      },
    ],
  };
}

