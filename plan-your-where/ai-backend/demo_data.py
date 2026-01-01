"""
Demo Data Configuration - Seeded dataset for reliable demos
"""

from datetime import datetime, timedelta
import uuid

# Demo user IDs (deterministic for consistency)
DEMO_USER_ID = "demo-user-00000000-0000-0000-0000-000000000001"
DEMO_FRIEND_1 = "demo-user-00000000-0000-0000-0000-000000000002"
DEMO_FRIEND_2 = "demo-user-00000000-0000-0000-0000-000000000003"
DEMO_FRIEND_3 = "demo-user-00000000-0000-0000-0000-000000000004"

# Demo circle ID
DEMO_CIRCLE_ID = "demo-circle-0000-0000-0000-000000000001"

def get_demo_users():
    """Demo users with realistic profiles"""
    return [
        {
            "id": DEMO_USER_ID,
            "email": "alex@planit-demo.com",
            "raw_user_meta_data": {"name": "Alex Chen", "avatar_url": None},
        },
        {
            "id": DEMO_FRIEND_1,
            "email": "sarah@planit-demo.com", 
            "raw_user_meta_data": {"name": "Sarah Kim", "avatar_url": None},
        },
        {
            "id": DEMO_FRIEND_2,
            "email": "marcus@planit-demo.com",
            "raw_user_meta_data": {"name": "Marcus Johnson", "avatar_url": None},
        },
        {
            "id": DEMO_FRIEND_3,
            "email": "priya@planit-demo.com",
            "raw_user_meta_data": {"name": "Priya Patel", "avatar_url": None},
        },
    ]

def get_demo_circle():
    """Demo circle with all demo users"""
    return {
        "id": DEMO_CIRCLE_ID,
        "name": "Tech Network",
        "description": "Conference buddies and tech friends",
        "created_by": DEMO_USER_ID,
        "created_at": datetime.utcnow().isoformat(),
    }

def get_demo_circle_members():
    """All demo users in the demo circle"""
    return [
        {"circle_id": DEMO_CIRCLE_ID, "user_id": DEMO_USER_ID, "role": "owner"},
        {"circle_id": DEMO_CIRCLE_ID, "user_id": DEMO_FRIEND_1, "role": "member"},
        {"circle_id": DEMO_CIRCLE_ID, "user_id": DEMO_FRIEND_2, "role": "member"},
        {"circle_id": DEMO_CIRCLE_ID, "user_id": DEMO_FRIEND_3, "role": "member"},
    ]

def get_demo_friends():
    """Friend relationships for demo user"""
    return [
        {"user_id": DEMO_USER_ID, "friend_id": DEMO_FRIEND_1},
        {"user_id": DEMO_FRIEND_1, "friend_id": DEMO_USER_ID},
        {"user_id": DEMO_USER_ID, "friend_id": DEMO_FRIEND_2},
        {"user_id": DEMO_FRIEND_2, "friend_id": DEMO_USER_ID},
        {"user_id": DEMO_USER_ID, "friend_id": DEMO_FRIEND_3},
        {"user_id": DEMO_FRIEND_3, "friend_id": DEMO_USER_ID},
    ]

def get_demo_trips():
    """Demo trips with guaranteed overlaps"""
    now = datetime.utcnow()
    
    return [
        # Alex's trips
        {
            "id": f"demo-trip-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "title": "TechCrunch Disrupt",
            "destination_city": "San Francisco",
            "destination_country": "USA",
            "destination_latitude": 37.7749,
            "destination_longitude": -122.4194,
            "start_date": (now + timedelta(days=5)).isoformat(),
            "end_date": (now + timedelta(days=8)).isoformat(),
            "description": "Annual tech conference",
            "is_public": False,
            "share_with_circles": True,
        },
        {
            "id": f"demo-trip-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "title": "NYC Client Meeting",
            "destination_city": "New York",
            "destination_country": "USA",
            "destination_latitude": 40.7128,
            "destination_longitude": -74.0060,
            "start_date": (now + timedelta(days=12)).isoformat(),
            "end_date": (now + timedelta(days=14)).isoformat(),
            "description": "Q1 planning with east coast clients",
            "is_public": True,
            "share_with_circles": True,
        },
        # Sarah's trip - OVERLAPS with Alex in SF!
        {
            "id": f"demo-trip-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_FRIEND_1,
            "title": "Product Conference",
            "destination_city": "San Francisco",
            "destination_country": "USA",
            "destination_latitude": 37.7749,
            "destination_longitude": -122.4194,
            "start_date": (now + timedelta(days=6)).isoformat(),
            "end_date": (now + timedelta(days=9)).isoformat(),
            "description": "ProductCon SF",
            "is_public": False,
            "share_with_circles": True,
        },
        # Marcus's trip - OVERLAPS with Alex in NYC!
        {
            "id": f"demo-trip-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_FRIEND_2,
            "title": "Investor Meetings",
            "destination_city": "New York",
            "destination_country": "USA",
            "destination_latitude": 40.7128,
            "destination_longitude": -74.0060,
            "start_date": (now + timedelta(days=11)).isoformat(),
            "end_date": (now + timedelta(days=15)).isoformat(),
            "description": "Series B fundraising",
            "is_public": True,
            "share_with_circles": True,
        },
        # Priya's trip - different city (shows variety)
        {
            "id": f"demo-trip-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_FRIEND_3,
            "title": "AWS re:Invent",
            "destination_city": "Las Vegas",
            "destination_country": "USA",
            "destination_latitude": 36.1699,
            "destination_longitude": -115.1398,
            "start_date": (now + timedelta(days=20)).isoformat(),
            "end_date": (now + timedelta(days=24)).isoformat(),
            "description": "Cloud conference",
            "is_public": True,
            "share_with_circles": True,
        },
    ]

def get_demo_events():
    """Demo calendar events with locations"""
    now = datetime.utcnow()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    
    return [
        # Today's events for Alex
        {
            "id": f"demo-event-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "title": "Team Standup",
            "description": "Daily sync with engineering",
            "start_time": (today + timedelta(hours=9)).isoformat(),
            "end_time": (today + timedelta(hours=9, minutes=30)).isoformat(),
            "location_name": "Notion HQ, San Francisco",
            "location_latitude": 37.7849,
            "location_longitude": -122.4094,
            "calendar_source": "planit",
        },
        {
            "id": f"demo-event-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "title": "Lunch with Sarah",
            "description": "Catch up on product roadmap",
            "start_time": (today + timedelta(hours=12)).isoformat(),
            "end_time": (today + timedelta(hours=13)).isoformat(),
            "location_name": "Blue Bottle Coffee, Hayes Valley",
            "location_latitude": 37.7762,
            "location_longitude": -122.4219,
            "calendar_source": "planit",
        },
        {
            "id": f"demo-event-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "title": "Gym",
            "description": "Workout session",
            "start_time": (today + timedelta(hours=18)).isoformat(),
            "end_time": (today + timedelta(hours=19)).isoformat(),
            "location_name": "Equinox, SOMA",
            "location_latitude": 37.7797,
            "location_longitude": -122.4053,
            "calendar_source": "planit",
        },
        # Tomorrow's events
        {
            "id": f"demo-event-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "title": "Investor Pitch",
            "description": "Series A presentation",
            "start_time": (today + timedelta(days=1, hours=10)).isoformat(),
            "end_time": (today + timedelta(days=1, hours=11)).isoformat(),
            "location_name": "Andreessen Horowitz, Sand Hill Road",
            "location_latitude": 37.4220,
            "location_longitude": -122.1380,
            "calendar_source": "google",
        },
        {
            "id": f"demo-event-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "title": "Dinner",
            "description": "Team dinner",
            "start_time": (today + timedelta(days=1, hours=19)).isoformat(),
            "end_time": (today + timedelta(days=1, hours=21)).isoformat(),
            "location_name": "State Bird Provisions, SF",
            "location_latitude": 37.7866,
            "location_longitude": -122.4382,
            "calendar_source": "planit",
        },
    ]

def get_demo_locations():
    """Historical location data for ML predictions"""
    now = datetime.utcnow()
    locations = []
    
    # Generate 7 days of location history
    for day_offset in range(7, 0, -1):
        day = now - timedelta(days=day_offset)
        
        # Morning at home (SF)
        locations.append({
            "user_id": DEMO_USER_ID,
            "latitude": 37.7599,
            "longitude": -122.4148,
            "accuracy": 10,
            "timestamp": day.replace(hour=7, minute=30).isoformat(),
            "is_predicted": False,
            "source": "gps",
        })
        
        # Office (varies slightly)
        locations.append({
            "user_id": DEMO_USER_ID,
            "latitude": 37.7849 + (day_offset * 0.001),
            "longitude": -122.4094 - (day_offset * 0.001),
            "accuracy": 15,
            "timestamp": day.replace(hour=9, minute=15).isoformat(),
            "is_predicted": False,
            "source": "gps",
        })
        
        # Lunch (varies)
        locations.append({
            "user_id": DEMO_USER_ID,
            "latitude": 37.7762 + (day_offset * 0.002),
            "longitude": -122.4219,
            "accuracy": 20,
            "timestamp": day.replace(hour=12, minute=30).isoformat(),
            "is_predicted": False,
            "source": "gps",
        })
        
        # Evening at gym
        locations.append({
            "user_id": DEMO_USER_ID,
            "latitude": 37.7797,
            "longitude": -122.4053,
            "accuracy": 10,
            "timestamp": day.replace(hour=18, minute=30).isoformat(),
            "is_predicted": False,
            "source": "gps",
        })
        
        # Home
        locations.append({
            "user_id": DEMO_USER_ID,
            "latitude": 37.7599,
            "longitude": -122.4148,
            "accuracy": 10,
            "timestamp": day.replace(hour=21, minute=0).isoformat(),
            "is_predicted": False,
            "source": "gps",
        })
    
    # Current location (now)
    locations.append({
        "user_id": DEMO_USER_ID,
        "latitude": 37.7849,
        "longitude": -122.4094,
        "accuracy": 5,
        "timestamp": now.isoformat(),
        "is_predicted": False,
        "source": "gps",
    })
    
    # Friend locations (for live feel)
    locations.append({
        "user_id": DEMO_FRIEND_1,
        "latitude": 37.7762,
        "longitude": -122.4219,
        "accuracy": 15,
        "timestamp": now.isoformat(),
        "is_predicted": False,
        "source": "gps",
    })
    
    locations.append({
        "user_id": DEMO_FRIEND_2,
        "latitude": 37.7897,
        "longitude": -122.4000,
        "accuracy": 20,
        "timestamp": now.isoformat(),
        "is_predicted": False,
        "source": "gps",
    })
    
    return locations

def get_demo_predictions():
    """Pre-computed predictions for immediate display"""
    now = datetime.utcnow()
    predictions = []
    
    # Predictions for next 24 hours
    prediction_configs = [
        # Confirmed (from events)
        {
            "hours": 1,
            "lat": 37.7849,
            "lng": -122.4094,
            "name": "Notion HQ",
            "confidence": 95,
            "label": "confirmed",
            "reasoning": "Based on calendar event: Team Standup",
            "approved": True,
        },
        {
            "hours": 4,
            "lat": 37.7762,
            "lng": -122.4219,
            "name": "Blue Bottle Coffee",
            "confidence": 92,
            "label": "confirmed",
            "reasoning": "Based on calendar event: Lunch with Sarah",
            "approved": True,
        },
        {
            "hours": 10,
            "lat": 37.7797,
            "lng": -122.4053,
            "name": "Equinox SOMA",
            "confidence": 88,
            "label": "confirmed",
            "reasoning": "Based on calendar event: Gym",
            "approved": True,
        },
        # Likely (from patterns)
        {
            "hours": 6,
            "lat": 37.7849,
            "lng": -122.4094,
            "name": "Office area",
            "confidence": 78,
            "label": "likely",
            "reasoning": "Historical pattern: Usually at office in afternoon",
            "approved": True,
        },
        # Possible
        {
            "hours": 14,
            "lat": 37.7599,
            "lng": -122.4148,
            "name": "Home area",
            "confidence": 65,
            "label": "possible",
            "reasoning": "Historical pattern: Usually home by this time",
            "approved": False,
        },
        # Uncertain
        {
            "hours": 20,
            "lat": 37.7700,
            "lng": -122.4100,
            "name": "Unknown",
            "confidence": 42,
            "label": "uncertain",
            "reasoning": "Limited data for this time period",
            "approved": False,
        },
    ]
    
    for config in prediction_configs:
        predictions.append({
            "id": f"demo-pred-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "predicted_time": (now + timedelta(hours=config["hours"])).isoformat(),
            "latitude": config["lat"],
            "longitude": config["lng"],
            "confidence": config["confidence"],
            "confidence_label": config["label"],
            "location_name": config["name"],
            "reasoning": config["reasoning"],
            "model_version": "2.0-demo",
            "is_approved": config["approved"],
            "requires_approval": not config["approved"],
            "prediction_type": "event" if config["confidence"] > 85 else "pattern",
        })
    
    return predictions

def get_demo_sharing_preferences():
    """Sharing preferences for demo circle"""
    return [
        {
            "user_id": DEMO_USER_ID,
            "circle_id": DEMO_CIRCLE_ID,
            "share_live_location": True,
            "share_predictions": True,
            "share_events": True,
            "require_approval": True,
            "share_hours_start": 9,
            "share_hours_end": 21,
            "share_on_weekends": True,
            "max_prediction_hours": 48,
        },
        {
            "user_id": DEMO_FRIEND_1,
            "circle_id": DEMO_CIRCLE_ID,
            "share_live_location": True,
            "share_predictions": True,
            "share_events": False,
            "require_approval": False,
            "share_hours_start": 8,
            "share_hours_end": 22,
            "share_on_weekends": True,
            "max_prediction_hours": 24,
        },
        {
            "user_id": DEMO_FRIEND_2,
            "circle_id": DEMO_CIRCLE_ID,
            "share_live_location": True,
            "share_predictions": False,
            "share_events": True,
            "require_approval": True,
            "share_hours_start": 9,
            "share_hours_end": 18,
            "share_on_weekends": False,
            "max_prediction_hours": 12,
        },
    ]

def get_demo_notifications():
    """In-app notifications for demo"""
    now = datetime.utcnow()
    
    return [
        {
            "id": f"demo-notif-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "type": "network_overlap",
            "title": "Network Overlap Detected!",
            "message": "Sarah Kim will be in San Francisco Jan 6-9. You'll both be there for 3 days!",
            "data": {
                "overlap_city": "San Francisco",
                "contact_email": "sarah@planit-demo.com",
                "overlap_days": 3,
            },
            "is_read": False,
            "created_at": (now - timedelta(hours=2)).isoformat(),
        },
        {
            "id": f"demo-notif-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "type": "network_overlap",
            "title": "Another Overlap Found",
            "message": "Marcus Johnson will be in New York Jan 11-15. 3 days overlap with your trip!",
            "data": {
                "overlap_city": "New York",
                "contact_email": "marcus@planit-demo.com",
                "overlap_days": 3,
            },
            "is_read": False,
            "created_at": (now - timedelta(hours=5)).isoformat(),
        },
        {
            "id": f"demo-notif-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "type": "friend_request",
            "title": "New Connection",
            "message": "Priya Patel accepted your friend request",
            "data": {
                "friend_email": "priya@planit-demo.com",
            },
            "is_read": True,
            "created_at": (now - timedelta(days=1)).isoformat(),
        },
        {
            "id": f"demo-notif-{uuid.uuid4().hex[:8]}",
            "user_id": DEMO_USER_ID,
            "type": "prediction_ready",
            "title": "New Predictions Generated",
            "message": "We've generated 6 location predictions for the next 24 hours",
            "data": {
                "prediction_count": 6,
            },
            "is_read": True,
            "created_at": (now - timedelta(days=1, hours=6)).isoformat(),
        },
    ]

def get_all_demo_data():
    """Get complete demo dataset"""
    return {
        "users": get_demo_users(),
        "circles": [get_demo_circle()],
        "circle_members": get_demo_circle_members(),
        "friends": get_demo_friends(),
        "trips": get_demo_trips(),
        "events": get_demo_events(),
        "locations": get_demo_locations(),
        "predictions": get_demo_predictions(),
        "sharing_preferences": get_demo_sharing_preferences(),
        "notifications": get_demo_notifications(),
        "demo_user_id": DEMO_USER_ID,
        "demo_circle_id": DEMO_CIRCLE_ID,
    }

# Pre-computed overlaps for instant display
def get_demo_overlaps():
    """Pre-computed network overlaps"""
    now = datetime.utcnow()
    
    return [
        {
            "your_trip": {
                "title": "TechCrunch Disrupt",
                "destination_city": "San Francisco",
            },
            "their_trip": {
                "title": "Product Conference",
                "destination_city": "San Francisco",
            },
            "overlap_city": "San Francisco",
            "overlap_start": (now + timedelta(days=6)).isoformat(),
            "overlap_end": (now + timedelta(days=8)).isoformat(),
            "overlap_days": 3,
            "contact_email": "sarah@planit-demo.com",
            "contact_name": "Sarah Kim",
        },
        {
            "your_trip": {
                "title": "NYC Client Meeting",
                "destination_city": "New York",
            },
            "their_trip": {
                "title": "Investor Meetings",
                "destination_city": "New York",
            },
            "overlap_city": "New York",
            "overlap_start": (now + timedelta(days=12)).isoformat(),
            "overlap_end": (now + timedelta(days=14)).isoformat(),
            "overlap_days": 3,
            "contact_email": "marcus@planit-demo.com",
            "contact_name": "Marcus Johnson",
        },
    ]

