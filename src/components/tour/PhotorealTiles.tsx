"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { TilesPlugin, TilesRenderer } from "3d-tiles-renderer/r3f";
import type { TilesRenderer as TilesRendererImpl } from "3d-tiles-renderer/three";
import {
  GLTFExtensionsPlugin,
  GoogleCloudAuthPlugin,
  ReorientationPlugin,
  TileFlatteningPlugin,
  TilesFadePlugin,
} from "3d-tiles-renderer/plugins";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { SITE } from "@/lib/siteModel";
import { convexHull, expandRing } from "@/components/masterplan/geometry";
import type { District } from "@/lib/district";
import { rig } from "./CameraRig";
import { GOOGLE_TILES_KEY, getPhotoreal, setPhotoreal, usePhotoreal } from "./photoreal";

const DEG = Math.PI / 180;

/**
 * The flattening plugin as it behaves: `addShape` takes an options object
 * (the bundled typings still describe an older numeric signature).
 */
type Flattener = {
  hasShape(mesh: THREE.Mesh): boolean;
  deleteShape(mesh: THREE.Mesh): boolean;
  addShape(mesh: THREE.Mesh, direction: THREE.Vector3, options?: { threshold?: number }): void;
};
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Ground probes: two rings round the compound, outside the area that gets
 * flattened, so the median lands on the surrounding roads and verges rather
 * than on a roof.
 */
const PROBES: [number, number][] = [];
for (const r of [130, 175]) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    PROBES.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
}

/**
 * The compound as drawn, a few metres past the paved apron. The scan inside it
 * is today's building site; it is pressed flat so the drawn model stands on
 * level ground instead of through half-built structures.
 */
function siteFootprint() {
  const pts = [...SITE.plots.flatMap((p) => p.poly), ...SITE.roads.flatMap((r) => r.pts)];
  const ring = expandRing(convexHull(pts), 11);
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ShapeGeometry(shape);
  // the shape is drawn in x/y; lay it on the ground (x east, z south)
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.12, 0);
  return geo;
}

/**
 * Google's photogrammetry of the district, streamed as 3D Tiles and placed in
 * the tour's frame: metres, x east, z south, the DWG centre at the origin.
 * The reorientation plugin puts that point at the origin facing x west and
 * z north, so the whole thing is turned half a revolution; the ground height
 * there is then measured off the scan itself and lifted to y = 0.
 */
export default function PhotorealTiles({
  district,
  active,
}: {
  district: District;
  /** Render mode: draw and refine the scan. Otherwise it stays loaded but idle. */
  active: boolean;
}) {
  const tiles = useRef<TilesRendererImpl | null>(null);
  const lift = useRef<THREE.Group>(null);
  const shape = useRef<THREE.Mesh | null>(null);
  const locked = useRef(false);
  const frames = useRef(0);

  const { lat, lon } = district.data.meta.origin;
  // Plugin arguments are compared by identity; a new object would rebuild the
  // plugin, and a rebuilt auth plugin is a new (billable) session.
  const auth = useMemo(
    () => [{ apiToken: GOOGLE_TILES_KEY, autoRefreshToken: true }] as [{ apiToken: string; autoRefreshToken: boolean }],
    [],
  );
  const orient = useMemo(
    () => [{ lat: lat * DEG, lon: lon * DEG, height: 0, recenter: true }] as [{ lat: number; lon: number; height: number; recenter: boolean }],
    [lat, lon],
  );
  const draco = useMemo(() => new DRACOLoader().setDecoderPath("/draco/"), []);
  const gltf = useMemo(() => [{ dracoLoader: draco }] as [{ dracoLoader: DRACOLoader }], [draco]);
  useEffect(
    () => () => {
      draco.dispose();
    },
    [draco],
  );

  const footprint = useMemo(() => siteFootprint(), []);
  useEffect(() => () => footprint.dispose(), [footprint]);

  /** (Re)place the flattening shape, which lives in the tileset's own frame. */
  const placeShape = useCallback(() => {
    const t = tiles.current;
    const f = t?.getPluginByName("TILE_FLATTENING_PLUGIN") as Flattener | null | undefined;
    if (!t || !f) return;
    t.group.updateMatrixWorld(true);
    const toLocal = t.group.matrixWorld.clone().invert();
    if (!shape.current) shape.current = new THREE.Mesh(footprint);
    const m = shape.current;
    toLocal.decompose(m.position, m.quaternion, m.scale);
    m.updateMatrixWorld(true);
    const up = UP.clone().transformDirection(toLocal);
    if (f.hasShape(m)) f.deleteShape(m);
    f.addShape(m, up, { threshold: Infinity });
  }, [footprint]);

  /** Read the ground height off the scan and lift it to the tour's y = 0. */
  const measure = useCallback(() => {
    const t = tiles.current;
    const g = lift.current;
    if (!t || !g || locked.current) return;
    g.parent?.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    ray.far = 12000;
    const ys: number[] = [];
    const hits: THREE.Intersection[] = [];
    for (const [x, z] of PROBES) {
      ray.set(new THREE.Vector3(x, 6000, z), DOWN);
      hits.length = 0;
      t.group.raycast(ray, hits);
      if (hits.length) {
        hits.sort((a, b) => a.distance - b.distance);
        ys.push(hits[0].point.y);
      }
    }
    if (ys.length < PROBES.length / 2) return;
    ys.sort((a, b) => a - b);
    const ground = ys[Math.floor(ys.length / 2)];
    if (Math.abs(ground) > 0.25) {
      g.position.y -= ground;
      g.updateMatrixWorld(true);
      placeShape();
    } else {
      const f = t.getPluginByName("TILE_FLATTENING_PLUGIN") as Flattener | null;
      if (!shape.current || !f?.hasShape(shape.current)) placeShape();
    }
    // once the camera has been close to the site the reading is from fine
    // tiles; stop re-measuring so the ground never shifts under the viewer
    if (rig.distance < 2500 && rig.target.length() < 600) locked.current = true;
    if (getPhotoreal().status === "loading") setPhotoreal({ status: "ready" });
  }, [placeShape]);

  const onError = useCallback((e: { tile: unknown }) => {
    // One tile failing mid-session is a network blip the renderer retries; the
    // session itself failing (no root) means the key, its referrer restriction
    // or the daily cap refused it. No detail is logged: request URLs carry the key.
    if (e.tile && tiles.current?.root) return;
    if (getPhotoreal().status !== "ready") {
      setPhotoreal({ status: "failed" });
      console.warn("Photorealistic 3D Tiles unavailable; showing the tour's own model.");
    }
  }, []);

  // Google's data credits change with what's in view; collect them about once
  // a second for the attribution line.
  useFrame(() => {
    if (!active || ++frames.current % 50 !== 0) return;
    const t = tiles.current;
    if (!t) return;
    const credits = t
      .getAttributions()
      .filter((a) => a.type === "string")
      .map((a) => String(a.value))
      .join("; ");
    setPhotoreal({ credits });
  });

  const ready = usePhotoreal().status === "ready";
  if (!GOOGLE_TILES_KEY) return null;

  return (
    // plugin frame: x west, z north. Tour frame: x east, z south.
    <group rotation-y={Math.PI}>
      <group ref={lift} visible={active && ready}>
        <TilesRenderer
          ref={tiles}
          enabled={active}
          onTilesLoadEnd={measure}
          onLoadError={onError}
        >
          <TilesPlugin plugin={GoogleCloudAuthPlugin} args={auth} />
          <TilesPlugin plugin={ReorientationPlugin} args={orient} />
          <TilesPlugin plugin={GLTFExtensionsPlugin} args={gltf} />
          <TilesPlugin plugin={TileFlatteningPlugin} />
          <TilesPlugin plugin={TilesFadePlugin} />
        </TilesRenderer>
      </group>
    </group>
  );
}
