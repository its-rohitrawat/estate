"""Turn the DWG site plan into a compact JSON massing model for the web app.

libredwg gives us model-space entities in millimetres. We keep the PLOTS layer
(closed polygons), the A_ROAD layer (centre lines and kerbs) and the A_TEXT
labels, drop the duplicated northern copy of the same drawing, rotate the site
so its long axis runs east-west, and re-centre it on the origin in metres.
"""
import json, math, collections, sys

BASE = "/private/tmp/claude-501/-Users-vandu-rohit-Downloads-estate/4730bcc1-7ffe-4322-af46-dee7ff9b3fe0/scratchpad/dwg/"
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/site-model.json"

BAND = (600_000, 900_000)      # the southern copy of the layout
MM = 1000.0

def habs(h):
    return h[-1] if isinstance(h, list) and len(h) >= 3 else None

d = json.load(open(BASE + "site.json"))
obs = d["OBJECTS"]
lname = {habs(o["handle"]): o.get("name") for o in obs if o.get("object") == "LAYER"}
def layer(o): return lname.get(habs(o.get("layer")), "?")
def ms(o):    return o.get("entmode") == 2

def in_band(y): return BAND[0] <= y <= BAND[1]

def shoelace(p):
    a = 0.0
    for i in range(len(p)):
        x1, y1 = p[i]; x2, y2 = p[(i + 1) % len(p)]
        a += x1 * y2 - x2 * y1
    return a / 2

def inside(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[(i - 1) % len(poly)]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c

# ---------- plots ----------
raw_plots = []
for o in obs:
    if o.get("entity") != "LWPOLYLINE" or not ms(o) or layer(o) != "PLOTS":
        continue
    pts = [(p[0], p[1]) for p in (o.get("points") or [])]
    if len(pts) < 3:
        continue
    cy = sum(p[1] for p in pts) / len(pts)
    if not in_band(cy):
        continue
    raw_plots.append(pts)

# ---------- labels ----------
labels = []
for o in obs:
    if o.get("entity") not in ("TEXT", "MTEXT") or not ms(o):
        continue
    ip = o.get("ins_pt") or o.get("insertion_pt")
    if not isinstance(ip, list) or not in_band(ip[1]):
        continue
    t = (o.get("text_value") or o.get("text") or "").strip()
    if t:
        labels.append({"t": t, "x": ip[0], "y": ip[1], "layer": layer(o)})

# ---------- roads ----------
def arc_pts(o):
    c, r = o.get("center"), o.get("radius")
    a0, a1 = o.get("start_angle"), o.get("end_angle")
    if not (isinstance(c, list) and r and a0 is not None and a1 is not None):
        return []
    if a1 < a0: a1 += 2 * math.pi
    n = max(6, int((a1 - a0) / 0.15))
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * i / n),
             c[1] + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

roads = []
for o in obs:
    e = o.get("entity")
    if not ms(o) or layer(o) != "A_ROAD":
        continue
    if e == "LWPOLYLINE":
        pts = [(p[0], p[1]) for p in (o.get("points") or [])]
    elif e == "LINE":
        s, t = o.get("start"), o.get("end")
        pts = [(s[0], s[1]), (t[0], t[1])] if isinstance(s, list) and isinstance(t, list) else []
    elif e == "ARC":
        pts = arc_pts(o)
    else:
        continue
    if len(pts) < 2:
        continue
    if not in_band(sum(p[1] for p in pts) / len(pts)):
        continue
    roads.append({"pts": pts, "closed": bool((o.get("flag") or 0) & 512) if e == "LWPOLYLINE" else False})

# ---------- orientation: rotate the long axis onto X ----------
# Use the longest plot edge as the grain of the layout.
best = (0, 0.0)
for pts in raw_plots:
    for i in range(len(pts)):
        x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % len(pts)]
        L = math.hypot(x2 - x1, y2 - y1)
        if L > best[1]:
            best = (math.atan2(y2 - y1, x2 - x1), L)
theta = -best[0]
ct, st = math.cos(theta), math.sin(theta)
def rot(x, y): return (x * ct - y * st, x * st + y * ct)

allpts = [p for pts in raw_plots for p in pts]
rp = [rot(*p) for p in allpts]
cx = (min(p[0] for p in rp) + max(p[0] for p in rp)) / 2
cy = (min(p[1] for p in rp) + max(p[1] for p in rp)) / 2

def tx(x, y):
    rx, ry = rot(x, y)
    # DWG +y is north; three.js wants north at -z
    return (round((rx - cx) / MM, 3), round(-(ry - cy) / MM, 3))

# ---------- assemble ----------
plots = []
used = set()
for pts in raw_plots:
    area = abs(shoelace(pts)) / (MM * MM)
    name = None
    for i, l in enumerate(labels):
        if i in used or l["layer"] != "A_TEXT":
            continue
        if inside((l["x"], l["y"]), pts) and len(l["t"]) <= 6:
            name = l["t"]; used.add(i); break
    poly = [tx(*p) for p in pts]
    if abs(shoelace(poly)) < 1e-9:
        continue
    if shoelace(poly) < 0:            # keep every ring counter-clockwise
        poly.reverse()
    c0 = (sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly))
    plots.append({"id": name, "poly": poly, "area": round(area, 1),
                  "c": [round(c0[0], 2), round(c0[1], 2)]})

# The drawing also carries a detached strip of detail rectangles off to one
# side. Anything outside the footprint of the labelled plots is not the site.
named = [p for p in plots if p["id"]]
nx = [q[0] for p in named for q in p["poly"]]
nz = [q[1] for p in named for q in p["poly"]]
PADM = 14.0
keep = (min(nx) - PADM, max(nx) + PADM, min(nz) - PADM, max(nz) + PADM)

def on_site(x, z):
    return keep[0] <= x <= keep[1] and keep[2] <= z <= keep[3]

plots = [p for p in plots if on_site(*p["c"])]

# the unlabelled survivors are the service parcels the notes name
for i, p in enumerate(sorted((p for p in plots if not p["id"]),
                             key=lambda q: (q["c"][1], q["c"][0])), 1):
    p["id"] = f"S{i:02d}"

# block letter, use and storeys — South Drive is licensed for basement + ground
# + four, and the service parcels are single storey
for p in plots:
    blk = p["id"][0]
    p["block"] = blk
    service = blk == "S" or p["area"] < 45
    p["use"] = "Service" if service else "SCO"
    p["floors"] = 1 if service else 5

notes = []
for i, l in enumerate(labels):
    if i in used or not (3 < len(l["t"]) <= 40) or l["t"].upper() != l["t"]:
        continue
    px, pz = tx(l["x"], l["y"])
    if on_site(px, pz):
        notes.append({"t": l["t"], "p": [px, pz]})

roads_out = []
for r in roads:
    pts = [tx(*p) for p in r["pts"]]
    cx0 = sum(p[0] for p in pts) / len(pts)
    cz0 = sum(p[1] for p in pts) / len(pts)
    if not on_site(cx0, cz0):
        continue
    if len(pts) >= 2:
        roads_out.append({"pts": pts, "closed": r["closed"]})

xs = [p[0] for pl in plots for p in pl["poly"]]
zs = [p[1] for pl in plots for p in pl["poly"]]
model = {
    "meta": {
        "source": "SITE PLAN_LAYOUT(17072023).dwg",
        "extractedBy": "libredwg dwgread -O JSON",
        "units": "metres",
        "rotationDeg": round(math.degrees(theta), 2),
        "bounds": {"minX": round(min(xs), 2), "maxX": round(max(xs), 2),
                   "minZ": round(min(zs), 2), "maxZ": round(max(zs), 2)},
        "plotCount": len(plots),
        "totalPlotAreaM2": round(sum(p["area"] for p in plots), 1),
        "blocks": sorted({p["block"] for p in plots}),
    },
    "plots": sorted(plots, key=lambda p: p["id"]),
    "roads": roads_out,
    "notes": notes,
}
json.dump(model, open(OUT, "w"), separators=(",", ":"))
m = model["meta"]
print(f"plots {m['plotCount']}  roads {len(roads_out)}  notes {len(notes)}")
print(f"site {m['bounds']['maxX']-m['bounds']['minX']:.1f} x {m['bounds']['maxZ']-m['bounds']['minZ']:.1f} m")
print(f"rotation {m['rotationDeg']}deg   total plot area {m['totalPlotAreaM2']} m2")
print("ids:", ", ".join(p["id"] for p in model["plots"]))
print("areas:", sorted(p["area"] for p in model["plots"])[:5], "...", sorted(p["area"] for p in model["plots"])[-3:])
import collections as _c
print("blocks:", dict(_c.Counter(p["block"] for p in model["plots"])))
print("uses:", dict(_c.Counter(p["use"] for p in model["plots"])))
print("notes:", [n["t"] for n in notes][:14])
