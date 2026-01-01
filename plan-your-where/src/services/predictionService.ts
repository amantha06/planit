import { supabase } from "@/integrations/supabase/client";
import { calendarService } from "./calendarService";

// Confidence levels - human readable
export const CONFIDENCE_LABELS = {
  confirmed: {
    label: "Confirmed",
    description: "Based on confirmed calendar event with location",
    color: "bg-green-500",
    textColor: "text-green-700"
  },
  likely: {
    label: "Likely",
    description: "Strong historical pattern supports this",
    color: "bg-blue-500",
    textColor: "text-blue-700"
  },
  possible: {
    label: "Possible",
    description: "Some data supports this prediction",
    color: "bg-yellow-500",
    textColor: "text-yellow-700"
  },
  uncertain: {
    label: "Uncertain",
    description: "Limited data, best guess",
    color: "bg-gray-400",
    textColor: "text-gray-600"
  }
} as const;

export type ConfidenceLabel = keyof typeof CONFIDENCE_LABELS;

export interface Prediction {
  id?: string;
  user_id: string;
  predicted_time: string;
  latitude: number;
  longitude: number;
  confidence: number;
  confidence_label: ConfidenceLabel;
  confidence_description?: string;
  location_name?: string;
  reasoning?: string;
  based_on_event_id?: string;
  model_version?: string;
  is_approved?: boolean;
  requires_approval?: boolean;
  prediction_type?: "event" | "pattern";
  ai_generated?: boolean;
}

export interface Trip {
  id?: string;
  user_id: string;
  title: string;
  destination_city: string;
  destination_country?: string;
  destination_latitude?: number;
  destination_longitude?: number;
  start_date: string;
  end_date: string;
  description?: string;
  is_public: boolean;
  share_with_circles: boolean;
}

export interface NetworkOverlap {
  your_trip: Trip;
  their_trip: Trip;
  overlap_city: string;
  overlap_start: string;
  overlap_end: string;
  overlap_days: number;
  contact_email: string;
}

export interface PredictionFeedback {
  prediction_id: string;
  was_accurate: boolean;
  actual_latitude?: number;
  actual_longitude?: number;
  actual_location_name?: string;
  feedback_note?: string;
}

// AI Backend URL
const AI_BACKEND_URL = import.meta.env.VITE_AI_BACKEND_URL || "http://localhost:8000";

/**
 * Convert numeric confidence to human-readable label
 */
export function confidenceToLabel(confidence: number): ConfidenceLabel {
  if (confidence >= 90) return "confirmed";
  if (confidence >= 70) return "likely";
  if (confidence >= 50) return "possible";
  return "uncertain";
}

class PredictionService {
  /**
   * Check if AI backend is available
   */
  private async isAIBackendAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${AI_BACKEND_URL}/health`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Generate predictions for a user
   * Uses AI backend if available, otherwise falls back to simple rules
   */
  async generatePredictions(
    userId: string, 
    hoursAhead: number = 24,
    autoApprove: boolean = false
  ): Promise<Prediction[]> {
    try {
      const useAI = await this.isAIBackendAvailable();
      
      if (useAI) {
        try {
          const response = await fetch(`${AI_BACKEND_URL}/predictions/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_id: userId,
              hours_ahead: hoursAhead,
              include_events: true,
              include_patterns: true,
              auto_approve: autoApprove,
            }),
          });

          if (response.ok) {
            const predictions = await response.json();
            console.log("✅ Generated predictions using AI backend:", predictions.length);
            return predictions.map((p: Prediction) => ({
              ...p,
              ai_generated: true,
              confidence_label: p.confidence_label || confidenceToLabel(p.confidence),
            }));
          }
        } catch (error) {
          console.warn("AI backend unavailable, using fallback:", error);
        }
      }

      // Fallback to simple rule-based predictions
      return await this.generateSimplePredictions(userId, hoursAhead);
    } catch (error) {
      console.error("Error generating predictions:", error);
      throw error;
    }
  }

  /**
   * Simple rule-based prediction (fallback)
   */
  private async generateSimplePredictions(
    userId: string, 
    hoursAhead: number = 24
  ): Promise<Prediction[]> {
    const now = new Date();
    const future = new Date(now.getTime() + hoursAhead * 60 * 60 * 1000);
    const events = await calendarService.getEvents(userId, now, future);

    const { data: locations } = await supabase
      .from("locations")
      .select("*")
      .eq("user_id", userId)
      .eq("is_predicted", false)
      .order("timestamp", { ascending: false })
      .limit(50);

    const predictions: Prediction[] = [];

    // Generate from events
    for (const event of events) {
      if (event.location_latitude && event.location_longitude) {
        const confidence = this.calculateEventConfidence(event);
        predictions.push({
          user_id: userId,
          predicted_time: event.start_time,
          latitude: event.location_latitude,
          longitude: event.location_longitude,
          confidence,
          confidence_label: confidenceToLabel(confidence),
          location_name: event.location_name,
          reasoning: `Based on calendar event: ${event.title}`,
          based_on_event_id: event.id,
          is_approved: false,
          requires_approval: true,
          prediction_type: "event",
          ai_generated: false,
        });
      }
    }

    // Generate from patterns
    if (locations && locations.length > 0) {
      const patternPredictions = this.predictFromPatterns(userId, locations, hoursAhead);
      predictions.push(...patternPredictions);
    }

    // Save predictions
    if (predictions.length > 0) {
      await this.savePredictions(predictions);
    }

    return predictions;
  }

  private calculateEventConfidence(event: { start_time: string; location_latitude?: number; location_longitude?: number }): number {
    const eventTime = new Date(event.start_time);
    const now = new Date();
    const hoursUntil = (eventTime.getTime() - now.getTime()) / (1000 * 60 * 60);

    let confidence = 85;
    if (hoursUntil < 2) confidence = 95;
    else if (hoursUntil < 6) confidence = 90;
    else if (hoursUntil < 12) confidence = 85;
    else confidence = 75;

    if (!event.location_latitude || !event.location_longitude) {
      confidence -= 20;
    }

    return Math.max(0, Math.min(100, confidence));
  }

  private predictFromPatterns(
    userId: string,
    locations: { latitude: number; longitude: number; timestamp: string }[],
    hoursAhead: number
  ): Prediction[] {
    const predictions: Prediction[] = [];
    const now = new Date();

    const locationByHour: { [hour: number]: typeof locations } = {};
    locations.forEach((loc) => {
      const hour = new Date(loc.timestamp).getHours();
      if (!locationByHour[hour]) locationByHour[hour] = [];
      locationByHour[hour].push(loc);
    });

    for (let i = 1; i <= Math.min(hoursAhead, 12); i++) {
      const futureTime = new Date(now.getTime() + i * 60 * 60 * 1000);
      const futureHour = futureTime.getHours();

      if (locationByHour[futureHour] && locationByHour[futureHour].length > 0) {
        const avgLat = locationByHour[futureHour].reduce((sum, loc) => sum + loc.latitude, 0) / locationByHour[futureHour].length;
        const avgLon = locationByHour[futureHour].reduce((sum, loc) => sum + loc.longitude, 0) / locationByHour[futureHour].length;
        const confidence = Math.min(60, locationByHour[futureHour].length * 10);

        if (confidence >= 40) {
          predictions.push({
            user_id: userId,
            predicted_time: futureTime.toISOString(),
            latitude: avgLat,
            longitude: avgLon,
            confidence: Math.round(confidence),
            confidence_label: confidenceToLabel(confidence),
            reasoning: `Based on your patterns at ${futureHour}:00`,
            is_approved: false,
            requires_approval: true,
            prediction_type: "pattern",
            ai_generated: false,
          });
        }
      }
    }

    return predictions;
  }

  private async savePredictions(predictions: Prediction[]): Promise<void> {
    const userId = predictions[0]?.user_id;
    if (userId) {
      await supabase
        .from("predictions")
        .delete()
        .eq("user_id", userId)
        .lt("predicted_time", new Date().toISOString());
    }

    const cleanPredictions = predictions.map((p) => ({
      user_id: p.user_id,
      predicted_time: p.predicted_time,
      latitude: p.latitude,
      longitude: p.longitude,
      confidence: p.confidence,
      confidence_label: p.confidence_label,
      location_name: p.location_name,
      reasoning: p.reasoning,
      based_on_event_id: p.based_on_event_id,
      model_version: p.model_version,
      is_approved: p.is_approved || false,
      expires_at: new Date(new Date(p.predicted_time).getTime() + 24 * 60 * 60 * 1000).toISOString(),
    }));

    await supabase.from("predictions").insert(cleanPredictions);
  }

  /**
   * Get predictions for a user
   */
  async getPredictions(
    userId: string,
    startDate?: Date,
    endDate?: Date,
    onlyApproved: boolean = false
  ): Promise<Prediction[]> {
    let query = supabase
      .from("predictions")
      .select("*")
      .eq("user_id", userId)
      .order("predicted_time", { ascending: true });

    if (startDate) query = query.gte("predicted_time", startDate.toISOString());
    if (endDate) query = query.lte("predicted_time", endDate.toISOString());
    if (onlyApproved) query = query.eq("is_approved", true);

    const { data, error } = await query;
    if (error) throw error;

    return (data || []).map((p) => ({
      ...p,
      confidence_label: p.confidence_label || confidenceToLabel(p.confidence),
    }));
  }

  /**
   * Get pending predictions that need approval
   */
  async getPendingApprovals(userId: string): Promise<Prediction[]> {
    try {
      const useAI = await this.isAIBackendAvailable();
      
      if (useAI) {
        const response = await fetch(`${AI_BACKEND_URL}/predictions/${userId}/pending`);
        if (response.ok) {
          const data = await response.json();
          return data.predictions || [];
        }
      }

      // Fallback to direct query
      const { data, error } = await supabase
        .from("predictions")
        .select("*")
        .eq("user_id", userId)
        .eq("is_approved", false)
        .gt("predicted_time", new Date().toISOString())
        .order("predicted_time", { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error fetching pending approvals:", error);
      return [];
    }
  }

  /**
   * Approve a prediction for sharing
   */
  async approvePrediction(
    userId: string,
    predictionId: string,
    shareWithCircles?: string[],
    shareWithFriends: boolean = false
  ): Promise<{ success: boolean; message: string }> {
    try {
      const useAI = await this.isAIBackendAvailable();
      
      if (useAI) {
        const response = await fetch(`${AI_BACKEND_URL}/predictions/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            prediction_id: predictionId,
            share_with_circles: shareWithCircles,
            share_with_friends: shareWithFriends,
          }),
        });

        if (response.ok) {
          return await response.json();
        }
      }

      // Fallback
      await supabase
        .from("predictions")
        .update({ is_approved: true })
        .eq("id", predictionId)
        .eq("user_id", userId);

      return { success: true, message: "Prediction approved for sharing" };
    } catch (error) {
      console.error("Error approving prediction:", error);
      return { success: false, message: "Failed to approve prediction" };
    }
  }

  /**
   * Revoke approval for a prediction
   */
  async revokeApproval(userId: string, predictionId: string): Promise<{ success: boolean }> {
    try {
      await supabase
        .from("predictions")
        .update({ is_approved: false })
        .eq("id", predictionId)
        .eq("user_id", userId);

      return { success: true };
    } catch (error) {
      console.error("Error revoking approval:", error);
      return { success: false };
    }
  }

  /**
   * Submit feedback on a prediction
   */
  async submitFeedback(
    userId: string,
    feedback: PredictionFeedback
  ): Promise<{ success: boolean; message: string }> {
    try {
      const useAI = await this.isAIBackendAvailable();
      
      if (useAI) {
        const response = await fetch(`${AI_BACKEND_URL}/predictions/feedback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            ...feedback,
          }),
        });

        if (response.ok) {
          return await response.json();
        }
      }

      // Fallback - store directly
      await supabase.from("prediction_feedback").insert({
        user_id: userId,
        ...feedback,
      });

      return { 
        success: true, 
        message: feedback.was_accurate 
          ? "Thanks! Your feedback helps improve predictions." 
          : "Thanks for letting us know. We'll work to improve." 
      };
    } catch (error) {
      console.error("Error submitting feedback:", error);
      return { success: false, message: "Failed to submit feedback" };
    }
  }

  /**
   * Get prediction at specific time
   */
  async getPredictionAtTime(userId: string, targetTime: Date): Promise<Prediction | null> {
    const { data, error } = await supabase
      .from("predictions")
      .select("*")
      .eq("user_id", userId)
      .gte("predicted_time", new Date(targetTime.getTime() - 30 * 60 * 1000).toISOString())
      .lte("predicted_time", new Date(targetTime.getTime() + 30 * 60 * 1000).toISOString())
      .order("predicted_time", { ascending: true })
      .limit(1)
      .single();

    if (error && error.code !== "PGRST116") throw error;
    
    if (data) {
      return {
        ...data,
        confidence_label: data.confidence_label || confidenceToLabel(data.confidence),
      };
    }
    return null;
  }
}


// =============================================================================
// TRIP SERVICE
// =============================================================================

class TripServiceClient {
  /**
   * Create a new trip
   */
  async createTrip(userId: string, trip: Omit<Trip, "id" | "user_id">): Promise<Trip> {
    try {
      const response = await fetch(`${AI_BACKEND_URL}/trips`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          ...trip,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        return data.trip;
      }

      // Fallback to direct DB
      const { data, error } = await supabase
        .from("trips")
        .insert({ user_id: userId, ...trip })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error creating trip:", error);
      throw error;
    }
  }

  /**
   * Get user's trips
   */
  async getUserTrips(userId: string, includePast: boolean = false): Promise<Trip[]> {
    try {
      let query = supabase
        .from("trips")
        .select("*")
        .eq("user_id", userId)
        .order("start_date", { ascending: true });

      if (!includePast) {
        query = query.gte("end_date", new Date().toISOString());
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error fetching trips:", error);
      return [];
    }
  }

  /**
   * Get network overlaps (THE KILLER FEATURE)
   */
  async getNetworkOverlaps(userId: string): Promise<NetworkOverlap[]> {
    try {
      const response = await fetch(`${AI_BACKEND_URL}/trips/${userId}/overlaps`);
      
      if (response.ok) {
        const data = await response.json();
        return data.overlaps || [];
      }

      // No good fallback for this - requires complex query
      return [];
    } catch (error) {
      console.error("Error fetching overlaps:", error);
      return [];
    }
  }

  /**
   * Update a trip
   */
  async updateTrip(userId: string, tripId: string, updates: Partial<Trip>): Promise<Trip | null> {
    try {
      const { data, error } = await supabase
        .from("trips")
        .update(updates)
        .eq("id", tripId)
        .eq("user_id", userId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error updating trip:", error);
      return null;
    }
  }

  /**
   * Delete a trip
   */
  async deleteTrip(userId: string, tripId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("trips")
        .delete()
        .eq("id", tripId)
        .eq("user_id", userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Error deleting trip:", error);
      return false;
    }
  }
}

export const predictionService = new PredictionService();
export const tripService = new TripServiceClient();
