"""Build the scene texture set from the supplied TIFF renders.

Every surface in the 3D scene wears material lifted from the project's own
visualisations, so the model and the render library show the same building.
Horizontal seamlessness is achieved by mirror-tiling rather than by trying to
land a crop exactly on the facade's bay rhythm.
"""
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw
import os, sys

Image.MAX_IMAGE_PIXELS = None
SRC = "/Users/vandu_rohit/Downloads/estate"
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

def load(n):
    return Image.open(os.path.join(SRC, n)).convert("RGB")

def rel(im, x0, y0, x1, y1, ref=900):
    """Crop by coordinates measured on the 900px-wide preview."""
    s = im.size[0] / ref
    return im.crop((int(x0 * s), int(y0 * s), int(x1 * s), int(y1 * s)))

def mirror_x(im):
    """Widen to a horizontally seamless tile."""
    w, h = im.size
    out = Image.new("RGB", (w * 2, h))
    out.paste(im, (0, 0))
    out.paste(im.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))
    return out

def seamless(im, size):
    """2x2 mirror tile — makes any patch tile in both directions."""
    q = im.resize((size // 2, size // 2), Image.LANCZOS)
    out = Image.new("RGB", (size, size))
    out.paste(q, (0, 0))
    out.paste(q.transpose(Image.FLIP_LEFT_RIGHT), (size // 2, 0))
    out.paste(q.transpose(Image.FLIP_TOP_BOTTOM), (0, size // 2))
    out.paste(q.transpose(Image.ROTATE_180), (size // 2, size // 2))
    return out

def save(im, name, q=84):
    p = os.path.join(OUT, name)
    im.save(p, quality=q, method=5)
    print(f"{name:22s} {im.size[0]}x{im.size[1]}  {os.path.getsize(p)//1024} KB")

road2 = load("Tapasya road cam02_.tif")
road3 = load("Tapasya road cam03_.tif")
aerial = load("Tapasya Aerial Day.tif")
court = load("Tapasya Central Court Day Cam01.tif")

# ---------- facades ----------
# the left block of road cam 02 is a near-frontal five storey SCO elevation
probe = rel(road2, 55, 80, 320, 380)
PW, PH = probe.size
def pbox(x0, y0, x1, y1):
    """Coordinates measured on the 795x900 inspection crop."""
    return probe.crop((int(x0 / 795 * PW), int(y0 / 900 * PH),
                       int(x1 / 795 * PW), int(y1 / 900 * PH)))

# two storey bands — the only stretches of this elevation the palms don't cross
BANDS = {
    "a": pbox(143, 130, 613, 288),   # clean curtain wall
    "b": pbox(143, 288, 600, 450),   # lit interiors behind the glazing
}

TILE_W, FLOOR_H = 1024, 256

def facade(upper, ground, floors=5, tint=1.0, bright=1.0):
    """Stack a storey band into an elevation with a lit retail ground floor.

    v = 0 is the bottom of the wall, so the ground floor is the LAST row.
    A building with fewer storeys samples the bottom of the same image.
    """
    up = mirror_x(upper.resize((TILE_W // 2, FLOOR_H), Image.LANCZOS))
    gr = mirror_x(ground.resize((TILE_W // 2, FLOOR_H), Image.LANCZOS))
    out = Image.new("RGB", (TILE_W, FLOOR_H * floors))

    for f in range(1, floors):
        # a touch of variation so five identical storeys do not read as wallpaper
        row = ImageEnhance.Brightness(up).enhance(0.93 + 0.035 * (f % 3))
        out.paste(row, (0, FLOOR_H * (floors - 1 - f)))

    g = ImageEnhance.Brightness(gr).enhance(1.1)
    g = ImageEnhance.Color(g).enhance(1.3)
    d = ImageDraw.Draw(g)
    d.rectangle([0, 0, TILE_W, 15], fill=(233, 231, 225))   # canopy
    d.rectangle([0, 15, TILE_W, 19], fill=(118, 116, 112))  # its shadow
    out.paste(g, (0, FLOOR_H * (floors - 1)))

    if tint != 1.0:
        out = ImageEnhance.Color(out).enhance(tint)
    if bright != 1.0:
        out = ImageEnhance.Brightness(out).enhance(bright)
    return out

VARIANTS = {
    "a": facade(BANDS["a"], BANDS["b"], bright=1.28),
    "b": facade(BANDS["b"], BANDS["b"], bright=1.34),
    "c": facade(BANDS["a"], BANDS["a"], tint=0.6, bright=1.22),
}
for k, v in VARIANTS.items():
    save(v, f"facade-{k}.webp")

# a plainer party wall for the ends of a terrace
party = ImageEnhance.Color(BANDS["a"]).enhance(0.25)
party = ImageEnhance.Brightness(party).enhance(1.06).filter(ImageFilter.GaussianBlur(3))
save(seamless(party, 512), "party.webp")

# ---------- roofs and ground ----------
# Small, homogeneous patches only: mirror-tiling anything with a recognisable
# feature in it turns the whole surface into a kaleidoscope.
def soften(im, blur, sat, bright, contrast=1.0):
    """Mirror-tiled ground textures give themselves away through detail; take
    the detail out and the repeat stops reading."""
    im = im.filter(ImageFilter.GaussianBlur(blur))
    im = ImageEnhance.Color(im).enhance(sat)
    im = ImageEnhance.Brightness(im).enhance(bright)
    if contrast != 1.0:
        im = ImageEnhance.Contrast(im).enhance(contrast)
    return im

# the renders are shot at dusk, so raw asphalt comes out blue enough to read as
# water under a daylight sky
save(seamless(soften(rel(road3, 150, 430, 230, 510), 3, 0.18, 1.62, 0.55), 512),
     "asphalt.webp")
# Ground cover is the one place a mirror tile always shows: blur it until the
# only thing left is colour, and let the material carry the tone.
save(seamless(soften(rel(aerial, 640, 290, 690, 330), 9, 0.7, 1.16, 0.3), 512),
     "grass.webp")
save(seamless(soften(rel(aerial, 330, 430, 380, 470), 3, 0.3, 1.2, 0.5), 512),
     "paving.webp")
save(seamless(soften(rel(aerial, 300, 128, 336, 158), 13, 0.18, 1.34, 0.22), 512),
     "roof.webp")
save(seamless(soften(rel(road3, 252, 320, 328, 344), 1.2, 0.9, 1.25, 0.85), 256),
     "hedge.webp")

# ---------- sky: the renders' overcast dusk, wrapped to an equirectangle ----------
# A gradient dome carries the sky; the render's cloud band is laid over it soft
# and low-contrast, because anything with structure in it mirrors visibly once
# it is wrapped round a sphere.
band = rel(road3, 60, 12, 800, 108)
band = mirror_x(band.resize((1024, 150), Image.LANCZOS))
band = mirror_x(band.resize((1024, 150), Image.LANCZOS))
band = band.resize((2048, 430), Image.LANCZOS).filter(ImageFilter.GaussianBlur(9))

dome = Image.new("RGB", (2048, 1024))
d = ImageDraw.Draw(dome)
for y in range(1024):
    if y < 512:                     # zenith to horizon
        t = y / 512
        c = (int(58 + 96 * t), int(72 + 96 * t), int(92 + 92 * t))
    else:                           # horizon down to a hazy nadir
        t = (y - 512) / 512
        c = (int(154 - 96 * t), int(168 - 104 * t), int(184 - 116 * t))
    d.line([(0, y), (2048, y)], fill=c)

mask = Image.new("L", (1, 430))
for y in range(430):
    edge = min(y / 90, (430 - y) / 120, 1.0)
    mask.putpixel((0, y), int(120 * max(0.0, edge)))
dome.paste(band, (0, 150), mask.resize((2048, 430)))
dome = dome.filter(ImageFilter.GaussianBlur(2))
save(dome, "sky.webp", q=82)
