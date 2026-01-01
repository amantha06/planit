import { supabase } from "@/integrations/supabase/client";

export interface LocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
  timestamp?: Date;
}

class LocationService {
  private watchId: number | null = null;
  private isTracking = false;
  private updateInterval: number = 30000; // 30 seconds
  private lastLocation: LocationData | null = null;

  /**
   * Start tracking user's location and save to database
   */
  async startTracking(userId: string, intervalMs: number = 30000): Promise<void> {
    if (this.isTracking) {
      console.warn("Location tracking is already active");
      return;
    }

    if (!navigator.geolocation) {
      throw new Error("Geolocation is not supported by your browser");
    }

    this.updateInterval = intervalMs;
    this.isTracking = true;

    // Get initial location
    await this.getCurrentLocation(userId);

    // Set up periodic updates
    const updateLocation = async () => {
      if (this.isTracking) {
        await this.getCurrentLocation(userId);
      }
    };

    // Watch for position changes
    this.watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const location: LocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          altitude: position.coords.altitude ?? undefined,
          heading: position.coords.heading ?? undefined,
          speed: position.coords.speed ?? undefined,
          timestamp: new Date(position.timestamp),
        };

        // Only update if location changed significantly (more than 50 meters)
        if (this.shouldUpdateLocation(location)) {
          await this.saveLocation(userId, location);
          this.lastLocation = location;
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 15000,
      }
    );

    // Also update periodically
    setInterval(updateLocation, this.updateInterval);
  }

  /**
   * Stop tracking user's location
   */
  stopTracking(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.isTracking = false;
    this.lastLocation = null;
  }

  /**
   * Get current location once
   */
  async getCurrentLocation(userId: string): Promise<LocationData | null> {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const location: LocationData = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude ?? undefined,
            heading: position.coords.heading ?? undefined,
            speed: position.coords.speed ?? undefined,
            timestamp: new Date(position.timestamp),
          };

          await this.saveLocation(userId, location);
          this.lastLocation = location;
          resolve(location);
        },
        (error) => {
          console.error("Error getting location:", error);
          reject(error);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 10000,
          timeout: 15000,
        }
      );
    });
  }

  /**
   * Save location to database
   */
  private async saveLocation(userId: string, location: LocationData): Promise<void> {
    try {
      const { error } = await supabase.from("locations").insert({
        user_id: userId,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        altitude: location.altitude,
        heading: location.heading,
        speed: location.speed,
        timestamp: location.timestamp?.toISOString() || new Date().toISOString(),
        is_predicted: false,
        source: "gps",
      });

      if (error) {
        console.error("Error saving location:", error);
        throw error;
      }
    } catch (error) {
      console.error("Failed to save location:", error);
    }
  }

  /**
   * Check if location changed significantly enough to warrant an update
   */
  private shouldUpdateLocation(newLocation: LocationData): boolean {
    if (!this.lastLocation) return true;

    // Calculate distance using Haversine formula
    const distance = this.calculateDistance(
      this.lastLocation.latitude,
      this.lastLocation.longitude,
      newLocation.latitude,
      newLocation.longitude
    );

    // Update if moved more than 50 meters
    return distance > 50;
  }

  /**
   * Calculate distance between two coordinates in meters (Haversine formula)
   */
  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Get user's recent locations
   */
  async getRecentLocations(userId: string, limit: number = 10) {
    const { data, error } = await supabase
      .from("locations")
      .select("*")
      .eq("user_id", userId)
      .eq("is_predicted", false)
      .order("timestamp", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data;
  }

  /**
   * Get current location from database
   */
  async getCurrentLocationFromDB(userId: string) {
    const { data, error } = await supabase
      .from("locations")
      .select("*")
      .eq("user_id", userId)
      .eq("is_predicted", false)
      .order("timestamp", { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== "PGRST116") throw error;
    return data;
  }

  isActive(): boolean {
    return this.isTracking;
  }
}

export const locationService = new LocationService();

