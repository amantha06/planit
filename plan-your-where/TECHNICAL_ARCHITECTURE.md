# PlanIt - Technical Architecture Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [System Architecture](#system-architecture)
3. [Backend (Python FastAPI)](#backend-python-fastapi)
4. [Frontend (React + TypeScript)](#frontend-react--typescript)
5. [Database (Supabase/PostgreSQL)](#database-supabasepostgresql)
6. [API Layer & Communication](#api-layer--communication)
7. [Services Layer](#services-layer)
8. [Authentication & Authorization](#authentication--authorization)
9. [Key Features Implementation](#key-features-implementation)
10. [File Structure](#file-structure)
11. [Data Flow Diagrams](#data-flow-diagrams)
12. [Technology Stack](#technology-stack)
13. [Environment Configuration](#environment-configuration)

---

## Project Overview

**PlanIt** is a location prediction and social planning platform that uses machine learning to predict where users will be at future times, integrates with Google Calendar, and enables social circles for location sharing.

### Core Capabilities
- **AI-Powered Location Prediction**: ML models predict future locations based on calendar events and historical patterns
- **Google Calendar Integration**: Bidirectional sync between PlanIt events and Google Calendar
- **Social Circles**: Groups of users who can share locations and predictions
- **Friend System**: User discovery, friend requests, and social connections
- **Real-time Location Tracking**: GPS-based location tracking with privacy controls
- **Interactive Maps**: Mapbox-powered visualization of locations and predictions

---

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React + Vite)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │   Home   │  │   Map    │  │ Circles  │  │ Schedule │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         Services Layer (TypeScript)                  │  │
│  │  • predictionService  • calendarService              │  │
│  │  • locationService    • friendService                 │  │
│  │  • inviteService      • directDbService               │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ HTTP/REST
                            │
┌─────────────────────────────────────────────────────────────┐
│              Backend (Python FastAPI)                      │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  API Endpoints                                        │  │
│  │  • /predictions/generate                             │  │
│  │  • /google-calendar/authorize                        │  │
│  │  • /google-calendar/sync                              │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  ML Services                                         │  │
│  │  • PredictionModel (Random Forest)                  │  │
│  │  • PredictionService (Orchestration)                 │  │
│  │  • DataService (Supabase Integration)                │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ PostgreSQL REST API
                            │
┌─────────────────────────────────────────────────────────────┐
│         Database (Supabase/PostgreSQL)                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│  │  users   │  │ circles  │  │ events   │  │locations│    │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│  │predictions│ │friends   │  │invites  │  │syncs    │    │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘    │
│                                                              │
│  Row-Level Security (RLS) Policies                         │
│  • User isolation                                            │
│  • Circle-based sharing                                      │
│  • Friend-based visibility                                   │
└─────────────────────────────────────────────────────────────┘
```

### Architecture Patterns
- **Frontend-Backend Separation**: React SPA communicates with Python FastAPI backend
- **Service-Oriented Architecture**: Modular services handle specific domains
- **Database-First Design**: PostgreSQL schema drives application logic
- **RLS Security**: Row-level security policies enforce data access rules
- **Graceful Degradation**: Frontend works even if AI backend is unavailable

---

## Backend (Python FastAPI)

### Location: `ai-backend/`

### Entry Point
**File**: `ai-backend/main.py`
- FastAPI application initialization
- CORS middleware configuration
- Service initialization (DataService, PredictionModel, PredictionService)
- API endpoint definitions

### API Endpoints

#### Health & Status
- `GET /` - Root health check
- `GET /health` - Detailed health status with model version

#### Predictions
- `POST /predictions/generate` - Generate ML-powered location predictions
  - **Request**: `{ user_id, hours_ahead, include_events, include_patterns }`
  - **Response**: `List[PredictionResponse]` with confidence scores
- `GET /predictions/{user_id}` - Fetch existing predictions
- `POST /predictions/train` - Retrain ML model (admin endpoint)

#### Google Calendar
- `POST /google-calendar/authorize` - Get OAuth authorization URL
- `POST /google-calendar/callback` - Exchange code for access tokens
- `POST /google-calendar/sync` - Sync events from Google Calendar
- `POST /google-calendar/create-event` - Create event in Google Calendar

### ML Model

**File**: `ai-backend/models/prediction_model.py`
- **Algorithm**: Random Forest Regressor (scikit-learn)
- **Features Extracted**:
  - Hour of day, day of week, day of month, month
  - Historical average latitude/longitude at target hour
  - Location consistency score
  - Time since last visit
- **Training**: Uses historical location data from Supabase
- **Prediction**: Returns latitude, longitude, confidence score

### Services

**File**: `ai-backend/services/data_service.py`
- Fetches user data from Supabase
- Methods:
  - `get_user_events()` - Calendar events
  - `get_user_locations()` - Location history
  - `get_user_predictions()` - Existing predictions

**File**: `ai-backend/services/prediction_service.py`
- Orchestrates prediction generation
- Combines event-based and pattern-based predictions
- Marks predictions as `ai_generated: true`

**File**: `ai-backend/services/google_calendar_service.py`
- Google Calendar API integration
- OAuth 2.0 flow handling
- Event sync and creation
- Token refresh management

### Configuration
- **Port**: 8000 (configurable via `PORT` env var)
- **CORS**: Configurable origins via `CORS_ORIGINS`
- **Model Version**: `MODEL_VERSION` env var (default: "1.0")

---

## Frontend (React + TypeScript)

### Location: `src/`

### Entry Points

**File**: `src/main.tsx`
- React DOM root initialization
- Renders `<App />` component

**File**: `src/App.tsx`
- **Routing**: React Router v6 configuration
- **Authentication**: Session management with Supabase Auth
- **State Management**: TanStack Query (React Query) setup
- **Routes**:
  - `/` → Redirects to `/home` or `/auth`
  - `/auth` → Authentication page
  - `/home` → Home dashboard
  - `/map` → Interactive map view
  - `/circles` → Social circles management
  - `/schedule` → Calendar/schedule view
  - `/auth/callback` → OAuth callback handler

### Pages

**File**: `src/pages/Home.tsx`
- **Purpose**: Main dashboard showing predictions and events
- **Features**:
  - Location tracking toggle
  - AI-generated predictions display
  - Upcoming events list
  - Quick event creation
  - AI backend status indicator
- **Data Fetching**: Uses TanStack Query for predictions, events, locations

**File**: `src/pages/Map.tsx`
- **Purpose**: Interactive map visualization
- **Technology**: Mapbox GL JS via `react-map-gl`
- **Features**:
  - Real-time location markers
  - Prediction markers (with AI badge)
  - Time slider for filtering predictions
  - Calendar date picker
  - Filter toggles (predictions, shared locations)
  - Geocoding search
- **Map Token**: `VITE_MAPBOX_TOKEN` env var

**File**: `src/pages/Circles.tsx`
- **Purpose**: Social circles management
- **Features**:
  - Create/delete circles
  - View circle members
  - Add members (owners/admins only)
  - Invite members via email or shareable link
  - Sharing preferences (live location, predictions, events)
- **Invite System**: Uses `inviteService` for link generation

**File**: `src/pages/Schedule.tsx`
- **Purpose**: Calendar/schedule view
- **Features**: Event calendar display (implementation details)

**File**: `src/pages/Auth.tsx`
- **Purpose**: User authentication
- **Features**: Email/password sign up and sign in

**File**: `src/pages/OAuthCallback.tsx`
- **Purpose**: Handle OAuth callbacks (Google Calendar)
- **Flow**: Receives authorization code, exchanges for tokens

### Components

**Location**: `src/components/`

**File**: `src/components/Navigation.tsx`
- Bottom navigation bar
- Routes: Home, Map, Circles, Schedule

**File**: `src/components/NavLink.tsx`
- Navigation link component with active state

**UI Components**: `src/components/ui/`
- **Library**: Radix UI primitives + shadcn/ui
- **Components**: 48+ reusable components (Button, Card, Dialog, etc.)
- **Styling**: Tailwind CSS

### Hooks

**File**: `src/hooks/usePredictions.ts`
- Custom hook for prediction data fetching
- Integrates with `predictionService`

**File**: `src/hooks/use-mobile.tsx`
- Responsive design hook

**File**: `src/hooks/use-toast.ts`
- Toast notification hook

---

## Database (Supabase/PostgreSQL)

### Location: `supabase/migrations/`

### Schema Overview

**Primary Migration**: `001_initial_schema_safe.sql`

#### Core Tables

**`circles`**
- Social groups of users
- Columns: `id`, `name`, `description`, `created_by`, `created_at`, `updated_at`
- RLS: Users can only see circles they're members of

**`circle_members`**
- Many-to-many relationship between users and circles
- Columns: `id`, `circle_id`, `user_id`, `role` (owner/admin/member)
- RLS: Members can see other members of their circles

**`locations`**
- Real-time and historical user locations
- Columns: `id`, `user_id`, `latitude`, `longitude`, `accuracy`, `timestamp`, `is_predicted`, `confidence`, `source`
- Indexes: `user_id + timestamp`, `is_predicted`, `coordinates`
- RLS: Users see their own locations + shared locations from circles

**`events`**
- Calendar events (PlanIt or synced from Google Calendar)
- Columns: `id`, `user_id`, `title`, `description`, `start_time`, `end_time`, `location_name`, `location_latitude`, `location_longitude`, `calendar_id`, `calendar_source`
- Indexes: `user_id + start_time`, `calendar_id + calendar_source`
- RLS: Users see their own events + events shared from circles

**`predictions`**
- AI-generated location predictions
- Columns: `id`, `user_id`, `predicted_time`, `latitude`, `longitude`, `confidence`, `location_name`, `reasoning`, `based_on_event_id`, `model_version`, `expires_at`
- Indexes: `user_id + predicted_time`, `expires_at`
- RLS: Users see their own predictions + predictions shared from circles

**`calendar_syncs`**
- OAuth tokens for calendar providers
- Columns: `id`, `user_id`, `provider`, `access_token`, `refresh_token`, `token_expires_at`, `calendar_id`, `sync_token`, `last_synced_at`, `is_active`
- RLS: Users can only access their own sync tokens

**`sharing_preferences`**
- Per-circle sharing settings
- Columns: `id`, `user_id`, `circle_id`, `share_live_location`, `share_predictions`, `share_events`
- RLS: Users can only modify their own preferences

#### Social Features (Migration `007_add_friends_and_invites.sql`)

**`friend_requests`**
- Friend request system
- Columns: `id`, `requester_id`, `recipient_id`, `status` (pending/accepted/rejected/cancelled), `created_at`, `updated_at`
- Unique constraint: `(requester_id, recipient_id)`

**`friends`**
- Accepted friendships (bidirectional)
- Columns: `id`, `user_id`, `friend_id`, `created_at`
- Unique constraint: `(user_id, friend_id)`
- Check constraint: `user_id != friend_id`

**`circle_invites`**
- Circle invitation system
- Columns: `id`, `circle_id`, `inviter_id`, `invitee_email`, `invitee_id`, `invite_token`, `status`, `expires_at`
- Unique constraint: `invite_token`
- Indexes: `circle_id`, `invite_token`, `invitee_email`, `status`

### Row-Level Security (RLS)

**Policy Pattern**:
- **SELECT**: Users see their own data + data shared from circles/friends
- **INSERT**: Users can create their own records + records for circles they own/admin
- **UPDATE**: Users can update their own records + records they have permission for
- **DELETE**: Users can delete their own records + records they own/admin

**Helper Functions**:
- `is_circle_member(circle_id, user_id)` - Check circle membership
- `is_circle_owner_or_admin(circle_id, user_id)` - Check permissions
- `are_friends(user_id_1, user_id_2)` - Check friendship status

### Indexes
- User-based queries: `user_id` + timestamp columns
- Circle-based queries: `circle_id` indexes
- Token lookups: `invite_token`, `calendar_id`
- Expiration cleanup: `expires_at` WHERE clauses

---

## API Layer & Communication

### Frontend → Backend Communication

**AI Backend API** (`http://localhost:8000`)
- **Base URL**: `VITE_AI_BACKEND_URL` env var (default: `http://localhost:8000`)
- **Protocol**: HTTP REST
- **Authentication**: None (user_id passed in request body)
- **CORS**: Enabled for frontend origins

**Example Request**:
```typescript
// Generate predictions
POST /predictions/generate
{
  "user_id": "uuid",
  "hours_ahead": 24,
  "include_events": true,
  "include_patterns": true
}
```

### Frontend → Supabase Communication

**Supabase Client** (`@supabase/supabase-js`)
- **Base URL**: `VITE_SUPABASE_URL`
- **API Key**: `VITE_SUPABASE_PUBLISHABLE_KEY` (anon key)
- **Authentication**: JWT tokens from `supabase.auth.getSession()`
- **Protocol**: REST API via PostgREST

**Direct Database Service** (`directDbService.ts`)
- **Purpose**: Bypass PostgREST schema cache issues
- **Method**: Direct REST API calls with JWT tokens
- **Headers**:
  - `apikey`: Anon key
  - `Authorization`: `Bearer ${user_jwt_token}`
  - `Prefer`: `return=representation`

**Example Request**:
```typescript
// Direct API call
GET /rest/v1/circles?user_id=eq.uuid&select=*
Headers:
  apikey: <anon-key>
  Authorization: Bearer <jwt-token>
```

### Backend → Supabase Communication

**Python Supabase Client** (`supabase-py`)
- **Base URL**: `SUPABASE_URL` env var
- **API Key**: `SUPABASE_KEY` (service role key for backend)
- **Protocol**: REST API
- **Authentication**: Service role key (bypasses RLS)

---

## Services Layer

### Frontend Services (`src/services/`)

**File**: `src/services/predictionService.ts`
- **Purpose**: Location prediction orchestration
- **Methods**:
  - `generatePredictions()` - Calls AI backend or falls back to simple rules
  - `getPredictions()` - Fetch from Supabase
  - `getPredictionAtTime()` - Get prediction for specific time
- **Fallback**: Simple rule-based predictions if AI backend unavailable
- **AI Detection**: Checks `/health` endpoint before using AI backend

**File**: `src/services/calendarService.ts`
- **Purpose**: Calendar event management + Google Calendar sync
- **Methods**:
  - `connectGoogleCalendar()` - Initiate OAuth flow
  - `handleOAuthCallback()` - Exchange code for tokens
  - `syncGoogleCalendar()` - Sync events from Google Calendar
  - `createEvent()` - Create event (syncs to Google if connected)
  - `getEvents()` - Fetch user events
  - `updateEvent()` / `deleteEvent()` - Event CRUD
- **Google Calendar**: Uses backend endpoints for OAuth and sync

**File**: `src/services/locationService.ts`
- **Purpose**: GPS location tracking
- **Methods**:
  - `startTracking()` - Begin location tracking
  - `stopTracking()` - Stop tracking
  - `getCurrentLocation()` - Get latest location
  - `saveLocation()` - Persist location to database

**File**: `src/services/directDbService.ts`
- **Purpose**: Direct REST API calls to Supabase (bypasses schema cache)
- **Methods**:
  - `getCircles()` - Fetch user's circles
  - `createCircle()` - Create circle + add owner
  - `getEvents()` - Fetch events with date filters
  - `saveLocation()` - Save GPS location
- **Why Direct**: PostgREST schema cache can cause stale schema errors

**File**: `src/services/friendService.ts`
- **Purpose**: Friend system management
- **Methods**:
  - `searchUsers()` - Search for users by email/name
  - `sendFriendRequest()` - Send friend request
  - `acceptFriendRequest()` - Accept request
  - `rejectFriendRequest()` - Reject request
  - `getFriends()` - Get user's friends list
  - `getFriendRequests()` - Get pending requests

**File**: `src/services/inviteService.ts`
- **Purpose**: Circle invitation management
- **Methods**:
  - `createInviteLink()` - Generate shareable invite link
  - `createEmailInvite()` - Send email invite
  - `acceptInvite()` - Accept invite via token
  - `getPendingInvites()` - Get invites for a circle

### Backend Services (`ai-backend/services/`)

**File**: `ai-backend/services/data_service.py`
- **Purpose**: Supabase data fetching for ML model
- **Methods**:
  - `get_user_events()` - Fetch calendar events
  - `get_user_locations()` - Fetch location history
  - `get_user_predictions()` - Fetch existing predictions
- **Error Handling**: Gracefully handles missing `SUPABASE_KEY`

**File**: `ai-backend/services/prediction_service.py`
- **Purpose**: Prediction generation orchestration
- **Methods**:
  - `generate_predictions()` - Main prediction generation
  - `get_predictions()` - Fetch existing predictions
- **Logic**: Combines event-based and pattern-based predictions

**File**: `ai-backend/services/google_calendar_service.py`
- **Purpose**: Google Calendar API integration
- **Methods**:
  - `get_authorization_url()` - Generate OAuth URL
  - `exchange_code_for_tokens()` - OAuth token exchange
  - `sync_events_from_google()` - Fetch events from Google Calendar
  - `create_event_in_google()` - Create event in Google Calendar
- **Credentials**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` env vars

---

## Authentication & Authorization

### Authentication Flow

1. **User Signs Up/In** (`src/pages/Auth.tsx`)
   - Email/password via Supabase Auth
   - Session stored in `localStorage`

2. **Session Management** (`src/App.tsx`)
   - `supabase.auth.getSession()` on mount
   - `supabase.auth.onAuthStateChange()` listener
   - Protected routes redirect to `/auth` if not authenticated

3. **JWT Token Usage**
   - Frontend: Included in `Authorization` header for RLS policies
   - Backend: Not used (service role key bypasses RLS)

### Authorization (RLS Policies)

**User Isolation**:
- Users can only see their own data (locations, events, predictions)
- Exception: Data shared via circles/friends

**Circle-Based Sharing**:
- Circle members can see shared data based on `sharing_preferences`
- Owners/admins can add members
- Only owners/admins can create invites

**Friend-Based Sharing**:
- Friends can see each other's shared data
- Friend requests require mutual acceptance

**Policy Examples**:
```sql
-- Users see their own locations
CREATE POLICY "Users see own locations"
  ON locations FOR SELECT
  USING (auth.uid() = user_id);

-- Circle members see shared locations
CREATE POLICY "Circle members see shared locations"
  ON locations FOR SELECT
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM circle_members cm
      JOIN sharing_preferences sp ON sp.circle_id = cm.circle_id
      WHERE cm.user_id = auth.uid()
      AND sp.share_live_location = true
    )
  );
```

---

## Key Features Implementation

### 1. AI-Powered Location Prediction

**Flow**:
1. User requests predictions (`predictionService.generatePredictions()`)
2. Frontend checks AI backend health (`/health`)
3. If available: POST to `/predictions/generate`
4. Backend fetches user data (events, locations) from Supabase
5. ML model generates predictions (Random Forest)
6. Predictions saved to `predictions` table with `ai_generated: true`
7. Frontend displays predictions with AI badge

**Fallback**:
- If AI backend unavailable: Simple rule-based predictions
- Event-based: Uses calendar events with location
- Pattern-based: Historical location patterns by hour

### 2. Google Calendar Integration

**OAuth Flow**:
1. User clicks "Connect Google Calendar"
2. Frontend calls `/google-calendar/authorize`
3. Backend generates OAuth URL
4. User redirected to Google consent screen
5. Google redirects to `/auth/callback` with code
6. Frontend calls `/google-calendar/callback` with code
7. Backend exchanges code for tokens
8. Tokens stored in `calendar_syncs` table

**Sync Flow**:
1. User triggers sync or automatic sync
2. Frontend calls `/google-calendar/sync`
3. Backend fetches events from Google Calendar API
4. Events saved to `events` table with `calendar_source: 'google'`
5. Future: Periodic sync via cron job

**Bidirectional Sync**:
- PlanIt → Google: When user creates event in PlanIt, also creates in Google Calendar
- Google → PlanIt: Sync events from Google Calendar to PlanIt

### 3. Social Circles

**Circle Creation**:
1. User creates circle (`directDbService.createCircle()`)
2. User automatically added as owner (`circle_members`)
3. Default sharing preferences created (`sharing_preferences`)

**Member Management**:
- Owners/admins can add members
- Invite via email or shareable link
- Invite tokens stored in `circle_invites` table
- Accept invite: Updates `circle_members` and `circle_invites.status`

**Sharing Preferences**:
- Per-circle settings: `share_live_location`, `share_predictions`, `share_events`
- RLS policies enforce sharing based on preferences

### 4. Friend System

**Friend Request Flow**:
1. User searches for other users (`friendService.searchUsers()`)
2. User sends friend request (`friendService.sendFriendRequest()`)
3. Request stored in `friend_requests` table
4. Recipient sees request, accepts/rejects
5. If accepted: Bidirectional entry in `friends` table

**Friend Visibility**:
- Friends can see each other's shared data
- RLS policies check `are_friends()` function

### 5. Real-time Location Tracking

**Tracking Flow**:
1. User enables tracking (`locationService.startTracking()`)
2. Browser geolocation API requests permission
3. `navigator.geolocation.watchPosition()` callback fires
4. Location saved to `locations` table via `locationService.saveLocation()`
5. Map updates with new marker
6. Circle members see shared location (if sharing enabled)

**Privacy**:
- Users control sharing per circle
- Location data only shared if `share_live_location: true`

---

## File Structure

```
plan-your-where/
├── ai-backend/                    # Python FastAPI Backend
│   ├── main.py                    # FastAPI app + endpoints
│   ├── requirements.txt           # Python dependencies
│   ├── models/
│   │   └── prediction_model.py    # ML model (Random Forest)
│   ├── services/
│   │   ├── data_service.py        # Supabase data fetching
│   │   ├── prediction_service.py  # Prediction orchestration
│   │   └── google_calendar_service.py  # Google Calendar API
│   ├── demo_predictions.py        # Standalone demo script
│   └── get_user_id.py             # Utility script
│
├── src/                           # React Frontend
│   ├── main.tsx                   # Entry point
│   ├── App.tsx                    # Routing + auth
│   ├── pages/
│   │   ├── Home.tsx               # Dashboard
│   │   ├── Map.tsx                # Map view
│   │   ├── Circles.tsx            # Circles management
│   │   ├── Schedule.tsx            # Calendar view
│   │   ├── Auth.tsx               # Authentication
│   │   └── OAuthCallback.tsx      # OAuth handler
│   ├── components/
│   │   ├── Navigation.tsx         # Bottom nav
│   │   └── ui/                    # 48+ UI components
│   ├── services/
│   │   ├── predictionService.ts   # Prediction logic
│   │   ├── calendarService.ts     # Calendar + Google sync
│   │   ├── locationService.ts     # GPS tracking
│   │   ├── directDbService.ts     # Direct Supabase REST
│   │   ├── friendService.ts       # Friend system
│   │   └── inviteService.ts       # Circle invites
│   ├── hooks/
│   │   ├── usePredictions.ts      # Prediction hook
│   │   └── use-toast.ts           # Toast notifications
│   └── integrations/
│       └── supabase/
│           ├── client.ts          # Supabase client
│           ├── directClient.ts    # Direct client
│           └── types.ts           # TypeScript types
│
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema_safe.sql    # Core schema
│       └── 007_add_friends_and_invites.sql  # Social features
│
├── package.json                   # Frontend dependencies
├── vite.config.ts                # Vite configuration
├── tailwind.config.ts            # Tailwind CSS config
└── .env                          # Environment variables
```

---

## Data Flow Diagrams

### Prediction Generation Flow

```
User clicks "Generate Predictions"
    ↓
predictionService.generatePredictions()
    ↓
Check AI backend health (/health)
    ↓
┌─────────────────┐
│ AI Backend      │
│ Available?      │
└─────────────────┘
    │
    ├─ YES → POST /predictions/generate
    │         ↓
    │    Backend fetches data from Supabase
    │         ↓
    │    ML model generates predictions
    │         ↓
    │    Predictions saved to database
    │         ↓
    │    Return predictions (ai_generated: true)
    │
    └─ NO → generateSimplePredictions()
              ↓
         Fetch events from Supabase
              ↓
         Rule-based predictions
              ↓
         Save to database (ai_generated: false)
```

### Google Calendar Sync Flow

```
User clicks "Connect Google Calendar"
    ↓
calendarService.connectGoogleCalendar()
    ↓
POST /google-calendar/authorize
    ↓
Backend generates OAuth URL
    ↓
User redirected to Google
    ↓
User grants permissions
    ↓
Google redirects to /auth/callback?code=...
    ↓
OAuthCallback.tsx handles callback
    ↓
POST /google-calendar/callback { code }
    ↓
Backend exchanges code for tokens
    ↓
Tokens stored in calendar_syncs table
    ↓
Trigger sync: POST /google-calendar/sync
    ↓
Backend fetches events from Google Calendar API
    ↓
Events saved to events table (calendar_source: 'google')
```

### Circle Invite Flow

```
Owner/Admin clicks "Add Members"
    ↓
Opens invite dialog
    ↓
User enters email OR generates link
    ↓
┌─────────────────┐
│ Email Invite    │
└─────────────────┘
    ↓
inviteService.createEmailInvite()
    ↓
Insert into circle_invites (invitee_email, invite_token)
    ↓
Email sent (future: backend email service)
    ↓
Recipient clicks link → Accept invite
    ↓
┌─────────────────┐
│ Shareable Link  │
└─────────────────┘
    ↓
inviteService.createInviteLink()
    ↓
Generate unique token
    ↓
Insert into circle_invites (invite_token)
    ↓
Link copied: /invite/{token}
    ↓
Recipient visits link → Accept invite
    ↓
Accept: Insert into circle_members, update circle_invites.status
```

---

## Technology Stack

### Frontend
- **Framework**: React 18.3.1
- **Build Tool**: Vite 5.4.19
- **Language**: TypeScript 5.8.3
- **Routing**: React Router v6.30.1
- **State Management**: TanStack Query (React Query) 5.83.0
- **UI Components**: Radix UI + shadcn/ui
- **Styling**: Tailwind CSS 3.4.17
- **Maps**: Mapbox GL JS 3.16.0 + react-map-gl 7.1.9
- **Forms**: React Hook Form 7.61.1 + Zod 3.25.76
- **Date Handling**: date-fns 3.6.0
- **Icons**: Lucide React 0.462.0
- **Database Client**: Supabase JS 2.81.1

### Backend
- **Framework**: FastAPI
- **Language**: Python 3.13
- **ML Library**: scikit-learn (Random Forest Regressor)
- **Data Processing**: NumPy, Pandas
- **Database Client**: supabase-py
- **Google Calendar**: google-api-python-client
- **OAuth**: google-auth, google-auth-oauthlib
- **Server**: Uvicorn

### Database
- **Database**: PostgreSQL (via Supabase)
- **ORM**: PostgREST (REST API)
- **Auth**: Supabase Auth (JWT-based)
- **Storage**: Supabase Storage (if used)
- **Realtime**: Supabase Realtime (if used)

### DevOps & Tools
- **Package Manager**: npm (frontend), pip (backend)
- **Version Control**: Git
- **Environment**: dotenv
- **Linting**: ESLint
- **Type Checking**: TypeScript

---

## Environment Configuration

### Frontend Environment Variables (`.env`)

```bash
# Supabase
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key

# AI Backend
VITE_AI_BACKEND_URL=http://localhost:8000

# Mapbox
VITE_MAPBOX_TOKEN=your-mapbox-token

# Google Calendar (optional)
VITE_GOOGLE_CLIENT_ID=your-client-id
```

### Backend Environment Variables (`ai-backend/.env`)

```bash
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-service-role-key

# Server
PORT=8000
HOST=0.0.0.0
CORS_ORIGINS=http://localhost:3000,http://localhost:5173

# Google Calendar
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret

# Model
MODEL_VERSION=1.0
```

### Required Setup Steps

1. **Supabase Setup**:
   - Create Supabase project
   - Run migrations in SQL Editor
   - Get anon key and service role key

2. **Backend Setup**:
   - Create virtual environment: `python -m venv venv`
   - Install dependencies: `pip install -r requirements.txt`
   - Set environment variables in `ai-backend/.env`
   - Start server: `python main.py`

3. **Frontend Setup**:
   - Install dependencies: `npm install`
   - Set environment variables in `.env`
   - Start dev server: `npm run dev`

4. **Google Calendar Setup** (Optional):
   - Create OAuth 2.0 credentials in Google Cloud Console
   - Set redirect URI: `http://localhost:3000/auth/callback`
   - Add client ID and secret to env vars

---

## Key Technical Decisions

### 1. Why Direct Database Service?
- **Problem**: PostgREST schema cache can cause stale schema errors
- **Solution**: Direct REST API calls bypass cache
- **Trade-off**: More verbose but more reliable

### 2. Why Fallback Prediction System?
- **Problem**: AI backend may be unavailable or misconfigured
- **Solution**: Simple rule-based predictions as fallback
- **Benefit**: App works even without ML backend

### 3. Why JWT Tokens in Direct Service?
- **Problem**: RLS policies need `auth.uid()` which requires JWT
- **Solution**: Extract JWT from Supabase session, include in Authorization header
- **Benefit**: RLS policies work correctly

### 4. Why Separate Friend System from Circles?
- **Design**: Friends are bidirectional relationships
- **Circles**: Multi-user groups with roles
- **Benefit**: Clear separation of concerns, different use cases

### 5. Why Google Calendar OAuth via Backend?
- **Security**: Client secrets should never be exposed to frontend
- **Solution**: Backend handles OAuth flow, stores tokens securely
- **Benefit**: Secure token management

---

## Performance Considerations

### Database Indexes
- User-based queries: `user_id + timestamp` indexes
- Circle lookups: `circle_id` indexes
- Token lookups: `invite_token` unique index
- Expiration cleanup: `expires_at` indexes with WHERE clauses

### Caching Strategy
- **Frontend**: TanStack Query caches API responses
- **Backend**: ML model loaded once, reused for predictions
- **Database**: PostgreSQL query planner optimizes with indexes

### Optimization Opportunities
- **Prediction Generation**: Batch requests, cache results
- **Location Updates**: Debounce frequent GPS updates
- **Calendar Sync**: Incremental sync using sync tokens
- **Map Rendering**: Cluster markers for performance

---

## Security Considerations

### Authentication
- JWT tokens from Supabase Auth
- Tokens stored in `localStorage` (consider httpOnly cookies for production)

### Authorization
- Row-Level Security (RLS) policies enforce data access
- Users can only access their own data + shared data
- Circle owners/admins have elevated permissions

### API Security
- Backend uses service role key (bypasses RLS - use carefully)
- Frontend uses anon key + JWT tokens
- CORS configured for specific origins

### Data Privacy
- Location data only shared if user explicitly enables sharing
- Per-circle sharing preferences
- Friend system requires mutual acceptance

---

## Future Enhancements

### Planned Features
1. **Email Service**: Send invite emails via backend
2. **Push Notifications**: Notify users of friend requests, invites
3. **Real-time Updates**: Supabase Realtime for live location sharing
4. **Advanced ML**: More sophisticated prediction models
5. **Calendar Providers**: Apple Calendar, Outlook integration
6. **Mobile App**: React Native version
7. **Analytics**: User behavior tracking and insights

### Technical Debt
1. **Error Handling**: More comprehensive error handling and user feedback
2. **Testing**: Unit tests for services, integration tests for API
3. **Documentation**: API documentation (OpenAPI/Swagger)
4. **Monitoring**: Logging and monitoring infrastructure
5. **Deployment**: CI/CD pipeline, production deployment guide

---

## Conclusion

PlanIt is a sophisticated full-stack application combining:
- **Modern Frontend**: React + TypeScript with excellent UX
- **ML-Powered Backend**: Python FastAPI with scikit-learn
- **Robust Database**: PostgreSQL with RLS security
- **Third-Party Integration**: Google Calendar OAuth
- **Social Features**: Circles, friends, invites

The architecture is designed for:
- **Scalability**: Service-oriented, modular design
- **Reliability**: Graceful degradation, fallback systems
- **Security**: RLS policies, JWT authentication
- **Maintainability**: Clear separation of concerns, TypeScript types

This documentation provides a comprehensive technical overview for engineers to understand, maintain, and extend the system.

