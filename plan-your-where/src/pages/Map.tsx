import { useState, useEffect, useCallback, useMemo } from "react";
import { MapPin, Navigation as NavIcon, Filter, Calendar, ChevronLeft, ChevronRight, Check, AlertCircle, Clock, Eye, EyeOff, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import Map from "react-map-gl";
import { Marker, Popup } from "react-map-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { predictionService, CONFIDENCE_LABELS, type ConfidenceLabel } from "@/services/predictionService";
import { calendarService } from "@/services/calendarService";
import { useToast } from "@/hooks/use-toast";
import { format, isWithinInterval } from "date-fns";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || "pk.eyJ1IjoibWFwYm94IiwiYSI6ImNpejY4NXVycTA2emYycXBndHRqcmZ3N3gifQ.rJcFIG214AriISLbB6B5aw";

// Desaturated map style for calm appearance
const MAP_STYLE = "mapbox://styles/mapbox/light-v11";

// Semantic marker styles based on confidence
const getMarkerStyles = (label: ConfidenceLabel) => {
  const styles = {
    confirmed: {
      bg: "bg-accent",
      border: "border-white",
      borderStyle: "border-2",
      opacity: "opacity-100",
    },
    likely: {
      bg: "bg-accent/80",
      border: "border-white",
      borderStyle: "border-2 border-dashed",
      opacity: "opacity-90",
    },
    possible: {
      bg: "bg-warning",
      border: "border-white",
      borderStyle: "border-2 border-dotted",
      opacity: "opacity-70",
    },
    uncertain: {
      bg: "bg-muted-foreground/50",
      border: "border-white/50",
      borderStyle: "border border-dashed",
      opacity: "opacity-50",
    },
  };
  return styles[label] || styles.uncertain;
};

const MapPage = () => {
  // Time slider: 15-minute intervals (0-95 = 24 hours * 4)
  const currentSliderValue = Math.floor(new Date().getHours() * 4 + new Date().getMinutes() / 15);
  const [timeValue, setTimeValue] = useState(currentSliderValue);
  const [viewState, setViewState] = useState({
    longitude: -122.4194,
    latitude: 37.7749,
    zoom: 12,
  });
  const [selectedLocation, setSelectedLocation] = useState<{
    id?: string;
    latitude: number;
    longitude: number;
    location_name?: string;
    confidence_label?: ConfidenceLabel;
    reasoning?: string;
    is_approved?: boolean;
    user_id?: string;
  } | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [showPredictions, setShowPredictions] = useState(true);
  const [showShared, setShowShared] = useState(true);
  const [showOnlyApproved, setShowOnlyApproved] = useState(false);
  const [showEvents, setShowEvents] = useState(true);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: session } = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session;
    },
  });

  // Convert slider value to time
  const sliderToTime = useCallback((value: number): Date => {
    const hours = Math.floor(value / 4);
    const minutes = (value % 4) * 15;
    const time = new Date();
    time.setHours(hours, minutes, 0, 0);
    if (time < new Date()) {
      time.setDate(time.getDate() + 1);
    }
    return time;
  }, []);

  // Format time for display
  const formatSliderTime = useCallback((value: number): string => {
    const hours = Math.floor(value / 4);
    const minutes = (value % 4) * 15;
    const period = hours >= 12 ? "PM" : "AM";
    const displayHour = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
    return `${displayHour}:${minutes.toString().padStart(2, "0")} ${period}`;
  }, []);

  // Calculate timeline position
  const nowPosition = useMemo(() => {
    return (currentSliderValue / 95) * 100;
  }, [currentSliderValue]);

  const selectedPosition = useMemo(() => {
    return (timeValue / 95) * 100;
  }, [timeValue]);

  const targetTime = useMemo(() => sliderToTime(timeValue), [timeValue, sliderToTime]);
  const isFuture = timeValue > currentSliderValue;
  const isPast = timeValue < currentSliderValue;

  // Get current location
  const { data: currentLocation } = useQuery({
    queryKey: ["currentLocation", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return null;
      const { data } = await supabase
        .from("locations")
        .select("*")
        .eq("user_id", session.user.id)
        .eq("is_predicted", false)
        .order("timestamp", { ascending: false })
        .limit(1)
        .single();
      return data;
    },
    enabled: !!session?.user?.id,
  });

  // Get past locations (historical) for selected time
  const { data: pastLocations } = useQuery({
    queryKey: ["pastLocations", session?.user?.id, targetTime.toISOString()],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      const timeStart = new Date(targetTime.getTime() - 60 * 60 * 1000);
      const timeEnd = new Date(targetTime.getTime() + 60 * 60 * 1000);
      
      const { data } = await supabase
        .from("locations")
        .select("*")
        .eq("user_id", session.user.id)
        .eq("is_predicted", false)
        .gte("timestamp", timeStart.toISOString())
        .lte("timestamp", timeEnd.toISOString())
        .order("timestamp", { ascending: false });
      
      return data || [];
    },
    enabled: !!session?.user?.id && isPast,
  });

  // Get predictions for selected time (future)
  const { data: predictions } = useQuery({
    queryKey: ["predictions", session?.user?.id, targetTime.toISOString(), showOnlyApproved],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      return await predictionService.getPredictions(
        session.user.id,
        new Date(targetTime.getTime() - 30 * 60 * 1000),
        new Date(targetTime.getTime() + 30 * 60 * 1000),
        showOnlyApproved
      );
    },
    enabled: !!session?.user?.id && isFuture,
  });

  // Get calendar events with locations for selected time
  const { data: calendarEvents } = useQuery({
    queryKey: ["calendarEvents", session?.user?.id, targetTime.toISOString()],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      const timeStart = new Date(targetTime.getTime() - 2 * 60 * 60 * 1000); // 2 hours before
      const timeEnd = new Date(targetTime.getTime() + 2 * 60 * 60 * 1000); // 2 hours after
      
      try {
        const events = await calendarService.getEvents(
          session.user.id,
          timeStart,
          timeEnd
        );
        // Only return events that have location data
        return events.filter(
          (e) => e.location_latitude && e.location_longitude
        );
      } catch (error) {
        console.error("Error fetching calendar events:", error);
        return [];
      }
    },
    enabled: !!session?.user?.id,
  });

  // Get pending approvals
  const { data: pendingApprovals } = useQuery({
    queryKey: ["pendingApprovals", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      return await predictionService.getPendingApprovals(session.user.id);
    },
    enabled: !!session?.user?.id,
  });

  // Get shared locations from circles
  const { data: sharedLocations } = useQuery({
    queryKey: ["sharedLocations", session?.user?.id, targetTime.toISOString()],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      
      const { data: circles } = await supabase
        .from("circle_members")
        .select("circle_id")
        .eq("user_id", session.user.id);

      if (!circles || circles.length === 0) return [];

      const { data: members } = await supabase
        .from("circle_members")
        .select("user_id")
        .in("circle_id", circles.map((c) => c.circle_id))
        .neq("user_id", session.user.id);

      if (!members || members.length === 0) return [];

      const memberIds = [...new Set(members.map((m) => m.user_id))];
      const timeStart = new Date(targetTime.getTime() - 60 * 60 * 1000);
      const timeEnd = new Date(targetTime.getTime() + 60 * 60 * 1000);

      const { data: locations } = await supabase
        .from("locations")
        .select("*")
        .in("user_id", memberIds)
        .gte("timestamp", timeStart.toISOString())
        .lte("timestamp", timeEnd.toISOString())
        .order("timestamp", { ascending: false });

      return locations || [];
    },
    enabled: !!session?.user?.id && !isFuture,
  });

  // Mutation for approving predictions
  const approveMutation = useMutation({
    mutationFn: async (predictionId: string) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      return predictionService.approvePrediction(session.user.id, predictionId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["predictions"] });
      queryClient.invalidateQueries({ queryKey: ["pendingApprovals"] });
      toast({
        title: "Location approved",
        description: "This estimated location is now visible to your network",
      });
      setSelectedLocation(null);
    },
  });

  // Mutation for feedback
  const feedbackMutation = useMutation({
    mutationFn: async ({ predictionId, wasAccurate }: { predictionId: string; wasAccurate: boolean }) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      return predictionService.submitFeedback(session.user.id, {
        prediction_id: predictionId,
        was_accurate: wasAccurate,
      });
    },
    onSuccess: (result) => {
      toast({
        title: result.success ? "Feedback recorded" : "Error",
        description: result.message,
      });
      setSelectedLocation(null);
    },
  });

  // Update map center when location changes
  useEffect(() => {
    if (currentLocation) {
      setViewState((prev) => ({
        ...prev,
        longitude: currentLocation.longitude,
        latitude: currentLocation.latitude,
      }));
      setUserLocation({
        lat: currentLocation.latitude,
        lng: currentLocation.longitude,
      });
    }
  }, [currentLocation]);

  // Center map on first prediction/event/past location when timeline changes
  useEffect(() => {
    if (isFuture && predictions && predictions.length > 0) {
      const firstPred = predictions[0];
      setViewState((prev) => ({
        ...prev,
        longitude: firstPred.longitude,
        latitude: firstPred.latitude,
        zoom: prev.zoom < 12 ? 12 : prev.zoom,
      }));
    } else if (isPast && pastLocations && pastLocations.length > 0) {
      const firstLoc = pastLocations[0];
      setViewState((prev) => ({
        ...prev,
        longitude: firstLoc.longitude,
        latitude: firstLoc.latitude,
        zoom: prev.zoom < 12 ? 12 : prev.zoom,
      }));
    } else if (calendarEvents && calendarEvents.length > 0) {
      const firstEvent = calendarEvents[0];
      if (firstEvent.location_latitude && firstEvent.location_longitude) {
        setViewState((prev) => ({
          ...prev,
          longitude: firstEvent.location_longitude,
          latitude: firstEvent.location_latitude,
          zoom: prev.zoom < 12 ? 12 : prev.zoom,
        }));
      }
    }
  }, [isFuture, isPast, predictions, pastLocations, calendarEvents]);

  // Get browser location and save to database
  const getCurrentPosition = useCallback(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude, accuracy, altitude, heading, speed } = position.coords;
          
          setViewState((prev) => ({
            ...prev,
            longitude,
            latitude,
          }));
          setUserLocation({
            lat: latitude,
            lng: longitude,
          });

          // Save to database if user is logged in
          if (session?.user?.id) {
            try {
              await supabase.from("locations").insert({
                user_id: session.user.id,
                latitude,
                longitude,
                accuracy,
                altitude,
                heading,
                speed,
                is_predicted: false,
                source: "gps",
              });
              // Invalidate current location query to refresh
              queryClient.invalidateQueries({ queryKey: ["currentLocation"] });
            } catch (error) {
              console.error("Error saving location:", error);
            }
          }
        },
        () => {
          toast({
            title: "Location unavailable",
            description: "Could not access your current location",
            variant: "destructive",
          });
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000, // Cache for 1 minute
        }
      );
    }
  }, [toast, session?.user?.id, queryClient]);

  // Get current position on mount
  useEffect(() => {
    getCurrentPosition();
  }, [getCurrentPosition]);

  // Time navigation
  const adjustTime = (delta: number) => {
    setTimeValue((prev) => Math.max(0, Math.min(95, prev + delta)));
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Minimal Header */}
      <header className="bg-card border-b border-border px-4 py-3 flex-shrink-0">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="font-semibold text-foreground">Map</h1>
            {isFuture && (
              <Badge variant="outline" className="bg-accent/5 text-accent border-accent/30 text-xs font-normal">
                Estimated
              </Badge>
            )}
            {isPast && (
              <Badge variant="outline" className="text-muted-foreground border-muted text-xs font-normal">
                Historical
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {pendingApprovals && pendingApprovals.length > 0 && (
              <Badge variant="outline" className="bg-warning/5 text-warning border-warning/30 text-xs">
                <AlertCircle className="w-3 h-3 mr-1" />
                {pendingApprovals.length} pending
              </Badge>
            )}
            <Popover open={showFilter} onOpenChange={setShowFilter}>
              <PopoverTrigger asChild>
                <Button 
                  size="sm" 
                  variant="ghost"
                  className="h-8 w-8 p-0"
                >
                  <Filter className="w-4 h-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72" align="end">
                <div className="space-y-4">
                  <h4 className="font-medium text-sm">Display options</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show-predictions" className="text-sm font-normal flex items-center gap-2">
                        <Eye className="w-4 h-4 text-muted-foreground" />
                        Show estimated locations
                      </Label>
                      <Switch
                        id="show-predictions"
                        checked={showPredictions}
                        onCheckedChange={setShowPredictions}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show-shared" className="text-sm font-normal flex items-center gap-2">
                        <Eye className="w-4 h-4 text-muted-foreground" />
                        Show shared locations
                      </Label>
                      <Switch
                        id="show-shared"
                        checked={showShared}
                        onCheckedChange={setShowShared}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show-only-approved" className="text-sm font-normal flex items-center gap-2">
                        <Check className="w-4 h-4 text-muted-foreground" />
                        Only approved
                      </Label>
                      <Switch
                        id="show-only-approved"
                        checked={showOnlyApproved}
                        onCheckedChange={setShowOnlyApproved}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show-events" className="text-sm font-normal flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-muted-foreground" />
                        Show calendar events
                      </Label>
                      <Switch
                        id="show-events"
                        checked={showEvents}
                        onCheckedChange={setShowEvents}
                      />
                    </div>
                  </div>
                  
                  {/* Map Legend */}
                  <div className="pt-3 border-t border-border">
                    <h5 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                      Map markers
                    </h5>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-primary rounded-full border-2 border-white" />
                        <span className="text-foreground">Current location</span>
                        <span className="text-muted-foreground">— Now</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-lg bg-accent border-2 border-white flex items-center justify-center">
                          <CalendarDays className="w-3 h-3 text-white" />
                        </div>
                        <span className="text-foreground">Calendar event</span>
                        <span className="text-muted-foreground">— Scheduled</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-muted-foreground/40 border border-white/50" />
                        <span className="text-foreground">Past location</span>
                        <span className="text-muted-foreground">— Historical</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-accent border-2 border-dashed border-white" />
                        <span className="text-foreground">Future estimate</span>
                        <span className="text-muted-foreground">— Predicted</span>
                      </div>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            <Popover open={showCalendar} onOpenChange={setShowCalendar}>
              <PopoverTrigger asChild>
                <Button 
                  size="sm" 
                  variant="ghost"
                  className="h-8 w-8 p-0"
                >
                  <Calendar className="w-4 h-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <CalendarComponent
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    setShowCalendar(false);
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </header>

      {/* Map Container */}
      <div className="relative flex-1 min-h-0" style={{ minHeight: "400px" }}>
        {MAPBOX_TOKEN ? (
          <Map
            {...viewState}
            onMove={(evt) => setViewState(evt.viewState)}
            mapboxAccessToken={MAPBOX_TOKEN}
            style={{ width: "100%", height: "100%", minHeight: "400px" }}
            mapStyle={MAP_STYLE}
            reuseMaps
          >
            {/* User's current location - Primary Blue (only show if viewing "now") */}
            {userLocation && !isPast && !isFuture && (
              <Marker
                longitude={userLocation.lng}
                latitude={userLocation.lat}
                anchor="center"
              >
                <div className="relative">
                  <div className="w-4 h-4 bg-primary rounded-full border-2 border-white shadow-lg" />
                  <div className="absolute inset-0 w-4 h-4 bg-primary/30 rounded-full animate-ping" />
                </div>
              </Marker>
            )}

            {/* Past locations - Historical (gray) */}
            {isPast && showShared &&
              pastLocations?.map((loc) => (
                <Marker
                  key={loc.id}
                  longitude={loc.longitude}
                  latitude={loc.latitude}
                  anchor="center"
                >
                  <button
                    className="relative transition-transform duration-200 hover:scale-110"
                    onClick={() => setSelectedLocation({
                      id: loc.id,
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                      location_name: loc.location_name,
                    })}
                  >
                    <div className="w-3 h-3 bg-muted-foreground/40 rounded-full border border-white/50" />
                  </button>
                </Marker>
              ))}

            {/* Calendar events - Show for past, present, and future */}
            {calendarEvents && calendarEvents.length > 0 && showEvents &&
              calendarEvents.map((event) => {
                const eventStart = new Date(event.start_time);
                const eventEnd = new Date(event.end_time);
                const isEventActive = isWithinInterval(targetTime, { start: eventStart, end: eventEnd });
                
                return (
                  <Marker
                    key={event.id}
                    longitude={event.location_longitude!}
                    latitude={event.location_latitude!}
                    anchor="center"
                  >
                    <button
                      className="relative transition-transform duration-200 hover:scale-110"
                      onClick={() => setSelectedLocation({
                        id: event.id,
                        latitude: event.location_latitude!,
                        longitude: event.location_longitude!,
                        location_name: event.location_name || event.title,
                        confidence_label: "confirmed" as ConfidenceLabel,
                        reasoning: `Calendar event: ${event.title}`,
                      })}
                    >
                      <div className={`w-5 h-5 rounded-lg border-2 ${
                        isEventActive 
                          ? "bg-primary border-white shadow-lg" 
                          : "bg-accent/80 border-white shadow-md"
                      } flex items-center justify-center`}>
                        <CalendarDays className={`w-3 h-3 ${
                          isEventActive ? "text-white" : "text-white"
                        }`} />
                      </div>
                    </button>
                  </Marker>
                );
              })}

            {/* Future predictions - Teal markers */}
            {isFuture && showPredictions &&
              predictions?.map((pred) => {
                const label = (pred.confidence_label || "uncertain") as ConfidenceLabel;
                const styles = getMarkerStyles(label);
                
                return (
                  <Marker
                    key={pred.id}
                    longitude={pred.longitude}
                    latitude={pred.latitude}
                    anchor="center"
                  >
                    <button
                      className={`relative transition-transform duration-200 hover:scale-110 ${styles.opacity}`}
                      onClick={() => setSelectedLocation(pred)}
                    >
                      <div
                        className={`w-4 h-4 rounded-full ${styles.bg} ${styles.border} ${styles.borderStyle} shadow-sm`}
                      />
                      {pred.is_approved && (
                        <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-success rounded-full border border-white flex items-center justify-center">
                          <Check className="w-1.5 h-1.5 text-white" />
                        </div>
                      )}
                    </button>
                  </Marker>
                );
              })}

            {/* Shared locations from circles - Historical */}
            {!isFuture && showShared &&
              sharedLocations?.map((loc) => (
                <Marker
                  key={loc.id}
                  longitude={loc.longitude}
                  latitude={loc.latitude}
                  anchor="center"
                >
                  <button
                    className="w-3 h-3 bg-muted-foreground/40 rounded-full border border-white/50 transition-transform hover:scale-110"
                    onClick={() => setSelectedLocation(loc)}
                  />
                </Marker>
              ))}

            {/* Popup */}
            {selectedLocation && (
              <Popup
                longitude={selectedLocation.longitude}
                latitude={selectedLocation.latitude}
                anchor="bottom"
                onClose={() => setSelectedLocation(null)}
                closeOnClick={false}
                className="[&_.mapboxgl-popup-content]:p-0 [&_.mapboxgl-popup-content]:rounded-xl [&_.mapboxgl-popup-content]:overflow-hidden"
              >
                <div className="min-w-[220px]">
                  <div className="p-3 border-b border-border">
                    <div className="flex items-start gap-2">
                      {selectedLocation.reasoning?.includes("Calendar event") && (
                        <CalendarDays className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground">
                          {selectedLocation.location_name || "Location"}
                        </p>
                        {selectedLocation.confidence_label && (
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <Badge 
                              variant="outline" 
                              className={`text-xs font-normal ${
                                selectedLocation.confidence_label === "confirmed" 
                                  ? "bg-accent/5 text-accent border-accent/30" 
                                  : selectedLocation.confidence_label === "likely"
                                  ? "bg-accent/5 text-accent border-accent/30 border-dashed"
                                  : selectedLocation.confidence_label === "possible"
                                  ? "bg-warning/5 text-warning border-warning/30 border-dotted"
                                  : "bg-muted text-muted-foreground border-muted"
                              }`}
                            >
                              {CONFIDENCE_LABELS[selectedLocation.confidence_label as ConfidenceLabel]?.label || "Unknown"}
                            </Badge>
                            {selectedLocation.is_approved && (
                              <span className="text-xs text-success flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                Shared
                              </span>
                            )}
                            {isPast && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Past
                              </span>
                            )}
                            {isFuture && (
                              <span className="text-xs text-accent flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {format(targetTime, "h:mm a")}
                              </span>
                            )}
                          </div>
                        )}
                        {selectedLocation.reasoning && (
                          <p className="text-xs text-muted-foreground mt-2">
                            {selectedLocation.reasoning}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Actions */}
                  {selectedLocation.id && selectedLocation.user_id === session?.user?.id && (
                    <div className="p-3 bg-secondary/50 space-y-3">
                      {/* Approval */}
                      {!selectedLocation.is_approved && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-2">Share with your network?</p>
                          <Button
                            size="sm"
                            className="w-full h-8"
                            onClick={() => selectedLocation.id && approveMutation.mutate(selectedLocation.id)}
                            disabled={approveMutation.isPending}
                          >
                            <Check className="w-3 h-3 mr-1" />
                            Approve
                          </Button>
                        </div>
                      )}
                      
                      {/* Feedback */}
                      <div>
                        <p className="text-xs text-muted-foreground mb-2">Was this accurate?</p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 h-8"
                            onClick={() => selectedLocation.id && feedbackMutation.mutate({ predictionId: selectedLocation.id, wasAccurate: true })}
                            disabled={feedbackMutation.isPending}
                          >
                            Yes
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 h-8"
                            onClick={() => selectedLocation.id && feedbackMutation.mutate({ predictionId: selectedLocation.id, wasAccurate: false })}
                            disabled={feedbackMutation.isPending}
                          >
                            No
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </Popup>
            )}
          </Map>
        ) : (
          <div className="h-full bg-secondary/50 flex items-center justify-center p-4">
            <Card className="p-6 max-w-sm text-center">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">Map unavailable</h3>
              <p className="text-sm text-muted-foreground">
                Set VITE_MAPBOX_TOKEN in your .env file
              </p>
            </Card>
          </div>
        )}

        {/* Location Button */}
        <div className="absolute top-4 right-4">
          <Button
            size="icon"
            variant="secondary"
            className="rounded-full shadow-md bg-card hover:bg-card"
            onClick={getCurrentPosition}
          >
            <NavIcon className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Timeline Scrubber */}
      <div className="bg-card border-t border-border p-4 pb-24 flex-shrink-0">
        <div className="max-w-4xl mx-auto">
          {/* Time Display */}
          <div className="flex items-center justify-between mb-3">
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-8 w-8 p-0"
              onClick={() => adjustTime(-4)}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground tabular-nums">
                {formatSliderTime(timeValue)}
              </p>
              <p className="text-xs text-muted-foreground">
                {selectedDate ? format(selectedDate, "EEEE, MMM d") : "Today"}
              </p>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-8 w-8 p-0"
              onClick={() => adjustTime(4)}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          {/* Visual Timeline */}
          <div className="relative h-10 bg-secondary rounded-lg overflow-hidden">
            {/* Past (gray) */}
            <div 
              className="absolute inset-y-0 left-0 bg-muted-foreground/10"
              style={{ width: `${nowPosition}%` }}
            />
            
            {/* Future (teal gradient) */}
            <div 
              className="absolute inset-y-0 right-0 bg-gradient-to-r from-accent/20 to-accent/5"
              style={{ left: `${nowPosition}%` }}
            />
            
            {/* Now marker (blue line) */}
            <div 
              className="absolute inset-y-0 w-0.5 bg-primary z-10"
              style={{ left: `${nowPosition}%` }}
            >
              <div className="absolute -top-1 left-1/2 -translate-x-1/2">
                <div className="w-2 h-2 bg-primary rounded-full" />
              </div>
            </div>
            
            {/* Selected time marker */}
            <button
              className="absolute inset-y-0 w-1 bg-foreground/80 rounded-full z-20 cursor-ew-resize hover:bg-foreground transition-colors"
              style={{ left: `calc(${selectedPosition}% - 2px)` }}
            >
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-card border-2 border-foreground rounded-full shadow-sm" />
            </button>
            
            {/* Clickable track */}
            <input
              type="range"
              min={0}
              max={95}
              value={timeValue}
              onChange={(e) => setTimeValue(parseInt(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          
          {/* Time labels */}
          <div className="flex justify-between mt-2 text-xs text-muted-foreground">
            <span>12 AM</span>
            <span>6 AM</span>
            <span>12 PM</span>
            <span>6 PM</span>
            <span>12 AM</span>
          </div>
          
          {/* Legend */}
          <div className="flex items-center justify-center gap-6 mt-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 bg-muted-foreground/20 rounded-sm" />
              <span>Past</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 bg-primary rounded-sm" />
              <span>Now</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 bg-accent/40 rounded-sm" />
              <span>Future (estimated)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPage;
