#!/usr/bin/env bash
# Publishes the new identity under design/ and leaves the two published versions as they are. It uses the shared trial server.
set -euo pipefail
cd "$(dirname "$0")/.."
npx tsc --noEmit; npx vite build --mode design
url=$(git remote get-url origin); rev=$(git rev-parse --short HEAD); out=$(mktemp -d); here=$PWD
git clone -q --depth 1 -b gh-pages "$url" "$out"; cd "$out"
rm -rf design; mkdir design; cp -r "$here/dist-design/." design
git add -A; git -c user.name="profalzamli-hue" -c user.email="profalzamli-hue@users.noreply.github.com" commit -qm "الهوية الجديدة للمعاينة $rev"; git push -q origin gh-pages
echo "published $rev under design/"; git diff --stat HEAD~1 -- . ':!design' | tail -1
