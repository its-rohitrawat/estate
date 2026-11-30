"""Download the CC0 assets the tour's realism pass uses, from Poly Haven.

Everything here is CC0 (public domain): free for commercial and web use, no
attribution required. Files land in tools/.cache/assets/ (git-ignored);
tools/build-assets.py turns them into what the site ships.

    python3 tools/fetch-assets.py
"""

import json
import os
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, ".cache", "assets")
API = "https://api.polyhaven.com/files/"
UA = {"User-Agent": "tour-asset-fetch/1.0"}

SKY = "kloofendal_48d_partly_cloudy_puresky"
# texture sets: diffuse, OpenGL normal, roughness at 1K
TEXTURES = ["clean_asphalt", "leafy_grass", "dirt_aerial_02", "aerial_grass_rock"]


def get_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)


def download(url, path):
    if os.path.exists(path):
        print(f"  have {os.path.basename(path)}")
        return os.path.getsize(path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
        data = r.read()
    with open(path + ".tmp", "wb") as f:
        f.write(data)
    os.replace(path + ".tmp", path)
    print(f"  got  {os.path.basename(path)}  {len(data) / 1e6:.2f} MB")
    return len(data)


def main():
    total = 0
    files = get_json(API + SKY)
    total += download(files["hdri"]["1k"]["hdr"]["url"], os.path.join(OUT, SKY, f"{SKY}_1k.hdr"))
    total += download(files["tonemapped"]["url"], os.path.join(OUT, SKY, f"{SKY}_tonemapped.jpg"))
    for tid in TEXTURES:
        files = get_json(API + tid)
        for kind in ("Diffuse", "nor_gl", "Rough"):
            f = files[kind]["1k"]["jpg"]
            total += download(f["url"], os.path.join(OUT, tid, f"{tid}_{kind.lower()}_1k.jpg"))
    print(f"total {total / 1e6:.1f} MB in {os.path.normpath(OUT)}")


if __name__ == "__main__":
    main()
