-- Simple fix for circle INSERT policy
-- This uses the most basic approach that should definitely work

-- Completely drop and recreate the INSERT policy
DROP POLICY IF EXISTS "Users can create circles" ON circles;

-- Create the simplest possible INSERT policy
-- This explicitly allows authenticated users to create circles where they are the creator
CREATE POLICY "Users can create circles"
  ON circles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Verify the policy was created (this will show in results)
SELECT 
  schemaname, 
  tablename, 
  policyname, 
  cmd,
  roles,
  with_check
FROM pg_policies 
WHERE tablename = 'circles' AND cmd = 'INSERT';
