"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { centroid, pairs, readImage, type District } from "@/lib/district";
import type { ViewMode } from "@/components/masterplan/types";
import { photoPixels } from "./ground";
import {
  buildMassing,
  canvasTexture,
  facadeCanvas,
  flatKey,
  injectFlatten,
  type MassItem,
} from "./massing";

const { damp } = THREE.MathUtils;

const TOWER_TINTS = ["#efe9dd", "#e7ddcc", "#ddd6ca", "#f2ece3", "#e5d6c4", "#dcd2c6"];
const LOW_TINTS = ["#d9cfbf", "#cfc4b2", "#e0d6c6", "#c9bfae", "#d6c8b5", "#cdb9a5", "#c4bbb0"];

export type Facades = {
  towerDay: THREE.Texture;
  towerNight: THREE.Texture;
  lowDay: THREE.Texture;
  lowNight: THREE.Texture;
};

/** Generic facade textures, generated once per canvas. */
export function useFacades(): Facades {
  const gl = useThree((s) => s.gl);
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const f = useMemo(
    () => ({
      towerDay: canvasTexture(facadeCanvas("tower", false, 11), true, aniso),
      towerNight: canvasTexture(facadeCanvas("tower", true, 23), true, aniso),
      lowDay: canvasTexture(facadeCanvas("low", false, 5), true, aniso),
      lowNight: canvasTexture(facadeCanvas("low", true, 41), true, aniso),
    }),
    [aniso],
  );
  useEffect(() => () => Object.values(f).forEach((t) => t.dispose()), [f]);
  return f;
}

const CONCRETE = new THREE.Color("#cdc6b8");

/**
 * Roof colours read off the ground photograph. The image is 10 m a pixel, so a
 * small roof shares its pixel with the yard round it; the brightest pixel in
 * the neighbourhood is nearly always the roof (concrete outshines soil and
 * shade), and a pull toward plain concrete covers the rest.
 */
function roofSampler(d: District, img: HTMLImageElement | null) {
  const g = d.data.ground;
  if (!img || !g) return null;
  const px = photoPixels(img, g.px).data;
  const ppm = g.px / (2 * g.extent);
  return (x: number, z: number, halfSize: number) => {
    const ci = Math.floor((x + g.extent) * ppm);
    const cj = Math.floor((z + g.extent) * ppm);
    const rad = Math.min(2, Math.max(1, Math.round(halfSize * ppm)));
    let best = -1;
    let at = -1;
    for (let j = cj - rad; j <= cj + rad; j++) {
      for (let i = ci - rad; i <= ci + rad; i++) {
        if (i < 0 || j < 0 || i >= g.px || j >= g.px) continue;
        const k = (j * g.px + i) * 4;
        const lum = 0.2126 * px[k] + 0.7152 * px[k + 1] + 0.0722 * px[k + 2];
        if (lum > best) {
          best = lum;
          at = k;
        }
      }
    }
    if (at < 0) return null;
    return new THREE.Color()
      .setRGB(px[at] / 255, px[at + 1] / 255, px[at + 2] / 255, THREE.SRGBColorSpace)
      .lerp(CONCRETE, 0.3);
  };
}

/** Flatten target per mode: plan mode lays every building down to a pad. */
export const flatFor = (mode: ViewMode) => (mode === "plan" ? 0.015 : 1);

/**
 * Every other building OSM maps within ~3 km: 6,600 footprints in four draw
 * calls. Heights are OSM's where tagged, nominal by type otherwise (the panel
 * says so) — these are context, not subjects.
 */
export default function ContextBuildings({
  district,
  mode,
  facades,
  hideTall = false,
}: {
  district: District;
  mode: ViewMode;
  facades: Facades;
  /** The supplied tower model stands in for the tall blocks (Render mode). */
  hideTall?: boolean;
}) {
  const groundImg = district.data.ground ? readImage(district.data.ground.url) : null;
  const geo = useMemo(() => {
    const tall: MassItem[] = [];
    const low: MassItem[] = [];
    const sample = roofSampler(district, groundImg);
    district.data.buildings.forEach((b, i) => {
      const ring = pairs(b.p);
      const [cx, cz] = centroid(b.p);
      let minX = Infinity, maxX = -Infinity;
      for (const [x] of ring) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
      }
      const roof = sample?.(cx, cz, (maxX - minX) / 2) ?? undefined;
      const tint = new THREE.Color(
        b.k === "a" || b.h > 18
          ? TOWER_TINTS[i % TOWER_TINTS.length]
          : LOW_TINTS[(i * 7) % LOW_TINTS.length],
      );
      // walls the satellite can't see: the usual plaster tints, leaning a
      // little toward the roof so a building reads as one thing
      if (roof) tint.lerp(roof, 0.25);
      const item: MassItem = {
        ring,
        ground: district.heightAt(cx, cz),
        height: b.h,
        ftf: b.k === "a" ? 3.15 : 3.2,
        tint,
        roof,
      };
      (b.k === "a" || b.h > 18 ? tall : low).push(item);
    });
    return { tall: buildMassing(tall), low: buildMassing(low) };
  }, [district, groundImg]);

  useEffect(
    () => () => {
      geo.tall.walls.dispose();
      geo.tall.roofs.dispose();
      geo.low.walls.dispose();
      geo.low.roofs.dispose();
    },
    [geo],
  );

  const uFlat = useRef({ value: flatFor(mode) });
  const onCompile = useCallback(
    (shader: Parameters<typeof injectFlatten>[0]) => injectFlatten(shader, uFlat.current),
    [],
  );
  const tall = useRef<THREE.MeshStandardMaterial>(null);
  const low = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    uFlat.current.value = damp(uFlat.current.value, flatFor(mode), 5, dt);
    const glow = mode === "night" ? 1 : 0;
    if (tall.current)
      tall.current.emissiveIntensity = damp(tall.current.emissiveIntensity, glow * 0.9, 3, dt);
    if (low.current)
      low.current.emissiveIntensity = damp(low.current.emissiveIntensity, glow * 0.7, 3, dt);
  });

  // textured by day, a plain study model, lit windows at night; keyed by mode
  // so each swap compiles a fresh program rather than patching a live one
  const photo = mode === "render" || mode === "night";
  const wallColor =
    mode === "night" ? "#3a4256" : mode === "massing" ? "#8d877c" : mode === "plan" ? "#4a4c55" : "#ffffff";
  const roofColor =
    mode === "night" ? "#2a2f3c" : mode === "massing" ? "#a29b8f" : mode === "plan" ? "#5a5d68" : "#ffffff";
  const wall = (ref: typeof tall, day: THREE.Texture, night: THREE.Texture) => (
    <meshStandardMaterial
      key={mode}
      ref={ref}
      map={photo ? day : null}
      emissiveMap={mode === "night" ? night : null}
      emissive="#ffffff"
      emissiveIntensity={0}
      vertexColors={photo}
      color={wallColor}
      roughness={0.82}
      metalness={0.02}
      onBeforeCompile={onCompile}
      customProgramCacheKey={flatKey}
    />
  );
  const roof = (
    <meshStandardMaterial
      key={mode}
      vertexColors={photo}
      color={roofColor}
      roughness={0.92}
      metalness={0}
      onBeforeCompile={onCompile}
      customProgramCacheKey={flatKey}
    />
  );

  // context never takes the pointer: raycasting 6,600 merged prisms per move
  // would cost more than everything else in the scene put together
  const noRay = () => null;

  return (
    <group>
      <mesh geometry={geo.tall.walls} castShadow receiveShadow raycast={noRay} visible={!hideTall}>
        {wall(tall, facades.towerDay, facades.towerNight)}
      </mesh>
      <mesh geometry={geo.tall.roofs} receiveShadow raycast={noRay} visible={!hideTall}>
        {roof}
      </mesh>
      <mesh geometry={geo.low.walls} castShadow receiveShadow raycast={noRay}>
        {wall(low, facades.lowDay, facades.lowNight)}
      </mesh>
      <mesh geometry={geo.low.roofs} receiveShadow raycast={noRay}>
        {roof}
      </mesh>
    </group>
  );
}
