/**
 * Direct Database Service - Workaround for schema cache issues
 * Uses REST API directly instead of Supabase client to bypass PostgREST cache
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Import supabase client to get user session token
import { supabase } from '@/integrations/supabase/client';

async function directApiCall(
  table: string,
  method: string = 'GET',
  body?: any,
  filters?: Record<string, string>
): Promise<{ data: any; error: any }> {
  try {
    let url = `${SUPABASE_URL}/rest/v1/${table}`;
    
    // Build query string for filters (PostgREST format)
    if (filters && Object.keys(filters).length > 0) {
      const params: string[] = [];
      Object.entries(filters).forEach(([key, value]) => {
        // Handle special PostgREST operators
        if (key === 'select' || key === 'order') {
          params.push(`${key}=${encodeURIComponent(value)}`);
        } else {
          params.push(`${key}=${encodeURIComponent(value)}`);
        }
      });
      url += `?${params.join('&')}`;
    }

    // Get user's session token for RLS policies
    const { data: { session } } = await supabase.auth.getSession();
    const authToken = session?.access_token || SUPABASE_KEY;

    const headers: Record<string, string> = {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${authToken}`, // Use user's JWT token, not just anon key
      'Content-Type': 'application/json',
      'Prefer': 'return=representation',
    };

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage = errorText;
      
      // Try to parse JSON error
      try {
        const errorJson = JSON.parse(errorText);
        errorMessage = errorJson.message || errorJson.error_description || errorText;
      } catch {
        // Keep original error text
      }

      // Check for schema cache error or missing table
      if (errorMessage.includes('schema cache') || errorMessage.includes('not found') || response.status === 404) {
        return {
          data: null,
          error: { 
            message: `Table '${table}' not found. The database tables need to be created first. Please run the migration in Supabase SQL Editor. See FIX_SCHEMA_CACHE.md for instructions.`,
            code: 'SCHEMA_CACHE_ERROR',
            status: response.status,
            helpUrl: 'https://supabase.com/dashboard/project/arunouabaapjzdvubpdx/editor'
          },
        };
      }

      return {
        data: null,
        error: { message: errorMessage, code: response.status },
      };
    }

    if (method === 'DELETE' || response.status === 204) {
      return { data: null, error: null };
    }

    const data = await response.json();
    return { data, error: null };
  } catch (error: any) {
    return {
      data: null,
      error: { message: error.message, code: 'NETWORK_ERROR' },
    };
  }
}

export const directDbService = {
  // Circles
  async getCircles(userId: string) {
    // First get circle_members for this user to know which circles they belong to
    const { data: userMembers, error: membersError } = await directApiCall('circle_members', 'GET', undefined, {
      'user_id': `eq.${userId}`,
      'select': 'circle_id,role,user_id',
    });

    if (membersError || !userMembers || userMembers.length === 0) return [];

    // Get all circles (we'll filter client-side since PostgREST joins are complex)
    const { data: allCircles, error: circlesError } = await directApiCall('circles', 'GET', undefined, {
      'select': '*',
      'order': 'created_at.desc',
    });

    if (circlesError || !allCircles) return [];

    // Filter to only circles this user is a member of
    const circleIds = userMembers.map((m: any) => m.circle_id);
    const userCircles = allCircles.filter((c: any) => circleIds.includes(c.id));

    // Get ALL members for these circles (for displaying avatars)
    const { data: allMembers } = await directApiCall('circle_members', 'GET', undefined, {
      'circle_id': `in.(${circleIds.join(',')})`,
      'select': 'circle_id,role,user_id',
    });

    // Add member info to each circle
    return userCircles.map((circle: any) => ({
      ...circle,
      circle_members: (allMembers || []).filter((m: any) => m.circle_id === circle.id),
    }));
  },

  async createCircle(userId: string, name: string) {
    const { data: circle, error } = await directApiCall('circles', 'POST', {
      name,
      created_by: userId,
    });

    if (error) {
      // Provide more helpful error message
      if (error.code === 'SCHEMA_CACHE_ERROR') {
        throw new Error(error.message);
      }
      throw new Error(error.message || 'Failed to create circle');
    }

    // Add as owner
    await directApiCall('circle_members', 'POST', {
      circle_id: circle.id,
      user_id: userId,
      role: 'owner',
    });

    // Create sharing preference
    await directApiCall('sharing_preferences', 'POST', {
      user_id: userId,
      circle_id: circle.id,
      share_live_location: true,
      share_predictions: true,
      share_events: true,
    });

    return circle;
  },

  // Events
  async getEvents(userId: string, startDate?: Date, endDate?: Date) {
    let filters: Record<string, string> = {
      'user_id': `eq.${userId}`,
      'order': 'start_time.asc',
      'select': '*',
    };

    // Build date filters properly
    if (startDate && endDate) {
      filters['start_time'] = `gte.${startDate.toISOString()},lte.${endDate.toISOString()}`;
    } else if (startDate) {
      filters['start_time'] = `gte.${startDate.toISOString()}`;
    } else if (endDate) {
      filters['start_time'] = `lte.${endDate.toISOString()}`;
    }

    const { data, error } = await directApiCall('events', 'GET', undefined, filters);
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async createEvent(userId: string, event: any) {
    // Ensure we pass all fields including location coordinates
    const eventData = {
      user_id: userId,
      title: event.title,
      description: event.description || null,
      start_time: event.start_time,
      end_time: event.end_time,
      location_name: event.location_name || null,
      location_latitude: event.location_latitude || null,
      location_longitude: event.location_longitude || null,
      calendar_source: event.calendar_source || 'planit',
      is_all_day: event.is_all_day || false,
    };
    
    const { data, error } = await directApiCall('events', 'POST', eventData);
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  },

  // Locations
  async saveLocation(userId: string, location: any) {
    const { data, error } = await directApiCall('locations', 'POST', {
      ...location,
      user_id: userId,
      is_predicted: false,
      source: 'gps',
    });
    if (error) throw error;
    return data;
  },

  async getCurrentLocation(userId: string) {
    const { data, error } = await directApiCall('locations', 'GET', undefined, {
      'user_id': `eq.${userId}`,
      'is_predicted': 'eq.false',
      'order': 'timestamp.desc',
      'limit': '1',
    });
    if (error && error.code !== 404) throw error;
    return data?.[0] || null;
  },

  // Sharing preferences
  async getSharingPrefs(userId: string) {
    const { data, error } = await directApiCall('sharing_preferences', 'GET', undefined, {
      'user_id': `eq.${userId}`,
    });
    if (error) throw error;
    return data || [];
  },

  async updateSharingPrefs(userId: string, circleId: string, prefs: any) {
    // Try update first, if fails then insert
    const { error: updateError } = await directApiCall(
      'sharing_preferences',
      'PATCH',
      prefs,
      {
        'user_id': `eq.${userId}`,
        'circle_id': `eq.${circleId}`,
      }
    );

    if (updateError) {
      // Insert if doesn't exist
      const { error: insertError } = await directApiCall('sharing_preferences', 'POST', {
        user_id: userId,
        circle_id: circleId,
        ...prefs,
      });
      if (insertError) throw insertError;
    }
  },
};

