"""
Prediction Service - Enhanced for travel coordination
Orchestrates prediction generation with opt-in approval flow
"""

import os
from typing import List, Dict, Optional
from datetime import datetime, timedelta
from services.data_service import DataService
from models.prediction_model import PredictionModel, confidence_to_label, get_confidence_description


class PredictionService:
    """
    Service that combines event-based and ML-based predictions
    With support for opt-in approval and user feedback
    """
    
    def __init__(self, data_service: DataService, prediction_model: PredictionModel):
        self.data_service = data_service
        self.model = prediction_model
        self.min_confidence = float(os.getenv("MIN_CONFIDENCE_THRESHOLD", 40))
    
    async def generate_predictions(
        self,
        user_id: str,
        hours_ahead: int = 24,
        include_events: bool = True,
        include_patterns: bool = True,
        auto_approve: bool = False  # New: predictions require approval by default
    ) -> List[Dict]:
        """
        Generate predictions using both event-based and ML-based approaches
        
        Args:
            user_id: User ID
            hours_ahead: How many hours ahead to predict
            include_events: Whether to include event-based predictions
            include_patterns: Whether to include ML pattern-based predictions
            auto_approve: Whether to auto-approve predictions (default False)
            
        Returns:
            List of prediction dictionaries with human-readable confidence
        """
        predictions = []
        now = datetime.utcnow()
        future = now + timedelta(hours=hours_ahead)
        
        # Get user data
        events = []
        locations = []
        
        if include_events:
            events = await self.data_service.get_user_events(user_id, now, future)
        
        if include_patterns:
            locations = await self.data_service.get_user_locations(user_id, limit=100)
        
        # Generate event-based predictions (highest confidence)
        if include_events and events:
            for event in events:
                if event.get('location_latitude') and event.get('location_longitude'):
                    confidence = self._calculate_event_confidence(event, now)
                    label = confidence_to_label(confidence)
                    
                    prediction = {
                        "user_id": user_id,
                        "predicted_time": event['start_time'],
                        "latitude": event['location_latitude'],
                        "longitude": event['location_longitude'],
                        "confidence": confidence,
                        "confidence_label": label,
                        "confidence_description": get_confidence_description(label),
                        "location_name": event.get('location_name'),
                        "reasoning": f"Based on calendar event: {event.get('title', 'Event')}",
                        "based_on_event_id": event.get('id'),
                        "model_version": self.model.model_version,
                        "is_approved": auto_approve,
                        "requires_approval": not auto_approve,
                        "prediction_type": "event"
                    }
                    predictions.append(prediction)
        
        # Generate ML-based predictions for gaps
        if include_patterns and locations and len(locations) >= 3:
            for hour_offset in range(1, hours_ahead + 1):
                target_time = now + timedelta(hours=hour_offset)
                
                # Skip if we already have an event-based prediction for this time
                has_event_prediction = any(
                    self._times_overlap(p['predicted_time'], target_time)
                    for p in predictions
                )
                
                if not has_event_prediction:
                    lat, lon, confidence, label = self.model.predict_location(
                        locations, 
                        target_time,
                        events
                    )
                    
                    if confidence >= self.min_confidence:
                        prediction = {
                            "user_id": user_id,
                            "predicted_time": target_time.isoformat(),
                            "latitude": float(lat),
                            "longitude": float(lon),
                            "confidence": round(confidence, 1),
                            "confidence_label": label,
                            "confidence_description": get_confidence_description(label),
                            "reasoning": f"Based on your patterns at {target_time.strftime('%I %p')}",
                            "model_version": self.model.model_version,
                            "is_approved": False,  # ML predictions always need approval
                            "requires_approval": True,
                            "prediction_type": "pattern"
                        }
                        predictions.append(prediction)
        
        # Sort by predicted time
        predictions.sort(key=lambda p: p['predicted_time'])
        
        # Save to database
        if predictions:
            await self.data_service.save_predictions(predictions)
        
        return predictions
    
    def _times_overlap(self, time_str: str, target_time: datetime) -> bool:
        """Check if two times are within 1 hour of each other"""
        try:
            pred_time = datetime.fromisoformat(time_str.replace('Z', '+00:00'))
            diff = abs((pred_time.replace(tzinfo=None) - target_time).total_seconds())
            return diff < 3600  # Within 1 hour
        except (ValueError, TypeError):
            return False
    
    def _calculate_event_confidence(self, event: Dict, now: datetime) -> float:
        """
        Calculate confidence for event-based predictions
        More conservative than before - we don't want to overpromise
        """
        try:
            event_time = datetime.fromisoformat(event['start_time'].replace('Z', '+00:00'))
            hours_until = (event_time.replace(tzinfo=None) - now).total_seconds() / 3600
        except (ValueError, TypeError):
            hours_until = 24
        
        # Base confidence - more conservative
        if hours_until < 1:
            confidence = 95.0  # Very soon, very confident
        elif hours_until < 3:
            confidence = 90.0
        elif hours_until < 6:
            confidence = 85.0
        elif hours_until < 12:
            confidence = 75.0
        else:
            confidence = 65.0  # Far future events are less certain
        
        # Reduce if location seems vague
        location_name = event.get('location_name', '')
        if location_name:
            # Vague locations reduce confidence
            vague_terms = ['tbd', 'tba', 'online', 'virtual', 'remote', 'zoom', 'teams']
            if any(term in location_name.lower() for term in vague_terms):
                confidence -= 30.0
        
        # Reduce if no geocoded coordinates
        if not event.get('location_latitude') or not event.get('location_longitude'):
            confidence -= 25.0
        
        return max(30.0, min(95.0, confidence))
    
    async def approve_prediction(
        self,
        user_id: str,
        prediction_id: str,
        share_with_circles: Optional[List[str]] = None,
        share_with_friends: bool = False
    ) -> Dict:
        """
        Approve a prediction for sharing
        
        Args:
            user_id: User ID
            prediction_id: Prediction to approve
            share_with_circles: List of circle IDs to share with
            share_with_friends: Whether to share with friends
            
        Returns:
            Approval result
        """
        try:
            result = await self.data_service.approve_prediction(
                user_id=user_id,
                prediction_id=prediction_id,
                share_with_circles=share_with_circles or [],
                share_with_friends=share_with_friends
            )
            return {
                "success": True,
                "prediction_id": prediction_id,
                "message": "Prediction approved for sharing",
                **result
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    async def revoke_prediction_approval(
        self,
        user_id: str,
        prediction_id: str
    ) -> Dict:
        """Revoke approval for a prediction"""
        try:
            await self.data_service.revoke_prediction_approval(user_id, prediction_id)
            return {
                "success": True,
                "prediction_id": prediction_id,
                "message": "Prediction sharing revoked"
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    async def submit_feedback(
        self,
        user_id: str,
        prediction_id: str,
        was_accurate: bool,
        actual_latitude: Optional[float] = None,
        actual_longitude: Optional[float] = None,
        actual_location_name: Optional[str] = None,
        feedback_note: Optional[str] = None
    ) -> Dict:
        """
        Submit feedback on a prediction's accuracy
        
        Args:
            user_id: User ID
            prediction_id: Prediction being rated
            was_accurate: Whether prediction was correct
            actual_latitude: Where user actually was
            actual_longitude: Where user actually was
            actual_location_name: Location name if known
            feedback_note: Optional note
            
        Returns:
            Feedback submission result
        """
        try:
            # Save feedback to database
            await self.data_service.save_prediction_feedback(
                prediction_id=prediction_id,
                user_id=user_id,
                was_accurate=was_accurate,
                actual_latitude=actual_latitude,
                actual_longitude=actual_longitude,
                actual_location_name=actual_location_name,
                feedback_note=feedback_note
            )
            
            # Get feedback from model for response message
            model_feedback = self.model.incorporate_feedback(
                prediction_id=prediction_id,
                was_accurate=was_accurate,
                actual_lat=actual_latitude,
                actual_lon=actual_longitude
            )
            
            return {
                "success": True,
                "prediction_id": prediction_id,
                "was_accurate": was_accurate,
                "message": model_feedback.get("message", "Feedback recorded"),
                "helps_improve": True
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    async def get_predictions(
        self,
        user_id: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        only_approved: bool = False
    ) -> List[Dict]:
        """
        Get existing predictions from database
        
        Args:
            user_id: User ID
            start_date: Filter start
            end_date: Filter end
            only_approved: Only return approved predictions
            
        Returns:
            List of predictions with confidence labels
        """
        predictions = await self.data_service.get_predictions(
            user_id, 
            start_date, 
            end_date,
            only_approved
        )
        
        # Ensure all predictions have human-readable labels
        for pred in predictions:
            if 'confidence_label' not in pred:
                confidence = pred.get('confidence', 50)
                pred['confidence_label'] = confidence_to_label(confidence)
                pred['confidence_description'] = get_confidence_description(pred['confidence_label'])
        
        return predictions
    
    async def get_pending_approvals(self, user_id: str) -> List[Dict]:
        """Get predictions that need user approval"""
        return await self.data_service.get_pending_approvals(user_id)


# ============================================================================
# TRIP-BASED PREDICTIONS
# ============================================================================

class TripService:
    """
    Service for managing trips (the core use case for travel coordination)
    """
    
    def __init__(self, data_service: DataService):
        self.data_service = data_service
    
    async def create_trip(
        self,
        user_id: str,
        title: str,
        destination_city: str,
        start_date: datetime,
        end_date: datetime,
        destination_country: Optional[str] = None,
        destination_latitude: Optional[float] = None,
        destination_longitude: Optional[float] = None,
        description: Optional[str] = None,
        is_public: bool = False,
        share_with_circles: bool = True
    ) -> Dict:
        """
        Create a new trip
        
        Args:
            user_id: User ID
            title: Trip title
            destination_city: City name
            start_date: Trip start
            end_date: Trip end
            destination_country: Country (optional)
            destination_latitude: Coordinates (optional)
            destination_longitude: Coordinates (optional)
            description: Description (optional)
            is_public: Visible to all friends
            share_with_circles: Share with circle members
            
        Returns:
            Created trip
        """
        trip_data = {
            "user_id": user_id,
            "title": title,
            "destination_city": destination_city,
            "destination_country": destination_country,
            "destination_latitude": destination_latitude,
            "destination_longitude": destination_longitude,
            "start_date": start_date.isoformat() if isinstance(start_date, datetime) else start_date,
            "end_date": end_date.isoformat() if isinstance(end_date, datetime) else end_date,
            "description": description,
            "is_public": is_public,
            "share_with_circles": share_with_circles
        }
        
        return await self.data_service.create_trip(trip_data)
    
    async def get_user_trips(
        self,
        user_id: str,
        include_past: bool = False
    ) -> List[Dict]:
        """Get user's trips"""
        return await self.data_service.get_user_trips(user_id, include_past)
    
    async def get_network_overlaps(self, user_id: str) -> List[Dict]:
        """
        Get trips that overlap with network (friends and circle members)
        This is THE killer feature - showing when your network overlaps
        
        Returns:
            List of overlap opportunities
        """
        return await self.data_service.get_network_overlaps(user_id)
    
    async def update_trip(
        self,
        user_id: str,
        trip_id: str,
        updates: Dict
    ) -> Dict:
        """Update a trip"""
        return await self.data_service.update_trip(user_id, trip_id, updates)
    
    async def delete_trip(self, user_id: str, trip_id: str) -> bool:
        """Delete a trip"""
        return await self.data_service.delete_trip(user_id, trip_id)
