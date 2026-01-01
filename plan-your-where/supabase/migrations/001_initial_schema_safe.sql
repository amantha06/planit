-- Safe migration that avoids deadlocks
-- Run this in Supabase SQL Editor

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Circles table (groups of users)
CREATE TABLE IF NOT EXISTS circles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Circle members (many-to-many relationship)
CREATE TABLE IF NOT EXISTS circle_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  circle_id UUID REFERENCES circles(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(circle_id, user_id)
);

-- User locations (real-time and historical)
CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  accuracy DOUBLE PRECISION,
  altitude DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  speed DOUBLE PRECISION,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  is_predicted BOOLEAN DEFAULT FALSE,
  confidence DOUBLE PRECISION,
  source TEXT DEFAULT 'gps' CHECK (source IN ('gps', 'calendar', 'prediction', 'manual')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for locations
CREATE INDEX IF NOT EXISTS idx_locations_user_timestamp ON locations(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_locations_predicted ON locations(is_predicted, timestamp);
CREATE INDEX IF NOT EXISTS idx_locations_coords ON locations(latitude, longitude);

-- Calendar events (synced from Google Calendar or manual)
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  location_name TEXT,
  location_latitude DOUBLE PRECISION,
  location_longitude DOUBLE PRECISION,
  calendar_id TEXT,
  calendar_source TEXT DEFAULT 'planit' CHECK (calendar_source IN ('planit', 'google', 'apple', 'outlook')),
  is_all_day BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_user_time ON events(user_id, start_time DESC);
CREATE INDEX IF NOT EXISTS idx_events_calendar ON events(calendar_id, calendar_source);

-- Location predictions (AI-generated forecasts)
CREATE TABLE IF NOT EXISTS predictions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  predicted_time TIMESTAMPTZ NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  confidence DOUBLE PRECISION NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
  location_name TEXT,
  reasoning TEXT,
  based_on_event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  model_version TEXT DEFAULT '1.0',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_predictions_user_time ON predictions(user_id, predicted_time DESC);
CREATE INDEX IF NOT EXISTS idx_predictions_expires ON predictions(expires_at) WHERE expires_at IS NOT NULL;

-- Calendar sync tokens (for Google Calendar API)
CREATE TABLE IF NOT EXISTS calendar_syncs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'apple', 'outlook')),
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  calendar_id TEXT,
  sync_token TEXT,
  last_synced_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, provider)
);

-- Sharing preferences (which circles can see user's location)
CREATE TABLE IF NOT EXISTS sharing_preferences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  circle_id UUID REFERENCES circles(id) ON DELETE CASCADE,
  share_live_location BOOLEAN DEFAULT TRUE,
  share_predictions BOOLEAN DEFAULT TRUE,
  share_events BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, circle_id)
);

-- Row Level Security Policies
ALTER TABLE circles ENABLE ROW LEVEL SECURITY;
ALTER TABLE circle_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_syncs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sharing_preferences ENABLE ROW LEVEL SECURITY;

-- Functions for updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers (using DO blocks to avoid deadlocks)
DO $$
BEGIN
  -- Drop existing triggers if they exist, then create new ones
  DROP TRIGGER IF EXISTS update_circles_updated_at ON circles;
  CREATE TRIGGER update_circles_updated_at BEFORE UPDATE ON circles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
END $$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS update_events_updated_at ON events;
  CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
END $$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS update_calendar_syncs_updated_at ON calendar_syncs;
  CREATE TRIGGER update_calendar_syncs_updated_at BEFORE UPDATE ON calendar_syncs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
END $$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS update_sharing_preferences_updated_at ON sharing_preferences;
  CREATE TRIGGER update_sharing_preferences_updated_at BEFORE UPDATE ON sharing_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
END $$;

-- Create policies (using DO blocks to avoid deadlocks)
DO $$
BEGIN
  -- Circles policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'circles' AND policyname = 'Users can view their circles') THEN
    CREATE POLICY "Users can view their circles"
      ON circles FOR SELECT
      USING (id IN (SELECT circle_id FROM circle_members WHERE user_id = auth.uid()));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'circles' AND policyname = 'Users can create circles') THEN
    CREATE POLICY "Users can create circles"
      ON circles FOR INSERT
      WITH CHECK (auth.uid() = created_by);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'circle_members' AND policyname = 'Users can view circle members') THEN
    CREATE POLICY "Users can view circle members"
      ON circle_members FOR SELECT
      USING (circle_id IN (SELECT circle_id FROM circle_members WHERE user_id = auth.uid()));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'circle_members' AND policyname = 'Circle owners can add members') THEN
    CREATE POLICY "Circle owners can add members"
      ON circle_members FOR INSERT
      WITH CHECK (
        circle_id IN (
          SELECT circle_id FROM circle_members 
          WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'locations' AND policyname = 'Users can view their own locations') THEN
    CREATE POLICY "Users can view their own locations"
      ON locations FOR SELECT
      USING (user_id = auth.uid());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'locations' AND policyname = 'Users can view shared locations') THEN
    CREATE POLICY "Users can view shared locations"
      ON locations FOR SELECT
      USING (
        user_id IN (
          SELECT DISTINCT sp.user_id 
          FROM sharing_preferences sp
          JOIN circle_members cm ON sp.circle_id = cm.circle_id
          WHERE cm.user_id = auth.uid() 
          AND sp.share_live_location = TRUE
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'locations' AND policyname = 'Users can insert their own locations') THEN
    CREATE POLICY "Users can insert their own locations"
      ON locations FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'events' AND policyname = 'Users can view their own events') THEN
    CREATE POLICY "Users can view their own events"
      ON events FOR SELECT
      USING (user_id = auth.uid());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'events' AND policyname = 'Users can view shared events') THEN
    CREATE POLICY "Users can view shared events"
      ON events FOR SELECT
      USING (
        user_id IN (
          SELECT DISTINCT sp.user_id 
          FROM sharing_preferences sp
          JOIN circle_members cm ON sp.circle_id = cm.circle_id
          WHERE cm.user_id = auth.uid() 
          AND sp.share_events = TRUE
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'events' AND policyname = 'Users can manage their own events') THEN
    CREATE POLICY "Users can manage their own events"
      ON events FOR ALL
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'predictions' AND policyname = 'Users can view their own predictions') THEN
    CREATE POLICY "Users can view their own predictions"
      ON predictions FOR SELECT
      USING (user_id = auth.uid());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'predictions' AND policyname = 'Users can view shared predictions') THEN
    CREATE POLICY "Users can view shared predictions"
      ON predictions FOR SELECT
      USING (
        user_id IN (
          SELECT DISTINCT sp.user_id 
          FROM sharing_preferences sp
          JOIN circle_members cm ON sp.circle_id = cm.circle_id
          WHERE cm.user_id = auth.uid() 
          AND sp.share_predictions = TRUE
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'predictions' AND policyname = 'Users can insert their own predictions') THEN
    CREATE POLICY "Users can insert their own predictions"
      ON predictions FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'calendar_syncs' AND policyname = 'Users can manage their own calendar syncs') THEN
    CREATE POLICY "Users can manage their own calendar syncs"
      ON calendar_syncs FOR ALL
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sharing_preferences' AND policyname = 'Users can view sharing preferences') THEN
    CREATE POLICY "Users can view sharing preferences"
      ON sharing_preferences FOR SELECT
      USING (
        circle_id IN (SELECT circle_id FROM circle_members WHERE user_id = auth.uid())
        OR user_id = auth.uid()
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sharing_preferences' AND policyname = 'Users can manage their own sharing preferences') THEN
    CREATE POLICY "Users can manage their own sharing preferences"
      ON sharing_preferences FOR ALL
      USING (auth.uid() = user_id);
  END IF;
END $$;

