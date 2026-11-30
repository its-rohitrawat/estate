"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { readImage, type District } from "@/lib/district";
import type { ViewMode } from "@/components/masterplan/types";
import { groundBase, paintGround, paintNightLights, type Region } from "./ground";

/**
 * Close-up grain for the photographed ground. The satellite image is 10 m a
 * pixel, so under the camera it's a smear; this multiplies in the grain of
 * photo-scanned aerial soil (R) or grass-and-rock (G) (Poly Haven, CC0), chosen
 * per pixel by how green the photograph is there, at two scales so the tile
 * never shows, fading out by ~900 m where the photograph is sharp enough.
 */
function injectGroundDetail(
  shader: THREE.WebGLProgramParametersWithUniforms,
  u: Record<string, THREE.IUniform>,
) {
  Object.assign(shader.uniforms, u);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vDetailWorld;")
    .replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvDetailWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vDetailWorld;\nuniform sampler2D uDetail;\nuniform float uDetailOn;",
    )
    .replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      if (uDetailOn > 0.001) {
        float fade = (1.0 - smoothstep(140.0, 900.0, distance(cameraPosition, vDetailWorld))) * uDetailOn;
        if (fade > 0.0) {
          vec2 p = vDetailWorld.xz;
          vec3 big = texture2D(uDetail, p / 20.0).rgb;
          vec3 fine = texture2D(uDetail, p / 6.7 + vec2(0.37, 0.71)).rgb;
          vec3 c = diffuseColor.rgb;
          float veg = smoothstep(0.02, 0.3, (c.g - max(c.r, c.b)) / max(c.g, 1e-3));
          // grey is road: soil grain stays off the asphalt (roads sit near 0.2
          // saturation once drawn over the photograph; soil and scrub near 0.7)
          float hi = max(c.r, max(c.g, c.b));
          float land = smoothstep(0.24, 0.42, (hi - min(c.r, min(c.g, c.b))) / max(hi, 1e-3));
          float f = mix(big.r, big.g, veg) * 2.0 * mix(1.0, mix(fine.r, fine.g, veg) * 2.0, 0.6);
          diffuseColor.rgb *= mix(1.0, f, fade * 0.85 * land);
        }
      }`,
    );
}

/** Ground sits this far under y = 0 so South Drive's own apron reads on top. */
export const GROUND_DROP = 0.15;

type Layer = {
  key: "far" | "core" | "site";
  half: number;
  /** Half-width of the finer layer this one leaves a hole for. */
  hole: number;
  size: number;
  nightSize: number;
};

/**
 * One height grid, three meshes cut from it at matching vertices — the whole
 * 18 km square, a 4 km core and an 840 m pad round the site — each with its own
 * painted canvas. Each leaves a hole exactly where the finer one sits, so they
 * tile without overlapping and nothing has to fight for depth.
 */
function buildTerrain(d: District, half: number, hole: number, region: Region) {
  const { n, extent, step, heights } = d;
  const i0 = Math.max(0, Math.round((-half + extent) / step));
  const i1 = Math.min(n - 1, Math.round((half + extent) / step));
  const cols = i1 - i0 + 1;
  const pos = new Float32Array(cols * cols * 3);
  const uv = new Float32Array(cols * cols * 2);
  const x0 = region.cx - region.half;
  const z0 = region.cz - region.half;
  const span = 2 * region.half;
  let p = 0;
  let q = 0;
  for (let j = i0; j <= i1; j++) {
    const z = -extent + j * step;
    for (let i = i0; i <= i1; i++) {
      const x = -extent + i * step;
      pos[p++] = x;
      pos[p++] = heights[j * n + i] - GROUND_DROP;
      pos[p++] = z;
      uv[q++] = (x - x0) / span;
      uv[q++] = 1 - (z - z0) / span;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < cols - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i; // (i, j)
      const b = a + 1; // (i+1, j)
      const c = a + cols; // (i, j+1)
      const e = c + 1; // (i+1, j+1)
      const cx = -extent + (i0 + i + 0.5) * step;
      const cz = -extent + (i0 + j + 0.5) * step;
      if (Math.abs(cx) < hole && Math.abs(cz) < hole) continue;
      // split along b–c, matching District.heightAt; both faces point up
      idx.push(a, c, b, c, e, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function TerrainLayer({
  district,
  layer,
  mode,
  aniso,
  photo,
  detail,
}: {
  district: District;
  layer: Layer;
  mode: ViewMode;
  aniso: number;
  photo: HTMLImageElement | null;
  detail: THREE.Texture;
}) {
  const region = useMemo<Region>(() => ({ cx: 0, cz: 0, half: layer.half }), [layer.half]);
  const geo = useMemo(
    () => buildTerrain(district, layer.half, layer.hole, region),
    [district, layer.half, layer.hole, region],
  );
  useEffect(() => () => geo.dispose(), [geo]);

  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = layer.size;
    return c;
  }, [layer.size]);
  const night = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = layer.nightSize;
    return c;
  }, [layer.nightSize]);

  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const tex = useRef<THREE.CanvasTexture>(null);
  const nightTex = useRef<THREE.CanvasTexture>(null);
  const nightPainted = useRef(false);

  // repaint on mode change; the night light map only the first time it's needed
  useEffect(() => {
    paintGround(canvas, district, region, mode, layer.key, photo);
    if (tex.current) tex.current.needsUpdate = true;
    if (mode === "night" && !nightPainted.current) {
      paintNightLights(night, district, region, layer.key);
      if (nightTex.current) nightTex.current.needsUpdate = true;
      nightPainted.current = true;
    }
  }, [canvas, night, district, region, mode, layer.key, photo]);

  const uniforms = useRef<Record<string, THREE.IUniform>>({
    uDetail: { value: detail },
    uDetailOn: { value: 0 },
  });
  const onCompile = useCallback(
    (shader: THREE.WebGLProgramParametersWithUniforms) => injectGroundDetail(shader, uniforms.current),
    [],
  );
  const programKey = useCallback(() => "terrain-detail", []);

  const glow = useRef(0);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.05);
    glow.current = THREE.MathUtils.damp(glow.current, mode === "night" ? 1 : 0, 3, step);
    if (mat.current) mat.current.emissiveIntensity = glow.current * 1.35;
    const u = uniforms.current;
    u.uDetail.value = detail;
    u.uDetailOn.value = THREE.MathUtils.damp(u.uDetailOn.value, mode === "render" && photo ? 1 : 0, 4, step);
  });

  return (
    <mesh
      geometry={geo}
      receiveShadow
      renderOrder={layer.key === "far" ? 0 : layer.key === "core" ? 1 : 2}
    >
      <meshStandardMaterial
        ref={mat}
        roughness={mode === "plan" ? 1 : 0.97}
        metalness={0}
        emissive="#ffffff"
        emissiveIntensity={0}
        onBeforeCompile={onCompile}
        customProgramCacheKey={programKey}
      >
        <canvasTexture
          ref={tex}
          attach="map"
          args={[canvas]}
          colorSpace={THREE.SRGBColorSpace}
          anisotropy={aniso}
        />
        <canvasTexture
          ref={nightTex}
          attach="emissiveMap"
          args={[night]}
          colorSpace={THREE.SRGBColorSpace}
        />
      </meshStandardMaterial>
    </mesh>
  );
}

export default function Terrain({
  district,
  mode,
  lowSpec,
}: {
  district: District;
  mode: ViewMode;
  lowSpec: boolean;
}) {
  const gl = useThree((s) => s.gl);
  // the satellite photograph, if the build made one (suspends until loaded)
  const photo = district.data.ground ? readImage(district.data.ground.url) : null;
  // data, not colour: 128 means "leave the photograph as it is"
  const detail = useMemo(() => {
    const t = new THREE.TextureLoader().load("/textures/cc0/ground-detail.webp");
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => detail.dispose(), [detail]);
  const maxTex = gl.capabilities.maxTextureSize;
  // 8x reads the same as 16x at these grazing angles, for less sampling
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());

  const layers = useMemo<Layer[]>(() => {
    const cap = (s: number) => Math.min(s, maxTex);
    return [
      { key: "far", half: district.extent, hole: 2040, size: cap(lowSpec ? 1024 : 2048), nightSize: 1024 },
      { key: "core", half: 2040, hole: 420, size: cap(lowSpec ? 2048 : 4096), nightSize: cap(lowSpec ? 1024 : 2048) },
      { key: "site", half: 420, hole: 0, size: cap(lowSpec ? 1024 : 2048), nightSize: 1024 },
    ];
  }, [district.extent, maxTex, lowSpec]);

  return (
    <group>
      {layers.map((l) => (
        <TerrainLayer
          key={l.key}
          district={district}
          layer={l}
          mode={mode}
          aniso={aniso}
          photo={photo}
          detail={detail}
        />
      ))}
      {/* horizon apron: the land beyond the modelled square, lost in haze */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -GROUND_DROP - 3, 0]} renderOrder={-1}>
        <ringGeometry args={[district.extent * 0.97, 120000, 64, 1]} />
        <meshStandardMaterial color={groundBase(mode, district)} roughness={1} metalness={0} />
      </mesh>
    </group>
  );
}
