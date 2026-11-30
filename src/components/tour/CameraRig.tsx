"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import gsap from "gsap";
import { FLOOR_H, drawnDepth, drawnWidth, plotById } from "@/lib/siteModel";
import { centroid, pairs, type District } from "@/lib/district";
import type { ViewPreset } from "@/components/masterplan/types";
import { focusKey, type Focus } from "./types";
import { setTier, tierFor } from "./tourStore";

/** What the rig knows each frame; read by the light and the fog. */
export const rig = {
  target: new THREE.Vector3(),
  distance: 2000,
};

const norm = (v: [number, number, number]) => new THREE.Vector3(...v).normalize();

// A flight should land on time even if a frame stalls (a shader compiling
// mid-flight); the default lag smoothing would stretch it instead.
gsap.ticker.lagSmoothing(0);

type Frame = {
  target: THREE.Vector3;
  /** Width and depth of what must fit, metres. */
  w: number;
  d: number;
  dirs: Record<ViewPreset, THREE.Vector3>;
  margins: Record<ViewPreset, number>;
};

const TOP = new THREE.Vector3(0, 1, 0.0004).normalize();

/** A preset is a direction and a margin, not a place, so it fits any aspect. */
function frameFor(focus: Focus, district: District, preset: ViewPreset): Frame | null {
  const d = district.data;
  if (focus.kind === "site" || focus.kind === "plot") {
    return {
      target: new THREE.Vector3(0, preset === "eye" ? 9 : preset === "plan" ? 0 : 7, 0),
      w: drawnWidth,
      d: drawnDepth,
      dirs: { aerial: norm([130, 116, 152]), eye: norm([0.16, 0.1, 1]), plan: TOP },
      margins: { aerial: 1.42, eye: 0.46, plan: 1.14 },
    };
  }
  if (focus.kind === "district") {
    let a = 0, b = 0, c = 0, e = 0;
    for (const s of d.societies) {
      a = Math.min(a, s.marker[0]); b = Math.max(b, s.marker[0]);
      c = Math.min(c, s.marker[1]); e = Math.max(e, s.marker[1]);
    }
    const pad = 260;
    return {
      target: new THREE.Vector3((a + b) / 2, 0, (c + e) / 2),
      w: b - a + pad * 2,
      d: e - c + pad * 2,
      dirs: { aerial: norm([0.5, 0.78, 0.92]), eye: norm([0.28, 0.1, 1]), plan: TOP },
      margins: { aerial: 0.92, eye: 0.55, plan: 0.98 },
    };
  }
  if (focus.kind === "catchment") {
    const [x, z] = d.southDrive.pin;
    const r = d.rings[d.rings.length - 1].r + 500;
    return {
      target: new THREE.Vector3(x, 0, z),
      w: 2 * r,
      d: 2 * r,
      dirs: { aerial: norm([0.35, 1.0, 0.78]), eye: norm([0.2, 0.17, 1]), plan: TOP },
      margins: { aerial: 0.9, eye: 0.62, plan: 1.0 },
    };
  }
  const s = d.societies.find((x) => x.id === focus.id);
  if (!s) return null;
  const ring = pairs(s.compound);
  let a = Infinity, b = -Infinity, c = Infinity, e = -Infinity;
  for (const [x, z] of ring) {
    a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); e = Math.max(e, z);
  }
  // frame the property, not the pin: a pin is often the gate on the road
  const [fx, fz] = centroid(s.compound);
  const g = district.heightAt(fx, fz);
  return {
    target: new THREE.Vector3(fx, preset === "plan" ? g : g + s.top * 0.42, fz),
    w: Math.max(b - a, 170) + 70,
    d: Math.max(e - c, 170) + 70,
    dirs: { aerial: norm([0.55, 0.6, 0.82]), eye: norm([0.32, 0.13, 1]), plan: TOP },
    margins: { aerial: 1.45, eye: 0.7, plan: 1.2 },
  };
}

export default function CameraRig({
  district,
  focus,
  preset,
  nonce,
  onUserMove,
}: {
  district: District;
  focus: Focus;
  preset: ViewPreset;
  /** Bumped to re-fly to the same focus. */
  nonce: number;
  onUserMove: () => void;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  // the first flight has to wait for the controls to exist
  const [ready, setReady] = useState(false);
  const bindControls = useCallback((c: OrbitControlsImpl | null) => {
    controls.current = c;
    if (c) setReady(true);
  }, []);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const tween = useRef<gsap.core.Tween | null>(null);
  const flying = useRef(false);
  /**
   * On a desktop the readout panel covers the right ~330 px, so the subject is
   * framed in what's left: fitted to that width, and the frustum slid across
   * with filmOffset so orbiting still turns about the subject's centre.
   */
  const inset = size.width >= 1024 ? 340 : 0;
  const aspect = Math.max(0.2, (size.width - inset) / size.height);
  const fullAspect = Math.max(0.2, size.width / size.height);
  const filmOffset = useMemo(() => {
    if (!inset) return 0;
    // three shifts the frustum's left edge by near * filmOffset / filmWidth;
    // solve for a shift of half the inset, as a fraction of the full width
    const frac = inset / 2 / size.width;
    const filmWidth = camera.filmGauge * Math.min(fullAspect, 1);
    return frac * filmWidth * fullAspect * 2 * Math.tan((camera.fov * Math.PI) / 360);
  }, [inset, size.width, fullAspect, camera.filmGauge, camera.fov]);

  /** Distance at which a w x d footprint fills the free part of the canvas. */
  const fit = useMemo(() => {
    const half = Math.tan((camera.fov * Math.PI) / 360);
    return (w: number, d: number) => Math.max(w / aspect, d) / (2 * half);
  }, [aspect, camera.fov]);

  const key = focusKey(focus);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    let target: THREE.Vector3;
    let pos: THREE.Vector3;
    if (focus.kind === "plot") {
      const p = plotById(focus.id);
      if (!p) return;
      target = new THREE.Vector3(p.c[0], (p.floors * FLOOR_H) / 2, p.c[1]);
      const dir = camera.position.clone().sub(c.target).normalize();
      if (dir.y < 0.25) dir.setY(0.35).normalize();
      pos = target.clone().add(dir.multiplyScalar(fit(drawnWidth, drawnDepth) * (preset === "plan" ? 0.62 : 0.4)));
    } else {
      const f = frameFor(focus, district, preset);
      if (!f) return;
      target = f.target;
      pos = target.clone().add(f.dirs[preset].clone().multiplyScalar(fit(f.w, f.d) * f.margins[preset]));
    }

    tween.current?.kill();
    const from = { p: camera.position.clone(), t: c.target.clone() };
    const travel = from.p.distanceTo(pos);
    const duration = Math.min(3.6, Math.max(1.1, 1.0 + Math.log10(1 + travel / 40) * 0.75));
    // long hops rise over the district rather than skimming through it
    const lift = travel > 600 ? Math.min(travel * 0.18, 2600) : 0;
    const k = { v: 0 };
    flying.current = true;
    c.enabled = false;
    tween.current = gsap.to(k, {
      v: 1,
      duration,
      ease: "power2.inOut",
      onUpdate: () => {
        camera.position.lerpVectors(from.p, pos, k.v);
        camera.position.y += Math.sin(Math.PI * k.v) * lift;
        c.target.lerpVectors(from.t, target, k.v);
        c.update();
      },
      onComplete: () => {
        flying.current = false;
        c.enabled = true;
      },
    });
    // key, not focus: a new object for the same place shouldn't re-fly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, preset, nonce, fit, district, camera, ready]);

  useEffect(() => () => void tween.current?.kill(), []);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const start = () => {
      if (flying.current) {
        tween.current?.kill();
        flying.current = false;
        c.enabled = true;
      }
      onUserMove();
    };
    c.addEventListener("start", start);
    return () => c.removeEventListener("start", start);
  }, [onUserMove]);

  const last = useRef({ near: 0, far: 0 });
  useFrame((state) => {
    const c = controls.current;
    if (!c) return;
    const cam = state.camera as THREE.PerspectiveCamera;
    const d = cam.position.distanceTo(c.target);
    rig.target.copy(c.target);
    rig.distance = d;
    setTier(tierFor(d));

    // depth range follows the view: 2 m kerbs up close, the 8 km ring from 20 km
    const near = Math.min(60, Math.max(0.2, d * 0.0025));
    const far = Math.min(250000, Math.max(6000, d * 14));
    if (
      Math.abs(near - last.current.near) > last.current.near * 0.1 ||
      Math.abs(far - last.current.far) > last.current.far * 0.1 ||
      cam.filmOffset !== filmOffset
    ) {
      cam.near = near;
      cam.far = far;
      cam.filmOffset = filmOffset;
      cam.updateProjectionMatrix();
      last.current = { near, far };
    }

    // never through the ground
    const g = district.heightAt(cam.position.x, cam.position.z) + 1.6;
    if (cam.position.y < g) cam.position.y = g;
  });

  return (
    <OrbitControls
      ref={bindControls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      screenSpacePanning={false}
      minDistance={6}
      maxDistance={48000}
      maxPolarAngle={Math.PI / 2 - 0.03}
      minPolarAngle={0.02}
      zoomSpeed={1.1}
    />
  );
}
