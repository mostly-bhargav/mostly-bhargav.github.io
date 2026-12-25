#!/bin/sh
# Rebuilds film.js (the 3D sugar cube) after editing 3d/film.js. THREE_DIR holds node_modules/three (r170).
cd "$(dirname "$0")/.."
NODE_PATH="$THREE_DIR/node_modules" "$(ls -d ~/.npm/_npx/*/node_modules/esbuild/bin/esbuild | head -1)" 3d/film.js --bundle --minify --format=esm --outfile=film.js
