# AI Backend Setup Guide

This guide explains how to set up and run the Python AI backend for ML-powered location predictions.

## Quick Start

### 1. Install Python Dependencies

```bash
cd ai-backend
pip install -r requirements.txt
```

Or with a virtual environment (recommended):

```bash
cd ai-backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure Environment

Create a `.env` file in the `ai-backend` directory:

```bash
cp .env.example .env
```

Edit `.env` and add your Supabase credentials:

```env
SUPABASE_URL=https://arunouabaapjzdvubpdx.supabase.co
SUPABASE_KEY=your-service-role-key-here
HOST=0.0.0.0
PORT=8000
CORS_ORIGINS=http://localhost:3000,http://localhost:5173
```

**Important:** You need the **service role key** (not the anon key) for the backend to access Supabase. Find it in:
- Supabase Dashboard → Settings → API → `service_role` key (secret)

### 3. Run the Server

```bash
python main.py
```

Or with uvicorn:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`

### 4. Update Frontend .env

Add to your frontend `.env` file:

```env
VITE_AI_BACKEND_URL=http://localhost:8000
```

### 5. Test the Integration

1. Start the AI backend (step 3)
2. Start the frontend dev server
3. The frontend will automatically detect and use the AI backend
4. Check browser console for "✅ Generated predictions using AI backend"

## How It Works

- **Frontend** checks if AI backend is available via `/health` endpoint
- If available, sends prediction requests to `/predictions/generate`
- If unavailable, falls back to simple rule-based predictions
- **No breaking changes** - the app works with or without the AI backend

## API Endpoints

- `GET /health` - Health check
- `POST /predictions/generate` - Generate predictions for a user
- `GET /predictions/{user_id}` - Get existing predictions
- `POST /predictions/train` - Retrain the ML model

## Troubleshooting

### Backend won't start
- Check Python version: `python3 --version` (needs 3.8+)
- Verify all dependencies installed: `pip list`
- Check `.env` file exists and has correct values

### Frontend can't connect
- Verify backend is running: `curl http://localhost:8000/health`
- Check CORS_ORIGINS includes your frontend URL
- Verify `VITE_AI_BACKEND_URL` in frontend `.env`

### Predictions not improving
- The model starts with pattern-based predictions
- It improves as more location data is collected
- Use `/predictions/train` endpoint to retrain with latest data

## Development

The ML model uses:
- **Random Forest Regressor** for location prediction
- **Feature engineering** from time patterns and location history
- **Automatic fallback** to pattern-based predictions if model not trained

## Production Deployment

For production:
1. Deploy backend to a cloud service (Heroku, Railway, Render, etc.)
2. Update `VITE_AI_BACKEND_URL` to production URL
3. Set environment variables in your hosting platform
4. Ensure CORS_ORIGINS includes your production frontend URL

