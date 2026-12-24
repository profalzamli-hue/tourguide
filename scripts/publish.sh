#!/usr/bin/env bash
# Builds and replaces the content of the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
npx vite build --mode trial   # the shared trial, served under trial/
url=$(git remote get-url origin); rev=$(git rev-parse --short HEAD); out=$(mktemp -d)
cp -r dist/. "$out"; mkdir "$out/trial"; cp -r dist-trial/. "$out/trial"; cp -r moved/design "$out/design"; cd "$out"
git init -q -b gh-pages
git add -A
git -c user.name="profalzamli-hue" -c user.email="profalzamli-hue@users.noreply.github.com" commit -qm "نشر $rev"
git push -qf "$url" gh-pages
echo "published $rev"
