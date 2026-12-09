#!/bin/sh
cd "$(dirname "$0")" && ./node_modules/.bin/esbuild src/main.js --bundle --format=iife --outfile=dist/bundle.js --log-level=warning
