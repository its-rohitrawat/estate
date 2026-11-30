"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";

const A = new THREE.Vector3();
const B = new THREE.Vector3();

/**
 * A label laid along a direction on the ground — a road's name along the
 * road — turned every frame to follow it on screen and kept the right way up.
 * `dir` is the road's direction in plan (x, z), unit length.
 */
export function AlongLabel({
  pos,
  dir,
  className,
  outerRef,
  outerClassName = "",
  zIndexRange = [9, 2],
  children,
}: {
  pos: [number, number, number];
  dir: [number, number];
  className: string;
  /** For the declutter pass: the element it measures and hides. */
  outerRef?: (el: HTMLElement | null) => void;
  outerClassName?: string;
  zIndexRange?: [number, number];
  children: React.ReactNode;
}) {
  const inner = useRef<HTMLSpanElement>(null);
  const last = useRef(999);
  const size = useThree((s) => s.size);
  useFrame(({ camera }) => {
    const el = inner.current;
    if (!el) return;
    A.set(pos[0] - dir[0] * 25, pos[1], pos[2] - dir[1] * 25).project(camera);
    B.set(pos[0] + dir[0] * 25, pos[1], pos[2] + dir[1] * 25).project(camera);
    let deg = (Math.atan2(-(B.y - A.y) * size.height, (B.x - A.x) * size.width) * 180) / Math.PI;
    if (deg > 90) deg -= 180;
    else if (deg < -90) deg += 180;
    if (Math.abs(deg - last.current) > 0.4) {
      el.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      last.current = deg;
    }
  });
  return (
    <Html position={pos} center zIndexRange={zIndexRange} style={{ pointerEvents: "none" }}>
      <span ref={outerRef} className={`block ${outerClassName}`}>
        <span ref={inner} className={`block whitespace-nowrap ${className}`}>
          {children}
        </span>
      </span>
    </Html>
  );
}

/** The nearest point on a set of polylines, and the direction there. */
export function nearestOnLines(x: number, z: number, lines: number[][]) {
  let best = { d: Infinity, x, z, dx: 1, dz: 0 };
  for (const p of lines) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
      const vx = bx - ax, vz = bz - az;
      const L2 = vx * vx + vz * vz;
      if (L2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
      const qx = ax + vx * t, qz = az + vz * t;
      const d = Math.hypot(x - qx, z - qz);
      if (d < best.d) {
        const L = Math.sqrt(L2);
        best = { d, x: qx, z: qz, dx: vx / L, dz: vz / L };
      }
    }
  }
  return best;
}
