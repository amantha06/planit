#!/usr/bin/env python3
"""
Demo Script - AI Prediction System
Shows how the ML prediction system works with readable output
"""

import os
import sys
import asyncio
import httpx
from datetime import datetime, timedelta
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add current directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from models.prediction_model import PredictionModel


def print_header(text):
    """Print a formatted header"""
    print("\n" + "=" * 70)
    print(f"  {text}")
    print("=" * 70)


def print_section(text):
    """Print a section header"""
    print(f"\n{'─' * 70}")
    print(f"  {text}")
    print("─" * 70)


def format_prediction(pred):
    """Format a prediction for display"""
    time = datetime.fromisoformat(pred['predicted_time'].replace('Z', '+00:00'))
    return {
        'time': time.strftime('%Y-%m-%d %H:%M:%S'),
        'location': f"{pred['latitude']:.6f}, {pred['longitude']:.6f}",
        'confidence': f"{pred['confidence']:.1f}%",
        'reasoning': pred.get('reasoning', 'N/A'),
        'ai_generated': pred.get('ai_generated', False),
        'model_version': pred.get('model_version', 'N/A')
    }


async def main_async():
    print_header("🤖 PlanIt AI Prediction System - Demo")
    
    # Get user ID from command line or use demo
    if len(sys.argv) > 1:
        user_id = sys.argv[1]
    else:
        print("\n⚠️  No user ID provided. Using demo mode.")
        print("   Usage: python3 demo_predictions.py <user_id>")
        print("   Example: python3 demo_predictions.py 123e4567-e89b-12d3-a456-426614174000")
        print("\n   For demo purposes, showing system capabilities...")
        return
    
    print(f"\n📋 User ID: {user_id}")
    print(f"⏰ Current Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    try:
        print_section("1️⃣  Initializing Services")
        
        # Get Supabase credentials
        supabase_url = os.getenv("SUPABASE_URL")
        supabase_key = os.getenv("SUPABASE_KEY")
        
        if not supabase_url or not supabase_key or supabase_key == "placeholder":
            print("   ⚠️  WARNING: SUPABASE_URL and SUPABASE_KEY must be set in .env file")
            print("   Continuing with demo mode using direct HTTP calls...")
            use_direct_http = True
        else:
            use_direct_http = False
            print("   ✅ Using direct HTTP API calls (bypassing Supabase client)")
        
        # Create HTTP client for direct API calls
        headers = {
            "apikey": supabase_key if supabase_key != "placeholder" else "",
            "Authorization": f"Bearer {supabase_key}" if supabase_key != "placeholder" else "",
            "Content-Type": "application/json"
        }
        
        print("   Loading ML prediction model...")
        prediction_model = PredictionModel()
        print(f"   ✅ ML Model loaded (Version: {prediction_model.model_version})")
        print(f"   Model trained: {prediction_model.is_trained}")
        
        print("   ✅ Services initialized")
        
        print_section("2️⃣  Fetching User Data")
        print("   Fetching calendar events...")
        from datetime import timezone
        now = datetime.now(timezone.utc)
        future = now + timedelta(hours=24)
        
        # Fetch events using direct HTTP
        async with httpx.AsyncClient() as client:
            events_url = f"{supabase_url}/rest/v1/events"
            events_params = {
                "user_id": f"eq.{user_id}",
                "start_time": f"gte.{now.isoformat()}",
                "start_time": f"lte.{future.isoformat()}",
                "select": "*",
                "order": "start_time.asc",
                "limit": "50"
            }
            try:
                events_response = await client.get(events_url, headers=headers, params=events_params)
                events = events_response.json() if events_response.status_code == 200 else []
            except:
                events = []
        
        print(f"   ✅ Found {len(events)} upcoming events")
        
        if events:
            print("\n   📅 Upcoming Events:")
            for event in events[:5]:  # Show first 5
                event_time = datetime.fromisoformat(event['start_time'].replace('Z', '+00:00'))
                location = f"{event.get('location_name', 'No location')}"
                if event.get('location_latitude'):
                    location += f" ({event['location_latitude']:.4f}, {event['location_longitude']:.4f})"
                print(f"      • {event_time.strftime('%H:%M')} - {event.get('title', 'Untitled')}")
                print(f"        📍 {location}")
        
        print("\n   Fetching location history...")
        
        # Fetch locations using direct HTTP
        async with httpx.AsyncClient() as client:
            locations_url = f"{supabase_url}/rest/v1/locations"
            from datetime import timezone
            cutoff_date = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
            locations_params = {
                "user_id": f"eq.{user_id}",
                "is_predicted": "eq.false",
                "timestamp": f"gte.{cutoff_date}",
                "select": "*",
                "order": "timestamp.desc",
                "limit": "50"
            }
            try:
                locations_response = await client.get(locations_url, headers=headers, params=locations_params)
                locations = locations_response.json() if locations_response.status_code == 200 else []
            except:
                locations = []
        
        print(f"   ✅ Found {len(locations)} recent locations")
        
        if locations:
            print("\n   📍 Recent Locations:")
            for loc in locations[:5]:  # Show first 5
                loc_time = datetime.fromisoformat(loc['timestamp'].replace('Z', '+00:00'))
                print(f"      • {loc_time.strftime('%Y-%m-%d %H:%M')} - "
                      f"({loc['latitude']:.4f}, {loc['longitude']:.4f})")
        
        print_section("3️⃣  Generating Predictions")
        print("   Using ML model to generate predictions...")
        print("   This may take a few seconds...\n")
        
        # Generate predictions manually
        predictions = []
        
        # Event-based predictions
        print("   📅 Processing calendar events...")
        for event in events:
            if event.get('location_latitude') and event.get('location_longitude'):
                event_time = datetime.fromisoformat(event['start_time'].replace('Z', '+00:00'))
                hours_until = (event_time - now).total_seconds() / 3600
                
                # Calculate confidence
                if hours_until < 2:
                    confidence = 95.0
                elif hours_until < 6:
                    confidence = 90.0
                elif hours_until < 12:
                    confidence = 85.0
                else:
                    confidence = 75.0
                
                predictions.append({
                    "user_id": user_id,
                    "predicted_time": event['start_time'],
                    "latitude": event['location_latitude'],
                    "longitude": event['location_longitude'],
                    "confidence": confidence,
                    "location_name": event.get('location_name'),
                    "reasoning": f"Based on calendar event: {event.get('title', 'Event')}",
                    "based_on_event_id": event.get('id'),
                    "ai_generated": False,
                    "model_version": "1.0"
                })
        
        # ML-based predictions using the model
        if locations and len(locations) >= 3:
            print("   🤖 Running ML model for pattern-based predictions...")
            for hour_offset in range(1, 25):  # Next 24 hours
                target_time = now + timedelta(hours=hour_offset)
                
                # Check if we already have an event prediction for this time
                has_event = any(
                    abs((datetime.fromisoformat(p['predicted_time'].replace('Z', '+00:00')) - target_time).total_seconds()) < 3600
                    for p in predictions
                )
                
                if not has_event:
                    lat, lon, confidence = prediction_model.predict_location(locations, target_time)
                    confidence_pct = confidence * 100
                    
                    if confidence_pct >= 40:  # Minimum threshold
                        predictions.append({
                            "user_id": user_id,
                            "predicted_time": target_time.isoformat(),
                            "latitude": float(lat),
                            "longitude": float(lon),
                            "confidence": round(confidence_pct, 1),
                            "reasoning": f"ML prediction based on historical patterns at {target_time.hour}:00",
                            "ai_generated": True,
                            "model_version": prediction_model.model_version
                        })
        
        # Sort by time
        predictions.sort(key=lambda p: p['predicted_time'])
        
        print_section("4️⃣  Prediction Results")
        
        if not predictions:
            print("   ⚠️  No predictions generated")
            print("   This could mean:")
            print("      • No upcoming events with locations")
            print("      • Insufficient location history for pattern matching")
            print("      • Predictions below confidence threshold")
            return
        
        print(f"   ✅ Generated {len(predictions)} predictions\n")
        
        # Separate AI vs simple predictions
        ai_predictions = [p for p in predictions if p.get('ai_generated')]
        simple_predictions = [p for p in predictions if not p.get('ai_generated')]
        
        if ai_predictions:
            print(f"   🤖 AI-Generated Predictions ({len(ai_predictions)}):")
            print()
            for i, pred in enumerate(ai_predictions[:10], 1):  # Show first 10
                formatted = format_prediction(pred)
                print(f"   {i}. ⏰ {formatted['time']}")
                print(f"      📍 Location: {formatted['location']}")
                print(f"      🎯 Confidence: {formatted['confidence']}")
                print(f"      💭 Reasoning: {formatted['reasoning']}")
                print(f"      🤖 Model: v{formatted['model_version']}")
                print()
        
        if simple_predictions:
            print(f"   📊 Rule-Based Predictions ({len(simple_predictions)}):")
            print()
            for i, pred in enumerate(simple_predictions[:10], 1):  # Show first 10
                formatted = format_prediction(pred)
                print(f"   {i}. ⏰ {formatted['time']}")
                print(f"      📍 Location: {formatted['location']}")
                print(f"      🎯 Confidence: {formatted['confidence']}")
                print(f"      💭 Reasoning: {formatted['reasoning']}")
                print()
        
        print_section("5️⃣  Summary Statistics")
        if predictions:
            avg_confidence = sum(p['confidence'] for p in predictions) / len(predictions)
            high_confidence = len([p for p in predictions if p['confidence'] >= 80])
            
            print(f"   Total Predictions: {len(predictions)}")
            print(f"   AI-Generated: {len(ai_predictions)}")
            print(f"   Rule-Based: {len(simple_predictions)}")
            print(f"   Average Confidence: {avg_confidence:.1f}%")
            print(f"   High Confidence (≥80%): {high_confidence}")
        
        print_section("✅ Demo Complete")
        print("   Predictions generated successfully!")
        print("   Note: These predictions are shown for demonstration.")
        print("   To save them, use the API endpoint or run the full backend.")
        
    except Exception as e:
        print_section("❌ Error")
        print(f"   {str(e)}")
        import traceback
        print("\n   Full traceback:")
        traceback.print_exc()
        sys.exit(1)


def main():
    """Main entry point - runs async function"""
    asyncio.run(main_async())


if __name__ == "__main__":
    main()

