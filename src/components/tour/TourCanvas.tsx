"use client";

import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Preload } from "@react-three/drei";
import TourScene, { type TourSceneProps } from "./TourScene";
import { usePhotoreal } from "./photoreal";

class DataBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** How long frames keep coming after the last sign of change. */
const TAIL_MS = 2000;
const INPUT = ["pointermove", "pointerdown", "wheel", "keydown", "touchstart", "touchmove"] as const;

/**
 * The canvas draws on demand. While anything moves (the visitor's input, a
 * camera flight, the orbit's damping, a change of mode or chapter) frames run
 * at full rate, and for two seconds after so eased transitions finish; then
 * they stop until something changes. An idle tour costs nothing, and a laptop
 * GPU stays cool enough to hold its clock for when the visitor moves again.
 *
 * It also watches the frame rate, counting only frames that ran back to back
 * (a pause is not a slow GPU): below 36 fps it steps quality down, above 58
 * up, and settles after a few changes.
 */
function FramePacer({
  always,
  onDecline,
  onIncline,
}: {
  always: boolean;
  onDecline: () => void;
  onIncline: () => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const until = useRef(0);
  const asked = useRef(false);
  const view = useRef(new THREE.Matrix4());
  const rate = useRef({ last: 0, chained: false, n: 0, t: 0, samples: [] as number[], flips: 0 });

  useEffect(() => {
    const poke = () => {
      until.current = performance.now() + TAIL_MS;
      invalidate();
    };
    const opts = { capture: true, passive: true };
    INPUT.forEach((k) => window.addEventListener(k, poke, opts));
    return () => INPUT.forEach((k) => window.removeEventListener(k, poke, opts));
  }, [invalidate]);

  useFrame(({ camera }) => {
    const now = performance.now();
    // a frame this didn't ask for: something else changed (React, the controls)
    if (!asked.current) until.current = Math.max(until.current, now + TAIL_MS);
    // the camera moving (a flight, the damping) keeps frames coming
    if (!view.current.equals(camera.matrixWorld)) {
      view.current.copy(camera.matrixWorld);
      until.current = Math.max(until.current, now + TAIL_MS);
    }

    const r = rate.current;
    if (r.chained && r.flips < 4) {
      r.n++;
      r.t += now - r.last;
      if (r.t >= 250) {
        r.samples.push((r.n / r.t) * 1000);
        r.n = 0;
        r.t = 0;
        if (r.samples.length === 10) {
          const low = r.samples.filter((f) => f < 36).length;
          const high = r.samples.filter((f) => f >= 58).length;
          r.samples = [];
          if (low > 7) {
            r.flips++;
            onDecline();
          } else if (high > 7) {
            r.flips++;
            onIncline();
          }
        }
      }
    }
    r.last = now;

    const more = always || now < until.current;
    r.chained = more;
    asked.current = more;
    if (more) invalidate();
  });
  return null;
}

export default function TourCanvas({
  className,
  cursor,
  onMissed,
  ...scene
}: Omit<TourSceneProps, "degraded"> & {
  className?: string;
  cursor: boolean;
  onMissed: () => void;
}) {
  // start sensible, then let measured frame rate move resolution either way:
  // up to 2x on a strong GPU (4K-class output), down to 1x on a weak one
  const [dpr, setDpr] = useState(scene.lowSpec ? 1 : 1.25);
  const [degraded, setDegraded] = useState(false);
  const max = typeof window === "undefined" ? 2 : Math.min(2, window.devicePixelRatio || 1);
  // Google's tiles stream in over many frames, so that path draws continuously
  const photo = usePhotoreal();
  const streaming = photo.status === "loading" || photo.status === "ready";
  return (
    <div className={className}>
      <DataBoundary
        fallback={
          <div className="absolute inset-0 grid place-items-center">
            <p className="text-[0.66rem] tracking-[0.2em] text-white/60 uppercase">
              The model could not load. Refresh to try again.
            </p>
          </div>
        }
      >
        <Canvas
          frameloop="demand"
          dpr={dpr}
          shadows="percentage"
          flat
          gl={{
            antialias: false,
            stencil: false,
            powerPreference: "high-performance",
          }}
          camera={{ position: [5200, 9800, 12400], fov: 38, near: 1, far: 60000 }}
          onCreated={({ gl }) => {
            gl.toneMappingExposure = 1.08;
            // redrawn on demand by the atmosphere, not every frame
            gl.shadowMap.autoUpdate = false;
          }}
          onPointerMissed={onMissed}
          style={{ cursor: cursor ? "pointer" : "grab", touchAction: "none" }}
        >
          <FramePacer
            always={streaming}
            onDecline={() => {
              setDpr((d) => Math.max(1, d - 0.25));
              setDegraded(true);
            }}
            onIncline={() => setDpr((d) => Math.min(max, d + 0.25))}
          />
          <Suspense fallback={null}>
            <TourScene {...scene} degraded={degraded} />
            <Preload all />
          </Suspense>
        </Canvas>
      </DataBoundary>
    </div>
  );
}
