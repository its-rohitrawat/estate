"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { SITE } from "@/lib/siteModel";

function courtUmbrellas() {
  const west = SITE.plots.filter((p) => p.block === "A" || p.block === "B");
  const middle = SITE.plots.filter((p) => p.block === "E");
  if (!middle.length || !west.length) return [];
  // the court runs the way the middle row does
  const a = middle[0].c;
  const b = middle[middle.length - 1].c;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const side = [-dir[1], dir[0]];
  let seed = 41;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const out: { x: number; y: number; z: number; tilt: number; turn: number; red: number }[] = [];
  for (const m of middle) {
    // the court's centre opposite this unit: halfway to the nearest west unit
    let best = west[0];
    let bd = Infinity;
    for (const w of west) {
      const d = Math.hypot(w.c[0] - m.c[0], w.c[1] - m.c[1]);
      if (d < bd) {
        bd = d;
        best = w;
      }
    }
    const cx = (m.c[0] + best.c[0]) / 2;
    const cz = (m.c[1] + best.c[1]) / 2;
    for (let k = 0; k < 6; k++) {
      const along = (k - 2.5) * 1.6 + (rnd() - 0.5) * 0.8;
      const across = (rnd() - 0.5) * 4.5;
      out.push({
        x: cx + dir[0] * along + side[0] * across,
        z: cz + dir[1] * along + side[1] * across,
        y: 5.6 + rnd() * 2.2,
        tilt: (rnd() - 0.5) * 0.5,
        turn: rnd() * Math.PI * 2,
        red: rnd(),
      });
    }
  }
  return out;
}

const SPOTS = courtUmbrellas();

/**
 * The "umbrella sky" the central-court renders hang over the court between
 * the west row (A and B) and the middle row (E): open red umbrellas strung at
 * five to eight metres. Positions follow the court the drawing leaves between
 * those rows; the count and scatter are the renders' impression, not a survey.
 */
export default function UmbrellaSky({ night }: { night: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  const spots = SPOTS;

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    spots.forEach((s, i) => {
      e.set(s.tilt, s.turn, s.tilt * 0.6);
      q.setFromEuler(e);
      mat.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(1, 1, 1));
      m.setMatrixAt(i, mat);
      col.set(s.red < 0.75 ? "#b3313d" : "#c7454f");
      m.setColorAt(i, col);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [spots]);

  if (!spots.length) return null;
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, spots.length]} castShadow raycast={() => null}>
      {/* an open umbrella: a shallow cone, canopy up */}
      <coneGeometry args={[0.85, 0.34, 10, 1, true]} />
      <meshStandardMaterial
        color="#ffffff"
        roughness={0.7}
        side={THREE.DoubleSide}
        emissive={night ? "#3a0c10" : "#000000"}
      />
    </instancedMesh>
  );
}
