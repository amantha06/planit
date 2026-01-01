"""
Google Calendar Service
Handles bidirectional sync with Google Calendar API
"""

import os
import httpx
from typing import List, Dict, Optional
from datetime import datetime, timedelta
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
import json

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:3000/auth/callback")

SCOPES = [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/calendar.events'
]


class GoogleCalendarService:
    """Service for interacting with Google Calendar API"""
    
    def __init__(self):
        if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
            # Don't raise error - allow service to be created but methods will fail gracefully
            print("⚠️  WARNING: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET not set. Google Calendar features will be disabled.")
            self._enabled = False
        else:
            self._enabled = True
    
    def _check_enabled(self):
        """Check if service is enabled, raise error if not"""
        if not self._enabled:
            raise ValueError("Google Calendar service not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment.")
    
    def get_authorization_url(self, state: Optional[str] = None) -> str:
        """Generate Google OAuth authorization URL"""
        self._check_enabled()
        flow = Flow.from_client_config(
            {
                "web": {
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                    "redirect_uris": [GOOGLE_REDIRECT_URI]
                }
            },
            scopes=SCOPES,
            redirect_uri=GOOGLE_REDIRECT_URI
        )
        
        authorization_url, _ = flow.authorization_url(
            access_type='offline',
            include_granted_scopes='true',
            state=state,
            prompt='consent'
        )
        
        return authorization_url
    
    def exchange_code_for_tokens(self, code: str) -> Dict:
        """Exchange authorization code for access and refresh tokens"""
        self._check_enabled()
        flow = Flow.from_client_config(
            {
                "web": {
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                    "redirect_uris": [GOOGLE_REDIRECT_URI]
                }
            },
            scopes=SCOPES,
            redirect_uri=GOOGLE_REDIRECT_URI
        )
        
        flow.fetch_token(code=code)
        credentials = flow.credentials
        
        return {
            "access_token": credentials.token,
            "refresh_token": credentials.refresh_token,
            "token_expires_at": credentials.expiry.isoformat() if credentials.expiry else None,
            "scopes": credentials.scopes
        }
    
    async def refresh_access_token(self, refresh_token: str) -> Dict:
        """Refresh an expired access token"""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token"
                }
            )
            response.raise_for_status()
            data = response.json()
            
            return {
                "access_token": data["access_token"],
                "token_expires_at": (datetime.utcnow() + timedelta(seconds=data.get("expires_in", 3600))).isoformat()
            }
    
    def get_credentials(self, access_token: str, refresh_token: Optional[str] = None) -> Credentials:
        """Create Google Credentials object from tokens"""
        return Credentials(
            token=access_token,
            refresh_token=refresh_token,
            token_uri="https://oauth2.googleapis.com/token",
            client_id=GOOGLE_CLIENT_ID,
            client_secret=GOOGLE_CLIENT_SECRET,
            scopes=SCOPES
        )
    
    def get_calendar_service(self, credentials: Credentials):
        """Get Google Calendar API service"""
        return build('calendar', 'v3', credentials=credentials)
    
    async def sync_events_from_google(
        self,
        access_token: str,
        refresh_token: Optional[str],
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None
    ) -> List[Dict]:
        """Fetch events from Google Calendar"""
        try:
            credentials = self.get_credentials(access_token, refresh_token)
            service = self.get_calendar_service(credentials)
            
            # Default to next 30 days if not specified
            if not start_date:
                start_date = datetime.utcnow()
            if not end_date:
                end_date = start_date + timedelta(days=30)
            
            events_result = service.events().list(
                calendarId='primary',
                timeMin=start_date.isoformat() + 'Z',
                timeMax=end_date.isoformat() + 'Z',
                maxResults=250,
                singleEvents=True,
                orderBy='startTime'
            ).execute()
            
            events = events_result.get('items', [])
            
            # Transform to our format
            formatted_events = []
            for event in events:
                start = event.get('start', {})
                end = event.get('end', {})
                
                # Parse location if available
                location_name = event.get('location', '')
                location_lat = None
                location_lng = None
                
                # Try to extract coordinates from location string
                # (Google Calendar doesn't always provide structured location data)
                if location_name:
                    # Could use geocoding API here, but for now just store the name
                    pass
                
                formatted_events.append({
                    'google_event_id': event.get('id'),
                    'title': event.get('summary', 'Untitled Event'),
                    'description': event.get('description', ''),
                    'start_time': start.get('dateTime') or start.get('date'),
                    'end_time': end.get('dateTime') or end.get('date'),
                    'location_name': location_name,
                    'location_latitude': location_lat,
                    'location_longitude': location_lng,
                    'is_all_day': 'date' in start,
                    'calendar_source': 'google'
                })
            
            return formatted_events
            
        except HttpError as e:
            if e.resp.status == 401:
                # Token expired, try to refresh
                if refresh_token:
                    new_tokens = await self.refresh_access_token(refresh_token)
                    return await self.sync_events_from_google(
                        new_tokens['access_token'],
                        refresh_token,
                        start_date,
                        end_date
                    )
            raise Exception(f"Error syncing from Google Calendar: {str(e)}")
    
    async def create_event_in_google(
        self,
        access_token: str,
        refresh_token: Optional[str],
        event_data: Dict
    ) -> Dict:
        """Create an event in Google Calendar"""
        try:
            credentials = self.get_credentials(access_token, refresh_token)
            service = self.get_calendar_service(credentials)
            
            # Build Google Calendar event format
            google_event = {
                'summary': event_data.get('title', 'Untitled Event'),
                'description': event_data.get('description', ''),
                'start': {
                    'dateTime': event_data.get('start_time'),
                    'timeZone': 'UTC'
                },
                'end': {
                    'dateTime': event_data.get('end_time'),
                    'timeZone': 'UTC'
                }
            }
            
            # Add location if available
            if event_data.get('location_name'):
                google_event['location'] = event_data['location_name']
            
            # Create the event
            created_event = service.events().insert(
                calendarId='primary',
                body=google_event
            ).execute()
            
            return {
                'google_event_id': created_event.get('id'),
                'html_link': created_event.get('htmlLink'),
                'status': created_event.get('status')
            }
            
        except HttpError as e:
            if e.resp.status == 401:
                # Token expired, try to refresh
                if refresh_token:
                    new_tokens = await self.refresh_access_token(refresh_token)
                    return await self.create_event_in_google(
                        new_tokens['access_token'],
                        refresh_token,
                        event_data
                    )
            raise Exception(f"Error creating event in Google Calendar: {str(e)}")
    
    async def update_event_in_google(
        self,
        access_token: str,
        refresh_token: Optional[str],
        google_event_id: str,
        event_data: Dict
    ) -> Dict:
        """Update an event in Google Calendar"""
        try:
            credentials = self.get_credentials(access_token, refresh_token)
            service = self.get_calendar_service(credentials)
            
            # Get existing event
            event = service.events().get(
                calendarId='primary',
                eventId=google_event_id
            ).execute()
            
            # Update fields
            if 'title' in event_data:
                event['summary'] = event_data['title']
            if 'description' in event_data:
                event['description'] = event_data.get('description', '')
            if 'start_time' in event_data:
                event['start'] = {
                    'dateTime': event_data['start_time'],
                    'timeZone': 'UTC'
                }
            if 'end_time' in event_data:
                event['end'] = {
                    'dateTime': event_data['end_time'],
                    'timeZone': 'UTC'
                }
            if 'location_name' in event_data:
                event['location'] = event_data['location_name']
            
            # Update the event
            updated_event = service.events().update(
                calendarId='primary',
                eventId=google_event_id,
                body=event
            ).execute()
            
            return {
                'google_event_id': updated_event.get('id'),
                'html_link': updated_event.get('htmlLink'),
                'status': updated_event.get('status')
            }
            
        except HttpError as e:
            if e.resp.status == 401:
                # Token expired, try to refresh
                if refresh_token:
                    new_tokens = await self.refresh_access_token(refresh_token)
                    return await self.update_event_in_google(
                        new_tokens['access_token'],
                        refresh_token,
                        google_event_id,
                        event_data
                    )
            raise Exception(f"Error updating event in Google Calendar: {str(e)}")
    
    async def delete_event_in_google(
        self,
        access_token: str,
        refresh_token: Optional[str],
        google_event_id: str
    ) -> bool:
        """Delete an event from Google Calendar"""
        try:
            credentials = self.get_credentials(access_token, refresh_token)
            service = self.get_calendar_service(credentials)
            
            service.events().delete(
                calendarId='primary',
                eventId=google_event_id
            ).execute()
            
            return True
            
        except HttpError as e:
            if e.resp.status == 401:
                # Token expired, try to refresh
                if refresh_token:
                    new_tokens = await self.refresh_access_token(refresh_token)
                    return await self.delete_event_in_google(
                        new_tokens['access_token'],
                        refresh_token,
                        google_event_id
                    )
            raise Exception(f"Error deleting event from Google Calendar: {str(e)}")

