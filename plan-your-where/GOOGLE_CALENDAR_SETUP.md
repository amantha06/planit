# Google Calendar Integration Setup Guide

This guide will help you set up Google Calendar integration for bidirectional sync (PlanIt ↔ Google Calendar).

## Step 1: Create Google OAuth Credentials

1. **Go to Google Cloud Console**
   - Visit: https://console.cloud.google.com/
   - Sign in with your Google account

2. **Create a New Project** (or select existing)
   - Click "Select a project" → "New Project"
   - Name it "PlanIt" (or your preferred name)
   - Click "Create"

3. **Enable Google Calendar API**
   - In the project dashboard, go to "APIs & Services" → "Library"
   - Search for "Google Calendar API"
   - Click on it and press "Enable"

4. **Create OAuth 2.0 Credentials**
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"
   - If prompted, configure the OAuth consent screen first:
     - User Type: External (unless you have a Google Workspace)
     - App name: "PlanIt"
     - User support email: Your email
     - Developer contact: Your email
     - Click "Save and Continue"
     - Scopes: Add `https://www.googleapis.com/auth/calendar.readonly` and `https://www.googleapis.com/auth/calendar.events`
     - Click "Save and Continue"
     - Test users: Add your email (for testing)
     - Click "Save and Continue"

5. **Create OAuth Client ID**
   - Application type: "Web application"
   - Name: "PlanIt Web Client"
   - **Authorized JavaScript origins:**
     - `http://localhost:3000`
     - `http://localhost:5173`
     - Your production domain (if applicable)
   - **Authorized redirect URIs:**
     - `http://localhost:3000/auth/callback`
     - `http://localhost:5173/auth/callback`
     - Your production callback URL (if applicable)
   - Click "Create"

6. **Copy Your Credentials**
   - You'll see a popup with your **Client ID** and **Client Secret**
   - **IMPORTANT:** Copy both immediately (you won't see the secret again!)
   - If you missed it, delete and recreate the credentials

## Step 2: Configure Environment Variables

### Frontend (.env file in `plan-your-where/`)

Add your Google Client ID:

```env
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

### Backend (.env file in `ai-backend/`)

Add both Client ID and Secret:

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret-here
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/callback
```

**Note:** The redirect URI must match one of the authorized redirect URIs you configured in Google Cloud Console.

## Step 3: Install Backend Dependencies

The Google Calendar dependencies are already in `requirements.txt`. Install them:

```bash
cd ai-backend
source venv/bin/activate  # If using venv
pip install -r requirements.txt
```

This will install:
- `google-auth`
- `google-auth-oauthlib`
- `google-api-python-client`

## Step 4: Restart Services

1. **Restart the backend:**
   ```bash
   cd ai-backend
   source venv/bin/activate
   python3 main.py
   ```

2. **Restart the frontend:**
   ```bash
   cd plan-your-where
   npm run dev
   ```

## Step 5: Test the Integration

1. **Connect Google Calendar:**
   - Go to Schedule page in PlanIt
   - Click "Connect Google Calendar"
   - You'll be redirected to Google to authorize
   - After authorization, you'll be redirected back

2. **Create an Event:**
   - Create a new event in PlanIt
   - It should automatically sync to your Google Calendar
   - Check your Google Calendar to verify

3. **Sync from Google Calendar:**
   - Create an event in Google Calendar
   - In PlanIt, click "Sync Google Calendar"
   - The event should appear in PlanIt

## Troubleshooting

### "Google Calendar service not configured"
- Check that `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set in `ai-backend/.env`
- Restart the backend server

### "Redirect URI mismatch"
- Ensure the redirect URI in `.env` matches exactly what's configured in Google Cloud Console
- Check for trailing slashes or protocol mismatches (http vs https)

### "Invalid client secret"
- Make sure you copied the secret correctly (no extra spaces)
- If you lost it, delete and recreate the OAuth credentials in Google Cloud Console

### Events not syncing
- Check browser console for errors
- Verify tokens are stored in Supabase `calendar_syncs` table
- Check backend logs for API errors

## Security Notes

- **Never commit** your `GOOGLE_CLIENT_SECRET` to version control
- Keep your `.env` files in `.gitignore`
- For production, use environment variables or a secrets manager
- The Client Secret should only be in the backend, never in frontend code

## Next Steps

Once set up, the integration will:
- ✅ Automatically sync events FROM Google Calendar TO PlanIt
- ✅ Automatically create events IN Google Calendar WHEN you create them in PlanIt
- ✅ Handle token refresh automatically
- ✅ Support multiple users with separate calendar connections

