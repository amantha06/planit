import { supabase } from "@/integrations/supabase/client";

export interface CircleInvite {
  id: string;
  circle_id: string;
  inviter_id: string;
  invitee_email: string;
  invitee_id?: string;
  invite_token: string;
  status: "pending" | "accepted" | "rejected" | "expired";
  expires_at: string;
  created_at: string;
  circle?: { name: string };
  inviter?: { email: string };
}

class InviteService {
  /**
   * Create a circle invite (by email or generate shareable link)
   */
  async createInvite(
    circleId: string,
    inviteeEmail?: string
  ): Promise<CircleInvite> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    const { data, error } = await supabase
      .from("circle_invites")
      .insert({
        circle_id: circleId,
        inviter_id: session.user.id,
        invitee_email: inviteeEmail || "", // Empty for shareable link
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Get invites for a circle
   */
  async getCircleInvites(circleId: string): Promise<CircleInvite[]> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    const { data, error } = await supabase
      .from("circle_invites")
      .select("*")
      .eq("circle_id", circleId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get user's pending invites
   */
  async getMyInvites(): Promise<CircleInvite[]> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Get invites by email or user ID
    const { data, error } = await supabase
      .from("circle_invites")
      .select("*, circle(name)")
      .or(`invitee_email.eq.${session.user.email},invitee_id.eq.${session.user.id}`)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Accept a circle invite
   */
  async acceptInvite(inviteToken: string): Promise<string> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Use the database function to accept invite
    const { data, error } = await supabase.rpc("accept_circle_invite", {
      invite_token_param: inviteToken,
    });

    if (error) throw error;
    return data; // Returns circle_id
  }

  /**
   * Reject a circle invite
   */
  async rejectInvite(inviteId: string): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    const { error } = await supabase
      .from("circle_invites")
      .update({ status: "rejected" })
      .eq("id", inviteId)
      .or(`invitee_email.eq.${session.user.email},invitee_id.eq.${session.user.id}`);

    if (error) throw error;
  }

  /**
   * Revoke an invite
   */
  async revokeInvite(inviteId: string): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Check if user is circle owner/admin
    const { data: invite } = await supabase
      .from("circle_invites")
      .select("circle_id")
      .eq("id", inviteId)
      .single();

    if (!invite) throw new Error("Invite not found");

    // Verify user is owner/admin
    const { data: member } = await supabase
      .from("circle_members")
      .select("role")
      .eq("circle_id", invite.circle_id)
      .eq("user_id", session.user.id)
      .single();

    if (!member || !["owner", "admin"].includes(member.role)) {
      throw new Error("Only circle owners and admins can revoke invites");
    }

    const { error } = await supabase
      .from("circle_invites")
      .update({ status: "rejected" }) // Mark as rejected to revoke
      .eq("id", inviteId);

    if (error) throw error;
  }

  /**
   * Get invite link for a circle
   */
  getInviteLink(inviteToken: string): string {
    return `${window.location.origin}/invite/${inviteToken}`;
  }
}

export const inviteService = new InviteService();

