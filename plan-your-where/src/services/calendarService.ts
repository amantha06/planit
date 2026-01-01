import { supabase } from "@/integrations/supabase/client";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const GOOGLE_REDIRECT_URI = `${window.location.origin}/auth/callback`;
const AI_BACKEND_URL = import.meta.env.VITE_AI_BACKEND_URL || "http://localhost:8000";

export interface CalendarEvent {
  id?: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location_name?: string;
  location_latitude?: number;
  location_longitude?: number;
  calendar_id?: string;
  calendar_source: "planit" | "google" | "apple" | "outlook";
  is_all_day?: boolean;
}

class CalendarService {
  /**
   * Initiate Google Calendar OAuth flow
   * Uses backend to generate authorization URL
   */
  async connectGoogleCalendar(): Promise<void> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    try {
      // Get authorization URL from backend
      const response = await fetch(`${AI_BACKEND_URL}/google-calendar/authorize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: session.user.id,
          state: session.user.id, // Use user ID as state for security
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Failed to get authorization URL");
      }

      const { authorization_url } = await response.json();
      window.location.href = authorization_url;
    } catch (error: any) {
      console.error("Error connecting Google Calendar:", error);
      throw new Error(error.message || "Failed to connect Google Calendar");
    }
  }

  /**
   * Handle OAuth callback and exchange code for tokens
   */
  async handleOAuthCallback(code: string, userId: string): Promise<void> {
    try {
      // Exchange code for tokens via backend
      const response = await fetch(`${AI_BACKEND_URL}/google-calendar/callback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          user_id: userId,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Failed to exchange code for tokens");
      }

      const tokens = await response.json();

      // Store tokens in Supabase
      const { error } = await supabase.from("calendar_syncs").upsert({
        user_id: userId,
        provider: "google",
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_expires_at: tokens.token_expires_at,
        is_active: true,
        last_synced_at: new Date().toISOString(),
      });

      if (error) throw error;

      // Trigger initial sync
      await this.syncGoogleCalendar(userId);
    } catch (error) {
      console.error("Error handling OAuth callback:", error);
      throw error;
    }
  }

  /**
   * Sync events from Google Calendar to PlanIt
   */
  async syncGoogleCalendar(userId: string): Promise<void> {
    try {
      // Get calendar sync info
      const { data: syncData, error: syncError } = await supabase
        .from("calendar_syncs")
        .select("*")
        .eq("user_id", userId)
        .eq("provider", "google")
        .eq("is_active", true)
        .single();

      if (syncError || !syncData) {
        throw new Error("Google Calendar not connected");
      }

      // Call backend to sync events from Google Calendar
      const response = await fetch(`${AI_BACKEND_URL}/google-calendar/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          access_token: syncData.access_token,
          refresh_token: syncData.refresh_token,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Failed to sync Google Calendar");
      }

      const result = await response.json();
      const events = result.events || [];

      // Save synced events to PlanIt database
      for (const event of events) {
        // Check if event already exists (by google_event_id)
        const { data: existing } = await supabase
          .from("events")
          .select("id")
          .eq("calendar_id", event.google_event_id)
          .eq("user_id", userId)
          .single();

        if (!existing) {
          // Create new event
          await supabase.from("events").insert({
            user_id: userId,
            title: event.title,
            description: event.description,
            start_time: event.start_time,
            end_time: event.end_time,
            location_name: event.location_name,
            location_latitude: event.location_latitude,
            location_longitude: event.location_longitude,
            calendar_id: event.google_event_id,
            calendar_source: "google",
            is_all_day: event.is_all_day,
          });
        }
      }

      // Update last synced time
      await supabase
        .from("calendar_syncs")
        .update({ last_synced_at: new Date().toISOString() })
        .eq("id", syncData.id);
    } catch (error) {
      console.error("Error syncing Google Calendar:", error);
      throw error;
    }
  }

  /**
   * Get user's calendar events
   */
  async getEvents(
    userId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<CalendarEvent[]> {
    let query = supabase
      .from("events")
      .select("*")
      .eq("user_id", userId)
      .order("start_time", { ascending: true });

    if (startDate) {
      query = query.gte("start_time", startDate.toISOString());
    }

    if (endDate) {
      query = query.lte("start_time", endDate.toISOString());
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  }

  /**
   * Create a new event
   * If Google Calendar is connected, also creates it in Google Calendar
   */
  async createEvent(userId: string, event: Omit<CalendarEvent, "id">): Promise<CalendarEvent> {
    // First, create event in PlanIt database
    const { data: planitEvent, error } = await supabase
      .from("events")
      .insert({
        ...event,
        user_id: userId,
      })
      .select()
      .single();

    if (error) throw error;

    // If Google Calendar is connected, sync to Google Calendar
    const isConnected = await this.isGoogleCalendarConnected(userId);
    if (isConnected && event.calendar_source !== "google") {
      try {
        const { data: syncData } = await supabase
          .from("calendar_syncs")
          .select("*")
          .eq("user_id", userId)
          .eq("provider", "google")
          .eq("is_active", true)
          .single();

        if (syncData) {
          // Create event in Google Calendar via backend
          const response = await fetch(`${AI_BACKEND_URL}/google-calendar/create-event`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_id: userId,
              access_token: syncData.access_token,
              refresh_token: syncData.refresh_token,
              title: event.title,
              description: event.description,
              start_time: event.start_time,
              end_time: event.end_time,
              location_name: event.location_name,
              location_latitude: event.location_latitude,
              location_longitude: event.location_longitude,
            }),
          });

          if (response.ok) {
            const result = await response.json();
            // Update PlanIt event with Google Calendar ID
            if (result.google_event_id) {
              await supabase
                .from("events")
                .update({
                  calendar_id: result.google_event_id,
                  calendar_source: "google",
                })
                .eq("id", planitEvent.id);
              
              planitEvent.calendar_id = result.google_event_id;
              planitEvent.calendar_source = "google";
            }
          }
        }
      } catch (error) {
        console.error("Error syncing event to Google Calendar:", error);
        // Don't throw - event was created in PlanIt, sync failure is non-critical
      }
    }

    return planitEvent;
  }

  /**
   * Update an event
   */
  async updateEvent(eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const { data, error } = await supabase
      .from("events")
      .update(updates)
      .eq("id", eventId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Delete an event
   */
  async deleteEvent(eventId: string): Promise<void> {
    const { error } = await supabase.from("events").delete().eq("id", eventId);

    if (error) throw error;
  }

  /**
   * Check if Google Calendar is connected
   */
  async isGoogleCalendarConnected(userId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from("calendar_syncs")
      .select("id")
      .eq("user_id", userId)
      .eq("provider", "google")
      .eq("is_active", true)
      .single();

    return !error && !!data;
  }

  /**
   * Disconnect Google Calendar
   */
  async disconnectGoogleCalendar(userId: string): Promise<void> {
    const { error } = await supabase
      .from("calendar_syncs")
      .update({ is_active: false })
      .eq("user_id", userId)
      .eq("provider", "google");

    if (error) throw error;
  }
}

export const calendarService = new CalendarService();

