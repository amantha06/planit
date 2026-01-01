-- Final fix for circle INSERT policy
-- This ensures users can create circles without RLS violations

-- First, check and drop ALL existing policies on circles for INSERT
DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop all INSERT policies on circles
  DROP POLICY IF EXISTS "Users can create circles" ON circles;
  
  -- Also drop any other INSERT policies that might exist
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'circles' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON circles', r.policyname);
  END LOOP;
END $$;

-- Create a simple, clear INSERT policy
-- This allows any authenticated user to create a circle
CREATE POLICY "Users can create circles"
  ON circles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Also fix circle_members INSERT policies
DO $$
BEGIN
  -- Drop existing policies
  DROP POLICY IF EXISTS "Users can add themselves to circles" ON circle_members;
  DROP POLICY IF EXISTS "Circle owners can add members" ON circle_members;
END $$;

-- Allow users to add themselves when creating a circle
CREATE POLICY "Users can add themselves to circles"
  ON circle_members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Allow owners/admins to add other members (using the helper function to avoid recursion)
CREATE POLICY "Circle owners can add members"
  ON circle_members FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()  -- Can always add yourself
    OR (
      user_is_circle_member(circle_id)  -- Or if you're a member, check if you're owner/admin
      AND EXISTS (
        SELECT 1 FROM circle_members cm
        WHERE cm.circle_id = circle_members.circle_id
        AND cm.user_id = auth.uid()
        AND cm.role IN ('owner', 'admin')
      )
    )
  );

-- Also ensure sharing_preferences INSERT works
DROP POLICY IF EXISTS "Users can manage their own sharing preferences" ON sharing_preferences;
CREATE POLICY "Users can manage their own sharing preferences"
  ON sharing_preferences FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

