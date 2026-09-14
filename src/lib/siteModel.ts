import raw from "./site-model.json";

export type Vec2 = [number, number];

export type Plot = {
  /** Plot code as drawn on the site plan, e.g. "A01". */
  id: string;
  /** Closed ring, counter-clockwise, in metres on the ground plane (x, z). */
  poly: Vec2[];
  /** Plot area in m², from the drawing. */
  area: number;
  /** Centroid (x, z). */
  c: Vec2;
  /** Row the plot belongs to: A–E, or S for the service parcels. */
  block: string;
  use: "SCO" | "Service";
  floors: number;
};

export type Road = { pts: Vec2[]; closed: boolean };
export type Note = { t: string; p: Vec2 };

export type SiteModel = {
  meta: {
    source: string;
    extractedBy: string;
    units: string;
    rotationDeg: number;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    plotCount: number;
    totalPlotAreaM2: number;
    blocks: string[];
    /** Extent of everything drawn, plots plus road runs — what the camera frames. */
    drawnBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  };
  plots: Plot[];
  roads: Road[];
  notes: Note[];
};

export const SITE = raw as unknown as SiteModel;

/** Floor-to-floor height used for the massing, in metres. */
export const FLOOR_H = 3.5;

export const siteWidth = SITE.meta.bounds.maxX - SITE.meta.bounds.minX;
export const siteDepth = SITE.meta.bounds.maxZ - SITE.meta.bounds.minZ;

const db = SITE.meta.drawnBounds;
export const drawnWidth = db.maxX - db.minX;
export const drawnDepth = db.maxZ - db.minZ;

export const BLOCK_LABELS: Record<string, string> = {
  A: "Block A",
  B: "Block B",
  C: "Block C",
  D: "Block D",
  E: "Block E",
  S: "Service",
};

export type BlockSummary = {
  block: string;
  label: string;
  count: number;
  area: number;
  minArea: number;
  maxArea: number;
  floors: number;
};

export const BLOCKS: BlockSummary[] = SITE.meta.blocks.map((block) => {
  const plots = SITE.plots.filter((p) => p.block === block);
  const areas = plots.map((p) => p.area);
  return {
    block,
    label: BLOCK_LABELS[block] ?? block,
    count: plots.length,
    area: Math.round(areas.reduce((a, b) => a + b, 0) * 10) / 10,
    minArea: Math.min(...areas),
    maxArea: Math.max(...areas),
    floors: plots[0]?.floors ?? 0,
  };
});

const sco = SITE.plots.filter((p) => p.use === "SCO");

export const SITE_STATS = {
  plots: SITE.meta.plotCount,
  scoPlots: sco.length,
  blocks: SITE.meta.blocks.filter((b) => b !== "S").length,
  plotArea: SITE.meta.totalPlotAreaM2,
  /** Saleable envelope if every SCO plot is built to its licensed storeys. */
  builtUp: Math.round(sco.reduce((a, p) => a + p.area * p.floors, 0)),
  smallest: Math.min(...sco.map((p) => p.area)),
  largest: Math.max(...sco.map((p) => p.area)),
  siteWidth: Math.round(siteWidth),
  siteDepth: Math.round(siteDepth),
  /** Site extent in acres, from the drawn extent rather than the licence. */
  extentAcres: Math.round(((siteWidth * siteDepth) / 4046.86) * 10) / 10,
  roadRuns: SITE.roads.length,
};

export const plotById = (id: string) => SITE.plots.find((p) => p.id === id);

/** Notes on the drawing that name a road, kept for the plan-mode annotations. */
export const ROAD_NOTES = SITE.notes.filter((n) =>
  /ROAD|PASSAGE|ENTRY/.test(n.t),
);
export const SITE_NOTES = SITE.notes.filter((n) => !/ROAD|PASSAGE/.test(n.t));
