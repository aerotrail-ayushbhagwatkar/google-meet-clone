#!/bin/bash

# Google Meet Clone - Production Startup Script for AWS EC2
# This script starts both the Next.js app server and Mediasoup SFU server

echo "🚀 Starting Google Meet Clone..."

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Build Next.js app if .next doesn't exist
if [ ! -d ".next" ]; then
    echo "🏗️  Building Next.js application..."
    npm run build
fi

# Start Mediasoup SFU server in background
echo "🎥 Starting Mediasoup SFU Server on port 3001..."
NODE_ENV=production node mediasoup-server.js > logs/sfu-server.log 2>&1 &
SFU_PID=$!
echo $SFU_PID > pids/sfu-server.pid
echo "✅ SFU Server started with PID: $SFU_PID"

# Wait for SFU server to initialize
sleep 3

# Start Next.js server
echo "🌐 Starting Next.js Server on port 3000..."
NODE_ENV=production node server.js > logs/next-server.log 2>&1 &
NEXT_PID=$!
echo $NEXT_PID > pids/next-server.pid
echo "✅ Next.js Server started with PID: $NEXT_PID"

echo ""
echo "🎉 Google Meet Clone is running!"
echo "📊 Next.js Server: http://localhost:3000 (PID: $NEXT_PID)"
echo "🎥 SFU Server: Port 3001 (PID: $SFU_PID)"
echo ""
echo "📝 Logs:"
echo "   - Next.js: logs/next-server.log"
echo "   - SFU: logs/sfu-server.log"
echo ""
echo "🛑 To stop servers, run: ./stop-servers.sh"
