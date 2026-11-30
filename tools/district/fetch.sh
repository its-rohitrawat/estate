#!/usr/bin/env bash
# Downloads the raw inputs for tools/build-district.py into tools/.cache/district/:
#   core.json  OSM roads, buildings, landuse within ~3 km of South Drive (Overpass)
#   far.json   OSM arterials, rail, places and landuse within ~8.5 km (Overpass)
#   dem/       Terrarium elevation tiles, zoom 13 (AWS Terrain Tiles, open data)
# Re-running overwrites the cache. Nothing here needs a key.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cache="$here/../.cache/district"
mkdir -p "$cache/dem"

# The public instance is often at capacity; these mirrors serve the same data.
mirrors=(
  https://overpass-api.de/api/interpreter
  https://maps.mail.ru/osm/tools/overpass/api/interpreter
  https://overpass.kumi.systems/api/interpreter
)
fetch_osm() { # $1 query file, $2 output
  for url in "${mirrors[@]}"; do
    echo "overpass: $(basename "$1") via $url"
    if curl -sS -m 300 -A "aarize-district-builder/1.0" \
        --data-urlencode "data@$1" "$url" -o "$2.tmp" \
        && head -c 64 "$2.tmp" | grep -q '"version"'; then
      mv "$2.tmp" "$2"; return 0
    fi
  done
  echo "all Overpass mirrors failed for $1" >&2; return 1
}
fetch_osm "$here/overpass-core.ql" "$cache/core.json"
fetch_osm "$here/overpass-far.ql"  "$cache/far.json"

# zoom-13 tiles covering lat 28.308–28.468, lon 76.945–77.128
for x in $(seq 5846 5851); do
  for y in $(seq 3419 3423); do
    f="$cache/dem/t_13_${x}_${y}.png"
    [ -s "$f" ] && continue
    curl -sS -m 90 -o "$f" "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/$x/$y.png"
  done
done
echo "done: $cache"
