"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { SITE, type Vec2 } from "@/lib/siteModel";
import { pointInPoly } from "./geometry";

/** Deterministic jitter, so the planting is the same on every load. */
function rnd(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const FRONDS = 14;

/**
 * One palm frond along +Y, 0 to 1: a blade folded into a shallow V along its
 * rib, widest a third of the way out, arching outward and down toward the tip
 * (local +X becomes outward-and-down once the frond is tilted). Instance
 * scaling (0.2 L, L, 0.2 L) sizes it.
 */
function frondGeometry() {
  const SEG = 10;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    const w = 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.75) * (1 - t * 0.35);
    const bend = 2.2 * t * t; // in the scaled-down X, so ~0.45 L at the tip
    const fold = w * 0.35; // edges sit a little below the rib
    pos.push(bend, t, 0); // rib
    pos.push(bend + fold, t, -w); // one edge
    pos.push(bend + fold, t, w); // the other
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 3, b = (i + 1) * 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1); // one half
    idx.push(a, a + 2, b, a + 2, b + 2, b); // the other
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Palms along the drives and around the site edge, as the aerial render has
 * them. Two instanced meshes carry the lot, so ~80 trees cost two draw calls.
 */
export default function Planting({ lit }: { lit: boolean }) {
  const { trunks, fronds, count } = useMemo(() => {
    const spots: { x: number; z: number; h: number }[] = [];
    const tooClose = (x: number, z: number, min: number) =>
      spots.some((s) => Math.hypot(s.x - x, s.z - z) < min);
    const onPlot = (x: number, z: number) =>
      SITE.plots.some((p) => pointInPoly(x, z, p.poly));

    // along the long drives
    const drives = SITE.roads
      .filter((r) => !r.closed && r.pts.length >= 2)
      .map((r) => r.pts as Vec2[]);

    let seed = 1;
    for (const pts of drives) {
      let carried = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[i + 1];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 1) continue;
        const nx = -(z2 - z1) / len;
        const nz = (x2 - x1) / len;
        for (let d = carried; d < len; d += 11.5) {
          const t = d / len;
          const side = rnd(seed++) > 0.5 ? 1 : -1;
          const off = 2.6 + rnd(seed++) * 1.4;
          const x = x1 + (x2 - x1) * t + nx * off * side;
          const z = z1 + (z2 - z1) * t + nz * off * side;
          if (onPlot(x, z) || tooClose(x, z, 7)) continue;
          spots.push({ x, z, h: 6.4 + rnd(seed++) * 3.2 });
          carried = d + 11.5 - len;
        }
      }
    }

    // a treeline round the edge, so the site sits in something
    const b = SITE.meta.drawnBounds;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const R = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
    for (let i = 0; i < 38; i++) {
      const a = (i / 38) * Math.PI * 2;
      const r = R + 12 + rnd(seed++) * 26;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r * 0.86;
      spots.push({ x, z, h: 7 + rnd(seed++) * 4.5 });
    }

    const trunkM: THREE.Matrix4[] = [];
    const frondM: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);

    spots.forEach((s, i) => {
      const lean = (rnd(i * 3.1) - 0.5) * 0.16;
      const m = new THREE.Matrix4();
      e.set(lean, rnd(i * 7.7) * Math.PI, lean * 0.6);
      q.setFromEuler(e);
      m.compose(v.set(s.x, s.h / 2, s.z), q, new THREE.Vector3(1, s.h, 1));
      trunkM.push(m);

      for (let f = 0; f < FRONDS; f++) {
        const a = (f / FRONDS) * Math.PI * 2 + rnd(i * 5.3) * 2;
        const droop = 0.95 + rnd(i * 11 + f) * 0.5;
        const L = s.h * (0.42 + rnd(i * 13 + f) * 0.16);
        const fm = new THREE.Matrix4();
        e.set(0, 0, -droop);
        q.setFromEuler(e);
        const ry = new THREE.Matrix4().makeRotationY(a);
        fm.compose(v.set(0, 0, 0), q, new THREE.Vector3(L * 0.2, L, L * 0.2));
        fm.premultiply(ry);
        fm.premultiply(
          new THREE.Matrix4().makeTranslation(s.x, s.h - 0.1, s.z),
        );
        frondM.push(fm);
      }
    });

    void one;
    return { trunks: trunkM, fronds: frondM, count: spots.length };
  }, []);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const frondRef = useRef<THREE.InstancedMesh>(null);
  const frondGeo = useMemo(() => frondGeometry(), []);
  useEffect(() => () => frondGeo.dispose(), [frondGeo]);

  useEffect(() => {
    const t = trunkRef.current;
    const f = frondRef.current;
    if (t) {
      trunks.forEach((m, i) => t.setMatrixAt(i, m));
      t.instanceMatrix.needsUpdate = true;
    }
    if (f) {
      fronds.forEach((m, i) => f.setMatrixAt(i, m));
      f.instanceMatrix.needsUpdate = true;
    }
  }, [trunks, fronds]);

  if (!count) return null;

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trunks.length]}
        castShadow
      >
        <cylinderGeometry args={[0.13, 0.24, 1, 6]} />
        <meshStandardMaterial
          color={lit ? "#7d6a4e" : "#3a352d"}
          roughness={0.92}
          metalness={0}
        />
      </instancedMesh>

      <instancedMesh
        ref={frondRef}
        args={[frondGeo, undefined, fronds.length]}
        castShadow
      >
        {/* date palm green under Gurugram dust; both faces, as a leaf has */}
        <meshStandardMaterial
          color={lit ? "#4c6236" : "#22322a"}
          roughness={0.75}
          metalness={0}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}
