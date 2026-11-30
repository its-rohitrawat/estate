import * as THREE from "three";

/**
 * Extruded massing for footprints the district data carries: OSM context
 * buildings and the societies' towers. Walls are UV-mapped in metres so a
 * window bay keeps its size whatever the frontage, and every vertex carries the
 * ground height it stands on (`aGround`), which lets plan mode flatten the lot
 * to footprints in the vertex shader without rebuilding anything.
 */

export type MassItem = {
  ring: [number, number][];
  /** Ground height under the building. */
  ground: number;
  /** Height above ground. */
  height: number;
  /** Floor-to-floor, metres: one texture row per floor. */
  ftf: number;
  tint: THREE.Color;
  /** Roof colour, when something better than the wall tint is known. */
  roof?: THREE.Color;
};

/** Facade texture layout: this many bays across, floors up. */
export const TILE = { cols: 4, rows: 4, bay: 3.6 };
const SINK = 1.5; // walls start below ground so a sloping site shows no gap

function signedArea(r: [number, number][]) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, z1] = r[i];
    const [x2, z2] = r[(i + 1) % r.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function buildMassing(items: MassItem[]) {
  const wp: number[] = [];
  const wn: number[] = [];
  const wu: number[] = [];
  const wc: number[] = [];
  const wg: number[] = [];
  const rp: number[] = [];
  const rc: number[] = [];
  const rg: number[] = [];

  for (const it of items) {
    const ring = it.ring;
    if (ring.length < 3) continue;
    const ccw = signedArea(ring) > 0;
    const base = it.ground - SINK;
    const top = it.ground + it.height;
    const { r, g, b } = it.tint;
    const roofCol = it.roof ?? it.tint.clone().multiplyScalar(0.92);
    let run = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x1, z1] = ring[i];
      const [x2, z2] = ring[(i + 1) % ring.length];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      // outward normal: for a ring counter-clockwise in (x, z) it is (dz, -dx)
      let nx = dz / len;
      let nz = -dx / len;
      if (!ccw) {
        nx = -nx;
        nz = -nz;
      }
      const u0 = run / (TILE.bay * TILE.cols);
      const u1 = (run + len) / (TILE.bay * TILE.cols);
      run += len;
      const vb = -SINK / (it.ftf * TILE.rows);
      const vt = it.height / (it.ftf * TILE.rows);
      const A = [x1, base, z1, u0, vb];
      const B = [x2, base, z2, u1, vb];
      const C = [x2, top, z2, u1, vt];
      const D = [x1, top, z1, u0, vt];
      // wind so the face normal agrees with the outward normal
      const fx = -dz; // (B-A) x (C-A) points along (-dz, 0, dx)
      const quad = fx * nx + dx * nz > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C];
      for (const v of quad) {
        wp.push(v[0], v[1], v[2]);
        wu.push(v[3], v[4]);
        wn.push(nx, 0, nz);
        wc.push(r, g, b);
        wg.push(it.ground);
      }
    }

    // roof
    const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const [a, b2, c] of tris) {
      const pa = ring[a];
      const pb = ring[b2];
      const pc = ring[c];
      // face up: (pb - pa) x (pc - pa) must have +y
      const cy = (pb[1] - pa[1]) * (pc[0] - pa[0]) - (pb[0] - pa[0]) * (pc[1] - pa[1]);
      const order = cy >= 0 ? [pa, pb, pc] : [pa, pc, pb];
      for (const p of order) {
        rp.push(p[0], top, p[1]);
        rc.push(roofCol.r, roofCol.g, roofCol.b);
        rg.push(it.ground);
      }
    }
  }

  const walls = new THREE.BufferGeometry();
  walls.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
  walls.setAttribute("normal", new THREE.Float32BufferAttribute(wn, 3));
  walls.setAttribute("uv", new THREE.Float32BufferAttribute(wu, 2));
  walls.setAttribute("color", new THREE.Float32BufferAttribute(wc, 3));
  walls.setAttribute("aGround", new THREE.Float32BufferAttribute(wg, 1));
  walls.computeBoundingSphere();

  const roofs = new THREE.BufferGeometry();
  roofs.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3));
  roofs.setAttribute("color", new THREE.Float32BufferAttribute(rc, 3));
  roofs.setAttribute("aGround", new THREE.Float32BufferAttribute(rg, 1));
  roofs.computeVertexNormals();
  roofs.computeBoundingSphere();

  return { walls, roofs };
}

/**
 * Shader patch for a standard material: `uFlat` (1 = full height, ~0 = a
 * footprint pad) scales every vertex toward the ground it stands on. Used as
 * `onBeforeCompile`, with `flatKey` as the program cache key.
 */
export function injectFlatten(
  shader: { uniforms: Record<string, { value: unknown }>; vertexShader: string },
  uFlat: { value: number },
) {
  shader.uniforms.uFlat = uFlat;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nattribute float aGround;\nuniform float uFlat;",
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed.y = aGround + (transformed.y - aGround) * uFlat;",
    );
}

export const flatKey = () => "flatten";

/* ------------------------------------------------------------------ */
/* procedural facades                                                  */
/* ------------------------------------------------------------------ */

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export type FacadeKind = "tower" | "low";

/**
 * A 4-bay x 4-floor facade tile. Not any particular building's elevation —
 * a generic residential rhythm of slab edge, wall pier and glazing — so it is
 * used for context and for the societies' massing, never for South Drive,
 * whose facades come from the project's own renders.
 */
export function facadeCanvas(kind: FacadeKind, lit: boolean, seed = 3) {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const r = rng(seed);
  const cw = S / TILE.cols;
  const ch = S / TILE.rows;

  ctx.fillStyle = lit ? "#000" : kind === "tower" ? "#e9e3d6" : "#dcd4c4";
  ctx.fillRect(0, 0, S, S);

  for (let row = 0; row < TILE.rows; row++) {
    for (let col = 0; col < TILE.cols; col++) {
      // rows count up from the bottom of the tile (v = 0 at street level)
      const y0 = S - (row + 1) * ch;
      const x0 = col * cw;
      if (!lit) {
        // slab edge
        ctx.fillStyle = kind === "tower" ? "#cfc7b6" : "#c7bdaa";
        ctx.fillRect(x0, y0 + ch - ch * 0.1, cw, ch * 0.1);
      }
      const ww = kind === "tower" ? cw * 0.62 : cw * 0.42;
      const wh = kind === "tower" ? ch * 0.56 : ch * 0.42;
      const wx = x0 + (cw - ww) / 2;
      const wy = y0 + ch * 0.18;
      if (lit) {
        const on = r() < (kind === "tower" ? 0.46 : 0.3);
        if (on) {
          const warm = r() < 0.78;
          const k = 0.55 + r() * 0.45;
          ctx.fillStyle = warm
            ? `rgba(255,${Math.round(178 + 40 * k)},${Math.round(110 + 50 * k)},${k})`
            : `rgba(${Math.round(190 + 40 * k)},${Math.round(215 + 30 * k)},255,${k * 0.8})`;
          ctx.fillRect(wx, wy, ww, wh);
        }
      } else {
        const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, "#5f6f7d");
        g.addColorStop(1, "#38424d");
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        // frame and a mullion
        ctx.strokeStyle = "rgba(240,236,228,0.55)";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.beginPath();
        ctx.moveTo(wx + ww / 2, wy);
        ctx.lineTo(wx + ww / 2, wy + wh);
        ctx.stroke();
        if (kind === "tower" && (col + row) % 2 === 0) {
          // balcony rail
          ctx.fillStyle = "rgba(214,206,190,0.9)";
          ctx.fillRect(x0 + cw * 0.08, wy + wh * 0.72, cw * 0.84, ch * 0.05);
        }
      }
    }
  }
  return c;
}

export function canvasTexture(c: HTMLCanvasElement, srgb = true, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
