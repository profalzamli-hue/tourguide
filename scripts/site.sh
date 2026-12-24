#!/usr/bin/env bash
# Builds the whole published site into the given folder: the site at the root, and the moved addresses.
set -euo pipefail
cd "$(dirname "$0")/.."
npx tsc --noEmit
npx vite build --mode trial
cp -r dist-trial/. "$1"; cp -r moved/. "$1"
