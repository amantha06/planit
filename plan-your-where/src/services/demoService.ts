/**
 * Demo Service - Provides demo data when in demo mode
 * Wraps real services and returns demo data when appropriate
 */

const AI_BACKEND_URL = import.meta.env.VITE_AI_BACKEND_URL || "http://localhost:8000";

export const DEMO_USER_ID = "demo-user-00000000-0000-0000-0000-000000000001";

// Check if we're in demo mode
export function isInDemoMode(): boolean {
  return localStorage.getItem("planit_demo_mode") === "true";
}

// Get demo data from backend
export async function getDemoData() {
  try {
    const response = await fetch(`${AI_BACKEND_URL}/demo/bootstrap`);
    if (!response.ok) throw new Error("Failed to fetch demo data");
    return await response.json();
  } catch (error) {
    console.error("Error fetching demo data:", error);
    return null;
  }
}

// Get demo predictions
export async function getDemoPredictions() {
  try {
    const response = await fetch(`${AI_BACKEND_URL}/demo/predictions`);
    if (!response.ok) throw new Error("Failed to fetch demo predictions");
    const data = await response.json();
    return data.predictions || [];
  } catch (error) {
    console.error("Error fetching demo predictions:", error);
    return getLocalDemoPredictions();
  }
}

// Get demo overlaps
export async function getDemoOverlaps() {
  try {
    const response = await fetch(`${AI_BACKEND_URL}/demo/overlaps`);
    if (!response.ok) throw new Error("Failed to fetch demo overlaps");
    const data = await response.json();
    return data.overlaps || [];
  } catch (error) {
    console.error("Error fetching demo overlaps:", error);
    return getLocalDemoOverlaps();
  }
}

// Get demo notifications
export async function getDemoNotifications() {
  try {
    const response = await fetch(`${AI_BACKEND_URL}/demo/notifications`);
    if (!response.ok) throw new Error("Failed to fetch demo notifications");
    const data = await response.json();
    return data.notifications || [];
  } catch (error) {
    console.error("Error fetching demo notifications:", error);
    return [];
  }
}

// Local fallback demo data

function getLocalDemoPredictions() {
  const now = new Date();
  
  return [
    {
      id: "demo-pred-1",
      user_id: DEMO_USER_ID,
      predicted_time: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
      latitude: 37.7849,
      longitude: -122.4094,
      confidence: 95,
      confidence_label: "confirmed",
      location_name: "Notion HQ",
      reasoning: "Based on calendar event: Team Standup",
      is_approved: true,
    },
    {
      id: "demo-pred-2",
      user_id: DEMO_USER_ID,
      predicted_time: new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(),
      latitude: 37.7762,
      longitude: -122.4219,
      confidence: 85,
      confidence_label: "likely",
      location_name: "Blue Bottle Coffee",
      reasoning: "Based on calendar event: Lunch with Sarah",
      is_approved: true,
    },
    {
      id: "demo-pred-3",
      user_id: DEMO_USER_ID,
      predicted_time: new Date(now.getTime() + 10 * 60 * 60 * 1000).toISOString(),
      latitude: 37.7797,
      longitude: -122.4053,
      confidence: 70,
      confidence_label: "possible",
      location_name: "Equinox SOMA",
      reasoning: "Historical pattern: Usually at gym in evening",
      is_approved: false,
    },
  ];
}

function getLocalDemoOverlaps() {
  const now = new Date();
  
  return [
    {
      overlap_city: "San Francisco",
      overlap_start: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString(),
      overlap_end: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000).toISOString(),
      overlap_days: 3,
      contact_email: "sarah@planit-demo.com",
      contact_name: "Sarah Kim",
    },
    {
      overlap_city: "New York",
      overlap_start: new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000).toISOString(),
      overlap_end: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      overlap_days: 3,
      contact_email: "marcus@planit-demo.com",
      contact_name: "Marcus Johnson",
    },
  ];
}

// Demo events (fake calendar data)
export function getDemoEvents() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  return [
    {
      id: "demo-event-1",
      user_id: DEMO_USER_ID,
      title: "Team Standup",
      description: "Daily sync with engineering",
      start_time: new Date(today.getTime() + 9 * 60 * 60 * 1000).toISOString(),
      end_time: new Date(today.getTime() + 9.5 * 60 * 60 * 1000).toISOString(),
      location_name: "Notion HQ, San Francisco",
      location_latitude: 37.7849,
      location_longitude: -122.4094,
      calendar_source: "planit",
    },
    {
      id: "demo-event-2",
      user_id: DEMO_USER_ID,
      title: "Lunch with Sarah",
      description: "Catch up on product roadmap",
      start_time: new Date(today.getTime() + 12 * 60 * 60 * 1000).toISOString(),
      end_time: new Date(today.getTime() + 13 * 60 * 60 * 1000).toISOString(),
      location_name: "Blue Bottle Coffee, Hayes Valley",
      location_latitude: 37.7762,
      location_longitude: -122.4219,
      calendar_source: "planit",
    },
    {
      id: "demo-event-3",
      user_id: DEMO_USER_ID,
      title: "Gym",
      description: "Workout session",
      start_time: new Date(today.getTime() + 18 * 60 * 60 * 1000).toISOString(),
      end_time: new Date(today.getTime() + 19 * 60 * 60 * 1000).toISOString(),
      location_name: "Equinox, SOMA",
      location_latitude: 37.7797,
      location_longitude: -122.4053,
      calendar_source: "planit",
    },
    {
      id: "demo-event-4",
      user_id: DEMO_USER_ID,
      title: "Investor Pitch",
      description: "Series A presentation",
      start_time: new Date(today.getTime() + 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000).toISOString(),
      end_time: new Date(today.getTime() + 24 * 60 * 60 * 1000 + 11 * 60 * 60 * 1000).toISOString(),
      location_name: "Andreessen Horowitz, Sand Hill Road",
      location_latitude: 37.4220,
      location_longitude: -122.1380,
      calendar_source: "google",
    },
    {
      id: "demo-event-5",
      user_id: DEMO_USER_ID,
      title: "Team Dinner",
      description: "Quarterly team dinner",
      start_time: new Date(today.getTime() + 24 * 60 * 60 * 1000 + 19 * 60 * 60 * 1000).toISOString(),
      end_time: new Date(today.getTime() + 24 * 60 * 60 * 1000 + 21 * 60 * 60 * 1000).toISOString(),
      location_name: "State Bird Provisions, SF",
      location_latitude: 37.7866,
      location_longitude: -122.4382,
      calendar_source: "planit",
    },
  ];
}

// Demo trips
export function getDemoTrips() {
  const now = new Date();
  
  return [
    {
      id: "demo-trip-1",
      user_id: DEMO_USER_ID,
      title: "TechCrunch Disrupt",
      destination_city: "San Francisco",
      destination_country: "USA",
      destination_latitude: 37.7749,
      destination_longitude: -122.4194,
      start_date: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      end_date: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000).toISOString(),
      description: "Annual tech conference",
      is_public: false,
      share_with_circles: true,
    },
    {
      id: "demo-trip-2",
      user_id: DEMO_USER_ID,
      title: "NYC Client Meeting",
      destination_city: "New York",
      destination_country: "USA",
      destination_latitude: 40.7128,
      destination_longitude: -74.0060,
      start_date: new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000).toISOString(),
      end_date: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      description: "Q1 planning with east coast clients",
      is_public: true,
      share_with_circles: true,
    },
  ];
}

// Demo circles
export function getDemoCircles() {
  return [
    {
      id: "demo-circle-1",
      name: "Tech Network",
      description: "Conference buddies and tech friends",
      created_by: DEMO_USER_ID,
      circle_members: [
        { user_id: DEMO_USER_ID, role: "owner", users: { email: "alex@planit-demo.com" } },
        { user_id: "demo-user-2", role: "member", users: { email: "sarah@planit-demo.com" } },
        { user_id: "demo-user-3", role: "member", users: { email: "marcus@planit-demo.com" } },
        { user_id: "demo-user-4", role: "member", users: { email: "priya@planit-demo.com" } },
      ],
    },
  ];
}

// Demo locations (historical + current)
export function getDemoLocations() {
  const now = new Date();
  const locations = [];
  
  // Current location
  locations.push({
    id: "demo-loc-current",
    user_id: DEMO_USER_ID,
    latitude: 37.7849,
    longitude: -122.4094,
    accuracy: 5,
    timestamp: now.toISOString(),
    is_predicted: false,
    source: "gps",
  });
  
  // Historical locations (past 7 days)
  for (let day = 1; day <= 7; day++) {
    const dayDate = new Date(now.getTime() - day * 24 * 60 * 60 * 1000);
    
    // Morning at home
    locations.push({
      id: `demo-loc-${day}-1`,
      user_id: DEMO_USER_ID,
      latitude: 37.7599,
      longitude: -122.4148,
      accuracy: 10,
      timestamp: new Date(dayDate.setHours(7, 30)).toISOString(),
      is_predicted: false,
      source: "gps",
    });
    
    // Office
    locations.push({
      id: `demo-loc-${day}-2`,
      user_id: DEMO_USER_ID,
      latitude: 37.7849 + (Math.random() * 0.002 - 0.001),
      longitude: -122.4094 + (Math.random() * 0.002 - 0.001),
      accuracy: 15,
      timestamp: new Date(dayDate.setHours(9, 15)).toISOString(),
      is_predicted: false,
      source: "gps",
    });
    
    // Lunch
    locations.push({
      id: `demo-loc-${day}-3`,
      user_id: DEMO_USER_ID,
      latitude: 37.7762 + (Math.random() * 0.002 - 0.001),
      longitude: -122.4219,
      accuracy: 20,
      timestamp: new Date(dayDate.setHours(12, 30)).toISOString(),
      is_predicted: false,
      source: "gps",
    });
    
    // Evening gym
    locations.push({
      id: `demo-loc-${day}-4`,
      user_id: DEMO_USER_ID,
      latitude: 37.7797,
      longitude: -122.4053,
      accuracy: 10,
      timestamp: new Date(dayDate.setHours(18, 30)).toISOString(),
      is_predicted: false,
      source: "gps",
    });
  }
  
  return locations;
}

// Demo sharing preferences
export function getDemoSharingPreferences() {
  return [
    {
      user_id: DEMO_USER_ID,
      circle_id: "demo-circle-1",
      share_live_location: true,
      share_predictions: true,
      share_events: true,
      require_approval: true,
    },
  ];
}

export default {
  isInDemoMode,
  getDemoData,
  getDemoPredictions,
  getDemoOverlaps,
  getDemoNotifications,
  getDemoEvents,
  getDemoTrips,
  getDemoCircles,
  getDemoLocations,
  getDemoSharingPreferences,
  DEMO_USER_ID,
};

