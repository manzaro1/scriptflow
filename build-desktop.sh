#!/usr/bin/env bash
# ScriptFlow Desktop App Build Script
# This script builds the Tauri desktop app for distribution

set -e

echo "🏗️  Building ScriptFlow Desktop App..."

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Run this script from the scriptflow root directory"
    exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
bun install

# Build frontend and Tauri app (Tauri's beforeBuildCommand handles the frontend)
echo "🔨 Building Tauri app..."
bun run tauri:build

echo "✅ Build complete!"
echo ""
echo "📁 Build artifacts are in:"
echo "   src-tauri/target/release/bundle/"
echo ""
echo "📋 For distribution:"
echo "   - Windows: src-tauri/target/release/bundle/msi/"
echo "   - macOS:   src-tauri/target/release/bundle/dmg/"
echo "   - Linux:   src-tauri/target/release/bundle/deb/ and /rpm/"
echo ""
echo "🚀 To create a release:"
echo "   1. Tag a release: git tag v1.0.0 && git push origin v1.0.0"
echo "   2. GitHub Actions will build and upload artifacts"
echo "   3. Deploy updater JSON to https://scriptflow-zaro.zocomputer.io/updater/latest.json"