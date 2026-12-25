#!/usr/bin/env bash
# Puts the current code beside the published site, at next/, with its database in the visitor's browser. The site itself is not touched.
# For looking at a version before the shared server is updated for it. Remove next/ once the site has the same version.
set -euo pipefail
cd "$(dirname "$0")/.."
npx tsc --noEmit
SITE_NAME=tgnext- npx vite build --outDir dist-next
rm -f dist-next/plan.sealed.json dist-next/study-b.sealed.json # its key comes only from the shared server
sed -i 's#<title>#<meta name="robots" content="noindex" /><title>#' dist-next/index.html
url=$(git remote get-url origin); rev=$(git rev-parse --short HEAD); out=$(mktemp -d)
git clone -q --depth 1 -b gh-pages "$url" "$out/site"
rm -rf "$out/site/next"; cp -r dist-next "$out/site/next"; cd "$out/site"
git add -A; git -c user.name="profalzamli-hue" -c user.email="profalzamli-hue@users.noreply.github.com" commit -qm "معاينة $rev"
git push -q origin gh-pages
echo "preview $rev"
