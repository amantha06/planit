import { useEffect, useState } from "react";
import { MapPin, Clock, Calendar, Users, Plane, Plus, Globe, ChevronRight, AlertCircle, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { predictionService, tripService, type NetworkOverlap } from "@/services/predictionService";
import { locationService } from "@/services/locationService";
import { format, parseISO, differenceInDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

const Home = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isTracking, setIsTracking] = useState(false);
  const [isAddTripOpen, setIsAddTripOpen] = useState(false);

  const { data: session } = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session;
    },
  });

  // Get current location
  const { data: currentLocation } = useQuery({
    queryKey: ["currentLocation", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return null;
      return await locationService.getCurrentLocationFromDB(session.user.id);
    },
    enabled: !!session?.user?.id,
    refetchInterval: 30000,
  });

  // Get user's trips
  const { data: trips } = useQuery({
    queryKey: ["trips", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      return await tripService.getUserTrips(session.user.id);
    },
    enabled: !!session?.user?.id,
  });

  // Get network overlaps (THE KILLER FEATURE)
  const { data: overlaps } = useQuery({
    queryKey: ["networkOverlaps", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      return await tripService.getNetworkOverlaps(session.user.id);
    },
    enabled: !!session?.user?.id,
  });

  // Get pending prediction approvals
  const { data: pendingApprovals } = useQuery({
    queryKey: ["pendingApprovals", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      return await predictionService.getPendingApprovals(session.user.id);
    },
    enabled: !!session?.user?.id,
  });

  // Get user's circles count
  const { data: circlesCount } = useQuery({
    queryKey: ["circlesCount", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return 0;
      const { count } = await supabase
        .from("circle_members")
        .select("*", { count: "exact", head: true })
        .eq("user_id", session.user.id);
      return count || 0;
    },
    enabled: !!session?.user?.id,
  });

  // Start location tracking on mount
  useEffect(() => {
    if (session?.user?.id && !isTracking) {
      locationService
        .startTracking(session.user.id)
        .then(() => setIsTracking(true))
        .catch((error) => console.error("Failed to start tracking:", error));
    }
    return () => {
      if (isTracking) {
        locationService.stopTracking();
        setIsTracking(false);
      }
    };
  }, [session?.user?.id, isTracking]);

  // Create trip mutation
  const createTripMutation = useMutation({
    mutationFn: async (tripData: {
      title: string;
      destination_city: string;
      destination_country?: string;
      start_date: string;
      end_date: string;
      description?: string;
      is_public: boolean;
      share_with_circles: boolean;
    }) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      return await tripService.createTrip(session.user.id, tripData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      queryClient.invalidateQueries({ queryKey: ["networkOverlaps"] });
      setIsAddTripOpen(false);
      toast({
        title: "Trip added",
        description: "You'll be notified when your network overlaps.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Unable to create trip",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const handleCreateTrip = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    createTripMutation.mutate({
      title: formData.get("title") as string,
      destination_city: formData.get("city") as string,
      destination_country: formData.get("country") as string || undefined,
      start_date: new Date(formData.get("startDate") as string).toISOString(),
      end_date: new Date(formData.get("endDate") as string).toISOString(),
      description: formData.get("description") as string || undefined,
      is_public: formData.get("isPublic") === "on",
      share_with_circles: formData.get("shareCircles") !== "off",
    });
  };

  const formatTripDates = (start: string, end: string) => {
    try {
      const startDate = parseISO(start);
      const endDate = parseISO(end);
      const days = differenceInDays(endDate, startDate) + 1;
      return `${format(startDate, "MMM d")} – ${format(endDate, "MMM d")} · ${days} days`;
    } catch {
      return "—";
    }
  };

  const userName = session?.user?.user_metadata?.name || session?.user?.email?.split("@")[0] || "there";

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="bg-card border-b border-border px-4 py-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Welcome back</p>
              <h1 className="text-xl font-semibold text-foreground">{userName}</h1>
            </div>
            <div className="flex items-center gap-2">
              {isTracking && (
                <div className="flex items-center gap-1.5 text-sm text-primary">
                  <span className="w-2 h-2 bg-primary rounded-full animate-pulse-soft" />
                  Live
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Network Overlaps - Primary Feature */}
        {overlaps && overlaps.length > 0 ? (
          <section className="animate-fade-in" data-tour="overlaps">
            <Card className="overflow-hidden border-accent/30 bg-accent/5">
              <div className="px-4 py-3 bg-accent/10 border-b border-accent/20">
                <div className="flex items-center gap-2 text-accent">
                  <Users className="w-4 h-4" />
                  <span className="text-sm font-medium">Network Overlap</span>
                </div>
              </div>
              <div className="p-4">
                <p className="text-2xl font-semibold text-foreground mb-1">
                  {overlaps.length} {overlaps.length === 1 ? "connection" : "connections"} nearby
                </p>
                <p className="text-sm text-muted-foreground mb-4">
                  People in your network will be in the same location as you
                </p>
                <Button 
                  variant="default"
                  className="w-full"
                  onClick={() => navigate("/map")}
                >
                  View on map
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </Card>
          </section>
        ) : (
          <section className="animate-fade-in">
            <Card className="p-5 border-dashed">
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
                  <Globe className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-medium text-foreground mb-1">No overlaps yet</h3>
                  <p className="text-sm text-muted-foreground">
                    Add a trip to discover when your network will be in the same place.
                  </p>
                </div>
              </div>
            </Card>
          </section>
        )}

        {/* Pending Approvals */}
        {pendingApprovals && pendingApprovals.length > 0 && (
          <section className="animate-fade-in">
            <Card className="p-4 bg-warning/5 border-warning/30">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center flex-shrink-0">
                  <AlertCircle className="w-4 h-4 text-warning" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground">
                    {pendingApprovals.length} estimated location{pendingApprovals.length !== 1 ? "s" : ""} pending
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Review before sharing with your network
                  </p>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => navigate("/map")}
                >
                  Review
                </Button>
              </div>
            </Card>
          </section>
        )}

        {/* Your Trips */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-foreground">Your trips</h2>
            <Dialog open={isAddTripOpen} onOpenChange={setIsAddTripOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="text-primary" data-tour="add-trip">
                  <Plus className="w-4 h-4 mr-1" />
                  Add
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add a trip</DialogTitle>
                  <DialogDescription>
                    Share your travel plans to discover network overlaps
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateTrip} className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label htmlFor="title">Trip name</Label>
                    <Input 
                      id="title" 
                      name="title" 
                      required 
                      placeholder="e.g., Tech Conference" 
                      className="h-11"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="city">City</Label>
                      <Input 
                        id="city" 
                        name="city" 
                        required 
                        placeholder="New York"
                        className="h-11"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="country">Country</Label>
                      <Input 
                        id="country" 
                        name="country" 
                        placeholder="USA"
                        className="h-11"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="startDate">Start</Label>
                      <Input
                        id="startDate"
                        name="startDate"
                        type="date"
                        required
                        min={new Date().toISOString().split("T")[0]}
                        className="h-11"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="endDate">End</Label>
                      <Input
                        id="endDate"
                        name="endDate"
                        type="date"
                        required
                        min={new Date().toISOString().split("T")[0]}
                        className="h-11"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Notes <span className="text-muted-foreground font-normal">(optional)</span></Label>
                    <Textarea 
                      id="description" 
                      name="description" 
                      placeholder="What's the trip for?"
                      className="resize-none"
                      rows={2}
                    />
                  </div>
                  <div className="space-y-4 pt-3 border-t border-border">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="shareCircles" className="font-normal">Share with circles</Label>
                        <p className="text-xs text-muted-foreground">Circle members can see this trip</p>
                      </div>
                      <Switch id="shareCircles" name="shareCircles" defaultChecked />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="isPublic" className="font-normal">Share with all friends</Label>
                        <p className="text-xs text-muted-foreground">Visible to everyone you're connected with</p>
                      </div>
                      <Switch id="isPublic" name="isPublic" />
                    </div>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <Button 
                      type="button" 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => setIsAddTripOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      className="flex-1"
                      disabled={createTripMutation.isPending}
                    >
                      {createTripMutation.isPending ? "Adding..." : "Add trip"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
          
          {trips && trips.length > 0 ? (
            <div className="space-y-2">
              {trips.slice(0, 4).map((trip) => (
                <Card key={trip.id} className="p-4 hover:bg-secondary/50 transition-colors duration-200 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Plane className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground truncate">{trip.title}</p>
                        {trip.is_public && (
                          <Badge variant="secondary" className="text-xs font-normal">
                            Public
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {trip.destination_city}{trip.destination_country ? `, ${trip.destination_country}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatTripDates(trip.start_date, trip.end_date)}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-6 border-dashed text-center">
              <Plane className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
              <h3 className="font-medium text-foreground mb-1">No trips yet</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Add your first trip to discover network overlaps
              </p>
              <Button variant="default" onClick={() => setIsAddTripOpen(true)}>
                <Plus className="w-4 h-4 mr-1" />
                Add trip
              </Button>
            </Card>
          )}
        </section>

        {/* Network Overlaps List */}
        {overlaps && overlaps.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">Upcoming overlaps</h2>
            <div className="space-y-2">
              {overlaps.map((overlap: NetworkOverlap, i: number) => (
                <Card key={i} className="p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="w-10 h-10 border border-border">
                      <AvatarFallback className="bg-accent/10 text-accent text-sm font-medium">
                        {overlap.contact_email.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground">
                        {overlap.contact_email.split("@")[0]}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {overlap.overlap_city} · {overlap.overlap_days} day{overlap.overlap_days !== 1 ? "s" : ""} overlap
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-accent/5 text-accent border-accent/30">
                      {format(parseISO(overlap.overlap_start), "MMM d")}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Stats Grid */}
        <section className="grid grid-cols-3 gap-3">
          <Card className="p-4">
            <div className="text-center">
              <p className="text-2xl font-semibold text-foreground">{trips?.length || 0}</p>
              <p className="text-xs text-muted-foreground mt-1">Trips</p>
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-center">
              <p className="text-2xl font-semibold text-accent">{overlaps?.length || 0}</p>
              <p className="text-xs text-muted-foreground mt-1">Overlaps</p>
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-center">
              <p className="text-2xl font-semibold text-foreground">{circlesCount || 0}</p>
              <p className="text-xs text-muted-foreground mt-1">Circles</p>
            </div>
          </Card>
        </section>

        {/* Quick Actions */}
        <section className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            className="h-auto py-4 justify-start gap-3"
            onClick={() => navigate("/map")}
          >
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <MapPin className="w-4 h-4 text-primary" />
            </div>
            <span className="text-sm font-medium">View map</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto py-4 justify-start gap-3"
            onClick={() => navigate("/circles")}
          >
            <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-accent" />
            </div>
            <span className="text-sm font-medium">Circles</span>
          </Button>
        </section>
      </main>
    </div>
  );
};

export default Home;
