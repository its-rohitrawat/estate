"use client";

import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * Screen-space label collision. Every callout registers its anchor and a
 * priority; once every other frame the labels are projected, placed in
 * priority order, and any that would overlap one already placed fade out.
 * Sizes are measured from the DOM and cached, so the pass costs a projection
 * and a few rectangle tests per label.
 */

type Entry = {
  el: HTMLElement;
  pos: THREE.Vector3;
  pri: number;
  /** Vertical offset of the label box relative to its anchor, in box heights. */
  oy: number;
  /** Horizontal offset, in box widths. */
  ox: number;
  /** For a label laid along a road: the road's direction in plan (x, z). */
  dir: [number, number] | null;
  w: number;
  h: number;
  hidden: boolean;
};

const entries = new Map<string, Entry>();

export function useDeclutter(
  id: string,
  pos: [number, number, number],
  pri: number,
  oy = 0,
  ox = 0,
  dir: [number, number] | null = null,
) {
  const [x, y, z] = pos;
  const [dx, dz] = dir ?? [NaN, NaN];
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (el) {
        entries.set(id, {
          el,
          pos: new THREE.Vector3(x, y, z),
          pri,
          oy,
          ox,
          dir: Number.isNaN(dx) ? null : [dx, dz],
          w: 0,
          h: 0,
          hidden: false,
        });
      } else {
        entries.delete(id);
      }
    },
    // priority is updated below without re-registering
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, x, y, z, oy, ox, dx, dz],
  );
  const pr = useRef(pri);
  useEffect(() => {
    pr.current = pri;
    const e = entries.get(id);
    if (e) e.pri = pri;
  }, [id, pri]);
  return ref;
}

const v = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const PAD = 6;

/**
 * The HUD's own text blocks (marked data-label-blocker) count as placed: a
 * scene label that drifts under the chapter list or the title gives way
 * rather than printing over it. Re-measured every half second.
 */
let blockers: [number, number, number, number][] = [];
function measureBlockers() {
  blockers = [...document.querySelectorAll<HTMLElement>("[data-label-blocker]")]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => [r.left - 4, r.right + 4, r.top - 4, r.bottom + 4]);
}

export function Declutter() {
  const frame = useRef(0);
  useFrame(({ camera, size }) => {
    frame.current++;
    if (frame.current % 2) return;
    if (frame.current % 30 === 0 || frame.current === 2) measureBlockers();
    const list = [...entries.values()].sort((a, b) => b.pri - a.pri);
    const placed: [number, number, number, number][] = [...blockers];
    for (const e of list) {
      v.copy(e.pos).project(camera);
      let hide = v.z > 1 || v.z < -1;
      if (!hide) {
        if (!e.w || frame.current % 60 === 0) {
          e.w = e.el.offsetWidth;
          e.h = e.el.offsetHeight;
        }
        const sx = (v.x * 0.5 + 0.5) * size.width;
        const sy = (-v.y * 0.5 + 0.5) * size.height;
        const rects: [number, number, number, number][] = [];
        if (e.dir) {
          // A road's name is turned to run along the road. Laid flat, its box
          // would claim screen the text never touches, so test a chain of
          // squares along the text instead.
          A.set(e.pos.x - e.dir[0] * 25, e.pos.y, e.pos.z - e.dir[1] * 25).project(camera);
          B.set(e.pos.x + e.dir[0] * 25, e.pos.y, e.pos.z + e.dir[1] * 25).project(camera);
          let ux = (B.x - A.x) * size.width;
          let uy = -(B.y - A.y) * size.height;
          const L = Math.hypot(ux, uy) || 1;
          ux /= L;
          uy /= L;
          const n = Math.max(1, Math.round(e.w / e.h));
          const step = e.w / n;
          const half = Math.max(step, e.h) / 2 + PAD;
          for (let i = 0; i < n; i++) {
            const t = (i + 0.5) * step - e.w / 2;
            const cx = sx + ux * t;
            const cy = sy + uy * t;
            rects.push([cx - half, cx + half, cy - half, cy + half]);
          }
        } else {
          rects.push([
            sx + e.w * (e.ox - 0.5) - PAD,
            sx + e.w * (e.ox + 0.5) + PAD,
            sy + e.h * (e.oy - 0.5) - PAD,
            sy + e.h * (e.oy + 0.5) + PAD,
          ]);
        }
        test: for (const [x0, x1, y0, y1] of rects) {
          for (const [a, b, c, d] of placed) {
            if (x0 < b && x1 > a && y0 < d && y1 > c) {
              hide = true;
              break test;
            }
          }
        }
        if (!hide) placed.push(...rects);
      }
      if (hide !== e.hidden) {
        e.hidden = hide;
        e.el.dataset.hidden = hide ? "1" : "0";
      }
    }
  });
  return null;
}

/** Classes every decluttered label carries. */
export const DECLUTTER_CLS =
  "transition-opacity duration-300 data-[hidden=1]:pointer-events-none data-[hidden=1]:opacity-0";
