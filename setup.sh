#!/bin/bash

# ============================================
# Linyax OS - Setup and Installation Script
# ============================================

set -e

echo "╔════════════════════════════════════════╗"
echo "║ 🐧 Linyax OS - Setup & Installation   ║"
echo "╚════════════════════════════════════════╝"
echo ""

# Check Node.js
echo "📦 Checking Node.js..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed."
    echo "📥 Installing Node.js..."
    
    if command -v apt-get &> /dev/null; then
        sudo apt-get update
        sudo apt-get install -y nodejs npm
    elif command -v brew &> /dev/null; then
        brew install node
    else
        echo "⚠️  Please install Node.js manually from https://nodejs.org/"
        exit 1
    fi
fi

NODE_VERSION=$(node --version)
echo "✅ Node.js ${NODE_VERSION} found"

# Check npm
echo "📦 Checking npm..."
NPM_VERSION=$(npm --version)
echo "✅ npm ${NPM_VERSION} found"

# Install dependencies
echo ""
echo "📚 Installing dependencies..."
npm install

# Create necessary directories
echo "📁 Creating directories..."
mkdir -p logs

# Generate welcome info
echo ""
echo "╔════════════════════════════════════════╗"
echo "║ ✅ Installation Complete!              ║"
echo "╚════════════════════════════════════════╝"
echo ""

echo "🚀 To start the server, run:"
echo ""
echo "   npm start"
echo ""
echo "📍 Then open your browser to:"
echo "   http://localhost:8080"
echo ""

echo "ℹ️  Configuration："
echo "   - HTTP Server: http://localhost:8080"
echo "   - WebSocket:  ws://localhost:8081"
echo ""

echo "💡 Tips:"
echo "   - Press Ctrl+C to stop the server"
echo "   - All Linux commands are available (sudo, apt, etc.)"
echo "   - Check logs/ directory for server logs"
echo ""

exit 0
