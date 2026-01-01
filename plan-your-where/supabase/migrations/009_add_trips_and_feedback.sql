-- Migration: 009_add_trips_and_feedback.sql
-- Purpose: Add trip-based sharing, prediction feedback, and approval flow
-- Run this in Supabase SQL Editor

-- =============================================================================
-- TRIPS TABLE
-- For travel-based coordination (the core use case)
-- =============================================================================

CREATE TABLE IF NOT EXISTS trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    destination_city TEXT NOT NULL,
    destination_country TEXT,
    destination_latitude DOUBLE PRECISION,
    destination_longitude DOUBLE PRECISION,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    is_public BOOLEAN DEFAULT false,  -- Visible to network
    share_with_circles BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for trips
CREATE INDEX IF NOT EXISTS idx_trips_user_id ON trips(user_id);
CREATE INDEX IF NOT EXISTS idx_trips_dates ON trips(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_trips_destination ON trips(destination_city);
CREATE INDEX IF NOT EXISTS idx_trips_public ON trips(is_public) WHERE is_public = true;

-- RLS for trips
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own trips"
    ON trips FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can view public trips from friends"
    ON trips FOR SELECT
    USING (
        is_public = true AND
        EXISTS (
            SELECT 1 FROM friends
            WHERE (friends.user_id = auth.uid() AND friends.friend_id = trips.user_id)
               OR (friends.friend_id = auth.uid() AND friends.user_id = trips.user_id)
        )
    );

CREATE POLICY "Users can view trips shared to their circles"
    ON trips FOR SELECT
    USING (
        share_with_circles = true AND
        EXISTS (
            SELECT 1 FROM circle_members cm1
            JOIN circle_members cm2 ON cm1.circle_id = cm2.circle_id
            WHERE cm1.user_id = auth.uid()
              AND cm2.user_id = trips.user_id
              AND cm1.user_id != cm2.user_id
        )
    );

CREATE POLICY "Users can insert their own trips"
    ON trips FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own trips"
    ON trips FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own trips"
    ON trips FOR DELETE
    USING (auth.uid() = user_id);


-- =============================================================================
-- PREDICTION FEEDBACK TABLE
-- For improving prediction accuracy based on user feedback
-- =============================================================================

CREATE TABLE IF NOT EXISTS prediction_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prediction_id UUID NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    was_accurate BOOLEAN NOT NULL,
    actual_latitude DOUBLE PRECISION,
    actual_longitude DOUBLE PRECISION,
    actual_location_name TEXT,
    feedback_note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for prediction_feedback
CREATE INDEX IF NOT EXISTS idx_prediction_feedback_prediction ON prediction_feedback(prediction_id);
CREATE INDEX IF NOT EXISTS idx_prediction_feedback_user ON prediction_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_prediction_feedback_accuracy ON prediction_feedback(was_accurate);

-- RLS for prediction_feedback
ALTER TABLE prediction_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own feedback"
    ON prediction_feedback FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own feedback"
    ON prediction_feedback FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own feedback"
    ON prediction_feedback FOR UPDATE
    USING (auth.uid() = user_id);


-- =============================================================================
-- PREDICTION APPROVALS TABLE
-- For opt-in prediction sharing (user must approve before sharing)
-- =============================================================================

CREATE TABLE IF NOT EXISTS prediction_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prediction_id UUID NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    is_approved BOOLEAN DEFAULT false,
    approved_at TIMESTAMPTZ,
    share_with_circles UUID[] DEFAULT '{}',  -- Specific circles to share with
    share_with_friends BOOLEAN DEFAULT false,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(prediction_id, user_id)
);

-- Indexes for prediction_approvals
CREATE INDEX IF NOT EXISTS idx_prediction_approvals_prediction ON prediction_approvals(prediction_id);
CREATE INDEX IF NOT EXISTS idx_prediction_approvals_user ON prediction_approvals(user_id);
CREATE INDEX IF NOT EXISTS idx_prediction_approvals_approved ON prediction_approvals(is_approved) WHERE is_approved = true;

-- RLS for prediction_approvals
ALTER TABLE prediction_approvals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own approvals"
    ON prediction_approvals FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own approvals"
    ON prediction_approvals FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own approvals"
    ON prediction_approvals FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own approvals"
    ON prediction_approvals FOR DELETE
    USING (auth.uid() = user_id);


-- =============================================================================
-- UPDATE SHARING PREFERENCES
-- Add time-based restrictions and approval mode
-- =============================================================================

ALTER TABLE sharing_preferences
    ADD COLUMN IF NOT EXISTS require_approval BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS share_hours_start INTEGER DEFAULT 9,  -- 9 AM
    ADD COLUMN IF NOT EXISTS share_hours_end INTEGER DEFAULT 18,   -- 6 PM
    ADD COLUMN IF NOT EXISTS share_on_weekends BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS max_prediction_hours INTEGER DEFAULT 24;  -- Max hours ahead to share


-- =============================================================================
-- UPDATE PREDICTIONS TABLE
-- Add confidence level enum and approval status
-- =============================================================================

-- Add confidence level column (human-readable)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'confidence_level') THEN
        CREATE TYPE confidence_level AS ENUM ('confirmed', 'likely', 'possible', 'uncertain');
    END IF;
END$$;

ALTER TABLE predictions
    ADD COLUMN IF NOT EXISTS confidence_label TEXT DEFAULT 'uncertain',
    ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS based_on_trip_id UUID REFERENCES trips(id),
    ADD COLUMN IF NOT EXISTS feedback_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS accuracy_score DOUBLE PRECISION;


-- =============================================================================
-- NETWORK OVERLAPS VIEW
-- Shows when users' trips overlap in the same location
-- =============================================================================

CREATE OR REPLACE VIEW network_overlaps AS
SELECT 
    t1.user_id as user1_id,
    t2.user_id as user2_id,
    t1.id as trip1_id,
    t2.id as trip2_id,
    t1.destination_city as city,
    t1.destination_country as country,
    GREATEST(t1.start_date, t2.start_date) as overlap_start,
    LEAST(t1.end_date, t2.end_date) as overlap_end,
    LEAST(t1.end_date, t2.end_date) - GREATEST(t1.start_date, t2.start_date) as overlap_duration
FROM trips t1
JOIN trips t2 ON 
    t1.user_id != t2.user_id
    AND t1.destination_city = t2.destination_city
    AND t1.start_date <= t2.end_date
    AND t1.end_date >= t2.start_date
WHERE 
    -- Both trips are visible (public or shared via circles)
    (t1.is_public = true OR t1.share_with_circles = true)
    AND (t2.is_public = true OR t2.share_with_circles = true);


-- =============================================================================
-- HELPER FUNCTIONS
-- =============================================================================

-- Function to check if prediction should be shared based on time restrictions
CREATE OR REPLACE FUNCTION should_share_prediction(
    p_user_id UUID,
    p_circle_id UUID,
    p_predicted_time TIMESTAMPTZ
) RETURNS BOOLEAN AS $$
DECLARE
    prefs RECORD;
    pred_hour INTEGER;
    pred_dow INTEGER;
BEGIN
    SELECT * INTO prefs
    FROM sharing_preferences
    WHERE user_id = p_user_id AND circle_id = p_circle_id;
    
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    
    -- Check if predictions are shared at all
    IF NOT prefs.share_predictions THEN
        RETURN false;
    END IF;
    
    -- Check if approval is required
    IF prefs.require_approval THEN
        -- Check if this prediction is approved
        IF NOT EXISTS (
            SELECT 1 FROM prediction_approvals pa
            JOIN predictions p ON pa.prediction_id = p.id
            WHERE p.user_id = p_user_id
              AND p.predicted_time = p_predicted_time
              AND pa.is_approved = true
              AND p_circle_id = ANY(pa.share_with_circles)
        ) THEN
            RETURN false;
        END IF;
    END IF;
    
    pred_hour := EXTRACT(HOUR FROM p_predicted_time);
    pred_dow := EXTRACT(DOW FROM p_predicted_time);
    
    -- Check weekend restriction
    IF pred_dow IN (0, 6) AND NOT prefs.share_on_weekends THEN
        RETURN false;
    END IF;
    
    -- Check hour restriction
    IF pred_hour < prefs.share_hours_start OR pred_hour > prefs.share_hours_end THEN
        RETURN false;
    END IF;
    
    -- Check max hours ahead
    IF p_predicted_time > NOW() + (prefs.max_prediction_hours || ' hours')::INTERVAL THEN
        RETURN false;
    END IF;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Function to convert numeric confidence to label
CREATE OR REPLACE FUNCTION confidence_to_label(confidence DOUBLE PRECISION)
RETURNS TEXT AS $$
BEGIN
    IF confidence >= 90 THEN
        RETURN 'confirmed';
    ELSIF confidence >= 70 THEN
        RETURN 'likely';
    ELSIF confidence >= 50 THEN
        RETURN 'possible';
    ELSE
        RETURN 'uncertain';
    END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;


-- Trigger to auto-set confidence_label when confidence changes
CREATE OR REPLACE FUNCTION update_confidence_label()
RETURNS TRIGGER AS $$
BEGIN
    NEW.confidence_label := confidence_to_label(NEW.confidence);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_confidence_label ON predictions;
CREATE TRIGGER set_confidence_label
    BEFORE INSERT OR UPDATE OF confidence ON predictions
    FOR EACH ROW
    EXECUTE FUNCTION update_confidence_label();


-- =============================================================================
-- GRANT PERMISSIONS
-- =============================================================================

GRANT SELECT ON network_overlaps TO authenticated;
GRANT EXECUTE ON FUNCTION should_share_prediction TO authenticated;
GRANT EXECUTE ON FUNCTION confidence_to_label TO authenticated;


