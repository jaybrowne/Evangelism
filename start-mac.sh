#!/bin/bash

# Bible Study Contact Manager - Mac Launcher
# This script starts the application on macOS

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

echo "🙏 Starting Bible Study Contact Manager..."
echo ""

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo "⚠️  Dependencies not found. Installing..."
    npm install
fi

echo "Starting server..."
echo ""
echo "📱 Application will be available at:"
echo "   http://localhost:4173"
echo ""
echo "Press Ctrl+C to stop the server"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

npm run preview
