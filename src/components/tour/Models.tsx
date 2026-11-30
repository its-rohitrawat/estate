"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useLoader } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { SITE } from "@/lib/siteModel";
import { pairs, readImage, type District } from "@/lib/district";
import { photoPixels } from "./ground";

/*
 * The supplied models (tools/build-models.py): a glass tower that stands in
 * for every generic tall block in the surroundings, three trees for the canopy
 * nearest the site, and a bush for the scrub round it. They are stand-ins —
 * generic forms at real positions and real or nominal sizes — and the legend
 * says so. The named societies and South Drive are never replaced.
 */

type Part = { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] };

/** Every mesh under `root`, its transform baked in, ready to instance. */
function partsOf(root: THREE.Object3D, swap?: (m: THREE.Material) => THREE.Material): Part[] {
  const out: Part[] = [];
  const world = new THREE.Matrix4();
  const walk = (o: THREE.Object3D, parent: THREE.Matrix4) => {
    const m = new THREE.Matrix4().multiplyMatrices(parent, o.matrix.clone().compose(o.position, o.quaternion, o.scale));
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      const geometry = mesh.geometry.clone().applyMatrix4(m);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const material = swap ? mats.map(swap) : mats;
      out.push({ geometry, material: material.length === 1 ? material[0] : material });
    }
    o.children.forEach((c) => walk(c, m));
  };
  walk(root, world);
  return out;
}

/** Deterministic, so the placing is identical on every load. */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* level of detail                                                     */
/* ------------------------------------------------------------------ */

/*
 * The supplied models are dense: a tower is 13,000 triangles, a tree 10-13,000,
 * a bush 6,800. Drawn whole everywhere they cost most of the frame on an
 * integrated GPU, though past a few hundred metres their detail is smaller
 * than a pixel. Each is drawn whole near the camera and in lighter versions
 * further out; instances move between them as the camera moves.
 */

/**
 * Foliage, thinned: a share of its cards (a triangle, or two sharing an edge),
 * each grown about its own centre so the crown keeps its cover. `keepFor`
 * gives the share per material group. Deterministic, so every load matches.
 */
function thin(src: THREE.BufferGeometry, keepFor: (material: number) => number, seed: number) {
  const idx = src.index;
  const pos = src.getAttribute("position");
  const total = idx ? idx.count : pos.count;
  const vi = (c: number) => (idx ? idx.getX(c) : c);
  const same = (a: number, b: number) =>
    a === b || (pos.getX(a) === pos.getX(b) && pos.getY(a) === pos.getY(b) && pos.getZ(a) === pos.getZ(b));
  const names = Object.keys(src.attributes);
  const attrs = names.map((n) => src.getAttribute(n));
  const data: number[][] = names.map(() => []);
  const index: number[] = [];
  const groups: { start: number; count: number; materialIndex: number }[] = [];
  const ranges = src.groups.length ? src.groups : [{ start: 0, count: total, materialIndex: 0 }];
  const rnd = mulberry(seed);
  let vcount = 0;

  const emit = (c0: number, corners: number, grow: number) => {
    const local = new Map<number, number>();
    const verts: number[] = [];
    for (let k = 0; k < corners; k++) {
      const v = vi(c0 + k);
      if (!local.has(v)) {
        local.set(v, vcount + verts.length);
        verts.push(v);
      }
      index.push(local.get(v)!);
    }
    let cx = 0, cy = 0, cz = 0;
    for (const v of verts) {
      cx += pos.getX(v);
      cy += pos.getY(v);
      cz += pos.getZ(v);
    }
    cx /= verts.length;
    cy /= verts.length;
    cz /= verts.length;
    for (const v of verts) {
      attrs.forEach((a, i) => {
        if (names[i] === "position") {
          data[i].push(cx + (a.getX(v) - cx) * grow, cy + (a.getY(v) - cy) * grow, cz + (a.getZ(v) - cz) * grow);
        } else {
          for (let c = 0; c < a.itemSize; c++) data[i].push(a.getComponent(v, c));
        }
      });
    }
    vcount += verts.length;
  };

  for (const r of ranges) {
    const keep = keepFor(r.materialIndex ?? 0);
    const grow = keep < 1 ? Math.min(1.8, 1 / Math.sqrt(keep)) : 1;
    const from = index.length;
    const tris = Math.floor((Math.min(r.start + r.count, total) - r.start) / 3);
    let t = 0;
    while (t < tris) {
      const c0 = r.start + t * 3;
      let n = 1;
      if (t + 1 < tris) {
        let shared = 0;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (same(vi(c0 + a), vi(c0 + 3 + b))) shared++;
        if (shared === 2) n = 2;
      }
      if (keep >= 1 || rnd() < keep) emit(c0, n * 3, grow);
      t += n;
    }
    groups.push({ start: from, count: index.length - from, materialIndex: r.materialIndex ?? 0 });
  }

  const g = new THREE.BufferGeometry();
  names.forEach((n, i) => g.setAttribute(n, new THREE.Float32BufferAttribute(data[i], attrs[i].itemSize)));
  g.setIndex(index);
  if (src.groups.length) groups.forEach((r) => g.addGroup(r.start, r.count, r.materialIndex));
  g.computeBoundingSphere();
  return g;
}

/**
 * Architecture, coarsened: vertices snapped to a grid and merged, collapsed
 * triangles dropped, faces left hard (the build's own simplifier, at a
 * coarser cell). Mullions and fins go; the glass and the core stay.
 */
function coarsen(src: THREE.BufferGeometry, cell: number) {
  const idx = src.index;
  const pos = src.getAttribute("position");
  const total = idx ? idx.count : pos.count;
  const keyOf = new Map<string, number>();
  const sum: number[] = [];
  const cnt: number[] = [];
  const remap = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    let j = keyOf.get(k);
    if (j === undefined) {
      j = cnt.length;
      keyOf.set(k, j);
      sum.push(0, 0, 0);
      cnt.push(0);
    }
    sum[j * 3] += x;
    sum[j * 3 + 1] += y;
    sum[j * 3 + 2] += z;
    cnt[j]++;
    remap[i] = j;
  }
  const seen = new Set<string>();
  const out: number[] = [];
  for (let c = 0; c + 2 < total; c += 3) {
    const a = remap[idx ? idx.getX(c) : c];
    const b = remap[idx ? idx.getX(c + 1) : c + 1];
    const d = remap[idx ? idx.getX(c + 2) : c + 2];
    if (a === b || b === d || a === d) continue;
    const k = [a, b, d].sort((p, q) => p - q).join();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a, b, d);
  }
  const P = new Float32Array(out.length * 3);
  out.forEach((j, i) => {
    P[i * 3] = sum[j * 3] / cnt[j];
    P[i * 3 + 1] = sum[j * 3 + 1] / cnt[j];
    P[i * 3 + 2] = sum[j * 3 + 2] / cnt[j];
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** One version of a model, drawn for instances up to `until` metres away. */
type Level = { parts: Part[]; until: number };

/**
 * An instanced draw call per part per level. Each instance is drawn by the
 * first level whose range it is in; the split is redone whenever the camera
 * has moved a twentieth of the first level's range.
 */
function LodInstances({ levels, matrices }: { levels: Level[]; matrices: THREE.Matrix4[] }) {
  const meshes = useMemo(() => {
    const make = (p: Part) => {
      const im = new THREE.InstancedMesh(p.geometry, p.material, Math.max(1, matrices.length));
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // no shadow casting: the photograph under them already has the real
      // shadows, and the extra pass would cost more than the models
      im.castShadow = false;
      im.receiveShadow = true;
      // context: never takes the pointer
      im.raycast = () => {};
      return im;
    };
    return levels.map((l) => l.parts.map(make));
  }, [levels, matrices.length]);
  useEffect(() => () => meshes.flat().forEach((m) => m.dispose()), [meshes]);
  const centres = useMemo(() => matrices.map((m) => new THREE.Vector3().setFromMatrixPosition(m)), [matrices]);
  const last = useRef(new THREE.Vector3());
  const stale = useRef(true);
  useEffect(() => {
    stale.current = true;
  }, [meshes, centres]);

  useFrame(({ camera }) => {
    const cam = camera.position;
    if (!stale.current && cam.distanceTo(last.current) < levels[0].until * 0.05) return;
    stale.current = false;
    last.current.copy(cam);
    const counts = levels.map(() => 0);
    for (let i = 0; i < centres.length; i++) {
      const d = centres[i].distanceTo(cam);
      let l = 0;
      while (l < levels.length - 1 && d >= levels[l].until) l++;
      const k = counts[l]++;
      for (const m of meshes[l]) m.setMatrixAt(k, matrices[i]);
    }
    meshes.forEach((list, l) =>
      list.forEach((m) => {
        m.count = counts[l];
        m.instanceMatrix.needsUpdate = true;
        m.computeBoundingSphere();
      }),
    );
  });

  return (
    <>
      {meshes.flat().map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* towers                                                              */
/* ------------------------------------------------------------------ */

/** The tall blocks ContextBuildings draws as massing (same test). */
export const isTall = (b: { k: string; h: number }) => b.k === "a" || b.h > 18;

/** Minimum-area rectangle round a footprint: centre, axis angle, width, depth. */
function footprintRect(ring: [number, number][]) {
  const pts = [...ring].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  let best = { area: Infinity, a: 0, cx: 0, cz: 0, w: 1, d: 1 };
  for (let i = 0; i < hull.length; i++) {
    const [x1, z1] = hull[i];
    const [x2, z2] = hull[(i + 1) % hull.length];
    const a = Math.atan2(z2 - z1, x2 - x1);
    const c = Math.cos(a);
    const s = Math.sin(a);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of hull) {
      const u = x * c + z * s;
      const v = -x * s + z * c;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u);
      v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best.area) {
      const um = (u0 + u1) / 2;
      const vm = (v0 + v1) / 2;
      best = { area, a, cx: um * c - vm * s, cz: um * s + vm * c, w: u1 - u0, d: v1 - v0 };
    }
  }
  return best;
}

export function ModelTowers({ district, visible }: { district: District; visible: boolean }) {
  const { scene } = useGLTF("/models/tower.glb", false, false);
  const parts = useMemo(() => partsOf(scene), [scene]);
  // a tower past ~600 m is under 120 px tall: its fins are below a pixel
  const coarse = useMemo(
    () => parts.map((p) => ({ geometry: coarsen(p.geometry, 2.5), material: p.material })),
    [parts],
  );
  useEffect(() => () => coarse.forEach((p) => p.geometry.dispose()), [coarse]);
  const levels = useMemo(
    () => [
      { parts, until: 600 },
      { parts: coarse, until: Infinity },
    ],
    [parts, coarse],
  );
  const matrices = useMemo(() => {
    const box = new THREE.Box3();
    parts.forEach((p) => {
      p.geometry.computeBoundingBox();
      box.union(p.geometry.boundingBox!);
    });
    const size = box.getSize(new THREE.Vector3());
    const mid = box.getCenter(new THREE.Vector3());
    const rnd = mulberry(4242);
    const out: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (const b of district.data.buildings) {
      if (!isTall(b)) continue;
      const r = footprintRect(pairs(b.p));
      if (r.w < 4 || r.d < 4) continue;
      const g = district.heightAt(r.cx, r.cz) - 0.6;
      // fit the model's square plan to the footprint's rectangle and its
      // height to the block's; a random quarter turn first, for variety
      const turn = new THREE.Matrix4().makeRotationY((Math.floor(rnd() * 4) * Math.PI) / 2);
      const centre = new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y, -mid.z);
      const scale = new THREE.Matrix4().makeScale(r.w / size.x, b.h / size.y, r.d / size.z);
      q.setFromAxisAngle(up, -r.a);
      const place = new THREE.Matrix4().compose(new THREE.Vector3(r.cx, g, r.cz), q, new THREE.Vector3(1, 1, 1));
      out.push(place.multiply(scale).multiply(turn).multiply(centre));
    }
    return out;
  }, [district, parts]);
  return (
    <group visible={visible}>
      <LodInstances levels={levels} matrices={matrices} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* trees                                                               */
/* ------------------------------------------------------------------ */

const TREE_MODELS = ["/models/tree-walnut.glb", "/models/tree-sonneratia.glb", "/models/tree-broadleaf.glb"];

export type TreeSpot = { x: number; z: number; s: number };

/** The supplied trees on the canopy spots nearest the site; crowns do the rest. */
export function ModelTrees({
  district,
  spots,
  visible,
}: {
  district: District;
  spots: TreeSpot[];
  visible: boolean;
}) {
  const a = useGLTF(TREE_MODELS[0], false, false);
  const b = useGLTF(TREE_MODELS[1], false, false);
  const c = useGLTF(TREE_MODELS[2], false, false);
  const kinds = useMemo(
    () =>
      [a.scene, b.scene, c.scene].map((scene) => {
        const parts = partsOf(scene);
        const box = new THREE.Box3();
        parts.forEach((p) => {
          p.geometry.computeBoundingBox();
          box.union(p.geometry.boundingBox!);
        });
        // whole within 70 m; then half its cards, then a fifth, each grown
        // about its centre to keep the crown's cover (a tree at 220 m is a few
        // dozen pixels tall)
        const light = (keep: number, seed: number) =>
          parts.map((p, i) => ({ geometry: thin(p.geometry, () => keep, seed + i), material: p.material }));
        const levels: Level[] = [
          { parts, until: 70 },
          { parts: light(0.5, 17), until: 220 },
          { parts: light(0.22, 41), until: Infinity },
        ];
        return { levels, height: box.max.y - box.min.y };
      }),
    [a.scene, b.scene, c.scene],
  );
  useEffect(
    () => () => kinds.forEach((k) => k.levels.slice(1).forEach((l) => l.parts.forEach((p) => p.geometry.dispose()))),
    [kinds],
  );
  const perKind = useMemo(() => {
    const rnd = mulberry(91);
    const out: THREE.Matrix4[][] = kinds.map(() => []);
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    spots.forEach((p) => {
      const k = Math.floor(rnd() * kinds.length);
      // neem and peepal near the site: 9-13 m
      const h = 7.5 * p.s * 1.25;
      const sc = h / kinds[k].height;
      q.setFromAxisAngle(up, rnd() * Math.PI * 2);
      out[k].push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(p.x, district.heightAt(p.x, p.z) - 0.2, p.z),
          q,
          new THREE.Vector3(sc, sc * (0.9 + rnd() * 0.2), sc),
        ),
      );
    });
    return out;
  }, [kinds, spots, district]);
  return (
    <group visible={visible}>
      {kinds.map((k, i) => (
        <LodInstances key={i} levels={k.levels} matrices={perKind[i]} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* bushes                                                              */
/* ------------------------------------------------------------------ */

const BUSH_DIR = "/models/bush/";
const BLANK =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

/**
 * The FBX names its textures .tga, by paths on the author's machine. Every
 * one is sent to the PNG the build made of it; the specular map, which the
 * standard material doesn't use, gets a blank.
 */
function bushLoader(loader: FBXLoader) {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (!/\.tga$/i.test(url)) return url;
    const name = url.split(/[\\/]/).pop()!.replace(/\.tga$/i, "");
    return /_spec/i.test(name) ? BLANK : `${BUSH_DIR}${name}.png`;
  });
  manager.addHandler(/\.tga$/i, new THREE.TextureLoader(manager));
  loader.manager = manager;
}

/** FBX ships Phong materials; the scene is lit physically. */
function toStandard(m: THREE.Material) {
  const src = m as THREE.MeshPhongMaterial;
  const leaf = /leaf/i.test(src.name);
  // "BroadleafBark" says leaf too, but its texture has no alpha: cutting it
  // out would change nothing and cost the early depth test
  const card = leaf && !/bark/i.test(src.name);
  return new THREE.MeshStandardMaterial({
    name: src.name,
    map: src.map,
    normalMap: src.normalMap,
    color: leaf ? new THREE.Color("#c9d3b8") : new THREE.Color("#ffffff"),
    roughness: leaf ? 0.75 : 0.9,
    metalness: 0,
    alphaTest: card ? 0.45 : 0,
    side: leaf ? THREE.DoubleSide : THREE.FrontSide,
  });
}

export function Bushes({
  district,
  visible,
  count,
}: {
  district: District;
  visible: boolean;
  count: number;
}) {
  const fbx = useLoader(FBXLoader, `${BUSH_DIR}bush.fbx`, bushLoader);
  // FBX arrives unindexed, three vertices to every triangle; shared, the GPU
  // shades each corner once
  const parts = useMemo(
    () => partsOf(fbx, toStandard).map((p) => ({ geometry: mergeVertices(p.geometry), material: p.material })),
    [fbx],
  );
  // whole within 45 m; then fewer branches (mostly hidden in the leaves) and
  // leaf cards, grown to keep the cover
  const levels = useMemo(() => {
    const light = (bark: number, leaf: number, seed: number) =>
      parts.map((p, i) => {
        const mats = Array.isArray(p.material) ? p.material : [p.material];
        const keep = (k: number) => (/bark/i.test(mats[k]?.name ?? "") ? bark : leaf);
        return { geometry: thin(p.geometry, keep, seed + i), material: p.material };
      });
    return [
      { parts, until: 45 },
      { parts: light(0.4, 0.55, 29), until: 140 },
      { parts: light(0.15, 0.3, 53), until: Infinity },
    ];
  }, [parts]);
  useEffect(
    () => () => levels.slice(1).forEach((l) => l.parts.forEach((p) => p.geometry.dispose())),
    [levels],
  );
  const photo = district.data.ground ? readImage(district.data.ground.url) : null;

  const matrices = useMemo(() => {
    const box = new THREE.Box3();
    parts.forEach((p) => {
      p.geometry.computeBoundingBox();
      box.union(p.geometry.boundingBox!);
    });
    const height = box.max.y - box.min.y;
    const rnd = mulberry(733);
    // x, z, size, and whether it stands on the site (y = 0) or the terrain
    const spots: [number, number, number, boolean][] = [];

    // the beds the drawing leaves open, ringed with planting as the renders show
    for (const n of SITE.notes.filter((t) => /OPEN SPACE|UTILITY|STP/.test(t.t))) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + rnd() * 0.3;
        const r = 7.2 + rnd() * 1.2;
        spots.push([n.p[0] + Math.cos(a) * r, n.p[1] + Math.sin(a) * r, 1.3 + rnd() * 0.5, true]);
      }
    }

    // scrub round the site, only where the satellite photograph is green, and
    // never on a road, a building or the site itself
    const g = district.data.ground;
    if (photo && g) {
      const R = 430;
      const M = 2 * R; // 1 m a pixel
      const cv = document.createElement("canvas");
      cv.width = cv.height = M;
      const ctx = cv.getContext("2d", { willReadFrequently: true })!;
      const X = (x: number) => x + R;
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#fff";
      ctx.lineCap = "round";
      const near = (flat: number[]) => {
        for (let i = 0; i < flat.length; i += 2)
          if (Math.abs(flat[i]) < R + 60 && Math.abs(flat[i + 1]) < R + 60) return true;
        return false;
      };
      for (const r of district.data.roads) {
        if (!near(r.p)) continue;
        ctx.lineWidth = r.w + 3;
        ctx.beginPath();
        for (let i = 0; i < r.p.length; i += 2) ctx.lineTo(X(r.p[i]), X(r.p[i + 1]));
        ctx.stroke();
      }
      const fillRing = (flat: number[]) => {
        ctx.beginPath();
        for (let i = 0; i < flat.length; i += 2) ctx.lineTo(X(flat[i]), X(flat[i + 1]));
        ctx.closePath();
        ctx.fill();
      };
      district.data.buildings.forEach((b) => near(b.p) && fillRing(b.p));
      district.data.societies.forEach((s) => s.towers.forEach((t) => fillRing(t.p)));
      const db = SITE.meta.bounds;
      ctx.fillRect(X(db.minX - 14), X(db.minZ - 14), db.maxX - db.minX + 28, db.maxZ - db.minZ + 28);
      const mask = ctx.getImageData(0, 0, M, M).data;
      const { data: px, size } = photoPixels(photo, g.px);
      const ppm = g.px / (2 * g.extent);
      let tries = count * 40;
      while (spots.length < count && tries-- > 0) {
        const x = (rnd() * 2 - 1) * R;
        const z = (rnd() * 2 - 1) * R;
        if (x * x + z * z > R * R) continue;
        if (mask[(Math.floor(X(z)) * M + Math.floor(X(x))) * 4] > 0) continue;
        const i = Math.min(size - 1, Math.floor((x + g.extent) * ppm));
        const j = Math.min(size - 1, Math.floor((z + g.extent) * ppm));
        const k = (j * size + i) * 4;
        const green = px[k + 1] - (px[k] + px[k + 2]) / 2;
        const lum = 0.2126 * px[k] + 0.7152 * px[k + 1] + 0.0722 * px[k + 2];
        if (!(green > 4 && lum < 150) || rnd() > 0.5 + green / 40) continue;
        spots.push([x, z, 2.0 + rnd() * 1.2, false]);
      }
    }

    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    // s is the bush's height in metres: 1.3-1.8 m in the beds, 2-3.2 m of
    // kikar and lantana scrub outside; the model's base sits ~1 m below its
    // origin, so it is lifted onto the ground
    return spots.map(([x, z, s, onSite]) => {
      const sc = s / height;
      q.setFromAxisAngle(up, rnd() * Math.PI * 2);
      const ground = onSite ? 0.012 : district.heightAt(x, z);
      return new THREE.Matrix4().compose(
        new THREE.Vector3(x, ground - box.min.y * sc - 0.08, z),
        q,
        new THREE.Vector3(sc, sc, sc),
      );
    });
  }, [parts, district, photo, count]);

  return (
    <group visible={visible}>
      <LodInstances levels={levels} matrices={matrices} />
    </group>
  );
}

/** For the nearest canopy: which spots get a supplied tree, which a crown. */
export function splitNearest<T extends { x: number; z: number }>(spots: T[], radius: number, max: number) {
  const idx = spots
    .map((p, i) => ({ i, d: Math.hypot(p.x, p.z) }))
    .filter((p) => p.d < radius)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((p) => p.i);
  return new Set(idx);
}
