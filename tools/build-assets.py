"""Turn the CC0 downloads (tools/fetch-assets.py) into what the tour ships.

  public/env/sky.webp             the visible sky, 4096 x 2048 equirect, paled
                                  and hazed toward an October NCR sky
  public/env/sky-light.hdr        the same sky as light (1K Radiance), with the
                                  lower hemisphere swapped for warm ground
                                  bounce so walls aren't lit blue from below
  public/textures/cc0/*.webp      asphalt and grass PBR maps for the site; a
                                  ground detail map (high-passed aerial soil and
                                  grass) for close-up terrain

    python3 tools/build-assets.py
"""

import json
import os

import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, ".cache", "assets")
ENV = os.path.join(ROOT, "public", "env")
TEX = os.path.join(ROOT, "public", "textures", "cc0")
SKY = "kloofendal_48d_partly_cloudy_puresky"
HAZE = np.array([0xc6, 0xcb, 0xcf], np.float32) / 255
GROUND = np.array([0.46, 0.40, 0.31], np.float32)  # dusty Gurugram earth, linear-ish albedo


# ---------------- Radiance .hdr ----------------
def read_hdr(path):
    with open(path, "rb") as f:
        data = f.read()
    head_end = data.index(b"\n\n") + 2
    line_end = data.index(b"\n", head_end)
    dims = data[head_end:line_end].split()
    h, w = int(dims[1]), int(dims[3])
    pos = line_end + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        if data[pos] == 2 and data[pos + 1] == 2 and data[pos + 2] < 128:
            pos += 4
            for c in range(4):
                x = 0
                while x < w:
                    n = data[pos]
                    pos += 1
                    if n > 128:
                        n -= 128
                        out[y, x : x + n, c] = data[pos]
                        pos += 1
                    else:
                        out[y, x : x + n, c] = np.frombuffer(data[pos : pos + n], np.uint8)
                        pos += n
                    x += n
        else:
            out[y] = np.frombuffer(data[pos : pos + w * 4], np.uint8).reshape(w, 4)
            pos += w * 4
    e = out[..., 3].astype(np.int32)
    scale = np.where(e > 0, np.ldexp(1.0, e - 136), 0.0)
    return out[..., :3].astype(np.float64) * scale[..., None]


def write_hdr(path, rgb):
    """Flat (uncompressed) scanlines, which three's RGBELoader reads."""
    h, w, _ = rgb.shape
    m = rgb.max(-1)
    mant, exp = np.frexp(m)
    ok = m > 1e-32
    k = np.where(ok, mant * 256.0 / np.maximum(m, 1e-32), 0)
    rgbe = np.zeros((h, w, 4), np.uint8)
    rgbe[..., :3] = np.clip(rgb * k[..., None], 0, 255).astype(np.uint8)
    rgbe[..., 3] = np.where(ok, exp + 128, 0).astype(np.uint8)
    with open(path, "wb") as f:
        f.write(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n")
        f.write(f"-Y {h} +X {w}\n".encode())
        f.write(rgbe.tobytes())


def webp(img, path, q=85, lossless=False):
    img.save(path, quality=q, method=6, lossless=lossless)
    print(f"  {os.path.relpath(path, ROOT)}  {os.path.getsize(path) / 1e3:.0f} KB")


def main():
    os.makedirs(ENV, exist_ok=True)
    os.makedirs(TEX, exist_ok=True)

    # ---- visible sky ----
    sky = Image.open(os.path.join(SRC, SKY, f"{SKY}_tonemapped.jpg")).convert("RGB")
    sky = sky.resize((4096, 2048), Image.LANCZOS)
    a = np.asarray(sky).astype(np.float32) / 255
    lum = (a @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
    a = lum + (a - lum) * 0.82  # paler than a southern-hemisphere blue
    rows = (np.arange(2048) + 0.5) / 2048  # 0 = zenith, 0.5 = horizon
    el = (0.5 - rows) * 180  # degrees above the horizon
    # haze thickens toward the horizon; below it there is only haze
    t = np.clip(1 - el / 22, 0, 1) ** 2.2 * 0.75
    t = np.where(el < 0, 1.0, t)[:, None, None]
    a = a * (1 - t) + HAZE * t
    webp(Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)), os.path.join(ENV, "sky.webp"), q=82)

    # ---- the same sky as light ----
    hdr = read_hdr(os.path.join(SRC, SKY, f"{SKY}_1k.hdr"))
    h, w, _ = hdr.shape
    rows = (np.arange(h) + 0.5) / h
    el = (0.5 - rows) * 180
    upper = hdr[el > 0]
    # bounce: the mean sky irradiance off a dusty ground, darkening below
    sky_mean = upper.reshape(-1, 3).mean(0)
    bounce = GROUND * float(sky_mean.mean()) * 0.9
    below = el < 0
    fade = np.clip(-el / 6, 0, 1)[:, None, None]
    hdr = np.where(below[:, None, None], hdr * (1 - fade) + bounce * fade, hdr)
    write_hdr(os.path.join(ENV, "sky-light.hdr"), hdr)
    print(f"  public/env/sky-light.hdr  {os.path.getsize(os.path.join(ENV, 'sky-light.hdr')) / 1e3:.0f} KB")

    # sun: brightest point of the light map, for aligning it with the tour's sun
    lum = hdr @ np.array([0.2126, 0.7152, 0.0722])
    y, x = np.unravel_index(np.argmax(lum), lum.shape)
    sun = {"u": round((x + 0.5) / w, 4), "elevation": round(float((0.5 - (y + 0.5) / h) * 180), 1)}
    with open(os.path.join(ENV, "sky.json"), "w") as f:
        json.dump({"source": f"Poly Haven, {SKY} (CC0)", "sun": sun}, f)
    print("  sun in the map:", sun)

    # ---- site PBR maps ----
    for src, name in (("clean_asphalt", "asphalt"), ("leafy_grass", "grass")):
        for kind, suffix, q in (("diffuse", "diff", 85), ("nor_gl", "nor", 92), ("rough", "rough", 80)):
            im = Image.open(os.path.join(SRC, src, f"{src}_{kind}_1k.jpg"))
            im = im.convert("L") if kind == "rough" else im.convert("RGB")
            webp(im, os.path.join(TEX, f"{name}-{suffix}.webp"), q=q)

    # ---- ground detail: high-passed soil (R) and grass-and-rock (G) ----
    chans = []
    for src in ("dirt_aerial_02", "aerial_grass_rock"):
        im = Image.open(os.path.join(SRC, src, f"{src}_diffuse_1k.jpg")).convert("L")
        lum = np.asarray(im).astype(np.float32)
        # divide out the tile's own large-scale shading so it can't show as a
        # repeat, and keep only the grain: 1.0 -> 128
        blur = np.asarray(im.filter(ImageFilter.GaussianBlur(48))).astype(np.float32)
        ratio = np.clip(lum / np.maximum(blur, 1), 0.5, 1.5)
        chans.append(((ratio - 0.5) * 255).astype(np.uint8))
    det = np.stack([chans[0], chans[1], np.full_like(chans[0], 128)], -1)
    webp(Image.fromarray(det), os.path.join(TEX, "ground-detail.webp"), q=88)


if __name__ == "__main__":
    main()
