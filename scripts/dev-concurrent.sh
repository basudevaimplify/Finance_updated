#!/bin/bash
# Alternative using concurrently if installed
if command -v npx &> /dev/null && npx concurrently --version &> /dev/null; then
    echo "🚀 Starting with concurrently..."
    LOCAL_DEV=true PORT=8000 npx concurrently \
      --names "SERVER,CLIENT" \
      --prefix-colors "blue,green" \
      "tsx watch server/index.ts" \
      "cd client && npm run dev"
else
    echo "⚠️  concurrently not found, using manual startup..."
    ./scripts/dev-local.sh
fi