"""
Data Service - Enhanced for travel coordination
Fetches and manages data from Supabase
"""

from supabase import create_client, Client
from typing import List, Dict, Optional
from datetime import datetime, timedelta
import os


class DataService:
    """Service for fetching and managing user data from Supabase"""
    
    def __init__(self):
        supabase_url = os.getenv("SUPABASE_URL")
        supabase_key = os.getenv("SUPABASE_KEY")
        
        if not supabase_url:
            raise ValueError("SUPABASE_URL must be set in environment")
        
        # Allow backend to start even without key (will fail on actual requests)
        if not supabase_key or supabase_key == "placeholder" or supabase_key == "your-service-role-key-here":
            print("⚠️  WARNING: SUPABASE_KEY not set or invalid. Backend will start but data operations will fail.")
            self.supabase = None
        else:
            try:
                self.supabase: Client = create_client(supabase_url, supabase_key)
                print("✅ Supabase client initialized")
            except Exception as e:
                print(f"⚠️  WARNING: Failed to create Supabase client: {e}")
                self.supabase = None
    
    def _check_client(self):
        """Ensure Supabase client is available"""
        if not self.supabase:
            raise ValueError("Supabase client not initialized. Please set SUPABASE_KEY in .env")
    
    # =========================================================================
    # EVENTS
    # =========================================================================
    
    async def get_user_events(
        self, 
        user_id: str, 
        start_date: datetime, 
        end_date: datetime
    ) -> List[Dict]:
        """Get calendar events for a user"""
        self._check_client()
        try:
            response = self.supabase.table("events").select("*").eq(
                "user_id", user_id
            ).gte("start_time", start_date.isoformat()).lte(
                "start_time", end_date.isoformat()
            ).order("start_time", desc=False).execute()
            
            return response.data if response.data else []
        except Exception as e:
            print(f"Error fetching events: {e}")
            return []
    
    # =========================================================================
    # LOCATIONS
    # =========================================================================
    
    async def get_user_locations(
        self, 
        user_id: str, 
        limit: int = 100,
        days_back: int = 30
    ) -> List[Dict]:
        """Get location history for a user"""
        self._check_client()
        try:
            cutoff_date = datetime.utcnow() - timedelta(days=days_back)
            
            response = self.supabase.table("locations").select("*").eq(
                "user_id", user_id
            ).eq("is_predicted", False).gte(
                "timestamp", cutoff_date.isoformat()
            ).order("timestamp", desc=True).limit(limit).execute()
            
            return response.data if response.data else []
        except Exception as e:
            print(f"Error fetching locations: {e}")
            return []
    
    # =========================================================================
    # PREDICTIONS
    # =========================================================================
    
    async def save_predictions(self, predictions: List[Dict]) -> bool:
        """Save predictions to database"""
        self._check_client()
        try:
            if not predictions:
                return True
            
            user_id = predictions[0]["user_id"]
            
            # Delete old expired predictions for this user
            self.supabase.table("predictions").delete().eq(
                "user_id", user_id
            ).lt("predicted_time", datetime.utcnow().isoformat()).execute()
            
            # Clean predictions for insertion (remove fields that don't exist in DB)
            clean_predictions = []
            for pred in predictions:
                clean_pred = {
                    "user_id": pred["user_id"],
                    "predicted_time": pred["predicted_time"],
                    "latitude": pred["latitude"],
                    "longitude": pred["longitude"],
                    "confidence": pred["confidence"],
                    "confidence_label": pred.get("confidence_label", "uncertain"),
                    "location_name": pred.get("location_name"),
                    "reasoning": pred.get("reasoning"),
                    "based_on_event_id": pred.get("based_on_event_id"),
                    "model_version": pred.get("model_version"),
                    "is_approved": pred.get("is_approved", False),
                }
                # Remove None values
                clean_pred = {k: v for k, v in clean_pred.items() if v is not None}
                clean_predictions.append(clean_pred)
            
            # Insert new predictions
            self.supabase.table("predictions").insert(clean_predictions).execute()
            
            return True
        except Exception as e:
            print(f"Error saving predictions: {e}")
            return False
    
    async def get_predictions(
        self,
        user_id: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        only_approved: bool = False
    ) -> List[Dict]:
        """Get existing predictions for a user"""
        self._check_client()
        try:
            query = self.supabase.table("predictions").select("*").eq(
                "user_id", user_id
            )
            
            if start_date:
                query = query.gte("predicted_time", start_date.isoformat())
            if end_date:
                query = query.lte("predicted_time", end_date.isoformat())
            if only_approved:
                query = query.eq("is_approved", True)
            
            response = query.order("predicted_time", desc=False).execute()
            
            return response.data if response.data else []
        except Exception as e:
            print(f"Error fetching predictions: {e}")
            return []
    
    async def get_pending_approvals(self, user_id: str) -> List[Dict]:
        """Get predictions that need user approval"""
        self._check_client()
        try:
            response = self.supabase.table("predictions").select("*").eq(
                "user_id", user_id
            ).eq(
                "is_approved", False
            ).gt(
                "predicted_time", datetime.utcnow().isoformat()
            ).order("predicted_time", desc=False).execute()
            
            return response.data if response.data else []
        except Exception as e:
            print(f"Error fetching pending approvals: {e}")
            return []
    
    async def approve_prediction(
        self,
        user_id: str,
        prediction_id: str,
        share_with_circles: List[str],
        share_with_friends: bool
    ) -> Dict:
        """Approve a prediction for sharing"""
        self._check_client()
        try:
            # Update prediction
            self.supabase.table("predictions").update({
                "is_approved": True
            }).eq("id", prediction_id).eq("user_id", user_id).execute()
            
            # Create approval record
            approval_data = {
                "prediction_id": prediction_id,
                "user_id": user_id,
                "is_approved": True,
                "approved_at": datetime.utcnow().isoformat(),
                "share_with_circles": share_with_circles,
                "share_with_friends": share_with_friends
            }
            
            self.supabase.table("prediction_approvals").upsert(
                approval_data,
                on_conflict="prediction_id,user_id"
            ).execute()
            
            return {"approved": True, "prediction_id": prediction_id}
        except Exception as e:
            print(f"Error approving prediction: {e}")
            raise
    
    async def revoke_prediction_approval(
        self,
        user_id: str,
        prediction_id: str
    ) -> bool:
        """Revoke approval for a prediction"""
        self._check_client()
        try:
            # Update prediction
            self.supabase.table("predictions").update({
                "is_approved": False
            }).eq("id", prediction_id).eq("user_id", user_id).execute()
            
            # Update approval record
            self.supabase.table("prediction_approvals").update({
                "is_approved": False
            }).eq("prediction_id", prediction_id).eq("user_id", user_id).execute()
            
            return True
        except Exception as e:
            print(f"Error revoking approval: {e}")
            raise
    
    # =========================================================================
    # PREDICTION FEEDBACK
    # =========================================================================
    
    async def save_prediction_feedback(
        self,
        prediction_id: str,
        user_id: str,
        was_accurate: bool,
        actual_latitude: Optional[float] = None,
        actual_longitude: Optional[float] = None,
        actual_location_name: Optional[str] = None,
        feedback_note: Optional[str] = None
    ) -> Dict:
        """Save user feedback on prediction accuracy"""
        self._check_client()
        try:
            feedback_data = {
                "prediction_id": prediction_id,
                "user_id": user_id,
                "was_accurate": was_accurate,
                "actual_latitude": actual_latitude,
                "actual_longitude": actual_longitude,
                "actual_location_name": actual_location_name,
                "feedback_note": feedback_note
            }
            # Remove None values
            feedback_data = {k: v for k, v in feedback_data.items() if v is not None}
            
            response = self.supabase.table("prediction_feedback").insert(feedback_data).execute()
            
            # Update prediction feedback count
            self.supabase.rpc("increment_feedback_count", {
                "pred_id": prediction_id
            }).execute()
            
            return response.data[0] if response.data else {}
        except Exception as e:
            print(f"Error saving feedback: {e}")
            # If increment function doesn't exist, just log and continue
            return {"recorded": True}
    
    async def get_prediction_feedback(
        self,
        user_id: str,
        limit: int = 50
    ) -> List[Dict]:
        """Get user's prediction feedback history"""
        self._check_client()
        try:
            response = self.supabase.table("prediction_feedback").select(
                "*, predictions(predicted_time, location_name, confidence_label)"
            ).eq("user_id", user_id).order(
                "created_at", desc=True
            ).limit(limit).execute()
            
            return response.data if response.data else []
        except Exception as e:
            print(f"Error fetching feedback: {e}")
            return []
    
    # =========================================================================
    # TRIPS
    # =========================================================================
    
    async def create_trip(self, trip_data: Dict) -> Dict:
        """Create a new trip"""
        self._check_client()
        try:
            response = self.supabase.table("trips").insert(trip_data).execute()
            return response.data[0] if response.data else {}
        except Exception as e:
            print(f"Error creating trip: {e}")
            raise
    
    async def get_user_trips(
        self,
        user_id: str,
        include_past: bool = False
    ) -> List[Dict]:
        """Get user's trips"""
        self._check_client()
        try:
            query = self.supabase.table("trips").select("*").eq("user_id", user_id)
            
            if not include_past:
                query = query.gte("end_date", datetime.utcnow().isoformat())
            
            response = query.order("start_date", desc=False).execute()
            return response.data if response.data else []
        except Exception as e:
            print(f"Error fetching trips: {e}")
            return []
    
    async def get_network_overlaps(self, user_id: str) -> List[Dict]:
        """
        Get trips from network that overlap with user's trips
        This is the killer feature - finding when your network is in the same place
        """
        self._check_client()
        try:
            # First get user's trips
            user_trips = await self.get_user_trips(user_id, include_past=False)
            
            if not user_trips:
                return []
            
            overlaps = []
            
            # Get user's friends
            friends_response = self.supabase.table("friends").select(
                "friend_id"
            ).eq("user_id", user_id).execute()
            
            friend_ids = [f["friend_id"] for f in (friends_response.data or [])]
            
            # Get user's circle members
            circles_response = self.supabase.table("circle_members").select(
                "circle_id"
            ).eq("user_id", user_id).execute()
            
            circle_ids = [c["circle_id"] for c in (circles_response.data or [])]
            
            if circle_ids:
                members_response = self.supabase.table("circle_members").select(
                    "user_id"
                ).in_("circle_id", circle_ids).neq("user_id", user_id).execute()
                
                circle_member_ids = [m["user_id"] for m in (members_response.data or [])]
            else:
                circle_member_ids = []
            
            # Combine network IDs
            network_ids = list(set(friend_ids + circle_member_ids))
            
            if not network_ids:
                return []
            
            # Get network trips
            network_trips_response = self.supabase.table("trips").select(
                "*, users:user_id(email)"
            ).in_("user_id", network_ids).or_(
                "is_public.eq.true,share_with_circles.eq.true"
            ).gte("end_date", datetime.utcnow().isoformat()).execute()
            
            network_trips = network_trips_response.data or []
            
            # Find overlaps
            for user_trip in user_trips:
                for network_trip in network_trips:
                    if self._trips_overlap(user_trip, network_trip):
                        overlap_start = max(
                            datetime.fromisoformat(user_trip["start_date"].replace("Z", "+00:00")),
                            datetime.fromisoformat(network_trip["start_date"].replace("Z", "+00:00"))
                        )
                        overlap_end = min(
                            datetime.fromisoformat(user_trip["end_date"].replace("Z", "+00:00")),
                            datetime.fromisoformat(network_trip["end_date"].replace("Z", "+00:00"))
                        )
                        
                        overlaps.append({
                            "your_trip": user_trip,
                            "their_trip": network_trip,
                            "overlap_city": user_trip["destination_city"],
                            "overlap_start": overlap_start.isoformat(),
                            "overlap_end": overlap_end.isoformat(),
                            "overlap_days": (overlap_end - overlap_start).days + 1,
                            "contact_email": network_trip.get("users", {}).get("email", "Unknown")
                        })
            
            return overlaps
        except Exception as e:
            print(f"Error finding network overlaps: {e}")
            return []
    
    def _trips_overlap(self, trip1: Dict, trip2: Dict) -> bool:
        """Check if two trips overlap in time and location"""
        try:
            # Check city match (case-insensitive)
            city1 = trip1.get("destination_city", "").lower().strip()
            city2 = trip2.get("destination_city", "").lower().strip()
            
            if city1 != city2:
                return False
            
            # Check time overlap
            start1 = datetime.fromisoformat(trip1["start_date"].replace("Z", "+00:00"))
            end1 = datetime.fromisoformat(trip1["end_date"].replace("Z", "+00:00"))
            start2 = datetime.fromisoformat(trip2["start_date"].replace("Z", "+00:00"))
            end2 = datetime.fromisoformat(trip2["end_date"].replace("Z", "+00:00"))
            
            return start1 <= end2 and end1 >= start2
        except (ValueError, KeyError):
            return False
    
    async def update_trip(
        self,
        user_id: str,
        trip_id: str,
        updates: Dict
    ) -> Dict:
        """Update a trip"""
        self._check_client()
        try:
            # Remove fields that shouldn't be updated
            safe_updates = {k: v for k, v in updates.items() 
                          if k not in ["id", "user_id", "created_at"]}
            safe_updates["updated_at"] = datetime.utcnow().isoformat()
            
            response = self.supabase.table("trips").update(safe_updates).eq(
                "id", trip_id
            ).eq("user_id", user_id).execute()
            
            return response.data[0] if response.data else {}
        except Exception as e:
            print(f"Error updating trip: {e}")
            raise
    
    async def delete_trip(self, user_id: str, trip_id: str) -> bool:
        """Delete a trip"""
        self._check_client()
        try:
            self.supabase.table("trips").delete().eq(
                "id", trip_id
            ).eq("user_id", user_id).execute()
            return True
        except Exception as e:
            print(f"Error deleting trip: {e}")
            return False
    
    # =========================================================================
    # SHARING PREFERENCES
    # =========================================================================
    
    async def get_sharing_preferences(
        self,
        user_id: str,
        circle_id: Optional[str] = None
    ) -> List[Dict]:
        """Get user's sharing preferences"""
        self._check_client()
        try:
            query = self.supabase.table("sharing_preferences").select("*").eq(
                "user_id", user_id
            )
            
            if circle_id:
                query = query.eq("circle_id", circle_id)
            
            response = query.execute()
            return response.data if response.data else []
        except Exception as e:
            print(f"Error fetching sharing preferences: {e}")
            return []
    
    async def update_sharing_preferences(
        self,
        user_id: str,
        circle_id: str,
        preferences: Dict
    ) -> Dict:
        """Update sharing preferences for a circle"""
        self._check_client()
        try:
            # Merge with existing or create new
            prefs_data = {
                "user_id": user_id,
                "circle_id": circle_id,
                **preferences
            }
            
            response = self.supabase.table("sharing_preferences").upsert(
                prefs_data,
                on_conflict="user_id,circle_id"
            ).execute()
            
            return response.data[0] if response.data else {}
        except Exception as e:
            print(f"Error updating sharing preferences: {e}")
            raise
