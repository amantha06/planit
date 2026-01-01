"""
PlanIt AI Backend - FastAPI Server
Enhanced for travel coordination and network overlap detection
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import os
from dotenv import load_dotenv

from models.prediction_model import PredictionModel
from services.data_service import DataService
from services.prediction_service import PredictionService, TripService
from services.google_calendar_service import GoogleCalendarService

# Load environment variables
load_dotenv()

app = FastAPI(
    title="PlanIt AI Backend",
    description="ML-powered location prediction and travel coordination API",
    version="2.0.0"
)

# CORS configuration
cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
data_service = DataService()
prediction_model = PredictionModel()
prediction_service = PredictionService(data_service, prediction_model)
trip_service = TripService(data_service)

# Initialize Google Calendar service (may fail if credentials not set)
try:
    google_calendar_service = GoogleCalendarService()
except ValueError:
    google_calendar_service = None
    print("⚠️  Google Calendar service not initialized - GOOGLE_CLIENT_ID/SECRET not set")


# =============================================================================
# REQUEST/RESPONSE MODELS
# =============================================================================

class PredictionRequest(BaseModel):
    user_id: str
    hours_ahead: int = 24
    include_events: bool = True
    include_patterns: bool = True
    auto_approve: bool = False  # New: predictions require approval by default


class PredictionResponse(BaseModel):
    user_id: str
    predicted_time: str
    latitude: float
    longitude: float
    confidence: float
    confidence_label: str = "uncertain"  # New: human-readable
    confidence_description: Optional[str] = None  # New: explanation
    location_name: Optional[str] = None
    reasoning: Optional[str] = None
    based_on_event_id: Optional[str] = None
    model_version: str = "2.0"
    is_approved: bool = False  # New: approval status
    requires_approval: bool = True  # New: whether needs approval
    prediction_type: str = "pattern"  # New: "event" or "pattern"


class ApprovalRequest(BaseModel):
    user_id: str
    prediction_id: str
    share_with_circles: Optional[List[str]] = None
    share_with_friends: bool = False


class FeedbackRequest(BaseModel):
    user_id: str
    prediction_id: str
    was_accurate: bool
    actual_latitude: Optional[float] = None
    actual_longitude: Optional[float] = None
    actual_location_name: Optional[str] = None
    feedback_note: Optional[str] = None


class TripRequest(BaseModel):
    user_id: str
    title: str
    destination_city: str
    start_date: str
    end_date: str
    destination_country: Optional[str] = None
    destination_latitude: Optional[float] = None
    destination_longitude: Optional[float] = None
    description: Optional[str] = None
    is_public: bool = False
    share_with_circles: bool = True


class TripUpdateRequest(BaseModel):
    title: Optional[str] = None
    destination_city: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    destination_country: Optional[str] = None
    description: Optional[str] = None
    is_public: Optional[bool] = None
    share_with_circles: Optional[bool] = None


class HealthResponse(BaseModel):
    status: str
    model_version: str
    timestamp: str
    features: List[str]


class GoogleOAuthRequest(BaseModel):
    user_id: str
    state: Optional[str] = None


class GoogleOAuthCallbackRequest(BaseModel):
    code: str
    user_id: str


class GoogleSyncRequest(BaseModel):
    user_id: str
    start_date: Optional[str] = None
    end_date: Optional[str] = None


class GoogleCreateEventRequest(BaseModel):
    user_id: str
    title: str
    description: Optional[str] = None
    start_time: str
    end_time: str
    location_name: Optional[str] = None
    location_latitude: Optional[float] = None
    location_longitude: Optional[float] = None


# =============================================================================
# HEALTH CHECK ENDPOINTS
# =============================================================================

@app.get("/", response_model=HealthResponse)
async def root():
    """Health check endpoint with feature list"""
    return {
        "status": "healthy",
        "model_version": os.getenv("MODEL_VERSION", "2.0"),
        "timestamp": datetime.utcnow().isoformat(),
        "features": [
            "predictions",
            "approval_flow",
            "feedback",
            "trips",
            "network_overlaps",
            "human_readable_confidence"
        ]
    }


@app.get("/health", response_model=HealthResponse)
async def health():
    """Health check endpoint"""
    return await root()


# =============================================================================
# PREDICTION ENDPOINTS
# =============================================================================

@app.post("/predictions/generate")
async def generate_predictions(request: PredictionRequest):
    """
    Generate location predictions for a user using ML models
    Now with opt-in approval flow and human-readable confidence
    """
    try:
        predictions = await prediction_service.generate_predictions(
            user_id=request.user_id,
            hours_ahead=request.hours_ahead,
            include_events=request.include_events,
            include_patterns=request.include_patterns,
            auto_approve=request.auto_approve
        )
        
        return predictions
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating predictions: {str(e)}")


@app.get("/predictions/{user_id}")
async def get_predictions(
    user_id: str,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    only_approved: bool = False
):
    """Get existing predictions for a user"""
    try:
        predictions = await prediction_service.get_predictions(
            user_id=user_id,
            start_date=datetime.fromisoformat(start_date) if start_date else None,
            end_date=datetime.fromisoformat(end_date) if end_date else None,
            only_approved=only_approved
        )
        return predictions
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching predictions: {str(e)}")


@app.get("/predictions/{user_id}/pending")
async def get_pending_approvals(user_id: str):
    """Get predictions that need user approval before sharing"""
    try:
        pending = await prediction_service.get_pending_approvals(user_id)
        return {
            "pending_count": len(pending),
            "predictions": pending
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching pending approvals: {str(e)}")


@app.post("/predictions/approve")
async def approve_prediction(request: ApprovalRequest):
    """
    Approve a prediction for sharing with network
    This is the opt-in flow - users must approve before predictions are visible
    """
    try:
        result = await prediction_service.approve_prediction(
            user_id=request.user_id,
            prediction_id=request.prediction_id,
            share_with_circles=request.share_with_circles,
            share_with_friends=request.share_with_friends
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error approving prediction: {str(e)}")


@app.post("/predictions/revoke")
async def revoke_approval(request: ApprovalRequest):
    """Revoke sharing approval for a prediction"""
    try:
        result = await prediction_service.revoke_prediction_approval(
            user_id=request.user_id,
            prediction_id=request.prediction_id
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error revoking approval: {str(e)}")


# =============================================================================
# FEEDBACK ENDPOINTS
# =============================================================================

@app.post("/predictions/feedback")
async def submit_feedback(request: FeedbackRequest):
    """
    Submit feedback on prediction accuracy
    This helps improve future predictions and builds user trust
    """
    try:
        result = await prediction_service.submit_feedback(
            user_id=request.user_id,
            prediction_id=request.prediction_id,
            was_accurate=request.was_accurate,
            actual_latitude=request.actual_latitude,
            actual_longitude=request.actual_longitude,
            actual_location_name=request.actual_location_name,
            feedback_note=request.feedback_note
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error submitting feedback: {str(e)}")


@app.get("/predictions/feedback/{user_id}")
async def get_feedback_history(user_id: str, limit: int = 50):
    """Get user's prediction feedback history"""
    try:
        feedback = await data_service.get_prediction_feedback(user_id, limit)
        
        # Calculate accuracy stats
        if feedback:
            accurate = sum(1 for f in feedback if f.get("was_accurate"))
            total = len(feedback)
            accuracy_rate = (accurate / total) * 100 if total > 0 else 0
        else:
            accuracy_rate = 0
            
        return {
            "feedback_count": len(feedback),
            "accuracy_rate": round(accuracy_rate, 1),
            "feedback": feedback
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching feedback: {str(e)}")


# =============================================================================
# TRIP ENDPOINTS (THE CORE FEATURE)
# =============================================================================

@app.post("/trips")
async def create_trip(request: TripRequest):
    """
    Create a new trip
    This is the primary way users share their travel plans
    """
    try:
        trip = await trip_service.create_trip(
            user_id=request.user_id,
            title=request.title,
            destination_city=request.destination_city,
            start_date=datetime.fromisoformat(request.start_date),
            end_date=datetime.fromisoformat(request.end_date),
            destination_country=request.destination_country,
            destination_latitude=request.destination_latitude,
            destination_longitude=request.destination_longitude,
            description=request.description,
            is_public=request.is_public,
            share_with_circles=request.share_with_circles
        )
        return {
            "success": True,
            "trip": trip,
            "message": "Trip created! Your network will be notified of overlaps."
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error creating trip: {str(e)}")


@app.get("/trips/{user_id}")
async def get_user_trips(user_id: str, include_past: bool = False):
    """Get user's trips"""
    try:
        trips = await trip_service.get_user_trips(user_id, include_past)
        return {
            "trip_count": len(trips),
            "trips": trips
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching trips: {str(e)}")


@app.put("/trips/{trip_id}")
async def update_trip(trip_id: str, user_id: str, request: TripUpdateRequest):
    """Update a trip"""
    try:
        updates = request.model_dump(exclude_unset=True)
        trip = await trip_service.update_trip(user_id, trip_id, updates)
        return {
            "success": True,
            "trip": trip
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error updating trip: {str(e)}")


@app.delete("/trips/{trip_id}")
async def delete_trip(trip_id: str, user_id: str):
    """Delete a trip"""
    try:
        success = await trip_service.delete_trip(user_id, trip_id)
        return {
            "success": success
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error deleting trip: {str(e)}")


# =============================================================================
# NETWORK OVERLAP ENDPOINTS (THE KILLER FEATURE)
# =============================================================================

@app.get("/trips/{user_id}/overlaps")
async def get_network_overlaps(user_id: str):
    """
    Get trips that overlap with your network
    THIS IS THE KILLER FEATURE - showing when your network will be in the same place
    """
    try:
        overlaps = await trip_service.get_network_overlaps(user_id)
        return {
            "overlap_count": len(overlaps),
            "overlaps": overlaps,
            "message": f"Found {len(overlaps)} overlap opportunities with your network!" if overlaps else "No overlaps found. Add more trips or connect with more people."
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error finding overlaps: {str(e)}")


# =============================================================================
# GOOGLE CALENDAR ENDPOINTS
# =============================================================================

@app.post("/google-calendar/authorize")
async def get_google_authorization_url(request: GoogleOAuthRequest):
    """Get Google Calendar OAuth authorization URL"""
    if not google_calendar_service:
        raise HTTPException(status_code=503, detail="Google Calendar service not configured")
    
    try:
        auth_url = google_calendar_service.get_authorization_url(state=request.state)
        return {
            "authorization_url": auth_url,
            "state": request.state
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating authorization URL: {str(e)}")


@app.post("/google-calendar/callback")
async def handle_google_oauth_callback(request: GoogleOAuthCallbackRequest):
    """Exchange authorization code for access tokens"""
    if not google_calendar_service:
        raise HTTPException(status_code=503, detail="Google Calendar service not configured")
    
    try:
        tokens = google_calendar_service.exchange_code_for_tokens(request.code)
        return {
            "status": "success",
            "access_token": tokens["access_token"],
            "refresh_token": tokens.get("refresh_token"),
            "token_expires_at": tokens.get("token_expires_at"),
            "scopes": tokens.get("scopes", [])
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error exchanging code for tokens: {str(e)}")


@app.post("/google-calendar/sync")
async def sync_google_calendar(request: GoogleSyncRequest):
    """Sync events from Google Calendar to PlanIt"""
    if not google_calendar_service:
        raise HTTPException(status_code=503, detail="Google Calendar service not configured")
    
    try:
        return {
            "status": "success",
            "message": "Sync endpoint ready - implement token retrieval from Supabase"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error syncing calendar: {str(e)}")


@app.post("/google-calendar/create-event")
async def create_google_calendar_event(request: GoogleCreateEventRequest):
    """Create an event in Google Calendar"""
    if not google_calendar_service:
        raise HTTPException(status_code=503, detail="Google Calendar service not configured")
    
    try:
        return {
            "status": "success",
            "message": "Create event endpoint ready - implement token retrieval and event creation"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error creating event: {str(e)}")


# =============================================================================
# MODEL TRAINING (ADMIN)
# =============================================================================

@app.post("/predictions/train")
async def train_model():
    """Retrain the ML model with latest data (Admin endpoint)"""
    try:
        result = await prediction_model.retrain()
        return {
            "status": "success",
            "message": "Model retrained successfully",
            "accuracy": result.get("accuracy"),
            "timestamp": datetime.utcnow().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error training model: {str(e)}")


# =============================================================================
# DEMO MODE ENDPOINTS
# =============================================================================

from demo_data import (
    get_all_demo_data,
    get_demo_overlaps,
    DEMO_USER_ID,
    DEMO_CIRCLE_ID
)

@app.get("/demo/bootstrap")
async def demo_bootstrap():
    """
    Bootstrap demo mode with seeded data.
    Returns all data needed to run a demo without real user data.
    """
    try:
        demo_data = get_all_demo_data()
        demo_data["overlaps"] = get_demo_overlaps()
        demo_data["status"] = "success"
        demo_data["message"] = "Demo data loaded successfully"
        demo_data["demo_token"] = "demo-auth-token-planit-2024"
        
        return demo_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading demo data: {str(e)}")


@app.post("/demo/reset")
async def demo_reset():
    """
    Reset demo data to clean state.
    In a production deployment, this would clear and reseed demo records in the database.
    For now, it just returns fresh demo data.
    """
    try:
        demo_data = get_all_demo_data()
        
        return {
            "status": "success",
            "message": "Demo data reset successfully",
            "demo_user_id": DEMO_USER_ID,
            "demo_circle_id": DEMO_CIRCLE_ID,
            "data_counts": {
                "users": len(demo_data["users"]),
                "circles": len(demo_data["circles"]),
                "trips": len(demo_data["trips"]),
                "events": len(demo_data["events"]),
                "locations": len(demo_data["locations"]),
                "predictions": len(demo_data["predictions"]),
                "notifications": len(demo_data["notifications"]),
            },
            "timestamp": datetime.utcnow().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error resetting demo: {str(e)}")


@app.get("/demo/overlaps")
async def demo_overlaps():
    """Get pre-computed demo overlaps for instant display"""
    try:
        overlaps = get_demo_overlaps()
        return {
            "overlap_count": len(overlaps),
            "overlaps": overlaps,
            "message": f"Found {len(overlaps)} network overlaps!",
            "is_demo": True
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching demo overlaps: {str(e)}")


@app.get("/demo/predictions")
async def demo_predictions():
    """Get pre-computed demo predictions"""
    try:
        demo_data = get_all_demo_data()
        return {
            "predictions": demo_data["predictions"],
            "count": len(demo_data["predictions"]),
            "is_demo": True
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching demo predictions: {str(e)}")


@app.get("/demo/notifications")
async def demo_notifications():
    """Get demo notifications for notification simulation"""
    try:
        demo_data = get_all_demo_data()
        return {
            "notifications": demo_data["notifications"],
            "unread_count": len([n for n in demo_data["notifications"] if not n.get("is_read")]),
            "is_demo": True
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching demo notifications: {str(e)}")


# =============================================================================
# HEALTH & OBSERVABILITY
# =============================================================================

@app.get("/ready")
async def readiness_check():
    """Kubernetes-style readiness probe"""
    checks = {
        "api": True,
        "model": prediction_model is not None,
        "data_service": data_service is not None,
        "google_calendar": google_calendar_service is not None,
    }
    
    all_ready = all(checks.values())
    
    return {
        "ready": all_ready,
        "checks": checks,
        "timestamp": datetime.utcnow().isoformat()
    }


@app.get("/admin/status")
async def admin_status():
    """Admin status page for debugging during demos"""
    return {
        "status": "healthy",
        "version": "2.0.0",
        "model_version": prediction_model.model_version if prediction_model else "not loaded",
        "services": {
            "data_service": "connected" if data_service else "disconnected",
            "prediction_model": "loaded" if prediction_model else "not loaded",
            "google_calendar": "configured" if google_calendar_service else "not configured",
        },
        "environment": {
            "supabase_configured": bool(os.getenv("SUPABASE_URL")),
            "google_configured": bool(os.getenv("GOOGLE_CLIENT_ID")),
        },
        "timestamp": datetime.utcnow().isoformat()
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    host = os.getenv("HOST", "0.0.0.0")
    print(f"🚀 Starting PlanIt AI Backend v2.0 on {host}:{port}")
    uvicorn.run(app, host=host, port=port)
