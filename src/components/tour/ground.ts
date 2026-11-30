import type {
  District,
  LanduseKind,
  Road,
  RoadClass,
} from "@/lib/district";
import type { ViewMode } from "@/components/masterplan/types";

/**
 * The ground is painted, not modelled: OSM landuse, water and the road network
 * are drawn into canvases that drape over the terrain mesh. That keeps a 17 km
 * square to three draw calls and lets each view mode repaint with its own
 * palette instead of swapping materials on thousands of meshes.
 */

export type Region = { cx: number; cz: number; half: number };

type Palette = {
  base: string;
  /** Multiply a soft noise over the base so the ground isn't a flat swatch. */
  grain: number;
  land: Record<LanduseKind, string>;
  /** Outline landuse instead of (or as well as) filling it. */
  landStroke?: string;
  casing: string;
  road: Record<"major" | "minor" | "service" | "track" | "foot", string>;
  marking?: string;
  construction: string;
  rail: string;
  metro: string;
};

const PALETTES: Record<ViewMode, Palette> = {
  // Gurugram in the dry season: khaki earth, olive scrub, pale paved compounds.
  render: {
    base: "#a0977f",
    grain: 0.34,
    land: {
      farm: "#a2a06c",
      wood: "#6c7a48",
      res: "#b4ad9f",
      com: "#b2a99b",
      ind: "#a59f94",
      build: "#ad9672",
      edu: "#ada68f",
      green: "#7f8f58",
      park: "#687f45",
      pave: "#8e8c87",
      water: "#4a6668",
    },
    casing: "#a6a298",
    road: {
      major: "#3f4043",
      minor: "#55565a",
      service: "#6b6a68",
      track: "#9a8a6a",
      foot: "#b3ab9b",
    },
    marking: "rgba(236,230,212,0.75)",
    construction: "#b09a78",
    rail: "#5b544c",
    metro: "#6a6f7c",
  },
  massing: {
    base: "#1a1b1f",
    grain: 0.12,
    land: {
      farm: "#1c1d20",
      wood: "#1b201c",
      res: "#202126",
      com: "#222227",
      ind: "#1f1f23",
      build: "#211f1c",
      edu: "#212126",
      green: "#1c221d",
      park: "#1c241d",
      pave: "#25262b",
      water: "#121a22",
    },
    casing: "#2c2e34",
    road: {
      major: "#3d4048",
      minor: "#33363d",
      service: "#2b2d33",
      track: "#26272b",
      foot: "#26272c",
    },
    construction: "#3a352c",
    rail: "#3b3d45",
    metro: "#4a4f5d",
  },
  plan: {
    base: "#0d0e11",
    grain: 0,
    land: {
      farm: "#0f1013",
      wood: "#0f1311",
      res: "#121317",
      com: "#141318",
      ind: "#121216",
      build: "#141210",
      edu: "#131318",
      green: "#0f1511",
      park: "#0f1712",
      pave: "#16171b",
      water: "#0c1620",
    },
    landStroke: "rgba(207,201,189,0.16)",
    casing: "#0d0e11",
    road: {
      major: "#6f7480",
      minor: "#4c505a",
      service: "#363942",
      track: "#2a2c31",
      foot: "#2a2c31",
    },
    construction: "#8d7342",
    rail: "#4d505a",
    metro: "#6b7286",
  },
  night: {
    base: "#0c0e13",
    grain: 0.18,
    land: {
      farm: "#0d0f12",
      wood: "#0b0f0d",
      res: "#13151b",
      com: "#15161c",
      ind: "#121318",
      build: "#13120f",
      edu: "#131419",
      green: "#0d120f",
      park: "#0c130e",
      pave: "#171920",
      water: "#0a121b",
    },
    casing: "#191b21",
    road: {
      major: "#1d1f25",
      minor: "#1a1c21",
      service: "#16181d",
      track: "#131416",
      foot: "#141518",
    },
    marking: "rgba(160,150,130,0.25)",
    construction: "#1d1b17",
    rail: "#202228",
    metro: "#262a35",
  },
};

const MAJOR: RoadClass[] = ["m", "t", "p", "s"];
const LINKS: RoadClass[] = ["ml", "tl", "pl", "sl", "rl"];

function roadKind(c: RoadClass): keyof Palette["road"] {
  if (MAJOR.includes(c) || c === "r" || LINKS.includes(c)) return "major";
  if (c === "u") return "minor";
  if (c === "v") return "service";
  if (c === "k") return "track";
  return "foot";
}

/** Draw order: wide, important roads last so they sit on top at junctions. */
const RANK: Record<RoadClass, number> = {
  f: 0, k: 1, v: 2, u: 3, rl: 4, r: 5, sl: 6, pl: 6, tl: 6, ml: 6,
  s: 7, p: 8, t: 9, m: 10,
};

/** Daylight haze over the NCR plain: what land turns into 20 km out. */
const HAZE = { r: 0xbd, g: 0xc2, b: 0xc1 };

/** The photograph's edge colour, most of the way into the haze. */
function hazeOver(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  const r = mix((n >> 16) & 255, HAZE.r);
  const g = mix((n >> 8) & 255, HAZE.g);
  const b = mix(n & 255, HAZE.b);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** The horizon beyond the modelled square. Over the photograph, it is haze. */
export const groundBase = (mode: ViewMode, d?: District) =>
  mode === "render" && d?.data.ground ? hazeOver(d.data.ground.base, 0.62) : PALETTES[mode].base;

const photoCache = new WeakMap<CanvasImageSource, { data: Uint8ClampedArray; size: number }>();

/** The photograph's pixels, read once (it's 2048 square) and shared. */
export function photoPixels(img: CanvasImageSource, size: number) {
  const hit = photoCache.get(img);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, size, size);
  const out = { data: ctx.getImageData(0, 0, size, size).data, size };
  photoCache.set(img, out);
  return out;
}

/** Roads over the photograph: the vector keeps them crisp where the 10 m image is soft. */
const PHOTO_ROAD = {
  major: "rgba(98,97,94,0.9)",
  minor: "rgba(122,119,112,0.72)",
};

let grainCanvas: HTMLCanvasElement | null = null;

/** Multi-octave value noise, tileable, built once. */
function grain() {
  if (grainCanvas) return grainCanvas;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const octaves = [8, 16, 32, 64];
  const grids = octaves.map((g) =>
    Array.from({ length: g * g }, () => rnd()),
  );
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let v = 0;
      let amp = 0.5;
      let norm = 0;
      octaves.forEach((g, oi) => {
        const gx = (x / S) * g;
        const gy = (y / S) * g;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = smooth(gx - x0);
        const fy = smooth(gy - y0);
        const G = grids[oi];
        const at = (i: number, j: number) => G[((j + g) % g) * g + ((i + g) % g)];
        const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
        const bot = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
        v += (top * (1 - fy) + bot * fy) * amp;
        norm += amp;
        amp *= 0.55;
      });
      const k = Math.round(255 * (0.55 + 0.45 * (v / norm)));
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = k;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  grainCanvas = c;
  return c;
}

export function paintGround(
  canvas: HTMLCanvasElement,
  d: District,
  region: Region,
  mode: ViewMode,
  detail: "far" | "core" | "site",
  /** The satellite photograph, when the data has one and it loaded. */
  photo: CanvasImageSource | null = null,
) {
  const ctx = canvas.getContext("2d")!;
  const S = canvas.width;
  const P = PALETTES[mode];
  const k = S / (2 * region.half); // px per metre
  const x0 = region.cx - region.half;
  const z0 = region.cz - region.half;
  const X = (x: number) => (x - x0) * k;
  const Z = (z: number) => (z - z0) * k;
  const data = d.data;

  const inView = (flat: number[], pad = 0) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < flat.length; i += 2) {
      const x = flat[i], z = flat[i + 1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const h = region.half + pad;
    return !(maxX < region.cx - h || minX > region.cx + h ||
             maxZ < region.cz - h || minZ > region.cz + h);
  };

  const trace = (flat: number[], close: boolean) => {
    ctx.beginPath();
    ctx.moveTo(X(flat[0]), Z(flat[1]));
    for (let i = 2; i < flat.length; i += 2) ctx.lineTo(X(flat[i]), Z(flat[i + 1]));
    if (close) ctx.closePath();
  };

  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Render and Night stand on the real ground: the photograph is the base and
  // the painted landuse, patches and shrubs are left out. Massing and Plan
  // keep the drawn palette, which is the point of them.
  const ground = data.ground;
  const usePhoto = !!(photo && ground && (mode === "render" || mode === "night"));
  const base = usePhoto && mode === "render" ? groundBase(mode, d) : P.base;

  if (usePhoto) {
    const g = ground!;
    const ppm = g.px / (2 * g.extent); // image pixels per metre
    const side = 2 * region.half * ppm;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      photo!,
      (region.cx - region.half + g.extent) * ppm,
      (region.cz - region.half + g.extent) * ppm,
      side,
      side,
      0,
      0,
      S,
      S,
    );
    if (mode === "night") {
      // moonlight: the land keeps its shapes and loses its colour
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "#1c2232";
      ctx.fillRect(0, 0, S, S);
      ctx.globalCompositeOperation = "source-over";
    } else if (detail !== "far") {
      // The photograph is 10 m a pixel; close up that's a smear. Detail is
      // added where the photograph says it belongs: scrub and grass where it
      // is green, stones and ruts where it is bare earth, nothing on roofs.
      const { data: px, size } = photoPixels(photo!, g.px);
      let seed = detail === "core" ? 23 : 37;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      const at = (cx: number, cy: number) => {
        // canvas pixel -> photograph pixel
        const wx = x0 + cx / k;
        const wz = z0 + cy / k;
        const i = Math.min(size - 1, Math.max(0, Math.floor((wx + g.extent) * ppm)));
        const j = Math.min(size - 1, Math.max(0, Math.floor((wz + g.extent) * ppm)));
        return (j * size + i) * 4;
      };
      const area = (2 * region.half) ** 2;
      const marks = Math.min(140000, Math.round(area / (detail === "core" ? 120 : 26)));
      for (let n = 0; n < marks; n++) {
        const cx = rnd() * S;
        const cy = rnd() * S;
        const q = at(cx, cy);
        const r = px[q], gg = px[q + 1], b = px[q + 2];
        const lum = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
        const green = gg - (r + b) / 2;
        const roll = rnd();
        if (green > 4 && lum < 150) {
          // vegetation: a shrub in the photograph's own green, its shadow
          // thrown north-north-west as the photograph's sun throws it
          if (roll > Math.min(0.85, 0.25 + green / 30)) continue;
          const rad = Math.max(0.6, (0.45 + rnd() * 0.85) * k);
          ctx.fillStyle = "rgba(12,16,8,0.4)";
          ctx.beginPath();
          ctx.arc(cx - 0.47 * rad, cy - 0.88 * rad, rad, 0, Math.PI * 2);
          ctx.fill();
          const f = 1.2 + rnd() * 0.3;
          ctx.fillStyle = `rgba(${Math.min(255, r * f + 4) | 0},${Math.min(255, gg * f + 6) | 0},${Math.min(255, b * f) | 0},${0.55 + rnd() * 0.3})`;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        } else if (r > gg && lum > 70 && lum < 200 && roll < 0.45) {
          // bare earth: small light and dark flecks
          const light = rnd() < 0.5;
          const f = light ? 1.12 + rnd() * 0.1 : 0.78 + rnd() * 0.1;
          ctx.fillStyle = `rgba(${Math.min(255, r * f) | 0},${Math.min(255, gg * f) | 0},${Math.min(255, b * f) | 0},0.5)`;
          const w = Math.max(0.5, (0.25 + rnd() * 0.5) * k);
          ctx.fillRect(cx, cy, w, w);
        }
      }
      const g2 = grain();
      ctx.globalCompositeOperation = "multiply";
      for (const [metres, alpha] of [
        [36, 0.16],
        [7, 0.12],
      ] as const) {
        const pat = ctx.createPattern(g2, "repeat")!;
        const scale = (metres * k) / 256;
        pat.setTransform(new DOMMatrix().scale(scale, scale));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, S, S);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  } else {
    ctx.fillStyle = P.base;
    ctx.fillRect(0, 0, S, S);
  }

  // ---- open land is never one colour: broad tonal drift, then shrubs ----
  if (!usePhoto && (mode === "render" || mode === "night")) {
    let seed = detail === "far" ? 11 : detail === "core" ? 23 : 37;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    // faint, large patches: bare earth vs. dry grass
    const patches = detail === "far" ? 1800 : detail === "core" ? 1400 : 220;
    const pMin = detail === "far" ? 120 : detail === "core" ? 40 : 18;
    const pMax = detail === "far" ? 600 : detail === "core" ? 160 : 60;
    for (let i = 0; i < patches; i++) {
      const x = rnd() * S;
      const y = rnd() * S;
      const r = (pMin + rnd() * (pMax - pMin)) * k;
      const a = 0.06 + rnd() * 0.08;
      const earth = rnd() < 0.5;
      const col =
        mode === "night"
          ? `rgba(0,0,0,${a})`
          : earth
            ? `rgba(160,142,112,${a})`
            : `rgba(112,114,78,${a})`;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // shrubs: small, crisp, dark — only where a metre is at least a pixel
    if (detail !== "far" && mode === "render") {
      const area = (2 * region.half) ** 2;
      const shrubs = Math.min(90000, Math.round(area / (detail === "core" ? 220 : 60)));
      for (let i = 0; i < shrubs; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const r = Math.max(0.6, (0.7 + rnd() * 1.6) * k);
        const t = rnd();
        ctx.fillStyle = `rgba(${70 + t * 26},${78 + t * 22},${46 + t * 12},${0.45 + rnd() * 0.35})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ---- landuse ----
  for (const l of usePhoto ? [] : data.landuse) {
    if (!inView(l.p)) continue;
    trace(l.p, true);
    ctx.fillStyle = P.land[l.k];
    ctx.fill();
    if (P.landStroke && l.k !== "farm") {
      ctx.strokeStyle = P.landStroke;
      ctx.lineWidth = Math.max(0.6, 0.8 * k);
      ctx.stroke();
    }
  }

  // ---- grain: two scales of the same noise, multiplied ----
  if (P.grain > 0 && !usePhoto) {
    const g = grain();
    ctx.globalCompositeOperation = "multiply";
    for (const [metres, alpha] of [
      [detail === "far" ? 1400 : 340, P.grain],
      [detail === "far" ? 260 : 46, P.grain * 0.7],
    ] as const) {
      const pat = ctx.createPattern(g, "repeat")!;
      const scale = (metres * k) / 256;
      pat.setTransform(new DOMMatrix().scale(scale, scale));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, S, S);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // ---- rail ----
  for (const r of data.rail) {
    if (!inView(r.p)) continue;
    trace(r.p, false);
    ctx.strokeStyle = r.k === "metro" ? P.metro : P.rail;
    ctx.lineWidth = Math.max(1, (r.k === "metro" ? 9 : 6) * k);
    if (r.s !== "e") ctx.setLineDash([12 * k, 10 * k]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ---- roads ----
  const minPx = detail === "far" ? 0.9 : 0.6;
  const roads = data.roads
    .filter((r) => {
      if (detail === "far" && !(MAJOR.includes(r.c) || r.c === "r" || LINKS.includes(r.c)))
        return false;
      // over the photograph, lanes, tracks and paths are left to the image
      if (usePhoto && !r.s && !(MAJOR.includes(r.c) || LINKS.includes(r.c) || r.c === "r"))
        return false;
      return inView(r.p, 50);
    })
    .sort((a, b) => RANK[a.c] - RANK[b.c]);

  const widthPx = (r: Road) => {
    const w = r.w * k;
    const major = MAJOR.includes(r.c);
    return Math.max(w, major ? 1.6 : r.c === "r" ? 1.2 : minPx);
  };

  // casing (kerb / verge) under everything, then asphalt
  if (detail !== "far" && !usePhoto) {
    for (const r of roads) {
      if (r.c === "f" || r.c === "k" || r.s) continue;
      trace(r.p, false);
      ctx.strokeStyle = P.casing;
      ctx.lineWidth = widthPx(r) + Math.max(1, 2.2 * k);
      ctx.stroke();
    }
  }
  for (const r of roads) {
    trace(r.p, false);
    if (r.s) {
      ctx.strokeStyle = P.construction;
      ctx.setLineDash([Math.max(3, 14 * k), Math.max(2, 8 * k)]);
    } else if (usePhoto && mode === "render") {
      ctx.strokeStyle = MAJOR.includes(r.c) || LINKS.includes(r.c) ? PHOTO_ROAD.major : PHOTO_ROAD.minor;
    } else {
      ctx.strokeStyle = P.road[roadKind(r.c)];
    }
    ctx.lineWidth = widthPx(r);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ---- markings: only where a metre is several pixels ----
  if (P.marking && k >= 0.9) {
    ctx.strokeStyle = P.marking;
    for (const r of roads) {
      if (r.s || r.w < 7 || !(MAJOR.includes(r.c) || r.c === "r")) continue;
      trace(r.p, false);
      ctx.lineWidth = Math.max(0.6, 0.15 * k);
      if (r.o) {
        // lane divider on a one-way carriageway
        ctx.setLineDash([3 * k, 7 * k]);
        ctx.stroke();
      } else {
        ctx.setLineDash([4 * k, 6 * k]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }

  // ---- the model's edge dissolves into the horizon plane ----
  if (detail === "far") {
    const fade = (usePhoto ? 2200 : 1400) * k;
    const edges: [number, number, number, number, number, number, number, number][] = [
      [0, 0, 0, fade, 0, 0, S, fade],
      [0, S, 0, S - fade, 0, S - fade, S, fade],
      [0, 0, fade, 0, 0, 0, fade, S],
      [S, 0, S - fade, 0, S - fade, 0, fade, S],
    ];
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of edges) {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, base);
      g.addColorStop(1, `${base}00`);
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    }
  }
}

/**
 * Night: a separate emissive map — warm light pooled along the roads, cooler
 * spill in the residential compounds. Black everywhere else, so only these
 * pixels glow (and bloom picks them up).
 */
export function paintNightLights(
  canvas: HTMLCanvasElement,
  d: District,
  region: Region,
  detail: "far" | "core" | "site",
) {
  const ctx = canvas.getContext("2d")!;
  const S = canvas.width;
  const k = S / (2 * region.half);
  const x0 = region.cx - region.half;
  const z0 = region.cz - region.half;
  const X = (x: number) => (x - x0) * k;
  const Z = (z: number) => (z - z0) * k;
  const trace = (flat: number[], close: boolean) => {
    ctx.beginPath();
    ctx.moveTo(X(flat[0]), Z(flat[1]));
    for (let i = 2; i < flat.length; i += 2) ctx.lineTo(X(flat[i]), Z(flat[i + 1]));
    if (close) ctx.closePath();
  };
  ctx.globalCompositeOperation = "source-over";
  ctx.setLineDash([]);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, S, S);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalCompositeOperation = "lighter";

  for (const l of d.data.landuse) {
    if (l.k !== "res" && l.k !== "com") continue;
    trace(l.p, true);
    ctx.fillStyle = l.k === "com" ? "rgba(255,190,120,0.10)" : "rgba(255,200,140,0.06)";
    ctx.fill();
  }

  for (const r of d.data.roads) {
    if (r.s) continue;
    const major = MAJOR.includes(r.c) || LINKS.includes(r.c);
    if (detail === "far" && !major && r.c !== "r") continue;
    if (!major && r.c !== "r" && r.c !== "u") continue;
    trace(r.p, false);
    // a soft pool wider than the road, then the lit carriageway itself
    ctx.strokeStyle = major ? "rgba(255,176,104,0.15)" : "rgba(255,184,120,0.08)";
    ctx.lineWidth = Math.max(2, (r.w + (major ? 26 : 12)) * k);
    ctx.stroke();
    ctx.strokeStyle = major ? "rgba(255,204,148,0.42)" : "rgba(255,206,160,0.22)";
    ctx.lineWidth = Math.max(1, r.w * k * 0.9);
    ctx.stroke();
    if (major && detail !== "far") {
      // lamp heads every ~35 m
      ctx.strokeStyle = "rgba(255,214,160,0.95)";
      ctx.setLineDash([Math.max(1.5, 1.6 * k), 35 * k]);
      ctx.lineWidth = Math.max(1.5, 1.6 * k);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.globalCompositeOperation = "source-over";
}
