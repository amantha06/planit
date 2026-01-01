-- Fix infinite recursion in RLS policies
-- Run this after the initial migration

-- Drop and recreate circle_members policies to fix recursion
DROP POLICY IF EXISTS "Users can view circle members" ON circle_members;
CREATE POLICY "Users can view circle members"
  ON circle_members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM circle_members cm
      WHERE cm.circle_id = circle_members.circle_id
      AND cm.user_id = auth.uid()
    )
  );
 
-- Fix other policies that reference circle_members
DROP POLICY IF EXISTS "Users can view their circles" ON circles;
CREATE POLICY "Users can view their circles"
  ON circles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM circle_members
      WHERE circle_id = circles.id
      AND user_id = auth.uid()
    )
  );

-- Fix sharing preferences policy
DROP POLICY IF EXISTS "Users can view shared locations" ON locations;
CREATE POLICY "Users can view shared locations"
  ON locations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sharing_preferences sp
      JOIN circle_members cm1 ON sp.circle_id = cm1.circle_id
      WHERE cm1.user_id = auth.uid()
      AND sp.share_live_location = TRUE
      AND sp.user_id = locations.user_id
    )
  );

DROP POLICY IF EXISTS "Users can view shared events" ON events;
CREATE POLICY "Users can view shared events"
  ON events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sharing_preferences sp
      JOIN circle_members cm1 ON sp.circle_id = cm1.circle_id
      WHERE cm1.user_id = auth.uid()
      AND sp.share_events = TRUE
      AND sp.user_id = events.user_id
    )
  );

DROP POLICY IF EXISTS "Users can view shared predictions" ON predictions;
CREATE POLICY "Users can view shared predictions"
  ON predictions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sharing_preferences sp
      JOIN circle_members cm1 ON sp.circle_id = cm1.circle_id
      WHERE cm1.user_id = auth.uid()
      AND sp.share_predictions = TRUE
      AND sp.user_id = predictions.user_id
    )
  );

DROP POLICY IF EXISTS "Users can view sharing preferences" ON sharing_preferences;
CREATE POLICY "Users can view sharing preferences"
  ON sharing_preferences FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM circle_members
      WHERE circle_id = sharing_preferences.circle_id
      AND user_id = auth.uid()
    )
  );

