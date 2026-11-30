"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { decodeInt16, pairs, type District } from "@/lib/district";
import { ModelTrees, splitNearest } from "./Models";
import type { ViewMode } from "@/components/masterplan/types";

/**
 * A crown that isn't a ball: an icosphere pushed in and out by a few lumps and
 * slightly flattened underneath, built once and shared by every instance (each
 * is turned and stretched differently, so no two read the same).
 */
function crownGeometry() {
  // detail 1 (80 faces): thousands are drawn, and the lumps carry the shape
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 1));
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const lumps = [
    new THREE.Vector3(0.8, 0.5, 0.2),
    new THREE.Vector3(-0.6, 0.6, 0.5),
    new THREE.Vector3(0.1, 0.4, -0.9),
    new THREE.Vector3(-0.3, 0.9, -0.3),
    new THREE.Vector3(0.5, -0.2, 0.8),
  ].map((l) => l.normalize());
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 0.82;
    for (const l of lumps) r += Math.max(0, v.dot(l) - 0.55) * 0.55;
    r += Math.sin(v.x * 9.1 + v.z * 5.3) * Math.cos(v.y * 7.7) * 0.05;
    v.multiplyScalar(r);
    if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.4;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Deterministic, so the planting is identical on every load. */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inRing(x: number, z: number, r: [number, number][]) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i];
    const [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const DENSITY: Partial<Record<string, number>> = {
  park: 1 / 170, // trees per m²
  wood: 1 / 120,
  green: 1 / 420,
};
const ROADSIDE = new Set(["t", "p", "s", "r"]);
const CORE = 2000;
const SITE = 75; // South Drive keeps its own palms

/**
 * Trees where the satellite sees canopy (strong in the near infrared, dark in
 * the visible, off the roads, buildings and fields), nearest the site first,
 * plus the arterial verges and medians as Gurugram plants them. Without
 * imagery, OSM's parks and scrub stand in for the canopy. Generic crowns in two
 * instanced draw calls: where trees are, not which trees.
 */
export default function Trees({
  district,
  mode,
  max,
  modelled = false,
  modelMax = 0,
}: {
  district: District;
  mode: ViewMode;
  max: number;
  /** Render mode: the supplied tree models stand on the nearest spots. */
  modelled?: boolean;
  modelMax?: number;
}) {
  const spots = useMemo(() => {
    const rnd = mulberry(1969);
    const out: { x: number; z: number; s: number; scrub: boolean }[] = [];
    // tower footprints and compounds' towers: no trees inside buildings
    const blockers = district.data.societies.flatMap((s) => s.towers.map((t) => pairs(t.p)));
    const blockerBoxes = blockers.map((r) => {
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
      for (const [x, z] of r) {
        a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z);
      }
      return [a, b, c, d] as const;
    });
    const blocked = (x: number, z: number) => {
      if (Math.abs(x) < SITE && Math.abs(z) < SITE) return true;
      for (let i = 0; i < blockers.length; i++) {
        const [a, b, c, d] = blockerBoxes[i];
        if (x < a - 3 || x > b + 3 || z < c - 3 || z > d + 3) continue;
        if (inRing(x, z, blockers[i])) return true;
      }
      return false;
    };

    const canopyData = district.data.trees;
    for (const l of canopyData ? [] : district.data.landuse) {
      const dens = DENSITY[l.k];
      if (!dens) continue;
      const ring = pairs(l.p);
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
      for (const [x, z] of ring) {
        a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z);
      }
      if (b < -CORE || a > CORE || d < -CORE || c > CORE) continue;
      let area = 0;
      for (let i = 0; i < ring.length; i++) {
        const [x1, z1] = ring[i];
        const [x2, z2] = ring[(i + 1) % ring.length];
        area += x1 * z2 - x2 * z1;
      }
      area = Math.abs(area / 2);
      const want = Math.min(900, Math.round(area * dens));
      let tries = want * 4;
      let got = 0;
      while (got < want && tries-- > 0) {
        const x = a + rnd() * (b - a);
        const z = c + rnd() * (d - c);
        if (Math.abs(x) > CORE || Math.abs(z) > CORE) continue;
        if (!inRing(x, z, ring) || blocked(x, z)) continue;
        out.push({ x, z, s: 0.75 + rnd() * 0.6, scrub: l.k === "wood" });
        got++;
      }
    }

    for (const r of district.data.roads) {
      if (!ROADSIDE.has(r.c) || r.s) continue;
      const pts = pairs(r.p);
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[i + 1];
        if (Math.max(Math.abs(x1), Math.abs(z1)) > CORE) continue;
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 4) continue;
        const nx = -(z2 - z1) / len;
        const nz = (x2 - x1) / len;
        for (let t = rnd() * 16; t < len; t += 15 + rnd() * 8) {
          for (const side of [-1, 1]) {
            if (rnd() < 0.3) continue;
            const off = r.w / 2 + 3 + rnd() * 2.5;
            const x = x1 + ((x2 - x1) * t) / len + nx * off * side;
            const z = z1 + ((z2 - z1) * t) / len + nz * off * side;
            if (blocked(x, z)) continue;
            out.push({ x, z, s: 0.85 + rnd() * 0.5, scrub: false });
          }
        }
      }
    }
    // keep a spread when capped, not the first N
    const spread = (list: typeof out, n: number) => {
      if (list.length <= n) return list;
      const keep: typeof out = [];
      const stride = list.length / n;
      for (let i = 0; i < n; i++) keep.push(list[Math.floor(i * stride)]);
      return keep;
    };
    if (!canopyData) return spread(out, max);

    // the verges get up to a third of the budget, the real canopy the rest,
    // taken nearest first as the build ordered it
    const verges = spread(out, Math.round(max * 0.32));
    const a = decodeInt16(canopyData.d);
    const canopy: typeof out = [];
    for (let i = 0; i < canopyData.n && verges.length + canopy.length < max; i++) {
      canopy.push({ x: a[3 * i] / 10, z: a[3 * i + 1] / 10, s: a[3 * i + 2] / 1000, scrub: false });
    }
    return [...verges, ...canopy];
  }, [district, max]);

  // the canopy nearest the site gets the supplied models (in Render); the
  // crowns there shrink to nothing so the two never stand in one spot
  const near = useMemo(() => splitNearest(spots, 560, modelMax), [spots, modelMax]);
  const nearSpots = useMemo(() => spots.filter((_, i) => near.has(i)), [spots, near]);

  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  const crownGeo = useMemo(() => crownGeometry(), []);
  useEffect(() => () => crownGeo.dispose(), [crownGeo]);

  useEffect(() => {
    const t = trunk.current;
    const c = crown.current;
    if (!t || !c) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const col = new THREE.Color();
    const rnd = mulberry(77);
    // October in Gurugram: neem, kikar and peepal under a film of dust
    const greens = ["#3e5129", "#475a2d", "#4f6131", "#3a4826", "#55613a", "#5b6640", "#44552f"];
    spots.forEach((p, i) => {
      const g = district.heightAt(p.x, p.z);
      const gone = modelled && near.has(i) ? 0 : 1;
      const h = (p.scrub ? 4.2 : 7.5) * p.s * gone + 1e-4;
      const r = (p.scrub ? 2.1 : 3.4) * p.s;
      q.setFromAxisAngle(v.set(0, 1, 0), rnd() * Math.PI * 2);
      m.compose(v.set(p.x, g + h * 0.32, p.z), q, sc.set(1, h * 0.64, 1));
      t.setMatrixAt(i, m);
      m.compose(
        v.set(p.x, g + h * 0.72, p.z),
        q,
        sc.set(r * (0.9 + rnd() * 0.2), r * (0.72 + rnd() * 0.25), r * (0.9 + rnd() * 0.2)).multiplyScalar(gone + 1e-4),
      );
      c.setMatrixAt(i, m);
      col.set(greens[Math.floor(rnd() * greens.length)]);
      col.offsetHSL(0, 0, (rnd() - 0.5) * 0.06);
      c.setColorAt(i, col);
    });
    t.instanceMatrix.needsUpdate = true;
    c.instanceMatrix.needsUpdate = true;
    if (c.instanceColor) c.instanceColor.needsUpdate = true;
    t.computeBoundingSphere();
    c.computeBoundingSphere();
  }, [spots, district, modelled, near]);

  const night = mode === "night";
  const study = mode === "massing" || mode === "plan";
  if (!spots.length) return null;

  // hidden rather than unmounted in plan mode, so the instance matrices survive
  return (
    <group visible={mode !== "plan"}>
      {modelMax > 0 && <ModelTrees district={district} spots={nearSpots} visible={modelled} />}
      <instancedMesh ref={trunk} args={[undefined, undefined, spots.length]} raycast={() => null}>
        {/* open-ended: the top is inside the crown, the foot in the ground */}
        <cylinderGeometry args={[0.16, 0.26, 1, 5, 1, true]} />
        <meshStandardMaterial color={night ? "#2c2823" : study ? "#6f6a60" : "#6b5a43"} roughness={0.95} />
      </instancedMesh>
      {/* thousands of canopies: no shadow casting, ambient occlusion grounds them */}
      <instancedMesh ref={crown} args={[crownGeo, undefined, spots.length]} receiveShadow raycast={() => null}>
        <meshStandardMaterial
          color={night ? "#33403a" : study ? "#8d887c" : "#ffffff"}
          roughness={0.9}
          metalness={0}
        />
      </instancedMesh>
    </group>
  );
}
