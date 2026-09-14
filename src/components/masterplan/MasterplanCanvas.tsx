"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr, Preload } from "@react-three/drei";
import SiteScene from "./SiteScene";
import type { ViewMode, ViewPreset } from "./types";

type Props = {
  className?: string;
  mode: ViewMode;
  preset: ViewPreset;
  blocks: string[];
  hovered: string | null;
  selected: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
};

/** Pause the render loop while the model is off screen. */
function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      rootMargin: "140px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, inView };
}

export default function MasterplanCanvas({
  className = "absolute inset-0",
  ...props
}: Props) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const [cursor, setCursor] = useState(false);

  return (
    <div ref={ref} className={className}>
      <Canvas
        dpr={[1, 1.75]}
        frameloop={inView ? "always" : "never"}
        shadows
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = 1.15;
        }}
        camera={{ position: [88, 74, 104], fov: 38, near: 1, far: 900 }}
        style={{ cursor: cursor ? "pointer" : "grab" }}
        onPointerMissed={() => props.onSelect(null)}
      >
        <Suspense fallback={null}>
          <SiteScene
            {...props}
            onHover={(id) => {
              setCursor(!!id);
              props.onHover(id);
            }}
          />
        </Suspense>
        <AdaptiveDpr pixelated={false} />
        <Preload all />
      </Canvas>
    </div>
  );
}
