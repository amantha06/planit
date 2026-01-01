-- Fix infinite recursion in RLS policies - Version 2
-- This uses a simpler approach that avoids circular references

-- First, drop all problematic policies
DROP POLICY IF EXISTS "Users can view circle members" ON circle_members;
DROP POLICY IF EXISTS "Users can view their circles" ON circles;
DROP POLICY IF EXISTS "Users can view shared locations" ON locations;
DROP POLICY IF EXISTS "Users can view shared events" ON events;
DROP POLICY IF EXISTS "Users can view shared predictions" ON predictions;
DROP POLICY IF EXISTS "Users can view sharing preferences" ON sharing_preferences;

-- Create a helper function to check circle membership (avoids recursion)
CREATE OR REPLACE FUNCTION user_is_circle_member(circle_uuid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM circle_members
    WHERE circle_id = circle_uuid
    AND user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- Now create policies using the helper function (no recursion!)

-- Circle members: Users can see members of circles they belong to
CREATE POLICY "Users can view circle members"
  ON circle_members FOR SELECT
  USING (user_is_circle_member(circle_id));

-- Circles: Users can see circles they're members of
CREATE POLICY "Users can view their circles"
  ON circles FOR SELECT
  USING (user_is_circle_member(id));

-- Sharing preferences: Users can see preferences for their circles
CREATE POLICY "Users can view sharing preferences"
  ON sharing_preferences FOR SELECT
  USING (
    user_id = auth.uid()
    OR user_is_circle_member(circle_id)
  );

-- Locations: Users can see shared locations from their circles
CREATE POLICY "Users can view shared locations"
  ON locations FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM sharing_preferences sp
      WHERE sp.user_id = locations.user_id
      AND sp.share_live_location = TRUE
      AND user_is_circle_member(sp.circle_id)
    )
  );

-- Events: Users can see shared events from their circles
CREATE POLICY "Users can view shared events"
  ON events FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM sharing_preferences sp
      WHERE sp.user_id = events.user_id
      AND sp.share_events = TRUE
      AND user_is_circle_member(sp.circle_id)
    )
  );

-- Predictions: Users can see shared predictions from their circles
CREATE POLICY "Users can view shared predictions"
  ON predictions FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM sharing_preferences sp
      WHERE sp.user_id = predictions.user_id
      AND sp.share_predictions = TRUE
      AND user_is_circle_member(sp.circle_id)
    )
  );

