"""Convert the supplied 3D models into compact .glb files for the tour.

Inputs (supplied by the client, kept out of git, see .gitignore):
  22-trees_9_obj/trees9.obj (+ Texture/)   low-poly tree pack
  Untitled.obj                             a tower, street lights and trees
  bush/bush.fbx (+ .tga)                   loaded at runtime by FBXLoader; only
                                           its textures are converted here

Outputs:
  public/models/tree-*.glb       one tree each, trunk base at the origin, metres
  public/models/tower.glb        the tower without its trees and street lights
  public/models/bush/*.png       the bush's textures (FBX names them .tga)

    python3 tools/build-models.py

`preview()` renders a quick flat-shaded view of parsed prims, for checking a
new model by eye.
"""

import json
import os
import struct
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "public", "models")


# ---------------------------------------------------------------- OBJ
def parse_obj(path, keep):
    """Triangles of the objects `keep(name)` accepts, grouped by material.

    OBJ indices are global across the file, so every v/vt/vn is read; faces
    are kept only for the wanted objects."""
    V, T, N = [], [], []
    groups = {}  # material -> list of (vi, ti, ni) per corner
    cur_obj, cur_mat, want = None, None, False
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            c = line[:2]
            if c == "v ":
                p = line.split()
                V.append((float(p[1]), float(p[2]), float(p[3])))
            elif c == "vt":
                p = line.split()
                T.append((float(p[1]), float(p[2])))
            elif c == "vn":
                p = line.split()
                N.append((float(p[1]), float(p[2]), float(p[3])))
            elif c == "f " and want:
                corners = []
                for tok in line.split()[1:]:
                    a = tok.split("/")
                    vi = int(a[0])
                    ti = int(a[1]) if len(a) > 1 and a[1] else 0
                    ni = int(a[2]) if len(a) > 2 and a[2] else 0
                    corners.append((vi, ti, ni))
                g = groups.setdefault(cur_mat, [])
                for i in range(1, len(corners) - 1):  # fan
                    g.extend((corners[0], corners[i], corners[i + 1]))
            elif c == "o ":
                cur_obj = line[2:].strip()
                want = keep(cur_obj)
            elif line.startswith("usemtl"):
                cur_mat = line.split(None, 1)[1].strip()
    V = np.array(V, np.float64)
    T = np.array(T, np.float64) if T else np.zeros((0, 2))
    N = np.array(N, np.float64) if N else np.zeros((0, 3))
    prims = {}
    for mat, corners in groups.items():
        idx = np.array(corners, np.int64)
        # OBJ is 1-based; negative indices count from the end
        for col, n in ((0, len(V)), (1, len(T)), (2, len(N))):
            neg = idx[:, col] < 0
            idx[neg, col] += n + 1
        uniq, inverse = np.unique(idx, axis=0, return_inverse=True)
        pos = V[uniq[:, 0] - 1]
        uv = T[uniq[:, 1] - 1] if len(T) and (uniq[:, 1] > 0).all() else None
        nor = N[uniq[:, 2] - 1] if len(N) and (uniq[:, 2] > 0).all() else None
        prims[mat] = {"pos": pos, "uv": uv, "nor": nor, "idx": inverse.reshape(-1)}
    return prims


def smooth_normals(pos, idx):
    tri = idx.reshape(-1, 3)
    a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    fn = np.cross(b - a, c - a)
    nor = np.zeros_like(pos)
    for k in range(3):
        np.add.at(nor, tri[:, k], fn)
    ln = np.linalg.norm(nor, axis=1, keepdims=True)
    return nor / np.maximum(ln, 1e-12)


def place(prims, height=None):
    """Base at y = 0, centred in x/z on the base footprint; optional uniform scale."""
    allp = np.concatenate([p["pos"] for p in prims.values()])
    lo, hi = allp.min(0), allp.max(0)
    base = allp[allp[:, 1] < lo[1] + 0.12 * (hi[1] - lo[1])]  # the trunk or plinth
    cx, cz = (base[:, 0].min() + base[:, 0].max()) / 2, (base[:, 2].min() + base[:, 2].max()) / 2
    s = 1.0 if height is None else height / (hi[1] - lo[1])
    for p in prims.values():
        p["pos"] = (p["pos"] - [cx, lo[1], cz]) * s
    return s


# ---------------------------------------------------------------- GLB
class Glb:
    def __init__(self):
        self.bin = bytearray()
        self.gltf = {"asset": {"version": "2.0", "generator": "tools/build-models.py"},
                     "buffers": [], "bufferViews": [], "accessors": [], "images": [],
                     "textures": [], "samplers": [{"magFilter": 9729, "minFilter": 9987,
                                                    "wrapS": 10497, "wrapT": 10497}],
                     "materials": [], "meshes": [], "nodes": [], "scenes": [{"nodes": [0]}], "scene": 0}

    def _view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        off = len(self.bin)
        self.bin += data
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target:
            v["target"] = target
        self.gltf["bufferViews"].append(v)
        return len(self.gltf["bufferViews"]) - 1

    def accessor(self, arr, kind, target=None, minmax=False):
        comp = {np.float32: 5126, np.uint32: 5125, np.uint16: 5123}[arr.dtype.type]
        view = self._view(arr.tobytes(), target)
        a = {"bufferView": view, "componentType": comp, "count": int(len(arr)), "type": kind}
        if minmax:
            a["min"] = arr.min(0).tolist()
            a["max"] = arr.max(0).tolist()
        self.gltf["accessors"].append(a)
        return len(self.gltf["accessors"]) - 1

    def image(self, path, max_side=1024):
        im = path if isinstance(path, Image.Image) else Image.open(path)
        alpha = im.mode in ("RGBA", "LA") and im.getextrema()[-1][0] < 255
        im = im.convert("RGBA" if alpha else "RGB")
        if max(im.size) > max_side:
            k = max_side / max(im.size)
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        import io
        buf = io.BytesIO()
        if alpha:
            im.save(buf, "PNG", optimize=True)
            mime = "image/png"
        else:
            im.save(buf, "JPEG", quality=88)
            mime = "image/jpeg"
        view = self._view(buf.getvalue())
        self.gltf["images"].append({"bufferView": view, "mimeType": mime})
        self.gltf["textures"].append({"sampler": 0, "source": len(self.gltf["images"]) - 1})
        return len(self.gltf["textures"]) - 1, alpha

    def material(self, name, color=(1, 1, 1, 1), tex=None, metal=0.0, rough=0.85,
                 alpha=False, double=False):
        m = {"name": name, "pbrMetallicRoughness": {"baseColorFactor": list(color),
                                                    "metallicFactor": metal, "roughnessFactor": rough}}
        if tex is not None:
            m["pbrMetallicRoughness"]["baseColorTexture"] = {"index": tex}
        if alpha:
            m["alphaMode"] = "MASK"
            m["alphaCutoff"] = 0.5
        if color[3] < 1 and not alpha:
            m["alphaMode"] = "BLEND"
        if double:
            m["doubleSided"] = True
        self.gltf["materials"].append(m)
        return len(self.gltf["materials"]) - 1

    def mesh(self, name, prims):
        out = []
        for p in prims:
            pos = p["pos"].astype(np.float32)
            nor = (p["nor"] if p["nor"] is not None else smooth_normals(p["pos"], p["idx"])).astype(np.float32)
            attrs = {"POSITION": self.accessor(pos, "VEC3", 34962, minmax=True),
                     "NORMAL": self.accessor(nor, "VEC3", 34962)}
            if p["uv"] is not None:
                uv = p["uv"].astype(np.float32).copy()
                if p.get("flip_v", True):
                    uv[:, 1] = 1 - uv[:, 1]  # OBJ v is up; glTF v is down
                attrs["TEXCOORD_0"] = self.accessor(uv, "VEC2", 34962)
            idx = p["idx"].astype(np.uint32 if len(pos) > 65535 else np.uint16)
            out.append({"attributes": attrs, "indices": self.accessor(idx, "SCALAR", 34963),
                        "material": p["material"]})
        self.gltf["meshes"].append({"name": name, "primitives": out})
        self.gltf["nodes"].append({"name": name, "mesh": len(self.gltf["meshes"]) - 1})

    def save(self, path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.gltf["buffers"] = [{"byteLength": len(self.bin)}]
        js = json.dumps(self.gltf, separators=(",", ":")).encode()
        js += b" " * ((4 - len(js) % 4) % 4)
        with open(path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin)))
            f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
            f.write(struct.pack("<II", len(self.bin), 0x004E4942) + bytes(self.bin))
        print(f"  {os.path.relpath(path, ROOT)}  {os.path.getsize(path) / 1e6:.2f} MB")


# ---------------------------------------------------------------- simplify
def cluster(pos, idx, cell):
    """Vertex clustering: snap to a grid, merge, drop collapsed triangles. Crude,
    but robust, and right for a building seen from hundreds of metres."""
    q = np.floor(pos / cell).astype(np.int64)
    keys, inv = np.unique(q, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    newp = np.zeros((len(keys), 3))
    np.add.at(newp, inv, pos)
    newp /= np.bincount(inv)[:, None]
    tri = inv[idx.reshape(-1, 3)]
    ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])
    tri = tri[ok]
    _, first = np.unique(np.sort(tri, axis=1), axis=0, return_index=True)
    return newp, tri[np.sort(first)].reshape(-1)


def faceted(pos, idx):
    """Unshared vertices with face normals: hard edges, as architecture has."""
    tri = idx.reshape(-1, 3)
    p = pos[tri].reshape(-1, 3)
    a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    n = np.cross(b - a, c - a)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return p, np.repeat(n, 3, axis=0), np.arange(len(p))


# ---------------------------------------------------------------- preview
def preview(prims, path, size=520):
    """A flat-shaded three-quarter view, to see what a model is."""
    tris = []
    ang = np.radians(35)
    rot = np.array([[np.cos(ang), 0, -np.sin(ang)], [0, 1, 0], [np.sin(ang), 0, np.cos(ang)]])
    for p in prims.values():
        P = p["pos"] @ rot.T
        t = p["idx"].reshape(-1, 3)
        col = p.get("rgb", (180, 180, 180))
        for a, b, c in t:
            tris.append((P[a], P[b], P[c], col))
    allp = np.array([v for t in tris for v in t[:3]])
    lo, hi = allp.min(0), allp.max(0)
    k = (size - 20) / max(hi[0] - lo[0], hi[1] - lo[1])
    img = Image.new("RGB", (size, size), (235, 235, 238))
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    L = np.array([0.4, 0.8, 0.45])
    L /= np.linalg.norm(L)
    tris.sort(key=lambda t: -(t[0][2] + t[1][2] + t[2][2]))
    for a, b, c, col in tris:
        n = np.cross(b - a, c - a)
        ln = np.linalg.norm(n)
        if ln == 0:
            continue
        sh = 0.35 + 0.65 * abs(float(n @ L) / ln)
        pts = [((v[0] - lo[0]) * k + 10, size - ((v[1] - lo[1]) * k + 10)) for v in (a, b, c)]
        d.polygon(pts, fill=tuple(int(x * sh) for x in col))
    img.save(path)


# ---------------------------------------------------------------- build
TOWER_SRC = os.path.join(ROOT, "Untitled.obj")
TREES_SRC = os.path.join(ROOT, "22-trees_9_obj")
BUSH_SRC = os.path.join(ROOT, "bush")
TREES = {"walnut": "Walnut_L", "sonneratia": "Sonnerat", "broadleaf": "Bark___S"}
TOWER_CELL = 0.75  # metres; the tower is only drawn from ~300 m out (District scale)


def tower_class(material):
    if material.startswith("Glass"):
        return "glass"
    if "luminum" in material:
        return "metal"
    if material.startswith("Asphalt"):
        return None  # a ground plane under the model
    return "concrete"


def build_tower(meta):
    # the file also carries ten street lights and eight 500k-triangle trees
    prims = parse_obj(TOWER_SRC, lambda n: not (n.startswith("tree") or n.startswith("Street_Light")))
    place(prims)
    groups = {}
    for mat, p in prims.items():
        c = tower_class(mat)
        if not c:
            continue
        g = groups.setdefault(c, {"pos": [], "idx": [], "n": 0})
        g["pos"].append(p["pos"])
        g["idx"].append(p["idx"] + g["n"])
        g["n"] += len(p["pos"])
    glb = Glb()
    # the supplied .mtl is missing, so materials are set by name
    mats = {
        "glass": glb.material("glass", (0.20, 0.27, 0.34, 1), metal=0.85, rough=0.08),
        "metal": glb.material("aluminium", (0.74, 0.75, 0.77, 1), metal=0.8, rough=0.38),
        "concrete": glb.material("concrete", (0.73, 0.70, 0.65, 1), metal=0.0, rough=0.9),
    }
    out, tris = [], 0
    allp = []
    for c, g in groups.items():
        p, i = cluster(np.concatenate(g["pos"]), np.concatenate(g["idx"]), TOWER_CELL)
        fp, fn, fi = faceted(p, i)
        out.append({"pos": fp, "nor": fn, "uv": None, "idx": fi, "material": mats[c]})
        tris += len(fi) // 3
        allp.append(fp)
    glb.mesh("tower", out)
    glb.save(os.path.join(OUT, "tower.glb"))
    allp = np.concatenate(allp)
    lo, hi = allp.min(0), allp.max(0)
    meta["tower"] = {"tris": tris, "min": lo.round(3).tolist(), "max": hi.round(3).tolist()}


# October in Gurugram: neem, peepal and kikar, green under a film of dust
FOLIAGE = np.array([0.29, 0.37, 0.19], np.float32)
BARK = np.array([0.42, 0.37, 0.31], np.float32)


def local_foliage(path):
    """The pack's atlases hold leaves in the top half and bark below; two of
    them are autumn (orange walnut) or grey (sonneratia). Keep each texture's
    own light and dark, recolour the leaves to a local green and the bark to a
    grey-brown, so the trees read as this place in this season."""
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32) / 255
    split = int(a.shape[0] * 0.49)
    lum = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    for rows, tint in ((slice(0, split), FOLIAGE), (slice(split, None), BARK)):
        l = lum[rows]
        a[rows] = np.clip(tint * (l / max(float(l.mean()), 1e-3))[..., None], 0, 1)
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8))


def build_trees(meta):
    names = set(TREES.values())
    prims_all = parse_obj(os.path.join(TREES_SRC, "trees9.obj"), lambda n: n in names)
    # one material per tree in this pack, named after its texture
    for key, obj in TREES.items():
        mat = f"{obj}.jpg"
        p = prims_all[mat]
        prims = {mat: p}
        place(prims)
        glb = Glb()
        tex, _ = glb.image(local_foliage(os.path.join(TREES_SRC, "Texture", mat)))
        p["material"] = glb.material(obj, tex=tex, rough=0.9, double=True)
        # this pack's UVs already run top-down: flipping them put the bark
        # texture on the leaves (checked in the tour)
        p["flip_v"] = False
        glb.mesh(key, [p])
        glb.save(os.path.join(OUT, f"tree-{key}.glb"))
        meta.setdefault("trees", {})[key] = {
            "tris": len(p["idx"]) // 3,
            "height": round(float(p["pos"][:, 1].max()), 2),
            "radius": round(float(np.abs(p["pos"][:, [0, 2]]).max()), 2),
        }


def build_bush(meta):
    out = os.path.join(OUT, "bush")
    os.makedirs(out, exist_ok=True)
    import shutil
    shutil.copyfile(os.path.join(BUSH_SRC, "bush.fbx"), os.path.join(out, "bush.fbx"))
    for f in sorted(os.listdir(BUSH_SRC)):
        if not f.lower().endswith(".tga") or "_spec" in f.lower():
            continue
        im = Image.open(os.path.join(BUSH_SRC, f))
        im = im.convert("RGBA" if im.mode == "RGBA" else "RGB")
        k = 512 / max(im.size)
        if k < 1:
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        dst = os.path.join(out, os.path.splitext(f)[0] + ".png")
        im.save(dst, optimize=True)
        print(f"  {os.path.relpath(dst, ROOT)}  {os.path.getsize(dst) / 1e3:.0f} KB")
    print(f"  {os.path.relpath(os.path.join(out, 'bush.fbx'), ROOT)}  {os.path.getsize(os.path.join(out, 'bush.fbx')) / 1e3:.0f} KB")
    meta["bush"] = {"url": "/models/bush/bush.fbx"}


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {"note": "Models supplied for the tour; generic stand-ins, not surveys of the real buildings or trees."}
    build_trees(meta)
    build_bush(meta)
    build_tower(meta)
    with open(os.path.join(OUT, "models.json"), "w") as f:
        json.dump(meta, f, indent=1)
    print(json.dumps(meta, indent=1))


if __name__ == "__main__":
    main()
