#!/bin/bash
# Quick setup script for AI backend

echo "🚀 Setting up AI Backend..."
echo ""

# Check Python
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed. Please install Python 3.8+ first."
    exit 1
fi

echo "✅ Python found: $(python3 --version)"
echo ""

# Install dependencies
echo "📦 Installing Python dependencies..."
pip3 install -r requirements.txt

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies. Try: pip3 install -r requirements.txt"
    exit 1
fi

echo ""
echo "✅ Dependencies installed!"
echo ""

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cat > .env << 'EOF'
# Supabase Configuration
SUPABASE_URL=https://arunouabaapjzdvubpdx.supabase.co
SUPABASE_KEY=your-service-role-key-here

# Server Configuration
HOST=0.0.0.0
PORT=8000
CORS_ORIGINS=http://localhost:3000,http://localhost:5173

# Model Configuration
MODEL_VERSION=1.0
MIN_CONFIDENCE_THRESHOLD=40
MAX_PREDICTIONS_PER_USER=50
EOF
    echo "✅ .env file created!"
    echo ""
    echo "⚠️  IMPORTANT: Edit .env and add your Supabase SERVICE ROLE KEY"
    echo "   Get it from: https://supabase.com/dashboard/project/arunouabaapjzdvubpdx/settings/api"
    echo "   Look for 'service_role' key (secret key)"
    echo ""
else
    echo "✅ .env file already exists"
    echo ""
fi

echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env and add your SUPABASE_KEY (service role key)"
echo "2. Run: python3 main.py"
echo "3. Test: curl http://localhost:8000/health"
echo ""

