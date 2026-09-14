import * as THREE from "three";

const gauss = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const HEAD_MESH_Y = 0.14;
export const EYE_RADIUS = 0.19;
/** Eye centre in the head MESH's own space (the mesh is offset by HEAD_MESH_Y). */
const EYE_LOCAL = { x: 0.36, y: 0.128, z: 0.5 };

/** Half-angles of the eye aperture: wide and shallow, so it reads as an almond. */
const APERTURE_H = 1.0;
const APERTURE_V = 0.37;
/** Radii, as multiples of EYE_RADIUS: the lid stands proud of the eyeball, the
 *  aperture floor hides behind it. The step between them IS the lid edge. */
const LID_R = 1.075;
const APERTURE_R = 0.86;

/**
 * A sculpted bust head, built by displacing a unit sphere along a set of
 * facial feature fields. Stylised — a gallery mannequin rather than a portrait —
 * so it reads cleanly at hero scale and needs no external asset.
 */
export function createHeadGeometry() {
  const geo = new THREE.SphereGeometry(1, 176, 176);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  const p = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();

    // cranium: a head is wider than it is not, and deeper than it is wide
    v.set(p.x * 0.735, p.y * 0.96, p.z * 0.8);
    if (p.y > 0) v.y *= 1 - 0.12 * p.y;

    const front = Math.max(0, p.z);
    const frontSharp = Math.pow(front, 1.6);

    // ---- forehead and brow ----
    const brow =
      gauss(
        Math.hypot(p.y - 0.27, Math.max(0, Math.abs(p.x) - 0.42) * 1.1),
        0.13,
      ) * front;
    v.z += 0.078 * brow;
    v.y += 0.014 * brow;

    for (const sx of [-1, 1]) {
      v.z +=
        0.032 *
        gauss(Math.hypot((p.x - sx * 0.47) * 0.85, (p.y - 0.33) * 2.2), 0.16) *
        front;
    }

    // glabella, the flat between the brows
    v.z +=
      0.01 * gauss(Math.hypot(p.x * 3.4, (p.y - 0.33) * 2.4), 0.14) * front;

    // ---- nose ----
    const bridge =
      gauss(Math.hypot(p.x * 3.6, (p.y - 0.13) * 1.55), 0.2) * frontSharp;
    v.z += 0.115 * bridge;
    const tip =
      gauss(Math.hypot(p.x * 3.2, (p.y + 0.03) * 2.1), 0.11) * frontSharp;
    v.z += 0.072 * tip;
    v.y -= 0.012 * tip;
    // alae, either side of the tip
    for (const sx of [-1, 1]) {
      v.z +=
        0.03 *
        gauss(Math.hypot((p.x - sx * 0.13) * 2.1, (p.y + 0.05) * 2.2), 0.1) *
        front;
    }
    // philtrum shadow under the nose
    v.z -=
      0.022 * gauss(Math.hypot(p.x * 2.6, (p.y + 0.15) * 2.6), 0.1) * front;

    // ---- a shallow orbit, so the carved socket below has somewhere to sit ----
    for (const sx of [-1, 1]) {
      v.z -=
        0.05 *
        gauss(Math.hypot((p.x - sx * 0.47) * 0.9, (p.y - 0.13) * 1.0), 0.23) *
        front;
    }

    // ---- cheekbones, then a hollow beneath them ----
    for (const sx of [-1, 1]) {
      const cheek =
        gauss(Math.hypot(p.x - sx * 0.6, (p.y + 0.05) * 1.5), 0.17) * front;
      v.z += 0.034 * cheek;
      v.x += sx * 0.026 * cheek;
      v.z -=
        0.022 *
        gauss(Math.hypot(p.x - sx * 0.52, (p.y + 0.26) * 1.3), 0.15) *
        front;
    }

    // ---- mouth: a crease with a lip either side of it ----
    const mouthX = Math.hypot(p.x * 1.9, 0);
    v.z += 0.038 * gauss(Math.hypot(mouthX, (p.y + 0.28) * 3.4), 0.16) * front; // upper lip
    v.z += 0.034 * gauss(Math.hypot(mouthX, (p.y + 0.4) * 3.4), 0.16) * front; // lower lip
    v.z -= 0.042 * gauss(Math.hypot(mouthX, (p.y + 0.34) * 9), 0.13) * front; // the line

    // ---- chin and jaw ----
    const chin = gauss(Math.hypot(p.x * 2.4, (p.y + 0.62) * 1.5), 0.2) * front;
    v.z += 0.068 * chin;
    // mental crease above the chin
    v.z -=
      0.018 * gauss(Math.hypot(p.x * 2.6, (p.y + 0.52) * 4.5), 0.14) * front;

    // jaw line: taper below the cheekbones, but keep a jaw angle rather than
    // running to a point
    if (p.y < 0) {
      const t = Math.min(1, -p.y);
      const k = t * t;
      v.x *= 1 - 0.22 * k;
      v.z *= 1 - 0.11 * k;
      v.y -= 0.03 * k;
    }
    for (const sx of [-1, 1]) {
      const jawCorner =
        gauss(Math.hypot((p.x - sx * 0.56) * 1.1, (p.y + 0.38) * 1.2), 0.17) *
        Math.max(0, p.z + 0.35);
      v.x += sx * 0.055 * jawCorner;
      v.y -= 0.02 * jawCorner;
    }

    // occiput: the back of the skull runs further back than a sphere does
    if (p.z < -0.2) v.z += 0.05 * -p.z * Math.max(0, 1 - Math.abs(p.y) * 0.8);

    // crown, gently flattened
    if (p.y > 0.48) v.y -= 0.3 * (p.y - 0.48);

    // temples, drawn in
    v.x *=
      1 -
      0.07 * gauss(Math.hypot(Math.abs(p.x) - 0.75, (p.y - 0.44) * 1.1), 0.22);

    // ---- eye sockets, carved last ----
    //
    // A gaussian dent cannot hold an eyeball: the ball's silhouette pokes
    // straight back out of it. So in the eye region the surface is re-projected
    // onto a sphere concentric with the eyeball — just outside it for the lid,
    // and well inside it across an almond aperture. The discontinuity between
    // the two radii is the eyelid edge, and the eyeball shows through.
    for (const sx of [-1, 1]) {
      const ex = sx * EYE_LOCAL.x;
      const dx = v.x - ex;
      const dy = v.y - EYE_LOCAL.y;
      const dz = v.z - EYE_LOCAL.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-6) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;

      // Both falloffs have to be smooth — a hard cutoff anywhere here shows up
      // as a faceted crease running across the temple.
      const w =
        (1 - smoothstep(1.15 * EYE_RADIUS, 2.1 * EYE_RADIUS, dist)) *
        smoothstep(-0.2, 0.25, nz);
      if (w <= 0.001) continue;

      const h = Math.atan2(nx, nz);
      const va = Math.asin(Math.max(-1, Math.min(1, ny)));
      const limit =
        APERTURE_V *
        Math.sqrt(Math.max(0, 1 - (h / APERTURE_H) * (h / APERTURE_H)));
      const inside = 1 - smoothstep(limit - 0.06, limit + 0.06, Math.abs(va));

      const target = EYE_RADIUS * (LID_R - (LID_R - APERTURE_R) * inside);
      v.x += (ex + nx * target - v.x) * w;
      v.y += (EYE_LOCAL.y + ny * target - v.y) * w;
      v.z += (EYE_LOCAL.z + nz * target - v.z) * w;
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Silhouette of the neck and shoulders, revolved. A lathe keeps the form
 * continuous — no cylinder end-caps catching the key light.
 */
export function createShouldersGeometry() {
  const profile: [number, number][] = [
    [0.335, 0.16],
    [0.34, -0.1],
    [0.355, -0.34],
    [0.395, -0.56],
    [0.48, -0.76],
    [0.63, -0.95],
    [0.83, -1.14],
    [1.0, -1.34],
    [1.11, -1.56],
    [1.15, -1.78],
    [1.15, -1.94],
    [1.12, -2.0],
    [0.6, -2.03],
    [0.0, -2.04],
  ];
  const geo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    112,
  );
  geo.scale(1, 1, 0.62);
  geo.computeVertexNormals();
  return geo;
}

/** Where the eyeballs sit, in the head GROUP's space. */
export const EYE_OFFSET = {
  x: EYE_LOCAL.x,
  y: EYE_LOCAL.y + HEAD_MESH_Y,
  z: EYE_LOCAL.z,
} as const;

/** Ears, so the silhouette reads as a head from any angle. */
export const EAR_OFFSET = { x: 0.69, y: 0.02 + HEAD_MESH_Y, z: -0.07 } as const;
