-- Fix INSERT policy for circles table
-- This allows users to create circles

-- Drop existing INSERT policy if it exists
DROP POLICY IF EXISTS "Users can create circles" ON circles;

-- Create INSERT policy that allows users to create circles
-- The WITH CHECK ensures created_by matches the authenticated user
CREATE POLICY "Users can create circles"
  ON circles FOR INSERT
  WITH CHECK (auth.uid() = created_by);

-- Also ensure the INSERT policy for circle_members works
-- This allows adding the creator as owner when circle is created
DROP POLICY IF EXISTS "Circle owners can add members" ON circle_members;

-- Allow users to insert themselves as members when creating a circle
CREATE POLICY "Users can add themselves to circles"
  ON circle_members FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Also keep the owner/admin policy for adding other members
CREATE POLICY "Circle owners can add members"
  ON circle_members FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM circle_members cm
      WHERE cm.circle_id = circle_members.circle_id
      AND cm.user_id = auth.uid()
      AND cm.role IN ('owner', 'admin')
    )
  );

