import { supabase } from "@/integrations/supabase/client";

export interface FriendRequest {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  created_at: string;
  requester?: { email: string };
  recipient?: { email: string };
}

export interface Friend {
  id: string;
  user_id: string;
  friend_id: string;
  created_at: string;
  friend?: { email: string; id: string };
}

class FriendService {
  /**
   * Search for users by email
   */
  async searchUsers(email: string): Promise<{ id: string; email: string }[]> {
    // Note: Supabase doesn't allow direct querying of auth.users
    // This would typically require a backend function or a public profiles table
    // For now, we'll use a workaround: try to find users via their email in events/locations
    
    // In a production app, you'd have a profiles table or use Supabase Edge Function
    // For now, return empty array - this should be implemented via backend
    return [];
  }

  /**
   * Send a friend request
   */
  async sendFriendRequest(recipientEmail: string): Promise<FriendRequest> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // First, we need to find the user by email
    // Since we can't query auth.users directly, we'll need a backend endpoint
    // For now, this is a placeholder that should be implemented
    
    // Get recipient user ID (would need backend or profiles table)
    // For now, throw error - this needs backend implementation
    throw new Error("Friend requests require backend implementation. User search by email needs a profiles table or backend endpoint.");
  }

  /**
   * Get pending friend requests (sent and received)
   */
  async getFriendRequests(): Promise<{
    sent: FriendRequest[];
    received: FriendRequest[];
  }> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Get sent requests
    const { data: sent, error: sentError } = await supabase
      .from("friend_requests")
      .select("*")
      .eq("requester_id", session.user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (sentError) throw sentError;

    // Get received requests
    const { data: received, error: receivedError } = await supabase
      .from("friend_requests")
      .select("*")
      .eq("recipient_id", session.user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (receivedError) throw receivedError;

    return {
      sent: sent || [],
      received: received || [],
    };
  }

  /**
   * Accept a friend request
   */
  async acceptFriendRequest(requestId: string): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Use the database function to accept friend request
    const { error } = await supabase.rpc("accept_friend_request", {
      request_id: requestId,
    });

    if (error) throw error;
  }

  /**
   * Reject a friend request
   */
  async rejectFriendRequest(requestId: string): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    const { error } = await supabase
      .from("friend_requests")
      .update({ status: "rejected" })
      .eq("id", requestId)
      .eq("recipient_id", session.user.id);

    if (error) throw error;
  }

  /**
   * Cancel a friend request
   */
  async cancelFriendRequest(requestId: string): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    const { error } = await supabase
      .from("friend_requests")
      .update({ status: "cancelled" })
      .eq("id", requestId)
      .eq("requester_id", session.user.id);

    if (error) throw error;
  }

  /**
   * Get user's friends list
   */
  async getFriends(): Promise<Friend[]> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    const { data, error } = await supabase
      .from("friends")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Remove a friend
   */
  async removeFriend(friendId: string): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Remove bidirectional friendship
    const { error: error1 } = await supabase
      .from("friends")
      .delete()
      .eq("user_id", session.user.id)
      .eq("friend_id", friendId);

    const { error: error2 } = await supabase
      .from("friends")
      .delete()
      .eq("user_id", friendId)
      .eq("friend_id", session.user.id);

    if (error1) throw error1;
    if (error2) throw error2;
  }
}

export const friendService = new FriendService();

