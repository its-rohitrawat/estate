"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { FLOOR_H, type Plot } from "@/lib/siteModel";
import {
  buildingWalls,
  floorLines,
  parapetRing,
  ringLines,
  slab,
} from "./geometry";
import { facadeFor, type SceneTextures } from "./textures";
import type { ViewMode } from "./types";
import { AT_GRADE, buildArchitecture } from "./architecture";
import type { FacadeAtlas } from "./facadeAtlas";

const { damp } = THREE.MathUtils;

/** Plan mode lays every plot down to a pad so the drawing reads. */
const PAD_H = 0.45;

const STONE = 0xb0a898;
const HILIT = 0xc9a86d;

type Props = {
  plot: Plot;
  mode: ViewMode;
  tex: SceneTextures;
  /** Glazing drawn to the renders, shared by every plot. */
  atlas: FacadeAtlas;
  dimmed: boolean;
  hovered: boolean;
  selected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  /** Seen from district scale or further: signs and awnings are below a pixel. */
  far?: boolean;
};

export default function PlotBlock({
  plot,
  mode,
  tex,
  atlas,
  dimmed,
  hovered,
  selected,
  onHover,
  onSelect,
  far = false,
}: Props) {
  const group = useRef<THREE.Group>(null);
  const stack = useRef<THREE.Group>(null);
  const wallMat = useRef<THREE.MeshStandardMaterial>(null);
  const roofMat = useRef<THREE.MeshStandardMaterial>(null);
  const parapetMat = useRef<THREE.MeshStandardMaterial>(null);
  const lineMat = useRef<THREE.LineBasicMaterial>(null);
  const ringMat = useRef<THREE.LineBasicMaterial>(null);
  const lineObj = useRef<THREE.LineSegments>(null);
  const ringObj = useRef<THREE.LineSegments>(null);

  // S01 is the yard over the underground STP; see AT_GRADE
  const fullH = AT_GRADE.has(plot.id) ? 0.3 : plot.floors * FLOOR_H;
  const photo = mode === "render" || mode === "night";
  // Render and Night show the architecture; Massing and Plan the study block
  const detailed = photo && plot.block !== "S";
  const arch = useMemo(() => (plot.block !== "S" ? buildArchitecture(plot) : null), [plot]);
  useEffect(
    () => () => {
      if (!arch) return;
      Object.values(arch).forEach((g) => g.dispose());
    },
    [arch],
  );
  const detail = useRef<THREE.Group>(null);
  const glassMat = useRef<THREE.MeshStandardMaterial>(null);
  const trimMat = useRef<THREE.MeshStandardMaterial>(null);
  const signMat = useRef<THREE.MeshStandardMaterial>(null);
  const fabricMat = useRef<THREE.MeshStandardMaterial>(null);

  // Modelled one unit tall and scaled, so a single group scale animates the
  // walls, roof, parapet and storey lines together.
  const walls = useMemo(
    () => buildingWalls(plot.poly, 1, plot.floors),
    [plot.poly, plot.floors],
  );
  const roof = useMemo(() => slab(plot.poly, 5), [plot.poly]);
  const parapet = useMemo(
    () => parapetRing(plot.poly, 1, 0.8 / fullH),
    [plot.poly, fullH],
  );
  const lines = useMemo(
    () => floorLines(plot.poly, plot.floors),
    [plot.poly, plot.floors],
  );
  const ring = useMemo(() => ringLines(plot.poly), [plot.poly]);

  useEffect(() => {
    const all = [walls, roof, parapet, lines, ring];
    return () => all.forEach((g) => g.dispose());
  }, [walls, roof, parapet, lines, ring]);

  const facade = tex[facadeFor(plot.id)];
  const state = useRef({
    h: fullH,
    lift: 0,
    glow: 0,
    fade: 1,
    lines: 0,
    photo: 1,
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const s = state.current;
    const g = group.current;
    if (!g || !stack.current) return;

    s.h = damp(s.h, mode === "plan" ? PAD_H : fullH, 6, dt);
    s.lift = damp(s.lift, selected ? 2.4 : hovered ? 1.2 : 0, 8, dt);
    s.glow = damp(s.glow, selected ? 1 : hovered ? 0.6 : 0, 10, dt);
    s.fade = damp(s.fade, dimmed ? 0.1 : 1, 7, dt);
    s.lines = damp(s.lines, mode === "massing" ? 1 : 0, 6, dt);
    s.photo = damp(s.photo, photo ? 1 : 0, 8, dt);

    g.position.y = s.lift;
    stack.current.scale.y = Math.max(0.001, s.h);
    if (detail.current) detail.current.scale.y = Math.max(0.001, s.h / fullH);
    const night = mode === "night";
    if (glassMat.current) {
      const m = glassMat.current;
      m.opacity = s.fade;
      // warm interiors read through the glass by day; at night they carry it
      m.emissiveIntensity = night ? 1.05 : 0.07 + s.glow * 0.1;
      m.color.setHex(night ? 0x4a5468 : 0xffffff);
    }
    if (trimMat.current) {
      const m = trimMat.current;
      m.opacity = s.fade;
      m.color.setHex(night ? 0x59627a : 0xeff1f1);
      m.emissive.setHex(HILIT);
      m.emissiveIntensity = s.glow * 0.32;
    }
    if (signMat.current) {
      signMat.current.opacity = s.fade;
      signMat.current.emissiveIntensity = night ? 0.22 : 0;
    }
    if (fabricMat.current) {
      fabricMat.current.opacity = s.fade;
      fabricMat.current.color.setHex(night ? 0x6c6a66 : 0xf1ede4);
    }

    const active = selected || hovered;

    // Blending only while dimmed. A transparent surface is drawn after
    // everything else and hides nothing from the GPU; an opaque one lets it
    // skip whatever lies behind (the glazing and frames cover a lot of screen).
    const blend = s.fade < 0.995;
    for (const r of [wallMat, roofMat, parapetMat, glassMat, trimMat, signMat, fabricMat]) {
      const m = r.current;
      if (m && m.transparent !== blend) {
        m.transparent = blend;
        m.needsUpdate = true;
      }
    }

    if (wallMat.current) {
      const m = wallMat.current;
      m.opacity = s.fade;
      if (photo) {
        // Night simply multiplies the facade dark and lets the same image emit:
        // the bright glass in the texture becomes the lit windows.
        m.color.setHex(mode === "night" ? 0x39435c : 0xffffff);
        m.emissiveIntensity =
          mode === "night" ? 0.55 + s.glow * 0.25 : s.glow * 0.18;
        m.emissive.setHex(mode === "night" ? 0xffb066 : HILIT);
        m.roughness = 0.58;
        m.metalness = 0;
      } else {
        m.color.setHex(active ? HILIT : STONE);
        m.emissive.setHex(active ? 0x8a6a2e : 0x141414);
        m.emissiveIntensity = 0.04 + s.glow * 0.6;
        m.roughness = 0.68;
        m.metalness = 0.04;
      }
    }
    if (roofMat.current) {
      const m = roofMat.current;
      m.opacity = s.fade;
      m.color.setHex(photo ? 0xd8d4cc : active ? HILIT : STONE);
    }
    if (parapetMat.current) {
      const m = parapetMat.current;
      m.opacity = s.fade;
      m.color.setHex(photo ? 0xe6e3dc : active ? HILIT : STONE);
    }
    if (lineMat.current) {
      lineMat.current.opacity = s.fade * s.lines * (0.5 + s.glow * 0.35);
      lineMat.current.color.setHex(active ? 0x3c2f16 : 0x6b6357);
    }
    if (ringMat.current) {
      ringMat.current.opacity =
        s.fade * (mode === "render" ? s.glow : 0.3 + s.glow * 0.7);
      ringMat.current.color.setHex(active ? 0xf4f1ea : 0xc2a36b);
    }
    // a line at zero opacity still costs a draw call: storey lines show only
    // in Massing, the boundary in Render only on hover
    if (lineObj.current && lineMat.current) lineObj.current.visible = lineMat.current.opacity > 0.004;
    if (ringObj.current && ringMat.current) ringObj.current.visible = ringMat.current.opacity > 0.004;
  });

  return (
    <group ref={group}>
      <group ref={stack}>
        <mesh
          geometry={walls}
          visible={!detailed}
          castShadow
          receiveShadow
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(plot.id);
          }}
          onPointerOut={() => onHover(null)}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(plot.id);
          }}
        >
          <meshStandardMaterial
            ref={wallMat}
            map={photo ? facade : null}
            emissiveMap={mode === "night" ? facade : null}
            color={photo ? "#ffffff" : "#b0a898"}
            roughness={0.5}
            metalness={0.1}
          />
        </mesh>

        <mesh geometry={roof} position={[0, 1, 0]} castShadow receiveShadow>
          <meshStandardMaterial
            ref={roofMat}
            map={photo ? tex.roof : null}
            color={photo ? "#d8d4cc" : "#b0a898"}
            roughness={0.86}
            metalness={0.02}
          />
        </mesh>

        <mesh geometry={parapet} castShadow visible={!detailed}>
          <meshStandardMaterial
            ref={parapetMat}
            color="#e6e3dc"
            roughness={0.72}
            metalness={0.02}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* storey lines: what turns a study-model block into a building */}
        <lineSegments ref={lineObj} geometry={lines}>
          <lineBasicMaterial
            ref={lineMat}
            color="#6b6357"
            transparent
            opacity={0}
          />
        </lineSegments>
      </group>

      {/* the architecture, drawn to the renders (Render and Night) */}
      {arch && (
        <group ref={detail} visible={detailed}>
          <mesh
            geometry={arch.glass}
            castShadow
            receiveShadow
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(plot.id);
            }}
            onPointerOut={() => onHover(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(plot.id);
            }}
          >
            <meshStandardMaterial
              ref={glassMat}
              map={atlas.day}
              emissiveMap={atlas.night}
              emissive="#ffffff"
              emissiveIntensity={0.16}
              roughnessMap={atlas.pbr}
              metalnessMap={atlas.pbr}
              roughness={1}
              metalness={1}
            />
          </mesh>
          <mesh
            geometry={arch.trim}
            castShadow
            receiveShadow
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(plot.id);
            }}
            onPointerOut={() => onHover(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(plot.id);
            }}
          >
            <meshStandardMaterial ref={trimMat} color="#eff1f1" roughness={0.42} metalness={0.06} />
          </mesh>
          <mesh geometry={arch.signs} visible={!far}>
            <meshStandardMaterial
              ref={signMat}
              color="#16181b"
              roughness={0.35}
              metalness={0.3}
              emissive="#fff4e0"
              emissiveIntensity={0}
            />
          </mesh>
          <mesh geometry={arch.fabric} castShadow visible={!far}>
            <meshStandardMaterial
              ref={fabricMat}
              color="#f1ede4"
              roughness={0.9}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* the plot boundary exactly as the drawing has it */}
      <lineSegments ref={ringObj} geometry={ring}>
        <lineBasicMaterial
          ref={ringMat}
          color="#c2a36b"
          transparent
          opacity={0.3}
        />
      </lineSegments>
    </group>
  );
}
