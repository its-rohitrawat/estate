# Aarize Group — website

A Next.js rebuild of the aarize.in route map. The landing page is built around an
interactive 3D masterplan generated from the architect's DWG site plan.

```bash
npm install
npm run dev              # http://localhost:3000
npm run build && npm start   # Node server build
npm run build:static     # static site in dist/ + aarize-web-<date>.zip
npm run preview:static   # serve dist/ locally
```

### Deploying the static build

`npm run build:static` runs types and lint, builds with `STATIC_EXPORT=1`, checks
every key route landed as a file, and zips `dist/`. Upload the **contents** of
`dist/` (or unzip the archive) to any static host — S3, Netlify, Vercel, Nginx,
cPanel. Routes use trailing slashes (`/residential/` → `residential/index.html`)
so plain file servers resolve them without rewrites.

The static build drops only Next's image optimiser, which needs a server; the
renders are already pre-sized WebP, so nothing visible changes.

## The masterplan

The hero is the real thing twice over: **41 plots, 59 road runs and 11 annotations
read out of `SITE PLAN_LAYOUT(17072023).dwg`**, extruded to the licensed
basement-plus-ground-plus-four envelope, and then **clad in facades cropped from
the project's own TIFF visualisations**. Nothing was traced by hand, so the model
cannot drift from the drawing, and every figure on the page is computed from the
polygons rather than written.

| File | What it does |
| --- | --- |
| `src/lib/site-model.json` | The extracted geometry: plots, roads, annotations. 13 KB. |
| `src/lib/siteModel.ts` | Types, derived stats (`SITE_STATS`, `BLOCKS`) and framing bounds. |
| `masterplan/Masterplan.tsx` | Client shell: mode, camera, row filter, hover and selection state. |
| `masterplan/MasterplanCanvas.tsx` | `<Canvas>`, in-view gating, cursor. |
| `masterplan/SiteScene.tsx` | Lighting, ground, measured grid, roads, camera rig. |
| `masterplan/PlotBlock.tsx` | One plot: extrusion, storey lines, window bands, hover lift. |
| `masterplan/Hud.tsx` | Controls and the plot record readout. |
| `masterplan/PlotSchedule.tsx` | The same data as a server-rendered table. |
| `masterplan/geometry.ts` | Walls, parapets, roof slabs, kerb ribbons, hulls. |
| `masterplan/textures.ts` | Loads the texture set; picks a facade variant per plot. |
| `masterplan/Planting.tsx` | ~90 palms in two instanced meshes. |

### What you can do with it

- **Render** — how it will look: facades, roofs, paving and lawn taken from the
  project's renders, with sky, kerbs and planting.
- **Massing** — the licensed envelope as a study model, 5 storeys at 3.5 m
  floor-to-floor.
- **Plan** — the blocks lie down to pads and the drawing's own annotations appear:
  road widths, entry and exit, open space, the STP and utility parcels.
- **Night** — the same facade image multiplied dark and used as its own emissive
  map, so the glazing lights up storey by storey.
- **Camera** — aerial, eye level, top down. Or drag to orbit and scroll to zoom.
- **Rows** — filter to any of A–E or the service parcels; the rest ghost back.
- **Hover or click a plot** — its code, area, storeys, envelope, height and
  frontage. Selecting also leans the camera toward it.

Camera presets are a direction plus a framing margin, not a fixed position, so the
whole 117 m extent fits whatever the canvas aspect is — a portrait phone sits much
further back than a desktop. See `CAMERAS` and `fitDistance` in `SiteScene.tsx`.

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
plots **plus** roads, since the road runs reach ~13 m further than the plots and
otherwise push the plan view off frame.

## Textures

`public/textures/` (291 KB total) is generated from the TIFFs, not hand-made:

| File | Source |
| --- | --- |
| `facade-a/b/c.webp` | The near-frontal five-storey elevation in `road cam02`, split into storey bands and recomposed with a lit retail ground floor. |
| `roof`, `paving`, `asphalt`, `grass` | Small homogeneous patches from the aerial and `road cam03`. |
| `sky.webp` | A gradient dome with the renders' cloud band laid over it soft. |

Three rules the generator follows, each learned the hard way:

- **Mirror-tile for seamlessness, then destroy the detail.** A 2×2 mirror makes
  any patch tile, but anything with a recognisable feature in it turns the whole
  surface into a kaleidoscope. Ground textures are blurred until only colour is
  left and the material carries the tone.
- **Crop away the palms.** The elevation has fronds crossing it at two heights;
  only the bands between them are usable.
- **Lift the exposure.** The renders are shot at dusk, so raw crops read blue —
  asphalt in particular looks like water under a daylight sky.

Facades are UV-mapped in metres (`FACADE_TILE_M = 24`) rather than stretched per
face, so bay widths stay constant whatever the plot frontage, and `v = 0` sits at
street level so a single-storey service block samples the retail ground floor of
the same image.

Rebuild with `python3 tools/build-textures.py public/textures`. All crop
coordinates are expressed against the 900px preview of each TIFF, so they can be
re-measured off `public/renders/*-sm.webp`. See `tools/README.md`.

## Design language

Taken from [ThreeUI](https://threeui.com) — its parametric control vocabulary
(mode / camera / filter chips over a live scene), the technical instrument panel,
and the measured-grid field. The npm package itself is not a dependency: its
components render as sandboxed iframes that pull Tailwind, GSAP and Iconify from
CDNs at runtime, so they cannot be themed to the brand palette or share this
page's WebGL context.

## Routes

Mirrors `aarize.in/sitemap.xml`. All 25 routes prerender as static HTML. Copy and
project data live in `src/lib/site.ts`.

```
/                             /media                 /people
/residential                  /advertisement         /celebration
/commercial                   /newsletter            /awards
/commercial/south-drive       /careers               /events
/retail                       /blog                  /events/channel-partner-meets
/retail/thetessoro            /contact               /disclaimer
/township                     /life-at-aarize        /project-documents
/township/karnelya            /sitemap.xml           /robots.txt
```

## Imagery

`public/renders/` holds the same ten renders as page imagery, converted to WebP at
two widths (2400px and 900px, ~5.7 MB total):

```bash
cwebp -resize 2400 0 -q 80 "source.tif" -o public/renders/name.webp
cwebp -resize  900 0 -q 76 "source.tif" -o public/renders/name-sm.webp
```

## Not mounted

`src/components/hero/` holds the earlier cursor-tracking bronze bust (procedural
head, eye and lid rig, plus a `.glb` drop-in via `NEXT_PUBLIC_HERO_MODEL`). It is
no longer on the landing page. To bring it back, render `<Hero />` from
`components/hero/Hero` in place of the masterplan section in `src/app/page.tsx`.

## Not wired up

- `EnquiryForm` and `SubscribeForm` validate and show success state but have no
  backend. Point them at your CRM and ESP endpoints.
- Project Documents lists the statutory documents per project but marks them
  "on request" — drop the PDFs in `public/` and link them.
- `PLOTS LAYOUT_17072023.dwg` (the 48,600-entity floor-plan set) is not used. It
  holds typical floor plans rather than site geometry; unit plans could be
  extracted from its `A-WALL` layer the same way.
