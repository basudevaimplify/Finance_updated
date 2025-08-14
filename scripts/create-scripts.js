#!/usr/bin/env node

// Helper script to add npm scripts since we can't edit package.json directly
const fs = require('fs');
const path = require('path');

console.log('📝 Creating development scripts...\n');

// Create simple shell scripts for local development
const scripts = [
  {
    name: 'dev-local.sh',
    content: `#!/bin/bash
echo "🚀 Starting QRT Closure Platform in Local Development Mode..."
echo "Setting up environment..."

export LOCAL_DEV=true
export NODE_ENV=development
export PORT=8000

echo "📡 Starting backend server on port 8000..."
tsx watch server/index.ts &
SERVER_PID=$!

echo "🎨 Starting frontend client on port 5173..."
cd client && npm run dev &
CLIENT_PID=$!

echo "✅ Both servers started!"
echo "🌐 Frontend: http://localhost:5173"
echo "📡 Backend: http://localhost:8000"

# Wait for Ctrl+C and cleanup
trap 'echo "\\n🛑 Shutting down servers..."; kill $SERVER_PID $CLIENT_PID; exit' INT
wait`
  },
  {
    name: 'setup-local.sh',
    content: `#!/bin/bash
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

chmod +x scripts/*.sh`
  },
  {
    name: 'dev-concurrent.sh', 
    content: `#!/bin/bash
# Alternative using concurrently if installed
if command -v npx &> /dev/null && npx concurrently --version &> /dev/null; then
    echo "🚀 Starting with concurrently..."
    LOCAL_DEV=true PORT=8000 npx concurrently \\
      --names "SERVER,CLIENT" \\
      --prefix-colors "blue,green" \\
      "tsx watch server/index.ts" \\
      "cd client && npm run dev"
else
    echo "⚠️  concurrently not found, using manual startup..."
    ./scripts/dev-local.sh
fi`
  }
];

// Create scripts directory and files
const scriptsDir = path.join(__dirname);
scripts.forEach(script => {
  const filePath = path.join(scriptsDir, script.name);
  fs.writeFileSync(filePath, script.content);
  // Make shell scripts executable
  if (script.name.endsWith('.sh')) {
    try {
      fs.chmodSync(filePath, 0o755);
    } catch (e) {
      console.log(`Note: Could not make ${script.name} executable. Run: chmod +x scripts/${script.name}`);
    }
  }
  console.log(`✅ Created: scripts/${script.name}`);
});

console.log('\n🎉 Development scripts created!');
console.log('\n📋 Usage:');
console.log('• Setup: ./scripts/setup-local.sh');
console.log('• Development: ./scripts/dev-local.sh');
console.log('• Alternative: ./scripts/dev-concurrent.sh');