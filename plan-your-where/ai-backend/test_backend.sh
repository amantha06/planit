#!/bin/bash
# Quick test script for the AI backend

echo "🧪 Testing AI Backend..."
echo ""

# Check if backend is running
echo "1. Checking if backend is running..."
if curl -s http://localhost:8000/health > /dev/null; then
    echo "   ✅ Backend is running!"
    curl -s http://localhost:8000/health | python3 -m json.tool
else
    echo "   ❌ Backend is not running"
    echo "   Start it with: python3 main.py"
    exit 1
fi

echo ""
echo "2. Testing prediction endpoint (requires user_id)..."
echo "   Run this manually with a real user_id:"
echo "   curl -X POST http://localhost:8000/predictions/generate \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -d '{\"user_id\": \"your-user-id\", \"hours_ahead\": 24}'"
echo ""

echo "✅ Basic health check passed!"
echo ""
echo "Next steps:"
echo "1. Make sure frontend .env has: VITE_AI_BACKEND_URL=http://localhost:8000"
echo "2. Start your frontend dev server"
echo "3. Log in and check the browser console for AI backend messages"

