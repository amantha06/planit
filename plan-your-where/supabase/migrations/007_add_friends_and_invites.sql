-- Add friends and circle invite functionality
-- This migration adds tables for friend system and circle invites

-- Friend requests table
CREATE TABLE IF NOT EXISTS friend_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  requester_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  recipient_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(requester_id, recipient_id)
);

-- Friends table (accepted friendships)
CREATE TABLE IF NOT EXISTS friends (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  friend_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, friend_id),
  CHECK (user_id != friend_id)
);

-- Circle invites table
CREATE TABLE IF NOT EXISTS circle_invites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  circle_id UUID REFERENCES circles(id) ON DELETE CASCADE NOT NULL,
  inviter_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  invitee_email TEXT NOT NULL,
  invitee_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- NULL if user doesn't exist yet
  invite_token TEXT UNIQUE NOT NULL, -- For shareable links
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired')),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 days'),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_friend_requests_requester ON friend_requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_recipient ON friend_requests(recipient_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_status ON friend_requests(status);
CREATE INDEX IF NOT EXISTS idx_friends_user ON friends(user_id);
CREATE INDEX IF NOT EXISTS idx_friends_friend ON friends(friend_id);
CREATE INDEX IF NOT EXISTS idx_circle_invites_circle ON circle_invites(circle_id);
CREATE INDEX IF NOT EXISTS idx_circle_invites_token ON circle_invites(invite_token);
CREATE INDEX IF NOT EXISTS idx_circle_invites_email ON circle_invites(invitee_email);
CREATE INDEX IF NOT EXISTS idx_circle_invites_status ON circle_invites(status);

-- Enable RLS
ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE friends ENABLE ROW LEVEL SECURITY;
ALTER TABLE circle_invites ENABLE ROW LEVEL SECURITY;

-- Friend requests policies
DROP POLICY IF EXISTS "Users can view their own friend requests" ON friend_requests;
CREATE POLICY "Users can view their own friend requests"
  ON friend_requests FOR SELECT
  USING (requester_id = auth.uid() OR recipient_id = auth.uid());

DROP POLICY IF EXISTS "Users can create friend requests" ON friend_requests;
CREATE POLICY "Users can create friend requests"
  ON friend_requests FOR INSERT
  WITH CHECK (requester_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their own friend requests" ON friend_requests;
CREATE POLICY "Users can update their own friend requests"
  ON friend_requests FOR UPDATE
  USING (requester_id = auth.uid() OR recipient_id = auth.uid())
  WITH CHECK (requester_id = auth.uid() OR recipient_id = auth.uid());

-- Friends policies
DROP POLICY IF EXISTS "Users can view their friends" ON friends;
CREATE POLICY "Users can view their friends"
  ON friends FOR SELECT
  USING (user_id = auth.uid() OR friend_id = auth.uid());

DROP POLICY IF EXISTS "Users can add friends" ON friends;
CREATE POLICY "Users can add friends"
  ON friends FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Circle invites policies
DROP POLICY IF EXISTS "Users can view circle invites for their circles" ON circle_invites;
CREATE POLICY "Users can view circle invites for their circles"
  ON circle_invites FOR SELECT
  USING (
    circle_id IN (
      SELECT circle_id FROM circle_members 
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
    OR invitee_id = auth.uid()
    OR inviter_id = auth.uid()
  );

DROP POLICY IF EXISTS "Circle owners can create invites" ON circle_invites;
CREATE POLICY "Circle owners can create invites"
  ON circle_invites FOR INSERT
  WITH CHECK (
    inviter_id = auth.uid()
    AND circle_id IN (
      SELECT circle_id FROM circle_members 
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

DROP POLICY IF EXISTS "Users can update their circle invites" ON circle_invites;
CREATE POLICY "Users can update their circle invites"
  ON circle_invites FOR UPDATE
  USING (
    inviter_id = auth.uid()
    OR invitee_id = auth.uid()
    OR (
      circle_id IN (
        SELECT circle_id FROM circle_members 
        WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
      )
    )
  );

-- Function to generate invite token
CREATE OR REPLACE FUNCTION generate_invite_token()
RETURNS TEXT AS $$
BEGIN
  RETURN encode(gen_random_bytes(32), 'base64');
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate invite token
CREATE OR REPLACE FUNCTION set_invite_token()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.invite_token IS NULL OR NEW.invite_token = '' THEN
    NEW.invite_token := generate_invite_token();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_set_invite_token ON circle_invites;
CREATE TRIGGER trigger_set_invite_token
  BEFORE INSERT ON circle_invites
  FOR EACH ROW
  EXECUTE FUNCTION set_invite_token();

-- Trigger to update updated_at
DROP TRIGGER IF EXISTS update_friend_requests_updated_at ON friend_requests;
CREATE TRIGGER update_friend_requests_updated_at BEFORE UPDATE ON friend_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_circle_invites_updated_at ON circle_invites;
CREATE TRIGGER update_circle_invites_updated_at BEFORE UPDATE ON circle_invites
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to accept friend request (creates bidirectional friendship)
CREATE OR REPLACE FUNCTION accept_friend_request(request_id UUID)
RETURNS void AS $$
DECLARE
  v_requester_id UUID;
  v_recipient_id UUID;
BEGIN
  -- Get the request details
  SELECT requester_id, recipient_id INTO v_requester_id, v_recipient_id
  FROM friend_requests
  WHERE id = request_id AND status = 'pending' AND recipient_id = auth.uid();
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Friend request not found or not authorized';
  END IF;
  
  -- Update request status
  UPDATE friend_requests
  SET status = 'accepted', updated_at = NOW()
  WHERE id = request_id;
  
  -- Create bidirectional friendship
  INSERT INTO friends (user_id, friend_id)
  VALUES (v_requester_id, v_recipient_id), (v_recipient_id, v_requester_id)
  ON CONFLICT DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to accept circle invite
CREATE OR REPLACE FUNCTION accept_circle_invite(invite_token_param TEXT)
RETURNS UUID AS $$
DECLARE
  v_invite RECORD;
  v_circle_id UUID;
BEGIN
  -- Get the invite
  SELECT * INTO v_invite
  FROM circle_invites
  WHERE invite_token = invite_token_param
    AND status = 'pending'
    AND expires_at > NOW();
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invite';
  END IF;
  
  -- Check if user is already a member
  IF EXISTS (
    SELECT 1 FROM circle_members
    WHERE circle_id = v_invite.circle_id AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Already a member of this circle';
  END IF;
  
  -- Add user to circle
  INSERT INTO circle_members (circle_id, user_id, role)
  VALUES (v_invite.circle_id, auth.uid(), 'member')
  ON CONFLICT DO NOTHING;
  
  -- Create default sharing preference
  INSERT INTO sharing_preferences (user_id, circle_id, share_live_location, share_predictions, share_events)
  VALUES (auth.uid(), v_invite.circle_id, true, true, true)
  ON CONFLICT DO NOTHING;
  
  -- Update invite status
  UPDATE circle_invites
  SET status = 'accepted', invitee_id = auth.uid(), updated_at = NOW()
  WHERE id = v_invite.id;
  
  RETURN v_invite.circle_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

