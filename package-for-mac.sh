#!/bin/bash

# Bible Study Contact Manager - Mac Setup Script
# This script prepares the application for local use on macOS

set -e  # Exit on error

echo "🙏 Setting up Bible Study Contact Manager for macOS..."
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed."
    echo "Please install Node.js from https://nodejs.org/ (LTS version recommended)"
    echo "Then run this script again."
    exit 1
fi

echo "✅ Node.js detected: $(node --version)"
echo "✅ npm detected: $(npm --version)"
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found"
    echo "Please run this script from the app's root directory"
    exit 1
fi

echo "📦 Installing dependencies..."
npm install

echo ""
echo "🔨 Building application..."
npm run build

echo ""
echo "✅ Setup complete!"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🚀 To start the application, run:"
echo ""
echo "   ./start-mac.sh"
echo ""
echo "Or manually run:"
echo ""
echo "   npm run preview"
echo ""
echo "Then open your browser to: http://localhost:4173"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
