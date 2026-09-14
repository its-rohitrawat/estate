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
coordinates are expressed against the 900px-wide preview of each TIFF, via the
`rel()` helper, so they can be re-measured off `public/renders/*-sm.webp`.

`SRC` at the top of the file points at the folder holding the TIFFs.
