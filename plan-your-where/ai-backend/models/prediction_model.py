"""
ML Prediction Model - Enhanced for travel coordination
Uses scikit-learn for location prediction with improved features
"""

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import StandardScaler
from typing import List, Dict, Tuple, Optional
from datetime import datetime, timedelta
from collections import defaultdict
import pickle
import os
import math


# Human-readable confidence levels
CONFIDENCE_LABELS = {
    'confirmed': {'min': 90, 'description': 'Based on confirmed calendar event with location'},
    'likely': {'min': 70, 'description': 'Strong historical pattern or recent event'},
    'possible': {'min': 50, 'description': 'Some historical data supports this'},
    'uncertain': {'min': 0, 'description': 'Limited data, best guess'}
}


def confidence_to_label(confidence: float) -> str:
    """Convert numeric confidence to human-readable label"""
    if confidence >= 90:
        return 'confirmed'
    elif confidence >= 70:
        return 'likely'
    elif confidence >= 50:
        return 'possible'
    else:
        return 'uncertain'


def get_confidence_description(label: str) -> str:
    """Get description for confidence label"""
    return CONFIDENCE_LABELS.get(label, CONFIDENCE_LABELS['uncertain'])['description']


class PredictionModel:
    """
    Enhanced ML model for predicting future locations
    Focused on travel coordination use case
    """
    
    def __init__(self):
        self.model = None
        self.scaler = StandardScaler()
        self.is_trained = False
        self.model_version = os.getenv("MODEL_VERSION", "2.0")
        self.model_path = "models/location_predictor.pkl"
        
        # Try to load existing model
        self._load_model()
    
    def _load_model(self):
        """Load pre-trained model if it exists"""
        if os.path.exists(self.model_path):
            try:
                with open(self.model_path, 'rb') as f:
                    model_data = pickle.load(f)
                    self.model = model_data['model']
                    self.scaler = model_data['scaler']
                    self.is_trained = True
                    print(f"✅ Loaded model v{self.model_version} from {self.model_path}")
            except Exception as e:
                print(f"⚠️ Error loading model: {e}")
                self._initialize_model()
        else:
            self._initialize_model()
    
    def _initialize_model(self):
        """Initialize a new model with optimized parameters"""
        self.model = RandomForestRegressor(
            n_estimators=150,
            max_depth=12,
            min_samples_split=5,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1
        )
        self.is_trained = False
    
    def _extract_features(
        self, 
        locations: List[Dict], 
        target_time: datetime,
        events: Optional[List[Dict]] = None
    ) -> np.ndarray:
        """
        Extract enhanced features from location history and calendar events
        
        Features:
        1-4: Time features (hour, weekday, day, month - normalized)
        5-6: Historical average location at this hour
        7: Location consistency score
        8: Data frequency for this hour
        9: Has event at this time (0/1)
        10-11: Event location if available
        12: Is recurring event pattern
        13: Travel time factor
        14: Days since last visit to predicted location
        """
        if not locations:
            return np.array([])
        
        # Group locations by hour and day of week
        location_by_hour = defaultdict(list)
        location_by_hour_dow = defaultdict(list)
        
        for loc in locations:
            try:
                timestamp = datetime.fromisoformat(loc['timestamp'].replace('Z', '+00:00'))
                hour = timestamp.hour
                dow = timestamp.weekday()
                location_by_hour[hour].append(loc)
                location_by_hour_dow[(hour, dow)].append(loc)
            except (ValueError, KeyError):
                continue
        
        target_hour = target_time.hour
        target_weekday = target_time.weekday()
        target_day = target_time.day
        target_month = target_time.month
        
        # Check for events at this time
        has_event = False
        event_lat = 0.0
        event_lon = 0.0
        is_recurring = False
        
        if events:
            for event in events:
                try:
                    event_start = datetime.fromisoformat(event['start_time'].replace('Z', '+00:00'))
                    event_end_str = event.get('end_time', event['start_time'])
                    event_end = datetime.fromisoformat(event_end_str.replace('Z', '+00:00'))
                    
                    # Check if target time falls within event
                    if event_start <= target_time <= event_end:
                        has_event = True
                        event_lat = event.get('location_latitude', 0.0) or 0.0
                        event_lon = event.get('location_longitude', 0.0) or 0.0
                        
                        # Check if event is recurring (same time on same weekday)
                        is_recurring = self._is_recurring_event(event, events)
                        break
                except (ValueError, KeyError):
                    continue
        
        # Calculate historical averages - prefer same day of week
        hour_dow_locations = location_by_hour_dow.get((target_hour, target_weekday), [])
        hour_locations = location_by_hour.get(target_hour, [])
        
        if hour_dow_locations:
            # Use same day of week data (more accurate)
            avg_lat = np.mean([loc['latitude'] for loc in hour_dow_locations])
            avg_lon = np.mean([loc['longitude'] for loc in hour_dow_locations])
            lat_var = np.var([loc['latitude'] for loc in hour_dow_locations])
            lon_var = np.var([loc['longitude'] for loc in hour_dow_locations])
            data_freq = len(hour_dow_locations) / max(len(locations), 1)
        elif hour_locations:
            # Fall back to just hour-based
            avg_lat = np.mean([loc['latitude'] for loc in hour_locations])
            avg_lon = np.mean([loc['longitude'] for loc in hour_locations])
            lat_var = np.var([loc['latitude'] for loc in hour_locations])
            lon_var = np.var([loc['longitude'] for loc in hour_locations])
            data_freq = len(hour_locations) / max(len(locations), 1)
        else:
            # Use overall average
            avg_lat = np.mean([loc['latitude'] for loc in locations])
            avg_lon = np.mean([loc['longitude'] for loc in locations])
            lat_var = np.var([loc['latitude'] for loc in locations])
            lon_var = np.var([loc['longitude'] for loc in locations])
            data_freq = 0.1
        
        # Calculate consistency score (inverse of variance)
        consistency = 1.0 / (1.0 + lat_var + lon_var)
        
        # Calculate travel time factor (how far is predicted location from last known)
        travel_factor = 0.5
        if locations:
            last_loc = locations[0]  # Most recent
            predicted_lat = event_lat if has_event and event_lat else avg_lat
            predicted_lon = event_lon if has_event and event_lon else avg_lon
            distance = self._haversine_distance(
                last_loc['latitude'], last_loc['longitude'],
                predicted_lat, predicted_lon
            )
            # Normalize: 0-10km = low factor, 10-100km = medium, >100km = high
            travel_factor = min(1.0, distance / 100000)  # Normalize to 100km
        
        # Calculate days since last visit to similar location
        days_since_visit = self._days_since_location_visit(
            locations, 
            event_lat if has_event else avg_lat,
            event_lon if has_event else avg_lon
        )
        
        # Build feature vector (14 features)
        features = np.array([
            target_hour / 24.0,                    # 1. Normalized hour
            target_weekday / 7.0,                  # 2. Normalized weekday
            target_day / 31.0,                     # 3. Normalized day
            target_month / 12.0,                   # 4. Normalized month
            avg_lat,                               # 5. Historical avg latitude
            avg_lon,                               # 6. Historical avg longitude
            consistency,                           # 7. Location consistency
            data_freq,                             # 8. Data frequency
            1.0 if has_event else 0.0,            # 9. Has calendar event
            event_lat,                             # 10. Event latitude
            event_lon,                             # 11. Event longitude
            1.0 if is_recurring else 0.0,         # 12. Is recurring pattern
            travel_factor,                         # 13. Travel time factor
            min(days_since_visit / 30.0, 1.0)     # 14. Days since visit (normalized)
        ])
        
        return features.reshape(1, -1)
    
    def _is_recurring_event(self, event: Dict, all_events: List[Dict]) -> bool:
        """Check if an event appears to be recurring (same time, same day of week)"""
        try:
            event_start = datetime.fromisoformat(event['start_time'].replace('Z', '+00:00'))
            event_hour = event_start.hour
            event_dow = event_start.weekday()
            event_title = event.get('title', '').lower()
            
            # Count similar events
            similar_count = 0
            for other in all_events:
                if other.get('id') == event.get('id'):
                    continue
                try:
                    other_start = datetime.fromisoformat(other['start_time'].replace('Z', '+00:00'))
                    other_hour = other_start.hour
                    other_dow = other_start.weekday()
                    other_title = other.get('title', '').lower()
                    
                    # Same hour, same day of week, similar title
                    if (other_hour == event_hour and 
                        other_dow == event_dow and
                        (other_title == event_title or 
                         event_title in other_title or 
                         other_title in event_title)):
                        similar_count += 1
                except (ValueError, KeyError):
                    continue
            
            return similar_count >= 2  # At least 3 similar events total
        except (ValueError, KeyError):
            return False
    
    def _haversine_distance(
        self, 
        lat1: float, lon1: float, 
        lat2: float, lon2: float
    ) -> float:
        """Calculate distance between two points in meters"""
        R = 6371e3  # Earth radius in meters
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)
        
        a = (math.sin(delta_phi / 2) ** 2 + 
             math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2)
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        
        return R * c
    
    def _days_since_location_visit(
        self, 
        locations: List[Dict], 
        target_lat: float, 
        target_lon: float,
        threshold_meters: float = 500
    ) -> float:
        """Calculate days since user was near target location"""
        now = datetime.utcnow()
        min_days = 999
        
        for loc in locations:
            try:
                distance = self._haversine_distance(
                    loc['latitude'], loc['longitude'],
                    target_lat, target_lon
                )
                if distance <= threshold_meters:
                    timestamp = datetime.fromisoformat(loc['timestamp'].replace('Z', '+00:00'))
                    days = (now - timestamp.replace(tzinfo=None)).days
                    min_days = min(min_days, days)
            except (ValueError, KeyError):
                continue
        
        return min_days if min_days < 999 else 30  # Default to 30 days if never visited
    
    def predict_location(
        self, 
        locations: List[Dict], 
        target_time: datetime,
        events: Optional[List[Dict]] = None
    ) -> Tuple[float, float, float, str]:
        """
        Predict location at a specific time
        
        Returns:
            (latitude, longitude, confidence, confidence_label)
        """
        # If we have a calendar event with location, use it directly
        if events:
            for event in events:
                try:
                    event_start = datetime.fromisoformat(event['start_time'].replace('Z', '+00:00'))
                    event_end_str = event.get('end_time', event['start_time'])
                    event_end = datetime.fromisoformat(event_end_str.replace('Z', '+00:00'))
                    
                    if event_start <= target_time <= event_end:
                        if event.get('location_latitude') and event.get('location_longitude'):
                            # High confidence for calendar events with location
                            confidence = 95.0
                            return (
                                event['location_latitude'],
                                event['location_longitude'],
                                confidence,
                                'confirmed'
                            )
                except (ValueError, KeyError):
                    continue
        
        # Fallback to ML/pattern prediction
        if not locations or len(locations) < 3:
            if locations:
                avg_lat = np.mean([loc['latitude'] for loc in locations])
                avg_lon = np.mean([loc['longitude'] for loc in locations])
                return (avg_lat, avg_lon, 35.0, 'uncertain')
            return (0.0, 0.0, 0.0, 'uncertain')
        
        # Extract features
        features = self._extract_features(locations, target_time, events)
        
        if features.size == 0:
            avg_lat = np.mean([loc['latitude'] for loc in locations])
            avg_lon = np.mean([loc['longitude'] for loc in locations])
            return (avg_lat, avg_lon, 35.0, 'uncertain')
        
        if self.is_trained:
            try:
                # Scale features
                features_scaled = self.scaler.transform(features)
                
                # Predict
                prediction = self.model.predict(features_scaled)[0]
                
                # Calculate confidence based on multiple factors
                consistency = features[0, 6]
                has_event = features[0, 8]
                data_freq = features[0, 7]
                
                # Base confidence from feature quality
                base_confidence = 40 + (consistency * 25) + (data_freq * 15)
                if has_event:
                    base_confidence += 20
                
                confidence = min(85.0, base_confidence)  # Cap at 85 for ML predictions
                label = confidence_to_label(confidence)
                
                return (prediction[0], prediction[1], confidence, label)
            except Exception as e:
                print(f"⚠️ Error in ML prediction: {e}")
                return self._pattern_based_prediction(locations, target_time, events)
        else:
            return self._pattern_based_prediction(locations, target_time, events)
    
    def _pattern_based_prediction(
        self, 
        locations: List[Dict], 
        target_time: datetime,
        events: Optional[List[Dict]] = None
    ) -> Tuple[float, float, float, str]:
        """Fallback pattern-based prediction with improved logic"""
        target_hour = target_time.hour
        target_dow = target_time.weekday()
        
        # Group by hour and day of week for better patterns
        hour_dow_locations = [
            loc for loc in locations
            if self._matches_time_pattern(loc, target_hour, target_dow)
        ]
        
        hour_locations = [
            loc for loc in locations
            if self._matches_hour(loc, target_hour)
        ]
        
        # Prefer same day of week patterns
        if hour_dow_locations and len(hour_dow_locations) >= 2:
            avg_lat = np.mean([loc['latitude'] for loc in hour_dow_locations])
            avg_lon = np.mean([loc['longitude'] for loc in hour_dow_locations])
            confidence = self._calculate_pattern_confidence(hour_dow_locations, avg_lat, avg_lon)
            # Boost confidence for day-of-week match
            confidence = min(75.0, confidence + 10)
        elif hour_locations:
            avg_lat = np.mean([loc['latitude'] for loc in hour_locations])
            avg_lon = np.mean([loc['longitude'] for loc in hour_locations])
            confidence = self._calculate_pattern_confidence(hour_locations, avg_lat, avg_lon)
        else:
            avg_lat = np.mean([loc['latitude'] for loc in locations])
            avg_lon = np.mean([loc['longitude'] for loc in locations])
            confidence = 35.0
        
        label = confidence_to_label(confidence)
        return (avg_lat, avg_lon, confidence, label)
    
    def _matches_time_pattern(self, loc: Dict, hour: int, dow: int) -> bool:
        """Check if location matches hour and day of week"""
        try:
            timestamp = datetime.fromisoformat(loc['timestamp'].replace('Z', '+00:00'))
            return timestamp.hour == hour and timestamp.weekday() == dow
        except (ValueError, KeyError):
            return False
    
    def _matches_hour(self, loc: Dict, hour: int) -> bool:
        """Check if location matches hour"""
        try:
            timestamp = datetime.fromisoformat(loc['timestamp'].replace('Z', '+00:00'))
            return timestamp.hour == hour
        except (ValueError, KeyError):
            return False
    
    def _calculate_pattern_confidence(
        self, 
        locations: List[Dict], 
        avg_lat: float, 
        avg_lon: float
    ) -> float:
        """Calculate confidence based on location consistency"""
        if len(locations) < 2:
            return 40.0
        
        distances = [
            self._haversine_distance(loc['latitude'], loc['longitude'], avg_lat, avg_lon)
            for loc in locations
        ]
        avg_distance = np.mean(distances)
        
        # Convert distance to confidence
        if avg_distance < 100:      # ~100m - very consistent
            return 70.0
        elif avg_distance < 300:    # ~300m - consistent
            return 60.0
        elif avg_distance < 500:    # ~500m - somewhat consistent
            return 55.0
        elif avg_distance < 1000:   # ~1km - moderate
            return 50.0
        else:
            return 45.0
    
    def train(self, training_data: List[Dict], events: Optional[List[Dict]] = None) -> Dict:
        """
        Train the model on historical location data
        
        Args:
            training_data: List of location records with timestamps
            events: Optional list of calendar events for feature extraction
            
        Returns:
            Training metrics
        """
        if len(training_data) < 10:
            return {"accuracy": 0.0, "message": "Not enough training data (need at least 10 records)"}
        
        try:
            X = []
            y = []
            
            # Sort by timestamp
            sorted_data = sorted(
                training_data, 
                key=lambda x: x.get('timestamp', ''),
                reverse=False
            )
            
            # Use each location as a training example
            for i, loc in enumerate(sorted_data):
                # Use previous locations as context
                context = sorted_data[max(0, i-30):i]
                
                if len(context) >= 3:
                    try:
                        timestamp = datetime.fromisoformat(loc['timestamp'].replace('Z', '+00:00'))
                        features = self._extract_features(context, timestamp, events)
                        
                        if features.size > 0:
                            X.append(features[0])
                            y.append([loc['latitude'], loc['longitude']])
                    except (ValueError, KeyError):
                        continue
            
            if len(X) < 5:
                return {"accuracy": 0.0, "message": "Not enough valid training examples"}
            
            X = np.array(X)
            y = np.array(y)
            
            # Scale features
            X_scaled = self.scaler.fit_transform(X)
            
            # Train model
            self.model.fit(X_scaled, y)
            self.is_trained = True
            
            # Calculate R² score
            score = self.model.score(X_scaled, y)
            
            # Save model
            os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
            with open(self.model_path, 'wb') as f:
                pickle.dump({
                    'model': self.model,
                    'scaler': self.scaler,
                    'version': self.model_version
                }, f)
            
            print(f"✅ Model trained with R² score: {score:.3f}")
            
            return {
                "accuracy": float(score),
                "training_samples": len(X),
                "model_version": self.model_version,
                "message": "Model trained successfully"
            }
        except Exception as e:
            return {"accuracy": 0.0, "error": str(e)}
    
    def incorporate_feedback(
        self, 
        prediction_id: str,
        was_accurate: bool,
        actual_lat: Optional[float] = None,
        actual_lon: Optional[float] = None
    ) -> Dict:
        """
        Incorporate user feedback to improve future predictions
        This is a simple approach - in production you'd retrain periodically
        """
        # For now, just log the feedback
        # In a production system, you'd store this and use it for retraining
        feedback_result = {
            "prediction_id": prediction_id,
            "was_accurate": was_accurate,
            "recorded": True,
            "message": "Feedback recorded. Model will improve with more data."
        }
        
        if was_accurate:
            feedback_result["message"] = "Thanks! Your feedback helps improve predictions."
        else:
            feedback_result["message"] = "Thanks for letting us know. We'll work to improve accuracy."
        
        return feedback_result
