# Aarize South Drive — 3D virtual tour

A full-screen, interactive 3D tour of Aarize South Drive, Sector 69, Gurugram,
and its catchment. It is the whole site: the tour opens at `/`.

```bash
npm install
npm run dev              # http://localhost:3000
npm run build && npm start   # Node server build
npm run build:static     # static site in dist/ + aarize-web-<date>.zip
npm run preview:static   # serve dist/ locally
```

### Deploying the static build

`npm run build:static` runs types and lint, builds with `STATIC_EXPORT=1`, checks
that the tour page, its data and textures landed as files, and zips `dist/`.
Upload the **contents** of `dist/` (or unzip the archive) to any static host —
S3, Netlify, Vercel, Nginx, cPanel. The tour runs entirely in the browser, so no
server is needed.

## What it shows

South Drive's own model, placed in its district: the ten neighbouring societies
and UDIT, the road network from the site out to NH-48, terrain, and catchment
rings at 3, 5 and 8 km.

- **Mode** — Render, Massing, Plan, Night.
- **Camera** — Aerial, Eye level, Top down. Or drag to orbit and scroll to zoom.
- **Rows** — filter South Drive to any of rows A–E or the service parcels.
- **Chapters** — seven set views (The Site, The Court, Night, Neighbours, Roads,
  Catchment, Site Plan). Scroll over the left part of the screen to move
  through them; scroll anywhere else to zoom. Arrow keys, the chapter list and
  the progress line work too; "Play the tour" in the menu runs them in turn.
- **Scale** — Site, District, Catchment, from the menu.
- **Readout** — tap a plot for its code, area, storeys and envelope; tap a
  society for sourced facts, straight-line and road distances, and the route.
  The overview lists connectivity, separating existing infrastructure from
  proposed.

## South Drive itself

The site model is **41 plots, 59 road runs and 11 annotations read out of
`SITE PLAN_LAYOUT(17072023).dwg`**, extruded to the licensed
basement-plus-ground-plus-four envelope and clad in facades cropped from the
project's own TIFF visualisations. Nothing was traced by hand, so the model
cannot drift from the drawing.

| File | What it does |
| --- | --- |
| `src/lib/site-model.json` | The extracted geometry: plots, roads, annotations. 13 KB. |
| `src/lib/siteModel.ts` | Types, derived stats and framing bounds. |
| `masterplan/SiteModel.tsx` | South Drive's content: apron, beds, kerbs, roads, plots, plan annotations. |
| `masterplan/PlotBlock.tsx` | One plot: extrusion, storey lines, window bands, hover lift. |
| `masterplan/geometry.ts` | Walls, parapets, roof slabs, kerb ribbons, hulls. |
| `masterplan/textures.ts` | Loads the texture set; picks a facade variant per plot. |
| `masterplan/Planting.tsx` | ~90 palms in two instanced meshes; fronds are tapered, V-folded, arching blades. |
| `masterplan/architecture.ts` | Render and Night mode's architecture, built on each plot polygon to the renders' design (see below). |
| `masterplan/facadeAtlas.ts` | The glazing atlas (curtain wall, showroom, shopfront; day, night and roughness/metalness versions) and the court paving, drawn to the renders. |
| `masterplan/UmbrellaSky.tsx` | The red umbrellas the central-court renders hang over the court between the west and middle rows. |

### Architecture (Render and Night)

Massing and Plan keep the study blocks. Render and Night build each plot to
the design in the project's renders (`incoming/renders/`, restored from git;
git-ignored), on the drawing's own footprint and storeys:

- **Units within a row** (5–6 m frontage, both short ends open): a white
  portal frame on each open end — two deep fins and a top beam standing above
  the roof, staggered unit to unit — round a fully glazed showroom front, with a
  white fascia and blank sign boards (the renders' shop names are placeholders).
- **Row ends and corners**: the barcode curtain wall (dark mullions at
  irregular spacing, white and clear panels) over a recessed glazed ground
  floor, white corner trims and coping, a tall blank banner board.
- **Shared walls** are found geometrically (an edge at least half on a
  neighbour's) and carry no facade.
- **The court** is paved in pale blue-grey slabs; the drawing's A_ROAD lines are
  laid as the dark granite bands the renders show. Rooftop umbrellas on every
  roof, red umbrellas over the court.
- **S01 / S02**: the drawing puts S02 almost wholly inside S01 (34.9 of 35.0 m²),
  with "UNDER GROUND STP" in S01 and "UTILITY" in S02. S01 is drawn at grade as
  the yard over the treatment plant, S02 as the one-storey utility block.

### Regenerating the model from a DWG

```bash
brew install libredwg
dwgread -O JSON -o /tmp/site.json "SITE PLAN_LAYOUT(17072023).dwg"
python3 tools/extract-site-plan.py /tmp/site-model.json
```

The extractor keeps the `PLOTS`, `A_ROAD` and `A_TEXT` layers from model space,
drops the northern duplicate of the same drawing and the detached strip of detail
rectangles, matches each plot to the text label inside it (A01, B07, …), converts
millimetres to metres, and recentres on the drawn extent. Areas come from the
shoelace of each ring.

Two details worth keeping if you re-derive it: filter road runs by centroid rather
than dropping individual vertices (that distorts the polyline), and recentre on
plots **plus** roads, since the road runs reach ~13 m further than the plots.

## Photorealistic surroundings (optional)

With a Google Maps Platform key, Render mode replaces the tour's own district
(painted ground, OSM buildings, trees, place labels, route line) with Google's
Photorealistic 3D Tiles: the real photogrammetry of Sector 69 and beyond.
South Drive stays the architect's model; the scan inside its compound, today a
building site, is pressed flat under it. Society towers become invisible click
targets over the real ones. Massing, Plan and Night keep the tour's own model.

1. Google Cloud: a project with billing on, **Map Tiles API** enabled.
2. An API key restricted to *Websites* (`http://localhost:3000/*`, your domain)
   and to the Map Tiles API only — it is a browser key, visible to visitors.
3. A daily cap on root tileset requests (Map Tiles API → Quotas). One page load
   is one root request, good for three hours of viewing.
4. `cp .env.example .env.local` and set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

Without a key, or if Google refuses the session (bad key, referrer, cap
reached), the tour falls back to its own model. Google's attribution and the
data credits for what's in view are shown in the control panel, as their terms
require; tiles are never cached by the app. The static build bakes the key in
at build time. `src/components/tour/PhotorealTiles.tsx` does the placement:
the reorientation plugin puts the DWG centre at the origin, the group is turned
half a revolution into the tour's x east / z south frame, and the ground height
is measured off the scan around the compound and lifted to y = 0.

## Supplied models

Three models supplied for the tour, converted by `tools/build-models.py`
(the sources sit in the repo root and are git-ignored: `Untitled.obj` is 622 MB):

| Model | Source | Used for | Shown |
| --- | --- | --- | --- |
| Glass tower | `Untitled.obj` (its trees and street lights dropped; the `.mtl` was missing, so glass, aluminium and concrete are set by name; simplified to ~13k triangles) | Every generic tall block in the surroundings (128), fitted to each footprint's rectangle and its OSM or nominal height | Render mode, site and district scale |
| Trees | `22-trees_9_obj/trees9.obj` (walnut, sonneratia, broadleaf; leaves recoloured to a local October green) | The 140 canopy spots nearest the site | Render mode, site scale |
| Bush | `bush/bush.fbx` (loaded at runtime; its .tga textures converted to PNG) | Scrub where the satellite photograph is green within ~430 m, and the site's planting beds | Render mode, site scale |

They are generic stand-ins at real positions, and the legend says so. The
named societies and South Drive are never replaced. Each is drawn only at the
scale where it reads; elsewhere the light stand-ins (massing, crowns) return,
and none of them casts shadows, since the satellite photograph already carries
the real ones.

Each is also drawn in levels of detail by distance from the camera, built at
load from the same files: a tower whole within 600 m and coarsened beyond
(fins and mullions merged away); a tree whole within 70 m, then with half its
leaf cards to 220 m and a fifth beyond; a bush whole within 45 m, then 55% and
30% of its leaves. Thinned cards are grown about their centres so a crown keeps
its cover. At the site view this took a frame from 4.5M triangles to 1.9M.

```bash
python3 tools/build-models.py   # -> public/models/
```

## How it is placed

The DWG model sits at the origin of the district's frame (metres, x east,
z south), and the frame's origin was fixed by overlaying the DWG plots on
satellite imagery of the walled compound: **28.388655 N, 77.036867 E,
north-aligned**. Row A runs 31° east of north in both the drawing and the
imagery, and the east road, the north-east step and the south internal road all
land on visible walls. The Google Maps pin for South Drive
(28.3880798, 77.0364929) is the south-west entry, ~70 m from the centre, and
distances are measured from it.

## Where the rest comes from

| Layer | Source | Notes |
| --- | --- | --- |
| Roads, landuse, water, context buildings | OpenStreetMap (Overpass), checked against satellite imagery to within ~3 m | Context heights are OSM's where tagged, nominal by type otherwise, and say so in the UI |
| Society towers | OSM footprints (Tulip Violet, White, Orange, Ivory, GPL Eden Heights, Good Earth Sixty 9); traced from satellite imagery where OSM has none (Pyramid Fusion Homes, Pareena Micasa, Tulip Leaf, UDIT) | Traced footprints are flagged approximate. Heights are published floor counts × floor-to-floor |
| Facts per society | HARERA, developer and portal pages, cited per item in `tools/district/societies.json` and in the tour's readout | Conflicting figures are shown side by side |
| Ground photograph | Copernicus Sentinel-2 L2A, 5 Oct 2026 (scene `S2B_T43RFM_20261005T053448_L2A`), 10 m, via AWS Open Data | Reprojected into the frame, dehazed and graded like an aerial photo; Render and Night stand on it. Credit shown in the tour |
| Trees | The same scene's near-infrared: canopy is strongly vegetated, darker than a crop, bright in the infrared (unlike a tower's shadow); never on OSM roads, buildings, water or farmland | Where trees are, not which trees. Plus verge planting on the arterials |
| Roof colours | Read off the ground photograph at each building | Walls keep plaster tints; the satellite can't see them |
| Sky and daylight | Poly Haven `kloofendal_48d_partly_cloudy_puresky` (CC0) | Render mode's visible sky (paled and hazed toward an October NCR sky) and its image-based light, turned so its sun matches the tour's. The light map's lower half is replaced with warm ground bounce |
| Close-up surfaces | Poly Haven `clean_asphalt`, `leafy_grass`, `dirt_aerial_02`, `aerial_grass_rock` (CC0) | Asphalt and grass PBR maps on South Drive's drives and beds, tinted to the renders' tone; high-passed aerial soil and grass as grain under the satellite photograph when the camera is close. Facades stay the project's own |
| Terrain | AWS Terrain Tiles (zoom 13), smoothed, flattened under the site | True vertical scale |
| Road distances | Dijkstra over the OSM road graph, one-way streets respected | Approximate; separate from straight-line |

Findings from checking the brief's coordinates against imagery, OSM and HARERA:

- **GPL Eden Heights**: the given point is vacant land. The towers stand
  ~180 m west, inside OSM's 11.2-acre "Eden Heights" polygon, which is where the
  marker goes.
- **Tulip Yellow** is under construction (HARERA completion 31.12.2027) and at
  excavation stage in the imagery. Its 7.5-acre site is drawn; towers are not,
  because their layout is not published. The two given coordinates differ by
  ~60 m and both fall on the site.
- **Good Earth Sixty 9** is a 2-acre *commercial* colony per HARERA — a single
  retail building, not a housing society.
- **UDIT**'s pin is its gate on the main road; the campus building is ~150 m
  south-east.
- The **SPR** runs ~1.3–1.4 km north of the site (OSM leaves it unnamed; the
  label follows Google Maps). The elevated SPR and the Sector 56–Pachgaon metro
  are proposed only and are not drawn as built; no metro alignment is drawn,
  because none is published.

## Files

| File | What it does |
| --- | --- |
| `src/app/page.tsx` | The tour, at `/` |
| `src/components/tour/` | Shell and HUD, camera rig (GSAP flights), terrain with painted ground, buildings, societies, rings, trees, labels with collision culling, post-processing |
| `src/lib/district.ts` | Types, loader, terrain sampler matching the mesh triangulation |
| `public/data/district.json` | The district, 1.6 MB, fetched at runtime |
| `public/textures/` | Facade, roof, paving, asphalt, grass, hedge and sky textures |
| `tools/district/fetch.sh` | Downloads OSM (core ~3 km, arterials ~8.5 km) and elevation tiles into `tools/.cache/` (git-ignored) |
| `tools/district/societies.json` | Curated facts, sources, traced footprints, road labels, connectivity |
| `tools/build-district.py` | Projects everything into the site frame and writes `public/data/district.json` |

```bash
bash tools/district/fetch.sh
python3 tools/district/fetch-sentinel.py   # optional: ~34 MB, the satellite ground
pip install numpy shapely pillow scipy tifffile
python3 tools/build-district.py
```

The sky and surface textures are separate:

```bash
python3 tools/fetch-assets.py    # ~32 MB of CC0 files from Poly Haven into tools/.cache/assets/
python3 tools/build-assets.py    # -> public/env/ (sky.webp, sky-light.hdr) and public/textures/cc0/
```

`fetch-sentinel.py` reads only the nine 1024-px tiles of two cloud-optimised
GeoTIFFs (true colour and near-infrared) that cover the 18 km square, by HTTP
range request: no account, no key. Without it the build skips
`public/data/ground.webp` and the tree canopy, and the tour paints its ground
from OSM as before. The sun is set to the scene's own (azimuth 152°, elevation
53°), so modelled shadows fall the way the photographed ones do.

Map data © OpenStreetMap contributors (ODbL); the attribution is shown in the
tour.

## Performance

The ground is three painted canvases draped on one height grid: 18 km, 4 km and
840 m tiers that tile without overlapping. The 6,600 context buildings are four
draw calls. Shadows redraw only when what they cover moves (the orbit's target,
the shadow frustum), not when the camera merely turns. The plots skip their
lines while those are invisible and their signs and awnings beyond site scale,
and draw opaque unless a row filter is dimming them.

The canvas draws on demand: frames run while anything moves (input, a camera
flight, the orbit's damping, a change of mode) and for two seconds after, then
stop, so an idle tour costs nothing and a laptop GPU stays cool. A frame-rate
watch over back-to-back frames moves the pixel ratio between 1 and 2 and drops
ambient occlusion on weak GPUs. Bloom is mounted only at night.

Measured at the site view on an integrated Intel Iris Xe: 260 draw calls and
1.9M triangles a frame (407 and 4.5M before the levels of detail), and about
28 ms of GPU time a frame (57 ms before).

## Textures

`public/textures/` is generated from the project's TIFF renders by
`python3 tools/build-textures.py public/textures` (see `tools/README.md`):

- `facade-a/b/c.webp` — the near-frontal five-storey elevation in `road cam02`,
  split into storey bands and recomposed with a lit retail ground floor.
- `roof`, `paving`, `asphalt`, `grass` — small homogeneous patches from the
  aerial and `road cam03`, mirror-tiled and blurred until only colour is left.
- `sky.webp` — a gradient dome with the renders' cloud band laid over it soft.

Facades are UV-mapped in metres (`FACADE_TILE_M = 24`) rather than stretched per
face, so bay widths stay constant whatever the plot frontage, and `v = 0` sits at
street level so a single-storey block samples the retail ground floor.

`public/renders/aerial-day.webp` is the link-preview image.
