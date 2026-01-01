# PlanIt AI Backend

ML-powered location prediction service using FastAPI and scikit-learn.

## Features

- **ML-Based Predictions**: Uses Random Forest models to predict future locations based on historical patterns
- **Event-Based Predictions**: High-confidence predictions from calendar events
- **Pattern Recognition**: Learns from user location history to predict future locations
- **RESTful API**: FastAPI-based endpoints for prediction generation

## Setup

### 1. Install Dependencies

```bash
cd ai-backend
pip install -r requirements.txt
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required variables:
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_KEY`: Your Supabase service role key (for backend access)
- `HOST`: Server host (default: 0.0.0.0)
- `PORT`: Server port (default: 8000)
- `CORS_ORIGINS`: Allowed CORS origins (comma-separated)

### 3. Run the Server

```bash
python main.py
```

Or with uvicorn directly:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`

## API Endpoints

### Health Check
```
GET /health
```

### Generate Predictions
```
POST /predictions/generate
Body: {
  "user_id": "uuid",
  "hours_ahead": 24,
  "include_events": true,
  "include_patterns": true
}
```

### Get Predictions
```
GET /predictions/{user_id}?start_date=2024-01-01&end_date=2024-01-02
```

### Train Model
```
POST /predictions/train
```

## Architecture

- **main.py**: FastAPI application and endpoints
- **models/prediction_model.py**: ML model (Random Forest) for location prediction
- **services/data_service.py**: Supabase data fetching
- **services/prediction_service.py**: Orchestrates prediction generation

## Model Details

The ML model uses:
- **Algorithm**: Random Forest Regressor
- **Features**: Hour of day, day of week, historical location patterns, consistency scores
- **Output**: Predicted latitude, longitude, and confidence score

## Development

The model starts with pattern-based predictions and can be trained with historical data to improve accuracy over time.

