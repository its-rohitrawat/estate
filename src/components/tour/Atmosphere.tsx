"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { ViewMode } from "@/components/masterplan/types";
import { rig } from "./CameraRig";

const { damp } = THREE.MathUtils;

/**
 * The sun as it stood when the ground photograph was taken (Sentinel-2,
 * 5 Oct 2026, 11:04 IST): azimuth 152°, elevation 53°. Modelled shadows then
 * fall the same way as the photographed ones. x east, y up, z south.
 */
export const SUN_DIR = new THREE.Vector3(0.281, 0.8, 0.529).normalize();
const MOON_DIR = new THREE.Vector3(-0.4, 0.75, 0.5).normalize();

/**
 * The photographed sky (Poly Haven, CC0) has its sun at u = 0.595 of the
 * equirect, 48 deg up: 34.3 deg round from +x. Ours is 62.0 deg round from +x.
 * three negates scene.background/environmentRotation before use, so turning
 * the map by (34.3 - 62.0) deg puts its sun, and its brightest light, where the
 * tour's sun and shadows are.
 */
const SKY_TURN: [number, number, number] = [0, THREE.MathUtils.degToRad(34.3 - 62.0), 0];

const LOOK: Record<
  ViewMode,
  { bg: string; fog: string; near: number; far: number; fogBase: number }
> = {
  // aerial perspective over the NCR plain: a few km out the land goes grey-blue
  render: { bg: "#b9c6d2", fog: "#bfc6c9", near: 0.85, far: 5.2, fogBase: 5000 },
  massing: { bg: "#0b0b0c", fog: "#0b0b0c", near: 1.6, far: 9, fogBase: 9000 },
  plan: { bg: "#08080a", fog: "#08080a", near: 2.2, far: 14, fogBase: 14000 },
  night: { bg: "#06080e", fog: "#0a0d16", near: 1.0, far: 5.5, fogBase: 5000 },
};

/**
 * Sky, haze, sun and fill. In Render the sky is a photograph (Poly Haven, CC0)
 * that also lights the scene; the other modes use a small studio environment.
 * The fog scales
 * with how far away the subject is, so a plot close-up and the 8 km ring both
 * get the same sense of air between the viewer and the horizon.
 */
export default function Atmosphere({
  mode,
  lowSpec,
}: {
  mode: ViewMode;
  lowSpec: boolean;
}) {
  // the visible sky: an ordinary sRGB photograph (drei would read a .webp as
  // a gain-map HDR), loaded here so it is ours to configure
  const skyTex = useMemo(() => {
    const t = new THREE.TextureLoader().load("/env/sky.webp");
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => skyTex.dispose(), [skyTex]);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const fog = useRef<THREE.Fog>(null);
  const target = useRef<THREE.Object3D>(null);
  const look = LOOK[mode];
  const mapSize = lowSpec ? 1024 : 2048;
  // The canvas turns shadow autoUpdate off; the map is redrawn here when what
  // it covers moves (the orbit's target, the frustum's size), when the mode
  // changes, and at a low rate while things settle. Orbiting about a fixed
  // target leaves a directional light's shadows as they are.
  const dirty = useRef(true);
  useEffect(() => {
    dirty.current = true;
  }, [mode]);
  const lastView = useRef({ x: 0, y: 0, z: 0, d: 0, n: 0 });

  useEffect(() => {
    if (sun.current && target.current) sun.current.target = target.current;
  }, []);

  const lastHalf = useRef(0);
  useFrame(({ gl: renderer }, raw) => {
    const dt = Math.min(raw, 0.05);
    const d = rig.distance;
    const lv = lastView.current;
    const tg = rig.target;
    const moved = Math.abs(tg.x - lv.x) + Math.abs(tg.y - lv.y) + Math.abs(tg.z - lv.z) > lastHalf.current * 0.002;
    lv.n++;
    // while things settle (hover lifts, mode fades) refresh at a low rate too
    if (moved || dirty.current || lv.n % 12 === 0) {
      dirty.current = false;
      renderer.shadowMap.needsUpdate = true;
      lv.x = tg.x;
      lv.y = tg.y;
      lv.z = tg.z;
    }
    if (fog.current) {
      fog.current.near = d * look.near + 200;
      fog.current.far = d * look.far + look.fogBase;
    }

    const s = sun.current;
    if (s) {
      const dir = mode === "night" ? MOON_DIR : SUN_DIR;
      const reach = Math.min(Math.max(d * 1.6, 400), 9000);
      s.position.copy(rig.target).addScaledVector(dir, reach);
      target.current?.position.copy(rig.target);
      // the shadow frustum covers what's in view, no more
      const half = Math.min(Math.max(d * 0.75, 80), 2800);
      if (Math.abs(half - lastHalf.current) > lastHalf.current * 0.08) {
        const cam = s.shadow.camera;
        cam.left = -half;
        cam.right = half;
        cam.top = half;
        cam.bottom = -half;
        cam.near = 1;
        cam.far = reach * 2 + 600;
        cam.updateProjectionMatrix();
        s.shadow.normalBias = (half / mapSize) * 1.4;
        lastHalf.current = half;
        dirty.current = true;
      }
      s.intensity = damp(s.intensity, mode === "night" ? 0.32 : mode === "plan" ? 1.3 : mode === "render" ? 2.3 : 2.6, 4, dt);
      s.color.lerp(new THREE.Color(mode === "night" ? "#8fa8d8" : "#fff0dc"), 1 - Math.exp(-4 * dt));
      s.castShadow = mode !== "plan";
    }
    if (hemi.current) {
      // in Render the photographed sky lights the fill; the hemisphere only tops it up
      hemi.current.intensity = damp(
        hemi.current.intensity,
        mode === "night" ? 0.45 : mode === "plan" ? 1.6 : mode === "render" ? 0.35 : 1.05,
        4,
        dt,
      );
    }
  });

  const night = mode === "night";
  return (
    <>
      {mode !== "render" && <color attach="background" args={[look.bg]} />}
      <fog ref={fog} attach="fog" args={[look.fog, 1000, 10000]} />
      <object3D ref={target} />

      <hemisphereLight
        ref={hemi}
        args={[night ? "#2b3c5e" : "#dbe6f2", night ? "#050608" : "#6a604e", 1]}
      />
      <directionalLight
        ref={sun}
        castShadow
        intensity={2.6}
        color="#fff0dc"
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.00025}
      />
      {/* cool sky fill from the north-west, so shade isn't dead */}
      <directionalLight position={[-800, 500, -900]} intensity={night ? 0.08 : 0.35} color="#a9bfdf" />

      {mode === "render" ? (
        <>
          {/* the photographed sky, seen... */}
          <Environment map={skyTex} background="only" backgroundRotation={SKY_TURN} />
          {/* ...and the same sky as light: fill, and what glass reflects */}
          <Environment
            files="/env/sky-light.hdr"
            environmentIntensity={0.9}
            environmentRotation={SKY_TURN}
          />
        </>
      ) : (
        // the study modes and night: a studio environment, built locally
        <Environment resolution={lowSpec ? 64 : 128} frames={1} environmentIntensity={night ? 0.12 : 0.4}>
          <Lightformer form="rect" intensity={2.2} color="#dfe9f5" scale={[40, 6, 1]} position={[0, 12, -18]} />
          <Lightformer form="rect" intensity={1.4} color="#fff3e2" scale={[30, 6, 1]} position={[18, 8, 14]} rotation-y={-Math.PI / 2} />
          <Lightformer form="rect" intensity={0.5} color="#8a7f6a" scale={[60, 60, 1]} position={[0, -10, 0]} rotation-x={Math.PI / 2} />
        </Environment>
      )}
    </>
  );
}
