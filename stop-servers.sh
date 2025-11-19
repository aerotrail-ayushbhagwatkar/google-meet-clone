#!/bin/bash

# Stop Google Meet Clone Servers

echo "🛑 Stopping Google Meet Clone servers..."

# Stop Next.js server
if [ -f pids/next-server.pid ]; then
    NEXT_PID=$(cat pids/next-server.pid)
    echo "Stopping Next.js Server (PID: $NEXT_PID)..."
    kill $NEXT_PID 2>/dev/null && echo "✅ Next.js Server stopped" || echo "⚠️  Next.js Server already stopped"
    rm pids/next-server.pid
fi

# Stop SFU server
if [ -f pids/sfu-server.pid ]; then
    SFU_PID=$(cat pids/sfu-server.pid)
    echo "Stopping SFU Server (PID: $SFU_PID)..."
    kill $SFU_PID 2>/dev/null && echo "✅ SFU Server stopped" || echo "⚠️  SFU Server already stopped"
    rm pids/sfu-server.pid
fi

echo "🎉 All servers stopped!"
