/**
 * The district around South Drive, built by tools/build-district.py into
 * public/data/district.json and fetched at runtime (1.6 MB, ~0.5 MB gzipped), so
 * it never sits in a JavaScript bundle.
 *
 * Frame: metres, x east, z south (north is -z), y up from the ground at the
 * origin. The origin is the DWG site model's centre, so South Drive's own
 * geometry drops in at (0, 0, 0) unchanged.
 */

export type Source = { label: string; url: string };

export type Tower = {
  /** Footprint ring, flat [x, z, x, z, …]. */
  p: number[];
  /** Floors used for the massing. */
  f: number;
  /** Footprint traced from imagery or otherwise approximate. */
  a: boolean;
  /** Floor count is an estimate, not a published figure. */
  af?: boolean;
  /** "ancillary" for low-rise blocks that are not the society's towers. */
  u?: string;
  l?: string;
};

export type Society = {
  id: string;
  name: string;
  fullName?: string | null;
  developer: string;
  sector: string;
  kind: "residential" | "commercial" | "institution";
  pin: [number, number];
  lat: number;
  lon: number;
  /** Where the marker stands; differs from `pin` only when the pin was corrected. */
  marker: [number, number];
  compound: number[];
  towers: Tower[];
  /** Floor-to-floor height, metres. */
  ftf: number;
  /** Height of the tallest block, metres. */
  top: number;
  underConstruction: boolean;
  footprints: "osm" | "traced" | "none";
  floorsLabel?: string;
  facts: Record<string, string>;
  notes: string[];
  coordNote?: string | null;
  sources: Source[];
  dist: { straight: number; road?: number; route?: number[] };
};

export type RoadClass =
  | "m" | "ml" | "t" | "tl" | "p" | "pl" | "s" | "sl" | "r" | "rl"
  | "u" | "v" | "k" | "f";

export type Road = {
  c: RoadClass;
  /** Carriageway width of this OSM way, metres. */
  w: number;
  p: number[];
  n?: string;
  o?: 1;
  /** c = under construction, x = proposed. Absent means existing. */
  s?: "c" | "x";
  b?: 1;
  u?: 1;
};

export type Building = {
  p: number[];
  h: number;
  /** a apartments, c commercial/civic, g generic */
  k: "a" | "c" | "g";
  /** 1 when the height is tagged in OSM rather than nominal */
  m?: 1;
};

export type LanduseKind =
  | "farm" | "wood" | "res" | "com" | "ind" | "build" | "edu" | "green"
  | "park" | "pave" | "water";

export type Landuse = { k: LanduseKind; p: number[] };

export type Rail = {
  k: "metro" | "rail";
  /** e existing, c under construction, x proposed */
  s: "e" | "c" | "x";
  n?: string;
  p: number[];
};

export type Place = { n: string; k: string; x: number; z: number; d: number };

export type Connectivity = {
  name: string;
  status: "existing" | "partial" | "proposed";
  detail: string;
  sources: Source[];
};

/** The ground photograph: Sentinel-2 true colour, reprojected to the frame. */
export type GroundImagery = {
  url: string;
  /** Half-width it covers, metres (the same square as the terrain). */
  extent: number;
  /** Width and height in pixels; row 0 is the north edge. */
  px: number;
  /** Mean colour round its edge: the horizon beyond it. */
  base: string;
  date: string;
  scene: string;
  credit: string;
};

export type DistrictData = {
  meta: {
    origin: { lat: number; lon: number };
    osmTimestamp: string | null;
    core: number;
    attribution: string;
  };
  southDrive: {
    pin: [number, number];
    entry: [number, number];
    lat: number;
    lon: number;
    facts: Record<string, string>;
    sources: Source[];
    pinNote: string;
  };
  connectivity: Connectivity[];
  rings: { r: number; from: number; places: string[] }[];
  societies: Society[];
  terrain: {
    extent: number;
    n: number;
    ref: number;
    min: number;
    max: number;
    h: string;
  };
  roads: Road[];
  buildings: Building[];
  landuse: Landuse[];
  rail: Rail[];
  stations: { n: string; x: number; z: number }[];
  places: Place[];
  /** Named arterials, anchored at their nearest point to the site. */
  roadLabels: { n: string; x: number; z: number; d: number }[];
  /** Present when the build had satellite imagery to work from. */
  ground?: GroundImagery;
  /** Tree canopy read from the imagery: Int16 triples (x dm, z dm, scale x1000), nearest the site first. */
  trees?: { n: number; d: string; note: string };
};

export const RING_LABELS = ["Primary", "Secondary", "Tertiary"] as const;

/* ------------------------------------------------------------------ */
/* loading                                                             */
/* ------------------------------------------------------------------ */

let pending: Promise<District> | null = null;
let ready: District | null = null;
let failed: unknown = null;

/** Suspense-style read: throws the promise until the data has arrived. */
export function readDistrict(): District {
  if (ready) return ready;
  if (failed) throw failed;
  if (!pending) {
    pending = fetch("/data/district.json")
      .then((r) => {
        if (!r.ok) throw new Error(`district data: HTTP ${r.status}`);
        return r.json() as Promise<DistrictData>;
      })
      .then((d) => (ready = new District(d)))
      .catch((e) => {
        failed = e;
        throw e;
      });
  }
  throw pending;
}

type ImageEntry = { img: HTMLImageElement | null; done: boolean; pending: Promise<void> };
const images = new Map<string, ImageEntry>();

/**
 * Suspense-style image read. Resolves to null if the image won't load, so a
 * missing photograph falls back to the painted ground rather than an error.
 */
export function readImage(url: string): HTMLImageElement | null {
  let e = images.get(url);
  if (!e) {
    const img = new Image();
    img.decoding = "async";
    const entry: ImageEntry = { img: null, done: false, pending: Promise.resolve() };
    entry.pending = new Promise<void>((resolve) => {
      img.onload = () => {
        entry.img = img;
        entry.done = true;
        resolve();
      };
      img.onerror = () => {
        entry.done = true;
        resolve();
      };
    });
    img.src = url;
    images.set(url, entry);
    e = entry;
  }
  if (e.done) return e.img;
  throw e.pending;
}

/** Little-endian Int16 values packed as base64. */
export function decodeInt16(b64: string) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}

/* ------------------------------------------------------------------ */
/* terrain                                                             */
/* ------------------------------------------------------------------ */

export class District {
  readonly data: DistrictData;
  /** Heights in metres, row-major, row = z from -extent to +extent. */
  readonly heights: Float32Array;
  readonly n: number;
  readonly extent: number;
  readonly step: number;

  constructor(data: DistrictData) {
    this.data = data;
    const t = data.terrain;
    const dm = decodeInt16(t.h);
    this.heights = new Float32Array(dm.length);
    for (let i = 0; i < dm.length; i++) this.heights[i] = dm[i] / 10;
    this.n = t.n;
    this.extent = t.extent;
    this.step = (2 * t.extent) / (t.n - 1);
  }

  /**
   * Ground height at (x, z), interpolated across the same two triangles per
   * cell that the terrain mesh draws, so anything placed with it sits exactly
   * on the visible surface.
   */
  heightAt(x: number, z: number) {
    const { n, extent, step, heights: h } = this;
    const gx = Math.min(Math.max((x + extent) / step, 0), n - 1.0001);
    const gz = Math.min(Math.max((z + extent) / step, 0), n - 1.0001);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const a = h[j * n + i];
    const b = h[j * n + i + 1];
    const c = h[(j + 1) * n + i];
    const d = h[(j + 1) * n + i + 1];
    // cells split along the b–c diagonal, as buildTerrain() triangulates them
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

export function pairs(flat: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
}

export function centroid(flat: number[]): [number, number] {
  let x = 0;
  let z = 0;
  const n = flat.length / 2;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i];
    z += flat[i + 1];
  }
  return [x / n, z / n];
}

export function formatKm(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(2)} km`;
}

export function ringOf(m: number) {
  if (m < 3000) return 0;
  if (m < 5000) return 1;
  if (m < 8000) return 2;
  return 3;
}
