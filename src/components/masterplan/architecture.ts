import * as THREE from "three";
import { FLOOR_H, SITE, type Plot, type Vec2 } from "@/lib/siteModel";

/*
 * South Drive's architecture, built on the drawing's plot polygons to the
 * design the project's renders show (incoming/renders, from the project's
 * visualisations):
 *
 *  - Units within a row (frontage 5-6 m, both short ends open): a white portal
 *    frame on each open end — two deep fins and a top beam standing above the
 *    roof, staggered unit to unit — framing a fully glazed showroom front,
 *    with a white fascia and a blank sign board over the shopfront.
 *  - Row ends and corners: a "barcode" curtain wall (dark mullions at
 *    irregular spacing, white and clear panels) over a recessed, glazed ground
 *    floor, with white corner trims, coping and a tall blank banner board.
 *  - Shared walls between units carry no facade.
 *
 * Footprints, floor counts and the 3.5 m floor-to-floor are the drawing's;
 * nothing here changes a plot's size, height or number of storeys. Sign
 * boards are blank: the renders' shop names are placeholders, not tenants.
 */

export type Arch = {
  /** Glass of every kind, one atlas: curtain wall, showroom, shopfront. */
  glass: THREE.BufferGeometry;
  /** White frames, fins, fascias, coping, soffits, party walls. */
  trim: THREE.BufferGeometry;
  /** Blank sign boards. */
  signs: THREE.BufferGeometry;
  /** Rooftop terrace umbrellas, as the renders show on every roof. */
  fabric: THREE.BufferGeometry;
};

/** One atlas tile spans this many metres of facade, one storey tall. */
export const TILE_W = 6;
export const TILE = { curtain: 0, showroom: 1, shopfront: 2 } as const;
const TILES = 3;

type V3 = THREE.Vector3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

class Builder {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];

  /** A quad, wound so its front faces `n`. */
  quad(p: [V3, V3, V3, V3], n: V3, uv: [number, number][]) {
    const c = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0]));
    let order = [0, 1, 2, 3];
    if (c.dot(n) < 0) order = [0, 3, 2, 1];
    const base = this.pos.length / 3;
    for (const i of order) {
      this.pos.push(p[i].x, p[i].y, p[i].z);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(uv[i][0], uv[i][1]);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** A box from corner `o` along three orthogonal edge vectors; UVs in metres. */
  box(o: V3, u: V3, v: V3, w: V3, skipBottom = true) {
    const lu = u.length(), lv = v.length(), lw = w.length();
    const nu = u.clone().normalize(), nv = v.clone().normalize(), nw = w.clone().normalize();
    const P = (a: number, b: number, c: number) =>
      o.clone().addScaledVector(u, a).addScaledVector(v, b).addScaledVector(w, c);
    const faces: [V3[], V3, number, number][] = [
      [[P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], nw, lu, lv],
      [[P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0)], nw.clone().negate(), lu, lv],
      [[P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)], nu, lw, lv],
      [[P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], nu.clone().negate(), lw, lv],
      [[P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 1, 0)], nv, lu, lw],
    ];
    if (!skipBottom) faces.push([[P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], nv.clone().negate(), lu, lw]);
    for (const [q, n, a, b] of faces) {
      this.quad(q as [V3, V3, V3, V3], n, [[0, 0], [a, 0], [a, b], [0, b]]);
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/* ------------------------------------------------------------------ */
/* which edges are shared                                              */
/* ------------------------------------------------------------------ */

const dist2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Length of segment cd lying on segment ab (collinear within `tol`). */
function overlap(a: Vec2, b: Vec2, c: Vec2, d: Vec2, tol = 0.08) {
  const L = dist2(a, b);
  if (L < 1e-6) return 0;
  const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
  const off = (p: Vec2) => Math.abs((p[0] - a[0]) * tz - (p[1] - a[1]) * tx);
  if (off(c) > tol || off(d) > tol) return 0;
  const s = (p: Vec2) => (p[0] - a[0]) * tx + (p[1] - a[1]) * tz;
  const lo = Math.max(0, Math.min(s(c), s(d)));
  const hi = Math.min(L, Math.max(s(c), s(d)));
  return Math.max(0, hi - lo);
}

/** Per plot, per edge: is it a party wall (at least half of it shared)? */
export const PARTY: Map<string, boolean[]> = (() => {
  const out = new Map<string, boolean[]>();
  for (const p of SITE.plots) {
    const flags = p.poly.map((a, i) => {
      const b = p.poly[(i + 1) % p.poly.length];
      const L = dist2(a, b);
      let shared = 0;
      for (const q of SITE.plots) {
        if (q.id === p.id || q.block === "S" || p.block === "S") continue;
        q.poly.forEach((c, j) => {
          shared += overlap(a, b, c, q.poly[(j + 1) % q.poly.length]);
        });
      }
      return shared >= 0.5 * L;
    });
    out.set(p.id, flags);
  }
  return out;
})();

/** Deterministic per-plot variety. */
function hash(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/* ------------------------------------------------------------------ */
/* the building                                                        */
/* ------------------------------------------------------------------ */

const FASCIA = 3.9; // underside of the first floor's white band
const PARAPET = 0.75;

export function buildArchitecture(plot: Plot): Arch {
  const glass = new Builder();
  const trim = new Builder();
  const signs = new Builder();
  const fabric = new Builder();
  const H = plot.floors * FLOOR_H;
  const party = PARTY.get(plot.id) ?? plot.poly.map(() => false);
  const [cx, cz] = plot.c;
  const r = hash(plot.id);
  const up = V(0, 1, 0);

  plot.poly.forEach((a, i) => {
    const b = plot.poly[(i + 1) % plot.poly.length];
    const L = dist2(a, b);
    if (L < 0.3) return;
    const t = V((b[0] - a[0]) / L, 0, (b[1] - a[1]) / L);
    let n = V(t.z, 0, -t.x);
    const mid = V((a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz);
    if (n.dot(mid) < 0) n = n.negate();
    const A = V(a[0], 0, a[1]);
    /** A point `s` along the edge, `d` out from it, `y` up. */
    const P = (s: number, d: number, y: number) => A.clone().addScaledVector(t, s).addScaledVector(n, d).setY(y);

    if (party[i]) {
      // shared with the neighbour: a plain wall, seen only when a unit is
      // lifted or the rows filter fades its neighbour
      trim.quad([P(0, 0, 0), P(L, 0, 0), P(L, 0, H), P(0, 0, H)], n, [[0, 0], [L, 0], [L, H], [0, H]]);
      trim.box(P(0, -0.25, H), t.clone().multiplyScalar(L), up.clone().multiplyScalar(PARAPET), n.clone().multiplyScalar(0.25));
      return;
    }

    const prevParty = party[(i - 1 + party.length) % party.length];
    const nextParty = party[(i + 1) % party.length];
    const unit = prevParty && nextParty && L < 8.5;
    const u0 = (r * 7.3 + i * 1.7) % TILE_W; // where the pattern starts on this face

    /** Glass from s0 to s1, depth d, storey by storey from y0 to y1, on an atlas tile. */
    const glaze = (s0: number, s1: number, d: number, y0: number, y1: number, tile: (f: number) => number) => {
      for (let f = Math.floor(y0 / FLOOR_H); f * FLOOR_H < y1 - 1e-3; f++) {
        const lo = Math.max(y0, f * FLOOR_H);
        const hi = Math.min(y1, (f + 1) * FLOOR_H);
        if (hi - lo < 0.05) continue;
        const k = tile(f);
        const v = (y: number) => 1 - (k + 1 - (y - f * FLOOR_H) / FLOOR_H) / TILES;
        const U = (s: number) => (u0 + s) / TILE_W;
        glass.quad([P(s0, d, lo), P(s1, d, lo), P(s1, d, hi), P(s0, d, hi)], n, [
          [U(s0), v(lo)], [U(s1), v(lo)], [U(s1), v(hi)], [U(s0), v(hi)],
        ]);
      }
    };

    if (unit) {
      // --- a unit front: portal frame round a showroom ---
      const fin = 0.38;
      const proj = 0.85 + ((r * 3 + i) % 1) * 0.6; // the frames stagger in and out
      const rise = 1.1 + ((r * 5 + i * 0.37) % 1) * 1.1; // and up and down
      const T = (len: number) => t.clone().multiplyScalar(len);
      const N = (len: number) => n.clone().multiplyScalar(len);
      const Y = (len: number) => up.clone().multiplyScalar(len);
      trim.box(P(0, -0.3, 0), T(fin), Y(H + rise), N(0.3 + proj));
      trim.box(P(L - fin, -0.3, 0), T(fin), Y(H + rise), N(0.3 + proj));
      trim.box(P(fin, -0.3, H + rise - 0.62), T(L - 2 * fin), Y(0.62), N(0.3 + proj));
      // the white band over the shopfront, and the slab edge at each floor
      trim.box(P(fin, -0.3, 3.25), T(L - 2 * fin), Y(0.55), N(0.55));
      // glass: shopfront below, showroom floors above, set back in the frame
      glaze(fin, L - fin, -0.28, 0, 3.25, () => TILE.shopfront);
      glaze(fin, L - fin, -0.28, 3.8, H, () => TILE.showroom);
      // coping behind the frame
      trim.box(P(fin, -0.3, H), T(L - 2 * fin), Y(PARAPET * 0.6), N(0.02));
      // blank sign over the door, and a small board on each floor above
      const w = Math.min(2.6, (L - 2 * fin) * 0.55);
      const s0 = (L - w) / 2;
      signs.box(P(s0, 0.25, 3.33), T(w), Y(0.4), N(0.04));
      for (let f = 1; f < plot.floors; f++) {
        const bw = Math.min(1.3, (L - 2 * fin) * 0.32);
        signs.box(P((L - bw) / 2, -0.27, f * FLOOR_H + 2.55), T(bw), Y(0.42), N(0.03));
      }
    } else {
      // --- a row end or corner: barcode curtain wall over a recessed ground floor ---
      const trimW = 0.42;
      const recess = 0.9;
      const T = (len: number) => t.clone().multiplyScalar(len);
      const N = (len: number) => n.clone().multiplyScalar(len);
      const Y = (len: number) => up.clone().multiplyScalar(len);
      // white corner trims, full height, standing a little proud
      trim.box(P(0, -recess, 0), T(trimW), Y(H + PARAPET), N(recess + 0.16));
      trim.box(P(L - trimW, -recess, 0), T(trimW), Y(H + PARAPET), N(recess + 0.16));
      // the band and soffit where the upper floors oversail the shopfronts
      trim.box(P(trimW, -recess, FLOOR_H), T(L - 2 * trimW), Y(FASCIA - FLOOR_H), N(recess + 0.12));
      // coping
      trim.box(P(0, -0.3, H), T(L), Y(PARAPET), N(0.45));
      glaze(trimW, L - trimW, -recess, 0, FLOOR_H, () => TILE.shopfront);
      glaze(trimW, L - trimW, 0.01, FASCIA, H, () => TILE.curtain);
      // a blank sign on the band
      const w = Math.min(4.2, (L - 2 * trimW) * 0.45);
      signs.box(P((L - w) / 2, 0.13, FLOOR_H + 0.06), T(w), Y(FASCIA - FLOOR_H - 0.12), N(0.04));
      // and the tall banner board the renders hang on long end facades
      if (L > 9) {
        const s = r > 0.5 ? trimW + 0.25 : L - trimW - 1.15;
        signs.box(P(s, 0.02, 7.2), T(0.9), Y(7.4), N(0.12));
      }
    }
  });

  // a rooftop umbrella, as the renders show on the terraces
  if (plot.block !== "S") {
    const ux = cx + (r - 0.5) * 2;
    const uz = cz + ((r * 7) % 1 - 0.5) * 2;
    const top = H + 2.4;
    const R = 1.25;
    const seg = 10;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2;
      const a1 = ((k + 1) / seg) * Math.PI * 2;
      const p0 = V(ux, top + 0.42, uz);
      const p1 = V(ux + Math.cos(a0) * R, top, uz + Math.sin(a0) * R);
      const p2 = V(ux + Math.cos(a1) * R, top, uz + Math.sin(a1) * R);
      const nn = new THREE.Vector3().subVectors(p1, p0).cross(new THREE.Vector3().subVectors(p2, p0)).normalize();
      if (nn.y < 0) nn.negate();
      fabric.quad([p0, p1, p2, p0.clone()], nn, [[0.5, 1], [0, 0], [1, 0], [0.5, 1]]);
    }
    fabric.box(V(ux - 0.03, H, uz - 0.03), V(0.06, 0, 0), V(0, 2.45, 0), V(0, 0, 0.06));
  }

  return { glass: glass.geometry(), trim: trim.geometry(), signs: signs.geometry(), fabric: fabric.geometry() };
}

/**
 * Plots drawn at ground level only. The drawing puts S02 almost wholly inside
 * S01 (34.9 of its 35.0 m²), with the "UNDER GROUND STP" label in S01 and the
 * "UTILITY" label in S02: S01 is read as the yard over the underground
 * treatment plant, S02 as the utility building standing in it.
 */
export const AT_GRADE = new Set(["S01"]);
