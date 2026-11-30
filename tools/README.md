# Asset generators

Both scripts read the source files that ship with the project (the two `.dwg`
site drawings and the ten `.tif` visualisations) and write what the app consumes.
Neither runs at build time — check the outputs in and re-run only when the
drawings change.

## extract-site-plan.py

```bash
brew install libredwg
dwgread -O JSON -o /tmp/site.json "SITE PLAN_LAYOUT(17072023).dwg"
python3 tools/extract-site-plan.py /tmp/site-model.json
# then recentre on the drawn extent and copy to src/lib/site-model.json
```

Writes the 41 plots, 59 road runs and 11 annotations. `BASE` and `SRC` at the top
point at the DWG JSON and the source folder.

## build-textures.py

```bash
python3 tools/build-textures.py public/textures
```

Writes the facade, roof, paving, asphalt, grass, hedge and sky textures. All crop
coordinates are expressed against a 900px-wide preview of each TIFF, via the
`rel()` helper, so they can be re-measured off a 900px export of the render.

`SRC` at the top of the file points at the folder holding the TIFFs.

## fetch-assets.py / build-assets.py

```bash
python3 tools/fetch-assets.py   # CC0 sky and textures from Poly Haven, ~32 MB, into .cache/assets/
python3 tools/build-assets.py   # writes public/env/ and public/textures/cc0/
```

The sky photograph becomes `public/env/sky.webp` (paled, hazed at the
horizon) and its 1K HDR becomes `public/env/sky-light.hdr` with the lower
hemisphere swapped for warm ground bounce; `sky.json` records where its sun is.
Asphalt and grass become WebP PBR maps; two aerial ground textures become one
high-passed detail map (`ground-detail.webp`, soil in R, grass in G, 128 = no
change). All CC0: no attribution required.

## build-district.py

```bash
bash tools/district/fetch.sh      # OSM + elevation into tools/.cache/district/
pip install numpy shapely pillow
python3 tools/build-district.py   # writes public/data/district.json
```

Builds the virtual tour's district: roads, landuse, context buildings, rail and
place labels from OpenStreetMap, a 301×301 terrain grid from AWS Terrain Tiles,
and the societies from `district/societies.json`. That file is the curated part:
every figure carries a source URL, and footprints are either an OSM id or
rectangles traced from satellite imagery around a reference coordinate (flagged
approximate). Road distances come from Dijkstra over the OSM road graph.

With `tools/district/fetch-sentinel.py` run first (Sentinel-2 true colour and
near-infrared for the 18 km square, ~34 MB of range reads into
`tools/.cache/district/s2/`), the build also writes `public/data/ground.webp`
(the reprojected, graded photograph the tour's ground is painted from) and a
tree canopy list read from the vegetation signal. Projection maths shared by
both lives in `tools/district/utm.py`.

`ORIGIN_LAT/LON` at the top is the DWG site model's centre, found by overlaying
the plots on imagery. Change it only if the site plan is re-extracted with a
different origin.
