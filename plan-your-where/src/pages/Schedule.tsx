import { useState, useEffect } from "react";
import { 
  Calendar, 
  MapPin, 
  Plus, 
  Clock, 
  ChevronRight,
  CalendarDays,
  Link2,
  Link2Off,
  MoreHorizontal,
  Trash2,
  Edit3
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { calendarService } from "@/services/calendarService";
import { directDbService } from "@/services/directDbService";
import { format, parseISO, isToday, isTomorrow, addDays, startOfDay, endOfDay, isWithinInterval } from "date-fns";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { LocationAutocomplete, type SelectedLocation } from "@/components/LocationAutocomplete";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface EventFormData {
  title: string;
  description: string;
  location: SelectedLocation | null;
  startTime: string;
  endTime: string;
}

const Schedule = () => {
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<"today" | "tomorrow" | "week">("today");
  const [formData, setFormData] = useState<EventFormData>({
    title: "",
    description: "",
    location: null,
    startTime: new Date().toISOString().slice(0, 16),
    endTime: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
  });
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Listen for custom event from floating button
  useEffect(() => {
    const handleOpenAddEvent = () => {
      setIsAddEventOpen(true);
    };
    window.addEventListener("openAddEvent", handleOpenAddEvent);
    return () => {
      window.removeEventListener("openAddEvent", handleOpenAddEvent);
    };
  }, []);

  const { data: session } = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session;
    },
  });

  const { data: isConnected } = useQuery({
    queryKey: ["calendarConnected", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return false;
      return await calendarService.isGoogleCalendarConnected(session.user.id);
    },
    enabled: !!session?.user?.id,
  });

  // Get date range based on selection
  const getDateRange = () => {
    const now = new Date();
    switch (selectedDate) {
      case "today":
        return { start: startOfDay(now), end: endOfDay(now) };
      case "tomorrow":
        return { start: startOfDay(addDays(now, 1)), end: endOfDay(addDays(now, 1)) };
      case "week":
        return { start: startOfDay(now), end: endOfDay(addDays(now, 7)) };
      default:
        return { start: startOfDay(now), end: endOfDay(now) };
    }
  };

  const { start: startDate, end: endDate } = getDateRange();

  const { data: events, isLoading } = useQuery({
    queryKey: ["events", session?.user?.id, selectedDate],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      try {
        return await directDbService.getEvents(session.user.id, startDate, endDate);
      } catch (error) {
        return await calendarService.getEvents(session.user.id, startDate, endDate);
      }
    },
    enabled: !!session?.user?.id,
  });

  const connectCalendar = async () => {
    try {
      await calendarService.connectGoogleCalendar();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to connect calendar",
        variant: "destructive",
      });
    }
  };

  const disconnectCalendar = useMutation({
    mutationFn: async () => {
      if (!session?.user?.id) return;
      await calendarService.disconnectGoogleCalendar(session.user.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendarConnected"] });
      toast({
        title: "Calendar Disconnected",
        description: "Google Calendar has been disconnected",
      });
    },
  });

  const addEventMutation = useMutation({
    mutationFn: async (data: EventFormData) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      
      const eventPayload = {
        title: data.title,
        description: data.description,
        start_time: new Date(data.startTime).toISOString(),
        end_time: new Date(data.endTime).toISOString(),
        location_name: data.location?.name || null,
        location_latitude: data.location?.latitude || null,
        location_longitude: data.location?.longitude || null,
        calendar_source: "planit",
      };

      try {
        return await directDbService.createEvent(session.user.id, eventPayload);
      } catch (error) {
        return await calendarService.createEvent(session.user.id, eventPayload as any);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["calendarEvents"] });
      setIsAddEventOpen(false);
      resetForm();
      toast({
        title: "Event Created",
        description: "Your event has been added to your schedule",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add event",
        variant: "destructive",
      });
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: string) => {
      await calendarService.deleteEvent(eventId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast({
        title: "Event Deleted",
        description: "The event has been removed",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete event",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      location: null,
      startTime: new Date().toISOString().slice(0, 16),
      endTime: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast({
        title: "Missing title",
        description: "Please enter an event title",
        variant: "destructive",
      });
      return;
    }
    addEventMutation.mutate(formData);
  };

  const formatEventTime = (timeString: string) => {
    try {
      return format(parseISO(timeString), "h:mm a");
    } catch {
      return timeString;
    }
  };

  const formatEventDate = (timeString: string) => {
    try {
      const date = parseISO(timeString);
      if (isToday(date)) return "Today";
      if (isTomorrow(date)) return "Tomorrow";
      return format(date, "EEE, MMM d");
    } catch {
      return "";
    }
  };

  // Check if event is happening now
  const isEventNow = (event: any) => {
    try {
      const start = parseISO(event.start_time);
      const end = parseISO(event.end_time);
      return isWithinInterval(new Date(), { start, end });
    } catch {
      return false;
    }
  };

  // Group events by date
  const groupedEvents = events?.reduce((acc: Record<string, any[]>, event: any) => {
    const dateKey = formatEventDate(event.start_time);
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(event);
    return acc;
  }, {}) || {};

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <CalendarDays className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-semibold">Schedule</h1>
          </div>
          <p className="text-slate-400 text-sm">
            Your events and planned locations
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Quick Actions */}
        <div className="flex gap-3">
          <Button 
            onClick={() => setIsAddEventOpen(true)}
            className="flex-1 h-12 bg-primary hover:bg-primary/90 shadow-sm"
          >
            <Plus className="w-5 h-5 mr-2" />
            Add Event
          </Button>
          <Button
            variant="outline"
            className={`h-12 px-4 ${isConnected ? 'border-success/30 text-success hover:bg-success/5' : ''}`}
            onClick={isConnected ? () => disconnectCalendar.mutate() : connectCalendar}
          >
            {isConnected ? (
              <>
                <Link2 className="w-5 h-5 mr-2" />
                Connected
              </>
            ) : (
              <>
                <Link2Off className="w-5 h-5 mr-2" />
                Connect Calendar
              </>
            )}
          </Button>
        </div>

        {/* Calendar Connection Prompt */}
        {!isConnected && (
          <Card className="p-5 bg-gradient-to-r from-primary/5 to-accent/5 border-primary/10">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Calendar className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-foreground mb-1">
                  Sync Your Calendar
                </h3>
                <p className="text-sm text-muted-foreground mb-3">
                  Connect Google Calendar to automatically import your events and improve location predictions
                </p>
                <Button size="sm" onClick={connectCalendar} className="bg-primary hover:bg-primary/90">
                  Connect Google Calendar
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Date Filter Tabs */}
        <div className="flex gap-2 p-1 bg-muted/50 rounded-lg w-fit">
          {[
            { key: "today", label: "Today" },
            { key: "tomorrow", label: "Tomorrow" },
            { key: "week", label: "This Week" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedDate(tab.key as typeof selectedDate)}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                selectedDate === tab.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Events List */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-4 animate-pulse">
                <div className="flex gap-4">
                  <div className="w-16 h-12 bg-muted rounded" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-muted rounded w-1/3" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : Object.keys(groupedEvents).length > 0 ? (
          <div className="space-y-6">
            {Object.entries(groupedEvents).map(([dateLabel, dateEvents]) => (
              <div key={dateLabel}>
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
                  {dateLabel}
                </h3>
                <div className="space-y-2">
                  {(dateEvents as any[]).map((event) => {
                    const isNow = isEventNow(event);
                    const hasLocation = event.location_latitude && event.location_longitude;
                    
                    return (
                      <Card 
                        key={event.id} 
                        className={`p-4 transition-all duration-200 hover:shadow-md ${
                          isNow ? 'ring-2 ring-primary/30 bg-primary/5' : ''
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          {/* Time */}
                          <div className="text-center min-w-[60px]">
                            <p className={`text-sm font-semibold ${isNow ? 'text-primary' : 'text-foreground'}`}>
                              {formatEventTime(event.start_time)}
                            </p>
                            {isNow && (
                              <Badge className="mt-1 bg-primary/10 text-primary text-[10px] font-medium">
                                NOW
                              </Badge>
                            )}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-semibold text-foreground truncate">
                                {event.title}
                              </h4>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <Badge 
                                  variant="outline" 
                                  className={`text-[10px] font-medium ${
                                    event.calendar_source === "google" 
                                      ? "bg-blue-50 text-blue-600 border-blue-200" 
                                      : "bg-accent/10 text-accent border-accent/20"
                                  }`}
                                >
                                  {event.calendar_source === "google" ? "Google" : "PlanIt"}
                                </Badge>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                      <MoreHorizontal className="w-4 h-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem className="text-destructive" onClick={() => deleteEventMutation.mutate(event.id)}>
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                            
                            {event.description && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                {event.description}
                              </p>
                            )}

                            {event.location_name && (
                              <div className="flex items-center gap-1.5 mt-2">
                                <MapPin className={`w-3.5 h-3.5 ${hasLocation ? 'text-accent' : 'text-muted-foreground'}`} />
                                <span className={`text-sm ${hasLocation ? 'text-accent font-medium' : 'text-muted-foreground'}`}>
                                  {event.location_name}
                                </span>
                                {hasLocation && (
                                  <ChevronRight className="w-3.5 h-3.5 text-accent" />
                                )}
                              </div>
                            )}

                            {/* Duration indicator */}
                            <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              <span>
                                {formatEventTime(event.start_time)} — {formatEventTime(event.end_time)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Card className="p-8 bg-muted/30 border-dashed">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
                <CalendarDays className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">
                No Events {selectedDate === "today" ? "Today" : selectedDate === "tomorrow" ? "Tomorrow" : "This Week"}
              </h3>
              <p className="text-sm text-muted-foreground mb-4 max-w-sm mx-auto">
                Add events with locations to see them on your map and get better predictions
              </p>
              <Button onClick={() => setIsAddEventOpen(true)} variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Create Event
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* Add Event Dialog */}
      <Dialog open={isAddEventOpen} onOpenChange={setIsAddEventOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-primary" />
              New Event
            </DialogTitle>
            <DialogDescription>
              Add an event with a location to see it on your map
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleSubmit} className="space-y-5 mt-2">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title" className="text-sm font-medium">
                Event Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Dinner with friends"
                className="h-11"
                autoFocus
              />
            </div>

            {/* Location with Autocomplete */}
            <div className="space-y-2">
              <Label htmlFor="location" className="text-sm font-medium">
                Location
              </Label>
              <LocationAutocomplete
                value={formData.location?.name}
                onLocationSelect={(location) => setFormData(prev => ({ ...prev, location }))}
                placeholder="Search for a place..."
              />
              {formData.location && (
                <p className="text-xs text-accent flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  Will appear on map
                </p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description" className="text-sm font-medium">
                Description
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Add details..."
                className="resize-none"
                rows={2}
              />
            </div>

            {/* Time */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startTime" className="text-sm font-medium">
                  Start
                </Label>
                <Input
                  id="startTime"
                  type="datetime-local"
                  value={formData.startTime}
                  onChange={(e) => setFormData(prev => ({ ...prev, startTime: e.target.value }))}
                  className="h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime" className="text-sm font-medium">
                  End
                </Label>
                <Input
                  id="endTime"
                  type="datetime-local"
                  value={formData.endTime}
                  onChange={(e) => setFormData(prev => ({ ...prev, endTime: e.target.value }))}
                  className="h-11"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsAddEventOpen(false);
                  resetForm();
                }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={addEventMutation.isPending}
                className="flex-1 bg-primary hover:bg-primary/90"
              >
                {addEventMutation.isPending ? "Creating..." : "Create Event"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Schedule;
