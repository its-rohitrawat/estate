#!/usr/bin/env python3
"""
Build public/data/district.json: the geography around South Drive for the
virtual tour, in the same metric frame as the DWG site model.

    bash tools/district/fetch.sh            # once: OSM + elevation into tools/.cache
    python3 tools/build-district.py         # writes public/data/district.json

Frame: metres, x east, z south (north is -z, as in three.js), origin at the DWG
site model's centre. That origin was fixed by overlaying the DWG plots and road
runs on satellite imagery of the walled compound: 28.388655 N, 77.036867 E,
north-aligned (Row A runs 31 degrees east of north in both). y is height relative
to the ground at the origin.

Inputs
  tools/.cache/district/core.json   OSM within ~3 km (roads, buildings, landuse)
  tools/.cache/district/far.json    OSM arterials, rail, places within ~8.5 km
  tools/.cache/district/dem/*.png   Terrarium elevation tiles, zoom 13
  tools/district/societies.json     curated facts, sources, traced footprints

Requires numpy, shapely, pillow.
"""

import base64
import heapq
import json
import math
import os
import re
import sys
from collections import defaultdict

import numpy as np
from PIL import Image
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, ".cache", "district")
OUT = os.path.join(ROOT, "public", "data", "district.json")
CURATED = os.path.join(HERE, "district", "societies.json")
SITE_MODEL = os.path.join(ROOT, "src", "lib", "site-model.json")

# ---------- frame ----------
ORIGIN_LAT, ORIGIN_LON = 28.388655, 77.036867
_phi = math.radians(ORIGIN_LAT)
M_LAT = 111132.92 - 559.82 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_LON = (111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi)
         + 0.118 * math.cos(5 * _phi))

EXTENT = 9000.0          # half-width of the modelled square, metres
CORE = 3100.0            # half-width of the detailed core (buildings, all roads)
RINGS = [3000, 5000, 8000]


def proj(lat, lon):
    return ((lon - ORIGIN_LON) * M_LON, -(lat - ORIGIN_LAT) * M_LAT)


def unproj(x, z):
    return (ORIGIN_LAT - z / M_LAT, ORIGIN_LON + x / M_LON)


def r1(v):
    return round(v, 1)


def flat(coords, nd=1):
    out = []
    for x, z in coords:
        out.append(round(x, nd))
        out.append(round(z, nd))
    return out


def eng_name(t):
    n = t.get("name:en") or t.get("name")
    if not n:
        return None
    return n.strip()


# ---------- load ----------
def load(name):
    with open(os.path.join(CACHE, name), encoding="utf-8") as f:
        return json.load(f)["elements"]


core_els = load("core.json")
far_els = load("far.json")
with open(CURATED, encoding="utf-8") as f:
    CUR = json.load(f)
with open(SITE_MODEL, encoding="utf-8") as f:
    SITE = json.load(f)

BOX = box(-EXTENT, -EXTENT, EXTENT, EXTENT)
CORE_BOX = box(-CORE, -CORE, CORE, CORE)

# index by (type, id); core wins on overlap since it carries every tag
ELS = {}
for e in far_els + core_els:
    ELS[(e["type"], e["id"])] = e
IN_CORE = {(e["type"], e["id"]) for e in core_els}


def way_pts(geom):
    return [proj(p["lat"], p["lon"]) for p in geom if p]


def stitch(segs):
    """Join a relation's member ways into closed rings."""
    segs = [list(s) for s in segs if len(s) >= 2]
    rings = []
    while segs:
        cur = segs.pop(0)
        grown = True
        while cur[0] != cur[-1] and grown:
            grown = False
            for i, s in enumerate(segs):
                if s[0] == cur[-1]:
                    cur += s[1:]
                elif s[-1] == cur[-1]:
                    cur += s[::-1][1:]
                elif s[-1] == cur[0]:
                    cur = s[:-1] + cur
                elif s[0] == cur[0]:
                    cur = s[::-1][:-1] + cur
                else:
                    continue
                segs.pop(i)
                grown = True
                break
        if len(cur) >= 4 and cur[0] == cur[-1]:
            rings.append(cur)
    return rings


def outer_rings(e):
    if e["type"] == "way":
        g = e.get("geometry") or []
        if len(g) >= 4 and g[0] == g[-1]:
            return [way_pts(g)]
        return []
    if e["type"] == "relation":
        segs = []
        for m in e.get("members", []):
            if m.get("role") == "outer" and m.get("geometry"):
                segs.append([(p["lat"], p["lon"]) for p in m["geometry"] if p])
        return [[proj(a, b) for a, b in r] for r in stitch(segs)]
    return []


def polygon(ring):
    try:
        p = Polygon(ring)
    except Exception:
        return None
    if not p.is_valid:
        p = p.buffer(0)
    if p.is_empty:
        return None
    if p.geom_type == "MultiPolygon":
        p = max(p.geoms, key=lambda g: g.area)
    return p


def ring_of(p, tol):
    q = p.simplify(tol, preserve_topology=True)
    if q.is_empty or q.geom_type != "Polygon":
        q = p
    return list(q.exterior.coords)[:-1]


def osm_polygon(ref):
    t = {"w": "way", "r": "relation"}[ref[0]]
    e = ELS.get((t, int(ref[1:])))
    if not e:
        raise SystemExit(f"curated OSM id {ref} not found in the cache")
    polys = [polygon(r) for r in outer_rings(e)]
    polys = [p for p in polys if p is not None]
    if not polys:
        raise SystemExit(f"curated OSM id {ref} has no closed outer ring")
    return unary_union(polys) if len(polys) > 1 else polys[0]


# ---------- South Drive ----------
db = SITE["meta"]["drawnBounds"]
SITE_RECT = box(db["minX"] - 4, db["minZ"] - 4, db["maxX"] + 4, db["maxZ"] + 4)
SD = CUR["southDrive"]
SD_PIN = proj(*SD["pin"])
entry = next(n["p"] for n in SITE["notes"] if n["t"].startswith("ENTRY"))
SD_ENTRY = (entry[0], entry[1] + 4.0)

# ---------- societies ----------
FLOOR_DEFAULT = 3.15


def rect_ring(r, ref):
    ox, oz = proj(*ref)
    x0, x1, z0, z1 = r
    return [(ox + x0, oz + z0), (ox + x1, oz + z0), (ox + x1, oz + z1), (ox + x0, oz + z1)]


def poly_ring(pts, ref):
    ox, oz = proj(*ref)
    return [(ox + x, oz + z) for x, z in pts]


all_buildings = []  # (key, tags, Polygon)
for (t, i), e in ELS.items():
    if (t, i) not in IN_CORE:
        continue
    tags = e.get("tags", {})
    if "building" not in tags or tags.get("building") == "no":
        continue
    for ring in outer_rings(e):
        p = polygon(ring)
        if p is not None and p.area >= 12:
            all_buildings.append(((t, i), tags, p))

claimed = set()          # building keys used as society towers
compounds_used = []      # polygons whose small buildings stay as context
societies = []

for s in CUR["societies"]:
    pin = proj(*s["pin"])
    comp = None
    c = s.get("compound")
    if c and "osm" in c:
        comp = osm_polygon(c["osm"])
    elif c and "rect" in c:
        comp = Polygon(rect_ring(c["rect"], c["ref"]))

    towers = []
    tw = s["towers"]
    ftf = s.get("ftf", FLOOR_DEFAULT)
    if tw.get("osm") == "inside":
        if comp is None:
            raise SystemExit(f"{s['id']}: towers from OSM need a compound")
        for key, tags, p in all_buildings:
            if p.area >= tw.get("minArea", 300) and comp.contains(p.centroid):
                towers.append({"ring": ring_of(p, 0.25), "floors": s["floors"],
                               "approx": False, "src": "osm"})
                claimed.add(key)
    elif "osmPolygonAsBuilding" in tw:
        p = osm_polygon(tw["osmPolygonAsBuilding"])
        towers.append({"ring": ring_of(p, 0.25), "floors": tw["floors"],
                       "approx": bool(tw.get("approx")), "src": "osm",
                       "label": tw.get("label")})
        comp = comp or p
    elif "traced" in tw:
        for tr in tw["traced"]:
            ring = (rect_ring(tr["rect"], tw["ref"]) if "rect" in tr
                    else poly_ring(tr["poly"], tw["ref"]))
            towers.append({"ring": ring, "floors": tr.get("floors", s["floors"]),
                           "approx": True, "src": "traced",
                           "use": tr.get("use", "tower"), "label": tr.get("label"),
                           "approxFloors": bool(tr.get("approxFloors"))})
    if not towers and not s.get("underConstruction"):
        raise SystemExit(f"{s['id']}: no towers resolved")
    # anything else OSM puts on a traced tower is the same building: drop it
    for t_ in towers:
        if t_["src"] == "traced":
            tp = Polygon(t_["ring"])
            for key, tags, p in all_buildings:
                if tp.intersects(p) and tp.intersection(p).area > 0.3 * p.area:
                    claimed.add(key)

    if comp is not None:
        compounds_used.append(comp)

    if s.get("marker") == "compound" and comp is not None:
        mk = (comp.centroid.x, comp.centroid.y)
    else:
        mk = pin
    if comp is None:
        hull = unary_union([Polygon(t_["ring"]) for t_ in towers]).convex_hull
        comp_ring = ring_of(hull.buffer(14, join_style=2), 0.5)
    else:
        comp_ring = ring_of(comp, 0.4)

    top = max((t_["floors"] * ftf for t_ in towers), default=0)
    societies.append({
        "id": s["id"], "name": s["name"], "fullName": s.get("fullName"),
        "developer": s["developer"], "sector": s["sector"], "kind": s["kind"],
        "pin": [r1(pin[0]), r1(pin[1])], "lat": s["pin"][0], "lon": s["pin"][1],
        "marker": [r1(mk[0]), r1(mk[1])],
        "compound": flat(comp_ring),
        "towers": [{
            "p": flat(t_["ring"]), "f": t_["floors"], "a": t_["approx"],
            **({"af": True} if t_.get("approxFloors") else {}),
            **({"u": t_["use"]} if t_.get("use") and t_["use"] != "tower" else {}),
            **({"l": t_["label"]} if t_.get("label") else {}),
        } for t_ in towers],
        "ftf": ftf, "top": round(top, 1),
        "underConstruction": bool(s.get("underConstruction")),
        "footprints": ("traced" if any(t_["src"] == "traced" for t_ in towers)
                       else "osm" if towers else "none"),
        "floorsLabel": s.get("floorsLabel"),
        "facts": s["facts"], "notes": s.get("notes", []),
        "coordNote": s.get("coordNote"), "sources": s["sources"],
    })

# ---------- context buildings ----------
COMMERCIAL = {"commercial", "retail", "office", "supermarket", "industrial",
              "warehouse", "hotel", "hospital", "school", "university", "college",
              "public", "civic", "government", "train_station", "mall"}


def nominal_height(tags, area):
    lv = tags.get("building:levels")
    h = tags.get("height")
    try:
        if h:
            return float(re.sub(r"[^0-9.]", "", h)), False
    except ValueError:
        pass
    try:
        if lv:
            return float(re.sub(r"[^0-9.]", "", lv)) * 3.2, False
    except ValueError:
        pass
    b = tags.get("building", "yes")
    if b == "apartments":
        return 12 * 3.15, True
    if b in COMMERCIAL:
        return 4 * 4.0, True
    if area < 40:
        return 3.5, True
    return 2 * 3.2, True


buildings = []
for key, tags, p in all_buildings:
    if key in claimed:
        continue
    c = p.centroid
    if SITE_RECT.contains(c) or not CORE_BOX.contains(c):
        continue
    h, nominal = nominal_height(tags, p.area)
    kind = ("a" if tags.get("building") == "apartments"
            else "c" if tags.get("building") in COMMERCIAL else "g")
    rec = {"p": flat(ring_of(p, 0.35)), "h": round(h, 1), "k": kind}
    if not nominal:
        rec["m"] = 1  # measured: height or levels tagged in OSM
    buildings.append(rec)

# ---------- roads ----------
CLS = {
    "motorway": "m", "motorway_link": "ml", "trunk": "t", "trunk_link": "tl",
    "primary": "p", "primary_link": "pl", "secondary": "s", "secondary_link": "sl",
    "tertiary": "r", "tertiary_link": "rl", "unclassified": "u", "residential": "u",
    "living_street": "u", "service": "v", "track": "k", "pedestrian": "f",
    "footway": "f", "path": "f", "cycleway": "f", "construction": "c",
    "proposed": "x",
}
WIDTH = {  # carriageway of one OSM way, metres: (two-way, one-way)
    "m": (28, 14), "ml": (7, 7), "t": (18, 11), "tl": (7, 7), "p": (15, 10),
    "pl": (6.5, 6.5), "s": (14, 9.5), "sl": (6, 6), "r": (9, 7), "rl": (5.5, 5.5),
    "u": (6, 4.5), "v": (4, 4), "k": (3, 3), "f": (1.8, 1.8),
}
DRIVABLE = {"m", "ml", "t", "tl", "p", "pl", "s", "sl", "r", "rl", "u", "v"}


def road_width(cls, tags, oneway):
    w = tags.get("width")
    if w:
        try:
            v = float(re.sub(r"[^0-9.]", "", w))
            if 1 < v < 45:
                return v
        except ValueError:
            pass
    lanes = tags.get("lanes")
    if lanes and cls not in ("f", "k"):
        try:
            return max(3.5, min(40.0, float(lanes) * 3.4))
        except ValueError:
            pass
    return WIDTH[cls][1 if oneway else 0]


def oneway_of(tags, hw):
    o = tags.get("oneway")
    if o in ("yes", "true", "1"):
        return 1
    if o == "-1":
        return -1
    if hw in ("motorway", "motorway_link") or tags.get("junction") == "roundabout":
        return 1
    return 0


def clip_lines(pts, region):
    ls = LineString(pts)
    if not ls.intersects(region):
        return []
    g = ls.intersection(region) if not region.contains(ls) else ls
    if g.is_empty:
        return []
    if g.geom_type == "LineString":
        return [list(g.coords)]
    if g.geom_type == "MultiLineString":
        return [list(x.coords) for x in g.geoms]
    return [list(x.coords) for x in getattr(g, "geoms", []) if x.geom_type == "LineString"]


roads = []
graph = defaultdict(list)  # node -> [(node, length)]
node_pos = {}


def key_of(pt):
    return (round(pt[0] * 20), round(pt[1] * 20))


for (t, i), e in ELS.items():
    if t != "way":
        continue
    tags = e.get("tags", {})
    hw = tags.get("highway")
    if hw not in CLS:
        continue
    cls = CLS[hw]
    status = None
    if cls in ("c", "x"):
        sub = tags.get("construction") or tags.get("proposed")
        cls = CLS.get(sub, "r") if sub in CLS and CLS[sub] not in ("c", "x") else "r"
        status = "c" if hw == "construction" else "x"
    pts = way_pts(e.get("geometry") or [])
    if len(pts) < 2:
        continue
    ow = oneway_of(tags, hw)

    # routing graph from the raw geometry, so junction vertices stay shared
    if status is None and cls in DRIVABLE:
        ks = [key_of(p) for p in pts]
        for a, b, pa, pb in zip(ks, ks[1:], pts, pts[1:]):
            d = math.dist(pa, pb)
            if d <= 0:
                continue
            node_pos[a], node_pos[b] = pa, pb
            if ow >= 0:
                graph[a].append((b, d))
            if ow <= 0:
                graph[b].append((a, d))

    in_core_way = (t, i) in IN_CORE
    if not in_core_way and cls in ("u", "v", "k", "f"):
        continue
    tol = 0.4 if in_core_way else 2.5
    for part in clip_lines(pts, BOX):
        if len(part) < 2:
            continue
        ls = LineString(part).simplify(tol)
        rec = {"c": cls, "w": road_width(cls, tags, ow != 0), "p": flat(ls.coords)}
        n = eng_name(tags)
        if n:
            rec["n"] = n
        if ow:
            rec["o"] = 1
        if status:
            rec["s"] = status
        if tags.get("bridge") in ("yes", "viaduct") or (tags.get("layer") or "0").lstrip("-").isdigit() and int(tags.get("layer", "0")) > 0:
            rec["b"] = 1
        if tags.get("tunnel") in ("yes", "building_passage"):
            rec["u"] = 1
        roads.append(rec)

# ---------- landuse ----------
LANDUSE = {
    "residential": "res", "commercial": "com", "retail": "com", "industrial": "ind",
    "military": "ind", "landfill": "ind", "quarry": "ind", "construction": "build",
    "brownfield": "build", "greenfield": "build", "farmland": "farm",
    "farmyard": "farm", "plant_nursery": "farm", "orchard": "wood",
    "allotments": "farm", "meadow": "green", "grass": "green",
    "recreation_ground": "green", "village_green": "green", "forest": "wood",
    "cemetery": "green", "religious": "com", "reservoir": "water", "basin": "water",
}
LEISURE = {"park": "park", "garden": "park", "pitch": "green", "playground": "green",
           "golf_course": "park", "nature_reserve": "wood", "stadium": "green",
           "sports_centre": "green", "track": "green", "swimming_pool": "water"}
NATURAL = {"water": "water", "wood": "wood", "scrub": "wood", "heath": "green",
           "grassland": "green", "bare_rock": "build", "sand": "build",
           "wetland": "green"}
AMENITY = {"school": "edu", "university": "edu", "college": "edu",
           "hospital": "edu", "kindergarten": "edu", "parking": "pave",
           "fuel": "pave"}
ORDER = ["farm", "wood", "res", "com", "ind", "build", "edu", "green", "park",
         "pave", "water"]


def landuse_kind(tags):
    if "building" in tags:
        return None
    for key, table in (("natural", NATURAL), ("leisure", LEISURE),
                       ("landuse", LANDUSE), ("amenity", AMENITY)):
        v = tags.get(key)
        if v in table:
            return table[v]
    if "water" in tags or tags.get("waterway") == "riverbank":
        return "water"
    return None


landuse = []
for (t, i), e in ELS.items():
    k = landuse_kind(e.get("tags", {}))
    if not k:
        continue
    core_feature = (t, i) in IN_CORE
    for ring in outer_rings(e):
        p = polygon(ring)
        if p is None:
            continue
        if not p.intersects(BOX):
            continue
        if not BOX.contains(p):
            p = p.intersection(BOX)
            if p.is_empty or p.geom_type not in ("Polygon",):
                if p.geom_type == "MultiPolygon":
                    p = max(p.geoms, key=lambda g: g.area)
                else:
                    continue
        if p.area < (150 if core_feature else 2500):
            continue
        landuse.append((ORDER.index(k), -p.area, {
            "k": k, "p": flat(ring_of(p, 0.6 if core_feature else 3.0))}))
landuse.sort(key=lambda a: (a[0], a[1]))
landuse = [x[2] for x in landuse]

# ---------- rail, stations, places ----------
rail = []
stations = []
for (t, i), e in ELS.items():
    tags = e.get("tags", {})
    rw = tags.get("railway")
    if t == "way" and rw in ("rail", "subway", "light_rail", "monorail", "construction", "proposed"):
        kind = tags.get("construction") if rw == "construction" else rw
        status = "c" if rw == "construction" else "x" if rw == "proposed" else "e"
        pts = way_pts(e.get("geometry") or [])
        for part in clip_lines(pts, BOX) if len(pts) >= 2 else []:
            ls = LineString(part).simplify(3)
            rec = {"k": "metro" if kind in ("subway", "light_rail", "monorail") else "rail",
                   "s": status, "p": flat(ls.coords)}
            n = eng_name(tags)
            if n:
                rec["n"] = n
            rail.append(rec)
    if rw == "station":
        if t == "node":
            x, z = proj(e["lat"], e["lon"])
        else:
            b = e.get("bounds")
            if not b:
                continue
            x, z = proj((b["minlat"] + b["maxlat"]) / 2, (b["minlon"] + b["maxlon"]) / 2)
        if abs(x) < EXTENT and abs(z) < EXTENT:
            stations.append({"n": eng_name(tags) or "Station", "x": r1(x), "z": r1(z)})

places = {}
for (t, i), e in ELS.items():
    tags = e.get("tags", {})
    pl = tags.get("place")
    if pl not in ("suburb", "village", "town", "neighbourhood", "quarter", "hamlet"):
        continue
    n = tags.get("name:en") or tags.get("name")
    if not n or not re.search(r"[A-Za-z]", n):
        continue
    if t == "node":
        x, z = proj(e["lat"], e["lon"])
    else:
        b = e.get("bounds")
        if not b:
            continue
        x, z = proj((b["minlat"] + b["maxlat"]) / 2, (b["minlon"] + b["maxlon"]) / 2)
    if abs(x) > EXTENT or abs(z) > EXTENT or n in places:
        continue
    places[n] = {"n": n, "k": pl, "x": r1(x), "z": r1(z),
                 "d": round(math.dist((x, z), SD_PIN))}
places = sorted(places.values(), key=lambda p: p["d"])

# ---------- terrain ----------
Z = 13
tiles = {}
for f in os.listdir(os.path.join(CACHE, "dem")):
    m = re.match(r"t_13_(\d+)_(\d+)\.png$", f)
    if m:
        a = np.asarray(Image.open(os.path.join(CACHE, "dem", f)).convert("RGB")).astype(np.float64)
        tiles[(int(m.group(1)), int(m.group(2)))] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
tx0 = min(k[0] for k in tiles); tx1 = max(k[0] for k in tiles)
ty0 = min(k[1] for k in tiles); ty1 = max(k[1] for k in tiles)
mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256))
for (x, y), a in tiles.items():
    mosaic[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = a


def dem_at(lat, lon):
    n = 2 ** Z * 256
    gx = (lon + 180) / 360 * n - tx0 * 256
    lr = math.radians(lat)
    gy = (1 - math.log(math.tan(lr) + 1 / math.cos(lr)) / math.pi) / 2 * n - ty0 * 256
    gx = min(max(gx - 0.5, 0), mosaic.shape[1] - 1.001)
    gy = min(max(gy - 0.5, 0), mosaic.shape[0] - 1.001)
    x0, y0 = int(gx), int(gy)
    fx, fy = gx - x0, gy - y0
    q = mosaic[y0:y0 + 2, x0:x0 + 2]
    return (q[0, 0] * (1 - fx) * (1 - fy) + q[0, 1] * fx * (1 - fy)
            + q[1, 0] * (1 - fx) * fy + q[1, 1] * fx * fy)


TN = 301
step = 2 * EXTENT / (TN - 1)
H = np.zeros((TN, TN))
for j in range(TN):
    zz = -EXTENT + j * step
    for i in range(TN):
        xx = -EXTENT + i * step
        H[j, i] = dem_at(*unproj(xx, zz))

# Smooth: the source is ~17 m/px and noisy in flat country, and roads drape on it.
sig = 1.7
rad = int(3 * sig)
kern = np.exp(-0.5 * (np.arange(-rad, rad + 1) / sig) ** 2)
kern /= kern.sum()
Hp = np.pad(H, rad, mode="edge")
Hs = np.apply_along_axis(lambda r: np.convolve(r, kern, mode="valid"), 1, Hp)
Hs = np.apply_along_axis(lambda c: np.convolve(c, kern, mode="valid"), 0, Hs)
i0 = (TN - 1) // 2
H_REF = float(Hs[i0, i0])
Hs -= H_REF
# keep the site pad flat: blend to zero within ~650 m of the origin
gz, gx = np.meshgrid(np.linspace(-EXTENT, EXTENT, TN), np.linspace(-EXTENT, EXTENT, TN), indexing="ij")
r = np.hypot(gx, gz)
t_ = np.clip((r - 260) / (700 - 260), 0, 1)
Hs *= t_ * t_ * (3 - 2 * t_)
# ...and ease to zero over the outer 1.2 km, so the model's edge meets the
# horizon plane instead of ending in a cliff where the Aravalli foothills start
edge = np.clip((EXTENT - np.maximum(np.abs(gx), np.abs(gz))) / 1200, 0, 1)
Hs *= edge * edge * (3 - 2 * edge)
dm = np.round(Hs * 10).astype("<i2")
terrain = {"extent": EXTENT, "n": TN, "ref": round(H_REF, 1),
           "min": round(float(Hs.min()), 1), "max": round(float(Hs.max()), 1),
           "h": base64.b64encode(dm.tobytes()).decode("ascii")}

# ---------- routing ----------
nodes = list(node_pos.items())
npos = np.array([p for _, p in nodes])


def nearest_node(pt, maxd=300, prefer=None):
    d = np.hypot(npos[:, 0] - pt[0], npos[:, 1] - pt[1])
    order = np.argsort(d)[:40]
    for idx in order:
        if d[idx] > maxd:
            break
        k = nodes[idx][0]
        if graph.get(k):  # has outgoing edges
            return k, float(d[idx])
    return None, None


def dijkstra(src, dst, g):
    dist = {src: 0.0}
    prev = {}
    pq = [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == dst:
            break
        if d > dist.get(u, 1e18):
            continue
        for v, w in g.get(u, ()):
            nd = d + w
            if nd < dist.get(v, 1e18):
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    if dst not in dist:
        return None, None
    path = [dst]
    while path[-1] != src:
        path.append(prev[path[-1]])
    return dist[dst], path[::-1]


# reverse graph to find a node the destination can be reached *at*
src_node, src_off = nearest_node(SD_ENTRY, 120)
for s in societies:
    target = tuple(s["marker"]) if s["id"] == "gpl-eden-heights" else tuple(s["pin"])
    dst, dst_off = nearest_node(target, 260)
    straight = math.dist(SD_PIN, tuple(s["marker"]))
    rec = {"straight": round(straight)}
    if src_node and dst:
        d, path = dijkstra(src_node, dst, graph)
        if d is not None:
            pts = [SD_ENTRY] + [node_pos[k] for k in path] + [target]
            ls = LineString(pts).simplify(1.0)
            rec["road"] = round(d + src_off + dst_off)
            rec["route"] = flat(ls.coords)
    s["dist"] = rec

# ---------- road labels ----------
road_labels = []
named = [r for r in roads if not r.get("s")]
for lab in CUR.get("roadLabels", []):
    best = None
    if "osmName" in lab:
        target = SD_PIN
        cands = [r for r in named if r.get("n") == lab["osmName"]]
    else:
        target = proj(*lab["near"])
        cands = [r for r in named if r["c"] in lab["classes"]]
    for r in cands:
        pts = list(zip(r["p"][0::2], r["p"][1::2]))
        for a, b in zip(pts, pts[1:]):
            mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            dd = math.dist((mx, mz), target)
            if best is None or dd < best[0]:
                ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
                best = (dd, mx, mz, ang)
    if best is None or best[0] > 400 and "osmName" not in lab:
        print(f"  road label not placed: {lab['name']}")
        continue
    road_labels.append({"n": lab["name"], "x": r1(best[1]), "z": r1(best[2]),
                        "d": round(math.dist((best[1], best[2]), SD_PIN))})

# ---------- satellite: Sentinel-2 ground and vegetation ----------
# Optional: present when tools/district/fetch-sentinel.py has been run.
S2_DIR = os.path.join(CACHE, "s2")
GROUND_OUT = os.path.join(ROOT, "public", "data", "ground.webp")
GROUND_PX = 2048          # the 18 km square at ~8.8 m a pixel: the source's own 10 m
TREE_EXTENT = 2600.0      # 3D trees only where the camera gets close
TREE_STEP = 4.0           # candidate grid, metres
TREE_MAX = 12000          # nearest first; the client takes what its budget allows
ground_info = None
trees_info = None
if os.path.exists(os.path.join(S2_DIR, "meta.json")):
    from PIL import ImageDraw, ImageFilter
    from scipy import ndimage

    sys.path.insert(0, os.path.join(HERE, "district"))
    from utm import utm_forward

    with open(os.path.join(S2_DIR, "meta.json"), encoding="utf-8") as f:
        s2 = json.load(f)
    tci = np.load(os.path.join(S2_DIR, "tci.npy")).astype(np.float32) / 255
    nir = np.load(os.path.join(S2_DIR, "b08.npy")).astype(np.float32) * 1e-4 - 0.1
    LUM = np.array([0.2126, 0.7152, 0.0722], np.float32)

    def s2_index(xs, zs):
        """Frame metres -> fractional (row, col) in the window; integers are pixel centres."""
        e, n = utm_forward(ORIGIN_LAT - zs / M_LAT, ORIGIN_LON + xs / M_LON, s2["zone"])
        return (s2["north0"] - n) / s2["pixel"] - 0.5, (e - s2["east0"]) / s2["pixel"] - 0.5

    # -- the ground image: reprojected, dehazed, graded like an aerial photo --
    c = (np.arange(GROUND_PX) + 0.5) / GROUND_PX * 2 * EXTENT - EXTENT
    gx, gz = np.meshgrid(c, c)  # row 0 = north edge, as the ground canvases draw
    rr, cc = s2_index(gx, gz)
    rgb = np.stack([ndimage.map_coordinates(tci[..., i], [rr, cc], order=3, mode="nearest")
                    for i in range(3)], -1).clip(0, 1)
    # haze lifts the darkest values; take most of it back off per channel
    dark = np.percentile(rgb.reshape(-1, 3), 0.3, axis=0) * 0.8
    rgb = (rgb - dark) / (1 - dark)
    rgb *= 0.93 / np.percentile(rgb @ LUM, 99.7)
    # lift the shadows the way an aerial camera does: from orbit, vegetation
    # reflects so little visible light that it otherwise reads near black
    rgb = np.clip(rgb, 0, 1) ** 0.84
    lum = (rgb @ LUM)[..., None]
    rgb = np.clip(lum + (rgb - lum) * 1.06, 0, 1)
    img = Image.fromarray((rgb * 255 + 0.5).astype(np.uint8))
    img = img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=45, threshold=2))
    img.save(GROUND_OUT, quality=86, method=6)
    edge = np.concatenate([rgb[:48].reshape(-1, 3), rgb[-48:].reshape(-1, 3),
                           rgb[:, :48].reshape(-1, 3), rgb[:, -48:].reshape(-1, 3)])
    base = "#" + "".join(f"{int(v * 255 + 0.5):02x}" for v in edge.mean(0))
    date = s2["scene"].split("_")[2][:8]
    ground_info = {
        "url": "/data/ground.webp", "extent": EXTENT, "px": GROUND_PX, "base": base,
        "date": f"{date[:4]}-{date[4:6]}-{date[6:]}", "scene": s2["scene"], "credit": s2["credit"],
    }
    print(f"ground: {GROUND_OUT}  {os.path.getsize(GROUND_OUT) / 1e6:.2f} MB  edge {base}")

    # -- tree canopy: green in the near infrared, dark in the visible --
    # TCI is reflectance scaled to 0..0.2; near-infrared is real reflectance.
    red = tci[..., 0] * 0.2
    ndvi = (nir - red) / (nir + red + 1e-6)
    vis = tci @ LUM
    n_t = int(2 * TREE_EXTENT / TREE_STEP)
    c = (np.arange(n_t) + 0.5) * TREE_STEP - TREE_EXTENT
    tx, tz = np.meshgrid(c, c)
    rr, cc = s2_index(tx, tz)
    samp = lambda a: ndimage.map_coordinates(a, [rr, cc], order=1, mode="nearest")
    nd, vv, ni = samp(ndvi), samp(vis), samp(nir)
    # canopy reads strongly vegetated, darker than a crop field, and bright in
    # the infrared (which a tower's shadow is not)
    p = (np.clip((nd - 0.40) / 0.25, 0, 1) * np.clip((0.33 - vv) / 0.10, 0, 1)
         * np.clip((ni - 0.20) / 0.08, 0, 1))

    # nowhere a tree can't be: buildings, towers, roads, water, fields, the site
    mask = Image.new("L", (n_t, n_t), 0)
    dr = ImageDraw.Draw(mask)
    to_px = lambda x, z: ((x + TREE_EXTENT) / TREE_STEP, (z + TREE_EXTENT) / TREE_STEP)
    def fill(flat_pts):
        pts = [to_px(flat_pts[i], flat_pts[i + 1]) for i in range(0, len(flat_pts), 2)]
        if len(pts) >= 3:
            dr.polygon(pts, fill=255)
    for b in buildings:
        fill(b["p"])
    for s in societies:
        for t in s["towers"]:
            fill(t["p"])
    for l in landuse:
        if l["k"] in ("water", "farm"):
            fill(l["p"])
    for r in roads:
        pts = [to_px(r["p"][i], r["p"][i + 1]) for i in range(0, len(r["p"]), 2)]
        dr.line(pts, fill=255, width=max(1, int(round((r["w"] + 3) / TREE_STEP))))
    sx0, sz0 = to_px(db["minX"] - 20, db["minZ"] - 20)
    sx1, sz1 = to_px(db["maxX"] + 20, db["maxZ"] + 20)
    dr.rectangle([sx0, sz0, sx1, sz1], fill=255)
    p[np.asarray(mask) > 0] = 0

    rng = np.random.default_rng(1969)
    keep = rng.random(p.shape) < p * 0.55
    jx = tx[keep] + (rng.random(keep.sum()) - 0.5) * TREE_STEP
    jz = tz[keep] + (rng.random(keep.sum()) - 0.5) * TREE_STEP
    size = 0.8 + 0.45 * p[keep] + rng.random(keep.sum()) * 0.25
    # nearest the site first, loosened a little so the edge of the budget frays
    order = np.argsort(np.hypot(jx, jz) * (0.75 + 0.5 * rng.random(keep.sum())))[:TREE_MAX]
    arr = np.stack([np.round(jx[order] * 10), np.round(jz[order] * 10),
                    np.round(size[order] * 1000)], -1).astype("<i2")
    trees_info = {"n": int(len(order)), "d": base64.b64encode(arr.tobytes()).decode("ascii"),
                  "note": "x, z in decimetres and scale x1000; canopy read from Sentinel-2"}
    print(f"trees: {int(keep.sum())} canopy candidates, kept {len(order)} nearest")

# ---------- rings ----------
ring_info = []
lo = 0
for rr in RINGS:
    inside = [p["n"] for p in places if lo <= p["d"] < rr and p["k"] in ("suburb", "village", "town")]
    ring_info.append({"r": rr, "from": lo, "places": inside[:40]})
    lo = rr

osm_ts = None
with open(os.path.join(CACHE, "core.json"), encoding="utf-8") as f:
    osm_ts = json.load(f).get("osm3s", {}).get("timestamp_osm_base")

out = {
    "meta": {
        "origin": {"lat": ORIGIN_LAT, "lon": ORIGIN_LON},
        "frame": "metres; x east, z south; y up from ground at origin",
        "mPerDeg": {"lat": round(M_LAT, 2), "lon": round(M_LON, 2)},
        "osmTimestamp": osm_ts,
        "core": CORE,
        "attribution": "Map data © OpenStreetMap contributors (ODbL). Elevation: AWS Terrain Tiles (SRTM and others).",
    },
    "southDrive": {
        "pin": [r1(SD_PIN[0]), r1(SD_PIN[1])], "entry": [r1(SD_ENTRY[0]), r1(SD_ENTRY[1])],
        "lat": SD["pin"][0], "lon": SD["pin"][1],
        "facts": SD["facts"], "sources": SD["sources"], "pinNote": SD["pinNote"],
    },
    "connectivity": CUR["connectivity"],
    "rings": ring_info,
    "societies": societies,
    "terrain": terrain,
    "roads": roads,
    "buildings": buildings,
    "landuse": landuse,
    "rail": rail,
    "stations": stations,
    "places": places,
    "roadLabels": road_labels,
}
if ground_info:
    out["ground"] = ground_info
if trees_info:
    out["trees"] = trees_info
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

print(f"wrote {OUT}  {os.path.getsize(OUT) / 1e6:.2f} MB")
print(f"roads {len(roads)}  buildings {len(buildings)}  landuse {len(landuse)}  rail {len(rail)}  stations {len(stations)}  places {len(places)}")
print("road labels", [(l["n"], l["d"]) for l in road_labels])
print(f"terrain {TN}x{TN} ref {H_REF:.1f} m  range {Hs.min():.1f}..{Hs.max():.1f} m")
for s in societies:
    d = s["dist"]
    print(f"  {s['name']:<22} towers {len(s['towers']):>2} ({s['footprints']:<6}) top {s['top']:>6} m  straight {d['straight']:>5} m  road {d.get('road', '—')}")
