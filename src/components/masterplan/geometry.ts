import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FLOOR_H, type Plot, type Road, type Vec2 } from "@/lib/siteModel";

/**
 * ExtrudeGeometry works in the shape's XY plane and extrudes along +Z, so the
 * ring is fed in as (x, -z) and the result rotated onto the ground plane. Base
 * ends up at y = 0, roof at y = height.
 */
export function extrudePlot(poly: Vec2[], height: number) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Horizontal lines at every floor level plus the roof edge, in unit height —
 * the building is modelled 1 tall and scaled, so plan mode can flatten
 * everything with a single group scale.
 */
export function floorLines(poly: Vec2[], floors: number) {
  const pos: number[] = [];
  const levels: number[] = [];
  for (let f = 1; f <= floors; f++) levels.push(f / floors);

  for (const y of levels) {
    for (let i = 0; i < poly.length; i++) {
      const [x1, z1] = poly[i];
      const [x2, z2] = poly[(i + 1) % poly.length];
      pos.push(x1, y, z1, x2, y, z2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/** The plot boundary as drawn, sitting just above the ground plane. */
export function ringLines(poly: Vec2[], y = 0.05) {
  const pos: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    pos.push(x1, y, z1, x2, y, z2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/** One merged LineSegments geometry for the whole road network. */
export function roadLines(roads: Road[], y = 0.04) {
  const pos: number[] = [];
  for (const r of roads) {
    const pts = r.pts;
    const n = r.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[(i + 1) % pts.length];
      pos.push(x1, y, z1, x2, y, z2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/**
 * Window bands for night mode: a thin emissive strip inset into each face at
 * every storey. Cheap stand-in for a facade, and it is what makes the massing
 * read as occupied rather than as a block.
 */
export function windowBands(poly: Vec2[], floors: number) {
  const geos: THREE.BufferGeometry[] = [];
  const inset = 0.07;
  const band = 0.5 / floors;
  // Ring winding out of the drawing is not reliable, so the outward direction is
  // decided against the centroid rather than assumed from the vertex order.
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
  const cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  for (let f = 0; f < floors; f++) {
    const y = (f + 0.5) / floors;
    for (let i = 0; i < poly.length; i++) {
      const [x1, z1] = poly[i];
      const [x2, z2] = poly[(i + 1) % poly.length];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 2) continue;
      const g = new THREE.PlaneGeometry(len * 0.88, band);
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      let nx = dz / len;
      let nz = -dx / len;
      if ((mx - cx) * nx + (mz - cz) * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      g.rotateY(Math.atan2(nx, nz));
      g.translate(mx + nx * inset, y, mz + nz * inset);
      geos.push(g);
    }
  }
  if (!geos.length) return null;
  // one merged strip per plot, so night mode does not cost 780 draw calls
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

export function plotHeight(p: Plot) {
  return p.floors * FLOOR_H;
}

/** Metres of facade covered by one width of the facade texture. */
export const FACADE_TILE_M = 24;
/** Storeys represented by the full height of the facade texture. */
export const FACADE_TILE_FLOORS = 5;

function outwardNormal(poly: Vec2[], i: number) {
  const [x1, z1] = poly[i];
  const [x2, z2] = poly[(i + 1) % poly.length];
  const len = Math.hypot(x2 - x1, z2 - z1) || 1;
  let nx = (z2 - z1) / len;
  let nz = -(x2 - x1) / len;
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
  const cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  if ((mx - cx) * nx + (mz - cz) * nz < 0) {
    nx = -nx;
    nz = -nz;
  }
  return { nx, nz, len };
}

/**
 * Facade walls as one quad per plot edge, with UVs laid out so the facade
 * texture keeps a constant real-world scale whatever the edge length, and so
 * v = 0 sits at street level. A shorter building samples the bottom of the same
 * image, which is where the retail ground floor lives.
 */
export function buildingWalls(poly: Vec2[], height: number, floors: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const vTop = floors / FACADE_TILE_FLOORS;

  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const { nx, nz, len } = outwardNormal(poly, i);
    const uTop = len / FACADE_TILE_M;

    // two triangles, wound so the outward normal faces the viewer
    const a = [x1, 0, z1];
    const b = [x2, 0, z2];
    const c = [x2, height, z2];
    const d = [x1, height, z1];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    uv.push(0, 0, uTop, 0, uTop, vTop, 0, 0, uTop, vTop, 0, vTop);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

/** A parapet band standing above the roof slab, as the renders have. */
export function parapetRing(poly: Vec2[], y: number, h = 0.75) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const { nx, nz, len } = outwardNormal(poly, i);
    const a = [x1, y, z1];
    const b = [x2, y, z2];
    const c = [x2, y + h, z2];
    const d = [x1, y + h, z1];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    const u = len / 4;
    uv.push(0, 0, u, 0, u, 1, 0, 0, u, 1, 0, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/** Horizontal slab filling a ring, with UVs in metres / `tileM`. */
export function slab(poly: Vec2[], tileM = 8) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / tileM;
    uv[i * 2 + 1] = p.getZ(i) / tileM;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Convex hull of a point set — used for the site's paved apron. */
export function convexHull(pts: Vec2[]): Vec2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: Vec2, a: Vec2, b: Vec2) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Vec2[]) => {
    const out: Vec2[] = [];
    for (const q of list) {
      while (
        out.length >= 2 &&
        cross(out[out.length - 2], out[out.length - 1], q) <= 0
      )
        out.pop();
      out.push(q);
    }
    return out;
  };
  const lower = half(p);
  const upper = half([...p].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Grow a convex ring outward from its centroid. */
export function expandRing(poly: Vec2[], by: number): Vec2[] {
  const cx = poly.reduce((a, q) => a + q[0], 0) / poly.length;
  const cz = poly.reduce((a, q) => a + q[1], 0) / poly.length;
  return poly.map(([x, z]) => {
    const d = Math.hypot(x - cx, z - cz) || 1;
    return [x + ((x - cx) / d) * by, z + ((z - cz) / d) * by] as Vec2;
  });
}

export function pointInPoly(x: number, z: number, poly: Vec2[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)
      inside = !inside;
  }
  return inside;
}

/** Stroke a polyline into a flat ribbon — used for kerbs. */
export function ribbon(paths: Vec2[][], width: number, y: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const h = width / 2;
  for (const pts of paths) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.4) continue;
      const px = (-(z2 - z1) / len) * h;
      const pz = ((x2 - x1) / len) * h;
      const a = [x1 + px, y, z1 + pz];
      const b = [x2 + px, y, z2 + pz];
      const c = [x2 - px, y, z2 - pz];
      const d = [x1 - px, y, z1 - pz];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let k = 0; k < 6; k++) nor.push(0, 1, 0);
      const u = len / 2;
      uv.push(0, 0, u, 0, u, 1, 0, 0, u, 1, 0, 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/** A flat disc ring, for planting beds. */
export function discRing(
  cx: number,
  cz: number,
  r: number,
  wobble = 0.18,
): Vec2[] {
  const n = 18;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 - wobble / 2 + wobble * (0.5 + 0.5 * Math.sin(i * 2.7)));
    out.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
  }
  return out;
}
