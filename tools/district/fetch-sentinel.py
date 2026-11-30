"""Fetch the Sentinel-2 window the tour's ground is built from.

Reads only the tiles of two cloud-optimised GeoTIFFs that cover the district
(18 x 18 km round South Drive) with HTTP range requests, decodes them and
writes plain arrays to tools/.cache/district/s2/ (git-ignored):

  tci.npy   true colour, uint8 RGB, 10 m
  b08.npy   near infrared, uint16 (reflectance = DN * 1e-4 - 0.1), 10 m
  meta.json scene id, UTM zone, the window's top-left corner

Source: Copernicus Sentinel-2 L2A via AWS Open Data (Element84 Earth Search).
Free, no account. Licence: Copernicus data is free and open, commercial use
allowed; credit "Contains modified Copernicus Sentinel data 2026".

    python3 tools/district/fetch-sentinel.py
"""

import io
import json
import math
import os
import sys
import urllib.request

import numpy as np
import tifffile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from utm import utm_forward  # noqa: E402

# 5 Oct 2026, cloud cover ~0%, just after the monsoon: clear air, green fields.
# To change it, pick an item from
#   POST https://earth-search.aws.element84.com/v1/search
#   {"collections":["sentinel-2-c1-l2a"],"bbox":[76.945,28.307,77.129,28.47]}
SCENE = "S2B_T43RFM_20261005T053448_L2A"
BASE = (
    "https://e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com/"
    "sentinel-2-c1-l2a/43/R/FM/2026/10/" + SCENE + "/"
)
ZONE = 43
# the tile's grid: 10 m pixels, top-left corner in UTM 43N
X0, Y0, PX = 600000.0, 3200040.0, 10.0

# The district frame (see build-district.py): DWG centre, +-EXTENT metres
ORIGIN_LAT, ORIGIN_LON = 28.388655, 77.036867
M_LAT, M_LON = 110825.73, 98006.66
EXTENT = 9000.0
PAD = 300.0  # a margin so reprojection never samples outside the window

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", ".cache", "district", "s2")


class RangeFile(io.RawIOBase):
    """A read-only file over HTTP range requests, fetched in 64 KB blocks."""

    BLOCK = 1 << 16

    def __init__(self, url):
        self.url = url
        self.pos = 0
        self.blocks = {}
        head = urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60)
        self.size = int(head.headers["Content-Length"])
        self.fetched = 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset if whence == 0 else self.pos + offset if whence == 1 else self.size + offset
        return self.pos

    def read_range(self, start, length):
        req = urllib.request.Request(self.url, headers={"Range": f"bytes={start}-{start + length - 1}"})
        data = urllib.request.urlopen(req, timeout=120).read()
        self.fetched += len(data)
        return data

    def readinto(self, buf):
        end = min(self.size, self.pos + len(buf))
        out = bytearray()
        p = self.pos
        while p < end:
            k = p // self.BLOCK
            if k not in self.blocks:
                start = k * self.BLOCK
                self.blocks[k] = self.read_range(start, min(self.size, start + self.BLOCK) - start)
            block = self.blocks[k]
            off = p - k * self.BLOCK
            take = min(len(block) - off, end - p)
            out += block[off : off + take]
            p += take
        buf[: len(out)] = out
        self.pos = p
        return len(out)


def read_window(name, c0, r0, c1, r1):
    """Pixels [r0:r1, c0:c1] of a tiled COG, fetching only the tiles they touch."""
    raw = RangeFile(BASE + name)
    with tifffile.TiffFile(io.BufferedReader(raw, buffer_size=1 << 16)) as tif:
        page = tif.pages[0]
        tw, th = page.tilewidth, page.tilelength
        across = (page.imagewidth + tw - 1) // tw
        bands = page.samplesperpixel
        out = np.zeros((r1 - r0, c1 - c0, bands), dtype=page.dtype)
        for ty in range(r0 // th, (r1 - 1) // th + 1):
            for tx in range(c0 // tw, (c1 - 1) // tw + 1):
                i = ty * across + tx
                data = raw.read_range(page.dataoffsets[i], page.databytecounts[i])
                seg, _, _ = page.decode(data, i)
                seg = seg.reshape(th, tw, bands)
                # overlap of this tile with the window
                y0, x0 = ty * th, tx * tw
                ya, yb = max(r0, y0), min(r1, y0 + th)
                xa, xb = max(c0, x0), min(c1, x0 + tw)
                out[ya - r0 : yb - r0, xa - c0 : xb - c0] = seg[ya - y0 : yb - y0, xa - x0 : xb - x0]
                print(f"  {name} tile {i}: {page.databytecounts[i] / 1e6:.1f} MB", flush=True)
    print(f"{name}: fetched {raw.fetched / 1e6:.1f} MB of {raw.size / 1e6:.0f} MB")
    return out if bands > 1 else out[..., 0]


def main():
    os.makedirs(OUT, exist_ok=True)
    # window = UTM bounds of the district square, padded
    lats, lons = [], []
    for s in (-1, 1):
        for t in (-1, 1):
            lats.append(ORIGIN_LAT + s * (EXTENT + PAD) / M_LAT)
            lons.append(ORIGIN_LON + t * (EXTENT + PAD) / M_LON)
    e, n = utm_forward(np.array(lats), np.array(lons), ZONE)
    c0 = int(math.floor((e.min() - X0) / PX))
    c1 = int(math.ceil((e.max() - X0) / PX))
    r0 = int(math.floor((Y0 - n.max()) / PX))
    r1 = int(math.ceil((Y0 - n.min()) / PX))
    if c1 > 10980 or r1 > 10980 or c0 < 0 or r0 < 0:
        sys.exit("district runs off this tile; pick a scene from the neighbouring tile too")
    print(f"window cols {c0}:{c1} rows {r0}:{r1} ({c1 - c0} x {r1 - r0} px)")

    tci = read_window("TCI.tif", c0, r0, c1, r1)
    np.save(os.path.join(OUT, "tci.npy"), tci)
    nir = read_window("B08.tif", c0, r0, c1, r1)
    np.save(os.path.join(OUT, "b08.npy"), nir)
    with open(os.path.join(OUT, "meta.json"), "w") as fh:
        json.dump(
            {
                "scene": SCENE,
                "zone": ZONE,
                "pixel": PX,
                "east0": X0 + c0 * PX,
                "north0": Y0 - r0 * PX,
                "credit": "Contains modified Copernicus Sentinel data 2026",
            },
            fh,
            indent=1,
        )
    print("written to", os.path.normpath(OUT))


if __name__ == "__main__":
    main()
