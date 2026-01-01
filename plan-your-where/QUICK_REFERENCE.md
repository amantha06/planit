# PlanIt - Quick Reference Guide

## 🎯 Where Things Are Located

### Backend (Python FastAPI)
- **Location**: `ai-backend/`
- **Entry Point**: `ai-backend/main.py`
- **Port**: `8000` (configurable)
- **Start**: `cd ai-backend && source venv/bin/activate && python main.py`

### Frontend (React + TypeScript)
- **Location**: `src/`
- **Entry Point**: `src/main.tsx` → `src/App.tsx`
- **Port**: `3000` (configurable in `vite.config.ts`)
- **Start**: `npm run dev`

### Database (Supabase/PostgreSQL)
- **Location**: `supabase/migrations/`
- **Primary Schema**: `001_initial_schema_safe.sql`
- **Social Features**: `007_add_friends_and_invites.sql`
- **Access**: Supabase Dashboard → SQL Editor

---

## 🔌 API Endpoints

### AI Backend (`http://localhost:8000`)

**Health**
- `GET /health` - Backend health check

**Predictions**
- `POST /predictions/generate` - Generate ML predictions
- `GET /predictions/{user_id}` - Get existing predictions
- `POST /predictions/train` - Retrain ML model

**Google Calendar**
- `POST /google-calendar/authorize` - Get OAuth URL
- `POST /google-calendar/callback` - Exchange code for tokens
- `POST /google-calendar/sync` - Sync events from Google
- `POST /google-calendar/create-event` - Create event in Google

### Supabase REST API (`https://your-project.supabase.co/rest/v1/`)

**Tables**:
- `/circles` - Social circles
- `/circle_members` - Circle membership
- `/events` - Calendar events
- `/locations` - GPS locations
- `/predictions` - AI predictions
- `/friends` - Friend relationships
- `/friend_requests` - Friend requests
- `/circle_invites` - Circle invitations
- `/calendar_syncs` - OAuth tokens
- `/sharing_preferences` - Sharing settings

---

## 📁 Key Files & Their Purpose

### Frontend Services (`src/services/`)

| File | Purpose |
|------|---------|
| `predictionService.ts` | Location prediction (AI backend + fallback) |
| `calendarService.ts` | Calendar events + Google Calendar sync |
| `locationService.ts` | GPS location tracking |
| `directDbService.ts` | Direct Supabase REST calls (bypasses cache) |
| `friendService.ts` | Friend system (search, requests) |
| `inviteService.ts` | Circle invitations (email + links) |

### Frontend Pages (`src/pages/`)

| File | Purpose |
|------|---------|
| `Home.tsx` | Dashboard with predictions and events |
| `Map.tsx` | Interactive map (Mapbox) |
| `Circles.tsx` | Social circles management |
| `Schedule.tsx` | Calendar/schedule view |
| `Auth.tsx` | User authentication |
| `OAuthCallback.tsx` | Google Calendar OAuth handler |

### Backend Services (`ai-backend/services/`)

| File | Purpose |
|------|---------|
| `data_service.py` | Fetch data from Supabase |
| `prediction_service.py` | Prediction orchestration |
| `google_calendar_service.py` | Google Calendar API integration |

### Backend Models (`ai-backend/models/`)

| File | Purpose |
|------|---------|
| `prediction_model.py` | ML model (Random Forest Regressor) |

---

## 🗄️ Database Tables

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `circles` | Social groups | `id`, `name`, `created_by` |
| `circle_members` | Circle membership | `circle_id`, `user_id`, `role` |
| `locations` | GPS locations | `user_id`, `latitude`, `longitude`, `timestamp` |
| `events` | Calendar events | `user_id`, `title`, `start_time`, `end_time` |
| `predictions` | AI predictions | `user_id`, `predicted_time`, `latitude`, `longitude`, `confidence` |
| `friends` | Friend relationships | `user_id`, `friend_id` |
| `friend_requests` | Friend requests | `requester_id`, `recipient_id`, `status` |
| `circle_invites` | Circle invitations | `circle_id`, `invite_token`, `invitee_email` |
| `calendar_syncs` | OAuth tokens | `user_id`, `provider`, `access_token`, `refresh_token` |
| `sharing_preferences` | Sharing settings | `user_id`, `circle_id`, `share_live_location`, `share_predictions` |

---

## 🔐 Authentication Flow

1. User signs up/in → `Auth.tsx`
2. Supabase Auth creates session → JWT token stored
3. Token used in API calls → RLS policies check `auth.uid()`
4. Protected routes → Check session in `App.tsx`

**Key**: JWT token from `supabase.auth.getSession()` is used in `Authorization` header for RLS.

---

## 🔄 Data Flow Quick Reference

### Generate Predictions
```
User → predictionService.generatePredictions()
  → Check AI backend health
  → POST /predictions/generate (if available)
  → OR fallback to simple rules
  → Save to predictions table
```

### Google Calendar Sync
```
User → calendarService.connectGoogleCalendar()
  → POST /google-calendar/authorize
  → Redirect to Google OAuth
  → Callback → POST /google-calendar/callback
  → Store tokens in calendar_syncs
  → POST /google-calendar/sync
  → Save events to events table
```

### Create Circle
```
User → directDbService.createCircle()
  → Insert into circles
  → Insert into circle_members (as owner)
  → Insert into sharing_preferences (defaults)
```

### Send Friend Request
```
User → friendService.sendFriendRequest()
  → Insert into friend_requests (status: 'pending')
  → Recipient sees request
  → Accept → Insert into friends (bidirectional)
```

---

## 🛠️ Environment Variables

### Frontend (`.env`)
```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
VITE_AI_BACKEND_URL=http://localhost:8000
VITE_MAPBOX_TOKEN=your-mapbox-token
```

### Backend (`ai-backend/.env`)
```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-service-role-key
PORT=8000
CORS_ORIGINS=http://localhost:3000
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
```

---

## 🚀 Common Commands

### Frontend
```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run check-db     # Check database connection
```

### Backend
```bash
cd ai-backend
source venv/bin/activate
python main.py       # Start FastAPI server
python demo_predictions.py  # Run demo script
```

### Database
```bash
# Run migrations in Supabase SQL Editor
# Copy contents of supabase/migrations/*.sql
# Paste and run in Supabase Dashboard → SQL Editor
```

---

## 🔍 Debugging Tips

### Frontend Issues
- **Map not showing**: Check `VITE_MAPBOX_TOKEN` in `.env`
- **API errors**: Check browser console → Network tab
- **Auth issues**: Check `localStorage` for Supabase session
- **RLS errors**: Ensure JWT token in `Authorization` header

### Backend Issues
- **Backend not starting**: Check `SUPABASE_KEY` in `ai-backend/.env`
- **Predictions failing**: Check `/health` endpoint
- **Google Calendar errors**: Check `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`

### Database Issues
- **Schema cache errors**: Use `directDbService` instead of Supabase client
- **RLS policy errors**: Check JWT token is being sent correctly
- **Migration errors**: Run migrations one at a time in Supabase SQL Editor

---

## 📊 Key Metrics & Status Checks

### Check AI Backend Status
```typescript
// Frontend
const response = await fetch(`${AI_BACKEND_URL}/health`);
const status = await response.json();
// Returns: { status: "healthy", model_version: "1.0", timestamp: "..." }
```

### Check Supabase Connection
```bash
npm run check-db
# Or in browser console:
supabase.from('circles').select('count')
```

### Check User Session
```typescript
const { data: { session } } = await supabase.auth.getSession();
console.log('User:', session?.user?.id);
```

---

## 🎨 UI Components Location

**shadcn/ui Components**: `src/components/ui/`
- 48+ reusable components (Button, Card, Dialog, etc.)
- Based on Radix UI primitives
- Styled with Tailwind CSS

**Custom Components**: `src/components/`
- `Navigation.tsx` - Bottom navigation
- `NavLink.tsx` - Navigation link

---

## 🔗 External Integrations

| Service | Purpose | Configuration |
|---------|---------|---------------|
| **Supabase** | Database + Auth | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| **Mapbox** | Maps | `VITE_MAPBOX_TOKEN` |
| **Google Calendar** | Calendar sync | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |

---

## 📝 Code Patterns

### Frontend Service Pattern
```typescript
class ServiceName {
  async methodName(params) {
    // Check AI backend if needed
    const useAI = await this.isAIBackendAvailable();
    
    if (useAI) {
      // Call backend API
      const response = await fetch(`${AI_BACKEND_URL}/endpoint`, {...});
      return await response.json();
    }
    
    // Fallback to Supabase
    const { data } = await supabase.from('table').select('*');
    return data;
  }
}
```

### Backend Endpoint Pattern
```python
@app.post("/endpoint")
async def endpoint(request: RequestModel):
    try:
        # Fetch data from Supabase
        data = await data_service.get_data(request.user_id)
        
        # Process with ML model
        result = await prediction_service.process(data)
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

### RLS Policy Pattern
```sql
CREATE POLICY "policy_name"
  ON table_name FOR SELECT
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM circle_members cm
      WHERE cm.circle_id = table_name.circle_id
      AND cm.user_id = auth.uid()
    )
  );
```

---

## 🎯 Quick Answers to Common Questions

**Q: Where is the AI prediction logic?**
- A: `ai-backend/models/prediction_model.py` (ML model) + `ai-backend/services/prediction_service.py` (orchestration)

**Q: Where are API calls made?**
- A: `src/services/*.ts` (frontend) → `ai-backend/main.py` (backend endpoints)

**Q: Where is the database schema?**
- A: `supabase/migrations/001_initial_schema_safe.sql` (core) + `007_add_friends_and_invites.sql` (social)

**Q: Where is authentication handled?**
- A: `src/App.tsx` (session check) + `src/pages/Auth.tsx` (sign up/in) + Supabase Auth

**Q: Where is Google Calendar integration?**
- A: `ai-backend/services/google_calendar_service.py` (backend) + `src/services/calendarService.ts` (frontend)

**Q: Where are circles managed?**
- A: `src/pages/Circles.tsx` (UI) + `src/services/directDbService.ts` (API calls)

**Q: Where are friends managed?**
- A: `src/services/friendService.ts` (API) + `src/pages/Circles.tsx` (UI - future)

**Q: Where are predictions displayed?**
- A: `src/pages/Home.tsx` (list) + `src/pages/Map.tsx` (map markers)

---

## 📚 Full Documentation

For comprehensive technical details, see:
- **`TECHNICAL_ARCHITECTURE.md`** - Complete architecture documentation
- **`AI_BACKEND_SETUP.md`** - Backend setup guide
- **`GOOGLE_CALENDAR_SETUP.md`** - Google Calendar integration guide
- **`README.md`** - Project overview

