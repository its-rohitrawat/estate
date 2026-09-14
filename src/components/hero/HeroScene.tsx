"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/lib/hooks";
import { Canvas } from "@react-three/fiber";
import {
  AdaptiveDpr,
  Environment,
  Lightformer,
  Preload,
} from "@react-three/drei";
import Bust from "./Bust";
import GltfBust from "./GltfBust";

const MODEL_URL = process.env.NEXT_PUBLIC_HERO_MODEL;

/** Only render while the hero is on screen. */
function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, inView };
}

/**
 * Studio rig built from local lightformers rather than a downloaded HDRI —
 * the bronze needs something to reflect, and this keeps the hero offline-safe.
 */
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#07070a"]} />
      {/* key: soft box, high and camera-left. Kept modest so the sculpt is
          shaded rather than mirrored. */}
      <Lightformer
        form="rect"
        intensity={2.2}
        color="#fff3e0"
        position={[-2.2, 2.6, 2.4]}
        rotation={[-0.45, -0.55, 0]}
        scale={[4.5, 3.5, 1]}
      />
      {/* broad front fill, the light that lets you read the face */}
      <Lightformer
        form="rect"
        intensity={0.9}
        color="#e8ddcd"
        position={[0, 0.4, 4.2]}
        rotation={[0, 0, 0]}
        scale={[8, 6, 1]}
      />
      {/* warm bounce from the right, low */}
      <Lightformer
        form="rect"
        intensity={1.5}
        color="#c2a36b"
        position={[3.4, -0.6, 1.6]}
        rotation={[0.2, 0.9, 0]}
        scale={[5, 4, 1]}
      />
      {/* cool rim from behind, the edge that separates the bust from the page */}
      <Lightformer
        form="rect"
        intensity={2.2}
        color="#8fa6c8"
        position={[1.8, 1.4, -3.4]}
        rotation={[0.3, 2.6, 0]}
        scale={[6, 4, 1]}
      />
      <Lightformer
        form="circle"
        intensity={1.1}
        color="#ffffff"
        position={[0, 4.2, 0.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[4, 4, 1]}
      />
    </Environment>
  );
}

export default function HeroScene() {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const { ref, inView } = useInView<HTMLDivElement>();

  return (
    <div ref={ref} className="absolute inset-0" aria-hidden>
      <Canvas
        dpr={[1, 1.8]}
        frameloop={inView ? "always" : "never"}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        camera={{ position: [0, 0.28, 4.25], fov: 34, near: 0.1, far: 40 }}
        style={{ pointerEvents: "none" }}
      >
        <Studio />

        {/* direct light on top of the environment, for crisp specular */}
        <directionalLight
          position={[-2.6, 3.4, 3.2]}
          intensity={1.15}
          color="#fff1dc"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight
          position={[3.2, 0.4, -2.4]}
          intensity={1.0}
          color="#9db4d6"
        />
        {/* low front fill so the eyes and mouth are never in pure shadow */}
        <directionalLight
          position={[0.4, -0.6, 4]}
          intensity={0.35}
          color="#f3e6d2"
        />
        <ambientLight intensity={0.2} />

        <group scale={0.66} position={[0, -0.18, 0]}>
          <Suspense fallback={<Bust reducedMotion={reducedMotion} />}>
            {MODEL_URL ? (
              <GltfBust url={MODEL_URL} reducedMotion={reducedMotion} />
            ) : (
              <Bust reducedMotion={reducedMotion} />
            )}
          </Suspense>
        </group>

        <AdaptiveDpr pixelated={false} />
        <Preload all />
      </Canvas>
    </div>
  );
}
