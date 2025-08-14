#!/bin/bash

# QRT Closure Agent Platform - Local Setup Script

echo "🚀 Setting up QRT Closure Agent Platform for local development..."

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt "18" ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Setup environment file
if [ ! -f ".env.local" ]; then
    echo "🔧 Creating local environment file..."
    cp .env.example .env.local
    echo "✅ Created .env.local file"
else
    echo "✅ .env.local already exists"
fi

# Create uploads directory
mkdir -p uploads
echo "✅ Created uploads directory"

# Check if database exists
if [ ! -f "data.db" ]; then
    echo "📊 Database will be created automatically on first run"
else
    echo "✅ Database file exists"
fi

echo ""
echo "🎉 Setup complete! To start the development server:"
echo ""
echo "   npm run dev"
echo ""
echo "📖 Then open: http://localhost:5000"
echo "🔐 Login with: test@company.com / secret123"
echo ""
echo "📚 See LOCAL_SETUP.md for detailed documentation"