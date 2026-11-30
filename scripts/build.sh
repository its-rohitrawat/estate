#!/usr/bin/env bash
# Produce a deployable static build of the virtual tour.
#
#   ./scripts/build.sh           -> dist/  and  aarize-web-<date>.zip
#   ./scripts/build.sh --no-zip  -> dist/ only
#
# Upload the contents of dist/ (or unzip the archive) to any static host.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "› Checking types and lint"
npx tsc --noEmit
npx eslint src --max-warnings=0

echo "› Building static export"
rm -rf out dist
STATIC_EXPORT=1 npx next build
# Next always exports to out/; ship it as dist/
mv out dist

# sanity: the tour page and everything it fetches should have landed as files
missing=0
for route in index.html data/district.json data/ground.webp renders/aerial-day.webp \
             env/sky.webp env/sky-light.hdr textures/cc0/ground-detail.webp \
             models/tower.glb models/tree-walnut.glb models/bush/bush.fbx \
             404.html sitemap.xml robots.txt; do
  if [[ ! -f "dist/$route" ]]; then echo "  missing: $route"; missing=1; fi
done
[[ -d dist/textures ]] || { echo "  missing: textures"; missing=1; }
if [[ $missing -ne 0 ]]; then echo "✗ Build incomplete"; exit 1; fi

pages=$(find dist -name '*.html' | wc -l | tr -d ' ')
size=$(du -sh dist | cut -f1)
echo "✓ dist/ ready — $pages HTML pages, $size"

if [[ "${1:-}" != "--no-zip" ]]; then
  zip_name="aarize-web-$(date +%Y%m%d).zip"
  rm -f "$zip_name"
  (cd dist && zip -qr "../$zip_name" .)
  echo "✓ $zip_name — $(du -h "$zip_name" | cut -f1)"
fi

echo "  Preview locally: npx serve dist"
