# PlanIt

AI-powered location prediction and social planning platform.

## Overview

PlanIt uses machine learning to predict where users will be at future times, integrates with Google Calendar, and enables social circles for location sharing.

## Features

- 🤖 **AI-Powered Location Prediction** - ML models predict future locations based on calendar events and historical patterns
- 📅 **Google Calendar Integration** - Bidirectional sync between PlanIt events and Google Calendar
- 👥 **Social Circles** - Groups of users who can share locations and predictions
- 👫 **Friend System** - User discovery, friend requests, and social connections
- 📍 **Real-time Location Tracking** - GPS-based location tracking with privacy controls
- 🗺️ **Interactive Maps** - Mapbox-powered visualization of locations and predictions

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- Python 3.13+
- Supabase account
- Mapbox account (for maps)

### Frontend Setup

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your Supabase and Mapbox credentials

# Start development server
npm run dev
```

### Backend Setup

```bash
cd ai-backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set up environment variables
cp .env.example .env
# Edit .env with your Supabase credentials

# Start backend server
python main.py
```

### Database Setup

1. Create a Supabase project
2. Run migrations in Supabase SQL Editor:
   - `supabase/migrations/001_initial_schema_safe.sql` (core schema)
   - `supabase/migrations/007_add_friends_and_invites.sql` (social features)

## Documentation

- **[TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md)** - Comprehensive technical documentation
- **[QUICK_REFERENCE.md](./QUICK_REFERENCE.md)** - Quick reference guide
- **[AI_BACKEND_SETUP.md](./AI_BACKEND_SETUP.md)** - Backend setup guide
- **[GOOGLE_CALENDAR_SETUP.md](./GOOGLE_CALENDAR_SETUP.md)** - Google Calendar integration guide

## Tech Stack

### Frontend
- React 18 + TypeScript
- Vite
- TanStack Query (React Query)
- Mapbox GL JS
- Tailwind CSS + shadcn/ui

### Backend
- Python FastAPI
- scikit-learn (Random Forest Regressor)
- Supabase Python client
- Google Calendar API

### Database
- PostgreSQL (via Supabase)
- Row-Level Security (RLS) policies

## Project Structure

```
plan-your-where/
├── src/                    # React frontend
├── ai-backend/            # Python FastAPI backend
├── supabase/migrations/   # Database migrations
└── docs/                  # Documentation
```

## Environment Variables

See [QUICK_REFERENCE.md](./QUICK_REFERENCE.md) for complete environment variable list.

## License

MIT

