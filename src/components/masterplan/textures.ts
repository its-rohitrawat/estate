"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";

const URLS = {
  facadeA: "/textures/facade-a.webp",
  facadeB: "/textures/facade-b.webp",
  facadeC: "/textures/facade-c.webp",
  party: "/textures/party.webp",
  paving: "/textures/paving.webp",
  roof: "/textures/roof.webp",
  asphalt: "/textures/asphalt.webp",
  grass: "/textures/grass.webp",
  hedge: "/textures/hedge.webp",
  sky: "/textures/sky.webp",
};

export type SceneTextures = Record<keyof typeof URLS, THREE.Texture>;

/**
 * Every surface material is lifted from the project's own renders, so the model
 * and the render library show the same building. Loaded once and shared: the
 * per-plot UVs already carry the real-world tiling, so no per-mesh repeat.
 */
export function useSceneTextures(): SceneTextures {
  const t = useTexture(URLS) as unknown as SceneTextures;

  return useMemo(() => {
    for (const [k, tex] of Object.entries(t) as [
      keyof SceneTextures,
      THREE.Texture,
    ][]) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      if (k === "sky") {
        tex.mapping = THREE.EquirectangularReflectionMapping;
      } else {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
      }
      tex.needsUpdate = true;
    }
    return t;
  }, [t]);
}

const SURFACE_URLS = {
  grassMap: "/textures/cc0/grass-diff.webp",
  grassNormal: "/textures/cc0/grass-nor.webp",
  grassRough: "/textures/cc0/grass-rough.webp",
};
export type SurfaceTextures = Record<keyof typeof SURFACE_URLS, THREE.Texture>;

/**
 * Photo-scanned grass for the planting beds (Poly Haven, CC0), tiled at its
 * real 2 m against the beds' 6 m UV unit and tinted to the renders' green.
 * (The court is stone paving drawn to the renders; see facadeAtlas.)
 */
export function useSurfaceTextures(): SurfaceTextures {
  const t = useTexture(SURFACE_URLS) as unknown as SurfaceTextures;
  return useMemo(() => {
    for (const [k, tex] of Object.entries(t) as [keyof SurfaceTextures, THREE.Texture][]) {
      // colour maps are sRGB; normal and roughness are data
      tex.colorSpace = k.endsWith("Map") ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      const unit = 6 / 2.0;
      tex.repeat.set(unit, unit);
      tex.needsUpdate = true;
    }
    return t;
  }, [t]);
}

export const FACADE_KEYS = ["facadeA", "facadeB", "facadeC"] as const;

/** Stable per-plot facade choice, so a terrace isn't 39 copies of one elevation. */
export function facadeFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return FACADE_KEYS[h % FACADE_KEYS.length];
}
