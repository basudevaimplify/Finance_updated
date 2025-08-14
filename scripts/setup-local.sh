#!/bin/bash
echo "🔧 Setting up QRT Closure Platform for local development..."

# Create .env from example if it doesn't exist
if [ ! -f .env ]; then
    if [ -f .env.example ]; then
        cp .env.example .env
        echo "✅ Created .env from .env.example"
        echo "📝 Please update .env with your database credentials and API keys"
    else
        echo "❌ .env.example not found!"
    fi
else
    echo "✅ .env file already exists"
fi

echo "📦 Installing dependencies..."

# Install root dependencies
echo "Installing root dependencies..."
npm install

# Install client dependencies if client folder exists
if [ -d "client" ] && [ -f "client/package.json" ]; then
    echo "Installing client dependencies..."
    cd client && npm install && cd ..
fi

# Install server dependencies if server folder exists
if [ -d "server" ] && [ -f "server/package.json" ]; then
    echo "Installing server dependencies..."
    cd server && npm install && cd ..
fi

echo "✅ Setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Update .env with your PostgreSQL database URL"
echo "2. Add your API keys for Anthropic and OpenAI"
echo "3. Run: ./scripts/dev-local.sh"
echo ""
echo "🌐 The app will be available at:"
echo "   Frontend: http://localhost:5173"
echo "   Backend:  http://localhost:8000"

chmod +x scripts/*.sh