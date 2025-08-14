#!/bin/bash
echo "🚀 Starting QRT Closure Platform in Local Development Mode..."
echo "Setting up environment..."

export LOCAL_DEV=true
export NODE_ENV=development
export PORT=8000

echo "📡 Starting backend server on port 8000..."
tsx watch server/index.ts &
SERVER_PID=$!

sleep 3

echo "🎨 Starting frontend client on port 5173..."
cd client && npm run dev &
CLIENT_PID=$!

echo "✅ Both servers started!"
echo "🌐 Frontend: http://localhost:5173"
echo "📡 Backend: http://localhost:8000"

# Wait for Ctrl+C and cleanup
trap 'echo "\n🛑 Shutting down servers..."; kill $SERVER_PID $CLIENT_PID; exit' INT
wait