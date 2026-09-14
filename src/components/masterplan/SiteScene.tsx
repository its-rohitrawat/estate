"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Grid, Html, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  FLOOR_H,
  ROAD_NOTES,
  SITE,
  SITE_NOTES,
  drawnDepth,
  drawnWidth,
  plotById,
  siteDepth,
  siteWidth,
} from "@/lib/siteModel";
import {
  convexHull,
  discRing,
  expandRing,
  ribbon,
  roadLines,
  slab,
} from "./geometry";
import Planting from "./Planting";
import PlotBlock from "./PlotBlock";
import { useSceneTextures } from "./textures";
import type { ViewMode, ViewPreset } from "./types";

const { damp } = THREE.MathUtils;

/**
 * Presets are a direction plus a framing margin rather than a fixed position:
 * the drawn extent is 117 m across, so a portrait phone has to sit much further
 * back than a desktop to get all of it in frame.
 */
const norm = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

const CAMERAS: Record<
  ViewPreset,
  {
    dir: [number, number, number];
    margin: number;
    target: [number, number, number];
  }
> = {
  aerial: { dir: norm([130, 116, 152]), margin: 1.42, target: [0, 7, 0] },
  eye: { dir: norm([0.16, 0.1, 1]), margin: 0.46, target: [0, 9, 0] },
  plan: { dir: [0, 1, 0.000004], margin: 1.14, target: [0, 0, 0] },
};

const SKY: Record<
  ViewMode,
  { bg: string; ground: string; grid: string; fog: number }
> = {
  render: { bg: "#9aa7b6", ground: "#5c6b4a", grid: "#2c2e36", fog: 3.9 },
  massing: { bg: "#0b0b0c", ground: "#15151a", grid: "#2c2e36", fog: 3.4 },
  plan: { bg: "#08080a", ground: "#101015", grid: "#3a3d47", fog: 4.4 },
  night: { bg: "#06070c", ground: "#0d1017", grid: "#243044", fog: 3 },
};

type Props = {
  mode: ViewMode;
  preset: ViewPreset;
  blocks: string[];
  hovered: string | null;
  selected: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
};

export default function SiteScene({
  mode,
  preset,
  blocks,
  hovered,
  selected,
  onHover,
  onSelect,
}: Props) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const sun = useRef<THREE.DirectionalLight>(null);

  /**
   * On a wide screen the model sits right of centre so the headline has room.
   * filmOffset slides the frustum rather than the camera, so orbiting still
   * turns about the middle of the site.
   */
  const filmOffset = size.width >= 1024 ? -3.2 : 0;

  /** Distance at which the whole drawn extent fits this canvas. */
  const fitDistance = useMemo(() => {
    const aspect = Math.max(0.2, size.width / size.height);
    const needed = Math.max(drawnWidth / aspect, drawnDepth);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    return needed / (2 * half);
  }, [size.width, size.height, camera.fov]);

  const tex = useSceneTextures();

  /** Own instance so the lawn can tile at a different scale from the beds. */
  const lawn = useMemo(() => {
    const t = tex.grass.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 4);
    t.needsUpdate = true;
    return t;
  }, [tex.grass]);
  useEffect(() => () => lawn.dispose(), [lawn]);
  const roads = useMemo(() => roadLines(SITE.roads), []);

  const ground = useMemo(() => {
    const pts = [
      ...SITE.plots.flatMap((p) => p.poly),
      ...SITE.roads.flatMap((r) => r.pts),
    ];
    const apron = expandRing(convexHull(pts), 9);
    const kerbs = ribbon(
      SITE.roads.filter((r) => !r.closed).map((r) => r.pts),
      0.55,
      0.035,
    );
    const beds = SITE.notes
      .filter((n) => /OPEN SPACE|UTILITY|STP/.test(n.t))
      .map((n) => slab(discRing(n.p[0], n.p[1], 9.5), 6));
    return { apron: slab(apron, 9), kerbs, beds };
  }, []);

  useEffect(
    () => () => {
      roads.dispose();
      ground.apron.dispose();
      ground.kerbs.dispose();
      ground.beds.forEach((b) => b.dispose());
    },
    [roads, ground],
  );

  // --- camera presets: ease there, then hand control back to the user ---
  const goal = useRef({
    pos: new THREE.Vector3(...CAMERAS.aerial.dir).multiplyScalar(220),
    target: new THREE.Vector3(...CAMERAS.aerial.target),
    active: false,
  });

  useEffect(() => {
    const c = CAMERAS[preset];
    const d = fitDistance * c.margin;
    goal.current.pos.set(c.dir[0] * d, c.dir[1] * d, c.dir[2] * d);
    goal.current.target.set(...c.target);
    goal.current.active = true;
  }, [preset, fitDistance]);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const release = () => {
      goal.current.active = false;
    };
    c.addEventListener("start", release);
    return () => c.removeEventListener("start", release);
  }, []);

  // --- selecting a plot leans the camera toward it ---
  useEffect(() => {
    if (!selected) return;
    const p = plotById(selected);
    const c = controls.current;
    if (!p || !c) return;
    const t = new THREE.Vector3(p.c[0], (p.floors * FLOOR_H) / 2, p.c[1]);
    const dir = camera.position.clone().sub(c.target).normalize();
    goal.current.target.copy(t);
    goal.current.pos
      .copy(t)
      .add(dir.multiplyScalar(fitDistance * (mode === "plan" ? 0.62 : 0.38)));
    goal.current.active = true;
  }, [selected, camera, mode, fitDistance]);

  const sky = SKY[mode];
  const photo = mode === "render" || mode === "night";

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const cam = state.camera as THREE.PerspectiveCamera;
    if (cam.filmOffset !== filmOffset) {
      cam.filmOffset = filmOffset;
      cam.updateProjectionMatrix();
    }
    const c = controls.current;
    if (c && goal.current.active) {
      camera.position.lerp(goal.current.pos, 1 - Math.exp(-3.4 * dt));
      c.target.lerp(goal.current.target, 1 - Math.exp(-3.4 * dt));
      c.update();
      if (camera.position.distanceTo(goal.current.pos) < 0.4) {
        goal.current.active = false;
      }
    }
    if (sun.current) {
      const s = sun.current;
      s.intensity = damp(s.intensity, mode === "night" ? 0.8 : 2.1, 4, dt);
      s.color.lerp(
        new THREE.Color(mode === "night" ? "#7f9fd6" : "#fff0d8"),
        1 - Math.exp(-4 * dt),
      );
    }
  });

  const shown = (b: string) => blocks.length === 0 || blocks.includes(b);
  const activeId = hovered ?? selected;
  const activePlot = activeId ? plotById(activeId) : null;

  return (
    <>
      <color attach="background" args={[sky.bg]} />
      <fog
        attach="fog"
        args={[sky.bg, fitDistance * 0.8, fitDistance * sky.fog]}
      />

      <OrbitControls
        ref={controls}
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={fitDistance * 0.16}
        maxDistance={fitDistance * 1.9}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minPolarAngle={0.05}
        target={[0, 6, 0]}
      />

      {/* ---------- light ---------- */}
      <hemisphereLight
        args={[
          mode === "night" ? "#3a5480" : "#cfe0f5",
          "#141014",
          mode === "night" ? 1.15 : 1.1,
        ]}
      />
      <directionalLight
        ref={sun}
        position={[96, 132, 88]}
        intensity={2.1}
        color="#fff0d8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-near={1}
        shadow-camera-far={340}
      />
      <directionalLight
        position={[80, 40, -70]}
        intensity={0.35}
        color="#9db4d6"
      />

      {/* ---------- ground ---------- */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.06, 0]}
        receiveShadow
      >
        <planeGeometry args={[900, 900]} />
        {photo ? (
          <meshStandardMaterial
            key="lawn"
            map={lawn}
            color={mode === "night" ? "#3f5038" : "#9aab73"}
            roughness={0.95}
            metalness={0}
          />
        ) : (
          <meshStandardMaterial
            key="studio-floor"
            color={sky.ground}
            roughness={0.95}
            metalness={0}
          />
        )}
      </mesh>

      {photo && (
        <>
          {/* the paved apron the blocks and the drives sit on */}
          <mesh geometry={ground.apron} position={[0, -0.02, 0]} receiveShadow>
            <meshStandardMaterial
              map={tex.asphalt}
              color={mode === "night" ? "#5d6878" : "#b9b7b2"}
              roughness={0.9}
              metalness={0.02}
            />
          </mesh>

          {/* planting beds where the drawing says open space or utility */}
          {ground.beds.map((b, i) => (
            <mesh key={i} geometry={b} position={[0, 0.012, 0]} receiveShadow>
              <meshStandardMaterial
                map={tex.grass}
                color={mode === "night" ? "#495c40" : "#93a56d"}
                roughness={0.95}
                metalness={0}
              />
            </mesh>
          ))}

          {/* kerbs, straight off the A_ROAD layer */}
          <mesh geometry={ground.kerbs}>
            <meshStandardMaterial
              map={tex.paving}
              color={mode === "night" ? "#8b94a4" : "#e4e1d8"}
              roughness={0.82}
              metalness={0.02}
            />
          </mesh>

          <Planting lit={mode !== "night"} />
        </>
      )}

      {/* a measured grid, because this is a drawing before it is a render */}
      {!photo && (
        <Grid
          position={[0, 0.01, 0]}
          args={[siteWidth * 2.6, siteDepth * 3]}
          cellSize={5}
          cellThickness={0.35}
          cellColor={sky.grid}
          sectionSize={25}
          sectionThickness={0.8}
          sectionColor="#4d515d"
          fadeDistance={fitDistance * 1.25}
          fadeStrength={1.7}
          followCamera={false}
          infiniteGrid
        />
      )}

      {/* ---------- roads, straight off the A_ROAD layer ---------- */}
      {!photo && (
        <lineSegments geometry={roads}>
          <lineBasicMaterial
            color="#a7abb6"
            transparent
            opacity={mode === "plan" ? 1 : 0.8}
          />
        </lineSegments>
      )}

      {/* ---------- the plots ---------- */}
      {SITE.plots.map((p) => (
        <PlotBlock
          key={p.id}
          plot={p}
          mode={mode}
          tex={tex}
          dimmed={!shown(p.block)}
          hovered={hovered === p.id}
          selected={selected === p.id}
          onHover={(id) => onHover(shown(p.block) ? id : null)}
          onSelect={(id) =>
            shown(p.block) && onSelect(selected === id ? null : id)
          }
        />
      ))}

      {/* clicking the ground clears the selection */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.03, 0]}
        onClick={() => onSelect(null)}
      >
        <planeGeometry args={[640, 640]} />
        <meshBasicMaterial visible={false} />
      </mesh>

      {/* ---------- the pin on the active plot ---------- */}
      {activePlot && (
        <Html
          position={[
            activePlot.c[0],
            activePlot.floors * FLOOR_H + 6,
            activePlot.c[1],
          ]}
          center
          zIndexRange={[20, 10]}
          style={{ pointerEvents: "none" }}
        >
          <div className="-translate-y-2 border border-bronze/60 bg-ink/90 px-3 py-2 backdrop-blur-sm">
            <p className="font-mono text-[0.7rem] tracking-[0.18em] text-bronze">
              {activePlot.id}
            </p>
            <p className="mt-1 font-mono text-[0.62rem] whitespace-nowrap text-bone/70">
              {activePlot.area} m² · {activePlot.floors} storey
              {activePlot.floors > 1 ? "s" : ""}
            </p>
          </div>
        </Html>
      )}

      {/* ---------- drawing annotations, in plan mode only ---------- */}
      {mode === "plan" &&
        [...ROAD_NOTES, ...SITE_NOTES].map((n, i) => (
          <Html
            key={`${n.t}-${i}`}
            position={[n.p[0], 0.6, n.p[1]]}
            center
            zIndexRange={[8, 4]}
            style={{ pointerEvents: "none" }}
          >
            <span className="font-mono text-[0.52rem] tracking-[0.14em] whitespace-nowrap text-bone/40 uppercase">
              {n.t}
            </span>
          </Html>
        ))}
    </>
  );
}
