import { useState, useEffect } from "react";
import { Users, Plus, MapPin, Clock, UserPlus, Copy, Mail, Link2, Shield, Settings, MoreVertical, Trash2, LogOut, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { directDbService } from "@/services/directDbService";
import { inviteService } from "@/services/inviteService";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const Circles = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [selectedCircleName, setSelectedCircleName] = useState<string>("");
  const [inviteEmail, setInviteEmail] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Listen for custom event from floating button
  useEffect(() => {
    const handleOpenCreateCircle = () => setIsCreateOpen(true);
    window.addEventListener("openCreateCircle", handleOpenCreateCircle);
    return () => window.removeEventListener("openCreateCircle", handleOpenCreateCircle);
  }, []);

  const { data: session } = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session;
    },
  });

  // Get user's circles
  const { data: circles, isLoading } = useQuery({
    queryKey: ["circles", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      try {
        return await directDbService.getCircles(session.user.id);
      } catch {
        const { data } = await supabase
          .from("circles")
          .select(`*, circle_members(user_id, role, users(email))`)
          .order("created_at", { ascending: false });
        return data || [];
      }
    },
    enabled: !!session?.user?.id,
  });

  // Get sharing preferences
  const { data: sharingPrefs } = useQuery({
    queryKey: ["sharingPrefs", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      try {
        return await directDbService.getSharingPrefs(session.user.id);
      } catch {
        const { data } = await supabase
          .from("sharing_preferences")
          .select("*")
          .eq("user_id", session.user.id);
        return data || [];
      }
    },
    enabled: !!session?.user?.id,
  });

  // Create circle mutation
  const createCircleMutation = useMutation({
    mutationFn: async (name: string) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      
      const { data: circle, error } = await supabase
        .from("circles")
        .insert({ name, created_by: session.user.id })
        .select()
        .single();

      if (error) throw error;

      // Add creator as owner
      await supabase.from("circle_members").insert({
        circle_id: circle.id,
        user_id: session.user.id,
        role: "owner",
      });

      // Create default sharing preference with require_approval = true
      await supabase.from("sharing_preferences").insert({
        user_id: session.user.id,
        circle_id: circle.id,
        share_live_location: true,
        share_predictions: true,
        share_events: true,
        require_approval: true,
        share_hours_start: 9,
        share_hours_end: 18,
        share_on_weekends: false,
        max_prediction_hours: 24,
      });

      return circle;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["circles"] });
      queryClient.invalidateQueries({ queryKey: ["sharingPrefs"] });
      setIsCreateOpen(false);
      toast({
        title: "Circle created",
        description: "Privacy-first defaults have been applied",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Unable to create circle",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  // Update sharing preferences mutation
  const updateSharingMutation = useMutation({
    mutationFn: async (prefs: {
      circleId: string;
      shareLive?: boolean;
      sharePredictions?: boolean;
      shareEvents?: boolean;
      requireApproval?: boolean;
      shareHoursStart?: number;
      shareHoursEnd?: number;
      shareOnWeekends?: boolean;
      maxPredictionHours?: number;
    }) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      
      const updates: Record<string, boolean | number> = {};
      if (prefs.shareLive !== undefined) updates.share_live_location = prefs.shareLive;
      if (prefs.sharePredictions !== undefined) updates.share_predictions = prefs.sharePredictions;
      if (prefs.shareEvents !== undefined) updates.share_events = prefs.shareEvents;
      if (prefs.requireApproval !== undefined) updates.require_approval = prefs.requireApproval;
      if (prefs.shareHoursStart !== undefined) updates.share_hours_start = prefs.shareHoursStart;
      if (prefs.shareHoursEnd !== undefined) updates.share_hours_end = prefs.shareHoursEnd;
      if (prefs.shareOnWeekends !== undefined) updates.share_on_weekends = prefs.shareOnWeekends;
      if (prefs.maxPredictionHours !== undefined) updates.max_prediction_hours = prefs.maxPredictionHours;

      const { error } = await supabase
        .from("sharing_preferences")
        .upsert({
          user_id: session.user.id,
          circle_id: prefs.circleId,
          ...updates,
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sharingPrefs"] });
      toast({
        title: "Settings updated",
        description: "Your privacy preferences have been saved",
      });
    },
  });

  // Delete circle mutation (owner/admin only)
  const deleteCircleMutation = useMutation({
    mutationFn: async (circleId: string) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      
      // First delete all circle members
      const { error: membersError } = await supabase
        .from("circle_members")
        .delete()
        .eq("circle_id", circleId);
      if (membersError) throw membersError;
      
      // Delete sharing preferences for this circle
      const { error: prefsError } = await supabase
        .from("sharing_preferences")
        .delete()
        .eq("circle_id", circleId);
      if (prefsError) throw prefsError;
      
      // Delete any invites for this circle
      const { error: invitesError } = await supabase
        .from("invites")
        .delete()
        .eq("circle_id", circleId);
      if (invitesError) throw invitesError;
      
      // Finally delete the circle
      const { error: circleError } = await supabase
        .from("circles")
        .delete()
        .eq("id", circleId);
      if (circleError) throw circleError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["circles"] });
      queryClient.invalidateQueries({ queryKey: ["sharingPrefs"] });
      setIsDeleteConfirmOpen(false);
      setSelectedCircleId(null);
      setSelectedCircleName("");
      toast({
        title: "Circle deleted",
        description: "The circle and all its data have been removed",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Unable to delete circle",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  // Leave circle mutation (for non-owners)
  const leaveCircleMutation = useMutation({
    mutationFn: async (circleId: string) => {
      if (!session?.user?.id) throw new Error("Not authenticated");
      
      // Remove user from circle members
      const { error: memberError } = await supabase
        .from("circle_members")
        .delete()
        .eq("circle_id", circleId)
        .eq("user_id", session.user.id);
      if (memberError) throw memberError;
      
      // Remove user's sharing preferences for this circle
      const { error: prefsError } = await supabase
        .from("sharing_preferences")
        .delete()
        .eq("circle_id", circleId)
        .eq("user_id", session.user.id);
      if (prefsError) throw prefsError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["circles"] });
      queryClient.invalidateQueries({ queryKey: ["sharingPrefs"] });
      setIsLeaveConfirmOpen(false);
      setSelectedCircleId(null);
      setSelectedCircleName("");
      toast({
        title: "Left circle",
        description: "You have left the circle",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Unable to leave circle",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  // Circle invites query (for both invite and share dialogs)
  const { data: circleInvites } = useQuery({
    queryKey: ["circleInvites", selectedCircleId],
    queryFn: async () => {
      if (!selectedCircleId) return [];
      return await inviteService.getCircleInvites(selectedCircleId);
    },
    enabled: !!selectedCircleId && (isInviteOpen || isShareOpen),
  });

  // Create invite mutation
  const createInviteMutation = useMutation({
    mutationFn: async ({ circleId, email }: { circleId: string; email?: string }) => {
      return await inviteService.createInvite(circleId, email);
    },
    onSuccess: (invite) => {
      queryClient.invalidateQueries({ queryKey: ["circleInvites"] });
      toast({
        title: invite.invitee_email ? "Invite sent" : "Link created",
        description: invite.invitee_email 
          ? `Invitation sent to ${invite.invitee_email}` 
          : "Shareable link generated",
      });
      setInviteEmail("");
    },
    onError: (error: Error) => {
      toast({
        title: "Unable to create invite",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const handleCopyInviteLink = (token: string) => {
    const link = inviteService.getInviteLink(token);
    navigator.clipboard.writeText(link);
    toast({ title: "Link copied", description: "Invite link copied to clipboard" });
  };

  const handleCreateCircle = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    if (name) createCircleMutation.mutate(name);
  };

  const getSharingStatus = (circleId: string) => {
    const prefs = sharingPrefs?.find((p: { circle_id: string }) => p.circle_id === circleId);
    if (!prefs) return "off";
    if (prefs.share_live_location) return "live";
    if (prefs.share_predictions) return "future";
    return "off";
  };

  const getCirclePrefs = (circleId: string) => {
    return sharingPrefs?.find((p: { circle_id: string }) => p.circle_id === circleId) || {
      share_live_location: false,
      share_predictions: false,
      share_events: false,
      require_approval: true,
      share_hours_start: 9,
      share_hours_end: 18,
      share_on_weekends: false,
      max_prediction_hours: 24,
    };
  };

  const formatTimeRange = (start: number, end: number) => {
    const formatHour = (h: number) => {
      const period = h >= 12 ? "PM" : "AM";
      const hour = h > 12 ? h - 12 : h === 0 ? 12 : h;
      return `${hour} ${period}`;
    };
    return `${formatHour(start)} – ${formatHour(end)}`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background pb-20 flex items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="bg-card border-b border-border px-4 py-4">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-xl font-semibold text-foreground">Circles</h1>
          <p className="text-sm text-muted-foreground">
            Manage groups and sharing settings
          </p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* Create Circle Button */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="w-full h-12" variant="outline">
              <Plus className="w-4 h-4 mr-2" />
              Create circle
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create circle</DialogTitle>
              <DialogDescription>
                Create a group to share your location with specific people
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateCircle} className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="circleName">Circle name</Label>
                <Input 
                  id="circleName" 
                  name="name" 
                  required 
                  placeholder="e.g., Family, Work Team" 
                  className="h-11"
                />
              </div>
              <div className="bg-secondary/50 rounded-lg p-3">
                <div className="flex items-center gap-2 text-foreground">
                  <Shield className="w-4 h-4 text-accent" />
                  <span className="text-sm font-medium">Privacy-first defaults</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Estimated locations require your approval before sharing
                </p>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setIsCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={createCircleMutation.isPending}>
                  {createCircleMutation.isPending ? "Creating..." : "Create"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Circles List */}
        {circles && circles.length > 0 ? (
          <div className="space-y-3">
            {circles.map((circle: { id: string; name: string; circle_members?: { user_id: string; role: string; users?: { email: string } }[] }) => {
              const members = circle.circle_members || [];
              const sharingStatus = getSharingStatus(circle.id);
              const prefs = getCirclePrefs(circle.id);
              const userMembership = members.find((m) => m.user_id === session?.user?.id);
              const isOwner = userMembership?.role === "owner";
              const isOwnerOrAdmin = userMembership && ["owner", "admin"].includes(userMembership.role);

              return (
                <Card key={circle.id} className="overflow-hidden">
                  {/* Circle Header */}
                  <div className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Users className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-foreground">{circle.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {members.length} {members.length === 1 ? "member" : "members"}
                          {userMembership && (
                            <span className="ml-1 text-xs">
                              · {userMembership.role === "owner" ? "Owner" : userMembership.role === "admin" ? "Admin" : "Member"}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {prefs.require_approval && (
                          <Badge variant="outline" className="bg-accent/5 text-accent border-accent/30 text-xs font-normal">
                            <Shield className="w-3 h-3 mr-1" />
                            Approval
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={`text-xs font-normal ${
                            sharingStatus === "live"
                              ? "bg-primary/5 text-primary border-primary/30"
                              : sharingStatus === "future"
                              ? "bg-accent/5 text-accent border-accent/30"
                              : "text-muted-foreground"
                          }`}
                        >
                          {sharingStatus === "live" && <MapPin className="w-3 h-3 mr-1" />}
                          {sharingStatus === "future" && <Clock className="w-3 h-3 mr-1" />}
                          {sharingStatus === "live" ? "Live" : sharingStatus === "future" ? "Estimated" : "Off"}
                        </Badge>
                        
                        {/* Circle Actions Dropdown */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            {/* Share Link - available to owner/admin */}
                            {isOwnerOrAdmin && (
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedCircleId(circle.id);
                                  setSelectedCircleName(circle.name);
                                  setIsShareOpen(true);
                                }}
                              >
                                <Share2 className="w-4 h-4 mr-2" />
                                Share invite link
                              </DropdownMenuItem>
                            )}
                            
                            {/* Settings - available to all */}
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedCircleId(circle.id);
                                setIsPrivacyOpen(true);
                              }}
                            >
                              <Settings className="w-4 h-4 mr-2" />
                              Privacy settings
                            </DropdownMenuItem>
                            
                            <DropdownMenuSeparator />
                            
                            {/* Leave Circle - available to non-owners */}
                            {!isOwner && (
                              <DropdownMenuItem
                                className="text-amber-600 focus:text-amber-600"
                                onClick={() => {
                                  setSelectedCircleId(circle.id);
                                  setSelectedCircleName(circle.name);
                                  setIsLeaveConfirmOpen(true);
                                }}
                              >
                                <LogOut className="w-4 h-4 mr-2" />
                                Leave circle
                              </DropdownMenuItem>
                            )}
                            
                            {/* Delete Circle - owner only */}
                            {isOwner && (
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => {
                                  setSelectedCircleId(circle.id);
                                  setSelectedCircleName(circle.name);
                                  setIsDeleteConfirmOpen(true);
                                }}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete circle
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {/* Members */}
                    <div className="flex items-center gap-2 mb-4">
                      <div className="flex -space-x-2">
                        {members.slice(0, 4).map((member, j) => (
                          <Avatar key={j} className="w-7 h-7 border-2 border-card">
                            <AvatarFallback className="bg-secondary text-foreground text-xs">
                              {(member.users?.email || "U").substring(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                        ))}
                      </div>
                      {members.length > 4 && (
                        <span className="text-xs text-muted-foreground">+{members.length - 4}</span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2">
                      {isOwnerOrAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 h-9"
                          onClick={() => {
                            setSelectedCircleId(circle.id);
                            setIsInviteOpen(true);
                          }}
                        >
                          <UserPlus className="w-4 h-4 mr-1.5" />
                          Add members
                        </Button>
                      )}
                      {isOwnerOrAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9"
                          onClick={() => {
                            setSelectedCircleId(circle.id);
                            setSelectedCircleName(circle.name);
                            setIsShareOpen(true);
                          }}
                        >
                          <Share2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Quick Privacy Controls */}
                  <div className="px-4 py-3 bg-secondary/30 border-t border-border space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-normal text-muted-foreground">Live location</Label>
                      <Switch
                        checked={prefs.share_live_location}
                        onCheckedChange={(checked) =>
                          updateSharingMutation.mutate({ circleId: circle.id, shareLive: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-normal text-muted-foreground">Estimated locations</Label>
                      <Switch
                        checked={prefs.share_predictions}
                        onCheckedChange={(checked) =>
                          updateSharingMutation.mutate({ circleId: circle.id, sharePredictions: checked })
                        }
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="p-6 border-dashed text-center">
            <Users className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
            <h3 className="font-medium text-foreground mb-1">No circles yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Create a circle to start sharing with specific people
            </p>
            <Button variant="default" onClick={() => setIsCreateOpen(true)}>
              <Plus className="w-4 h-4 mr-1" />
              Create circle
            </Button>
          </Card>
        )}

        {/* Invite Members Dialog */}
        <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Invite members</DialogTitle>
            </DialogHeader>
            {selectedCircleId && (
              <Tabs defaultValue="email" className="w-full pt-2">
                <TabsList className="grid w-full grid-cols-2 h-10">
                  <TabsTrigger value="email" className="text-sm">
                    <Mail className="w-4 h-4 mr-1.5" />
                    Email
                  </TabsTrigger>
                  <TabsTrigger value="link" className="text-sm">
                    <Link2 className="w-4 h-4 mr-1.5" />
                    Link
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="email" className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="inviteEmail">Email address</Label>
                    <Input
                      id="inviteEmail"
                      type="email"
                      placeholder="friend@example.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <Button
                    className="w-full h-11"
                    onClick={() => inviteEmail && createInviteMutation.mutate({ circleId: selectedCircleId, email: inviteEmail })}
                    disabled={!inviteEmail || createInviteMutation.isPending}
                  >
                    Send invite
                  </Button>
                </TabsContent>
                
                <TabsContent value="link" className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>Shareable link</Label>
                    <div className="flex gap-2">
                      <Input
                        readOnly
                        value={
                          circleInvites?.find((i: { invitee_email?: string }) => !i.invitee_email)?.invite_token
                            ? inviteService.getInviteLink(circleInvites.find((i: { invitee_email?: string }) => !i.invitee_email)!.invite_token)
                            : "Generate link below"
                        }
                        className="font-mono text-sm h-11"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-11 w-11 flex-shrink-0"
                        onClick={() => {
                          const linkInvite = circleInvites?.find((i: { invitee_email?: string }) => !i.invitee_email);
                          if (linkInvite) handleCopyInviteLink(linkInvite.invite_token);
                        }}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <Button
                    className="w-full h-11"
                    variant="outline"
                    onClick={() => createInviteMutation.mutate({ circleId: selectedCircleId })}
                    disabled={createInviteMutation.isPending}
                  >
                    Generate new link
                  </Button>
                </TabsContent>
              </Tabs>
            )}
          </DialogContent>
        </Dialog>

        {/* Privacy Settings Dialog */}
        <Dialog open={isPrivacyOpen} onOpenChange={setIsPrivacyOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-accent" />
                Privacy settings
              </DialogTitle>
              <DialogDescription>
                Control what you share and when
              </DialogDescription>
            </DialogHeader>
            {selectedCircleId && (() => {
              const prefs = getCirclePrefs(selectedCircleId);
              return (
                <div className="space-y-5 pt-2">
                  {/* Approval Mode */}
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="font-normal">Require approval</Label>
                      <p className="text-xs text-muted-foreground">
                        Review before sharing estimated locations
                      </p>
                    </div>
                    <Switch
                      checked={prefs.require_approval}
                      onCheckedChange={(checked) =>
                        updateSharingMutation.mutate({ circleId: selectedCircleId, requireApproval: checked })
                      }
                    />
                  </div>

                  {/* Time-Based Sharing */}
                  <div className="space-y-3 pt-3 border-t border-border">
                    <div>
                      <Label className="font-normal">Sharing hours</Label>
                      <p className="text-xs text-muted-foreground">
                        {formatTimeRange(prefs.share_hours_start, prefs.share_hours_end)}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">Start</Label>
                        <Select
                          value={String(prefs.share_hours_start)}
                          onValueChange={(v) =>
                            updateSharingMutation.mutate({ circleId: selectedCircleId, shareHoursStart: Number(v) })
                          }
                        >
                          <SelectTrigger className="h-10">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 24 }, (_, i) => (
                              <SelectItem key={i} value={String(i)}>
                                {i === 0 ? "12 AM" : i < 12 ? `${i} AM` : i === 12 ? "12 PM" : `${i - 12} PM`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">End</Label>
                        <Select
                          value={String(prefs.share_hours_end)}
                          onValueChange={(v) =>
                            updateSharingMutation.mutate({ circleId: selectedCircleId, shareHoursEnd: Number(v) })
                          }
                        >
                          <SelectTrigger className="h-10">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 24 }, (_, i) => (
                              <SelectItem key={i} value={String(i)}>
                                {i === 0 ? "12 AM" : i < 12 ? `${i} AM` : i === 12 ? "12 PM" : `${i - 12} PM`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Weekend Sharing */}
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="font-normal">Share on weekends</Label>
                      <p className="text-xs text-muted-foreground">
                        Allow sharing on Saturday & Sunday
                      </p>
                    </div>
                    <Switch
                      checked={prefs.share_on_weekends}
                      onCheckedChange={(checked) =>
                        updateSharingMutation.mutate({ circleId: selectedCircleId, shareOnWeekends: checked })
                      }
                    />
                  </div>

                  {/* Max Prediction Hours */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="font-normal">Lookahead limit</Label>
                      <span className="text-sm text-muted-foreground">{prefs.max_prediction_hours}h</span>
                    </div>
                    <Slider
                      value={[prefs.max_prediction_hours]}
                      onValueChange={([v]) =>
                        updateSharingMutation.mutate({ circleId: selectedCircleId, maxPredictionHours: v })
                      }
                      min={1}
                      max={72}
                      step={1}
                    />
                    <p className="text-xs text-muted-foreground">
                      Share estimated locations up to {prefs.max_prediction_hours} hours ahead
                    </p>
                  </div>

                  {/* What's Shared */}
                  <div className="space-y-3 pt-3 border-t border-border">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide">What to share</Label>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Live location</span>
                      <Switch
                        checked={prefs.share_live_location}
                        onCheckedChange={(checked) =>
                          updateSharingMutation.mutate({ circleId: selectedCircleId, shareLive: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Estimated locations</span>
                      <Switch
                        checked={prefs.share_predictions}
                        onCheckedChange={(checked) =>
                          updateSharingMutation.mutate({ circleId: selectedCircleId, sharePredictions: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Calendar events</span>
                      <Switch
                        checked={prefs.share_events}
                        onCheckedChange={(checked) =>
                          updateSharingMutation.mutate({ circleId: selectedCircleId, shareEvents: checked })
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>

        {/* Share Link Dialog */}
        <Dialog open={isShareOpen} onOpenChange={setIsShareOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Share2 className="w-5 h-5 text-primary" />
                Share "{selectedCircleName}"
              </DialogTitle>
              <DialogDescription>
                Generate and share an invite link for this circle
              </DialogDescription>
            </DialogHeader>
            {selectedCircleId && (
              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label>Invite link</Label>
                  <div className="flex gap-2">
                    <Input
                      readOnly
                      value={
                        circleInvites?.find((i: { invitee_email?: string }) => !i.invitee_email)?.invite_token
                          ? inviteService.getInviteLink(circleInvites.find((i: { invitee_email?: string }) => !i.invitee_email)!.invite_token)
                          : "Click generate to create a link"
                      }
                      className="font-mono text-sm h-11"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-11 w-11 flex-shrink-0"
                      disabled={!circleInvites?.find((i: { invitee_email?: string }) => !i.invitee_email)}
                      onClick={() => {
                        const linkInvite = circleInvites?.find((i: { invitee_email?: string }) => !i.invitee_email);
                        if (linkInvite) handleCopyInviteLink(linkInvite.invite_token);
                      }}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                
                <Button
                  className="w-full h-11"
                  onClick={() => createInviteMutation.mutate({ circleId: selectedCircleId })}
                  disabled={createInviteMutation.isPending}
                >
                  {createInviteMutation.isPending ? "Generating..." : "Generate new link"}
                </Button>
                
                <div className="bg-secondary/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">
                    Anyone with this link can join your circle. The link expires after 7 days.
                  </p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Circle Confirmation */}
        <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="text-destructive">Delete "{selectedCircleName}"?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the circle, remove all members, and delete all associated data. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => selectedCircleId && deleteCircleMutation.mutate(selectedCircleId)}
                disabled={deleteCircleMutation.isPending}
              >
                {deleteCircleMutation.isPending ? "Deleting..." : "Delete circle"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Leave Circle Confirmation */}
        <AlertDialog open={isLeaveConfirmOpen} onOpenChange={setIsLeaveConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Leave "{selectedCircleName}"?</AlertDialogTitle>
              <AlertDialogDescription>
                You will no longer share your location with this circle and won't see other members' locations. You can rejoin if invited again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-amber-600 text-white hover:bg-amber-700"
                onClick={() => selectedCircleId && leaveCircleMutation.mutate(selectedCircleId)}
                disabled={leaveCircleMutation.isPending}
              >
                {leaveCircleMutation.isPending ? "Leaving..." : "Leave circle"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </div>
  );
};

export default Circles;
