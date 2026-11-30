"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { TILE_W } from "./architecture";

/*
 * South Drive's glazing, drawn to the renders (incoming/renders: road cam 02
 * and 03, gate, central court): one atlas of three storey-high tiles, each
 * TILE_W metres wide, in three versions that line up pixel for pixel —
 *   day    what the eye sees: frames, white panels, glass, warm interiors
 *   night  emission: lit interiors only
 *   pbr    G = roughness, B = metalness (glass reflects, panels don't)
 * Tile 0: the corner buildings' barcode curtain wall — dark mullions at
 *         irregular spacing, white and clear panels, transoms at varied heights.
 * Tile 1: the row units' showroom floors — full glazing, slim mullions, warm
 *         interiors with shelving.
 * Tile 2: ground-floor shopfronts — taller glass, a door, brighter interiors.
 */

const W = 1024;
const TH = 512; // one storey
const PX = W / TILE_W; // pixels per metre across
const PY = TH / 3.5; // pixels per metre up

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;
type Kind = "glass" | "panel" | "frame" | "interior" | "slab";

/** Fill a rect in all three maps at once, by what the surface is. */
function paint(
  day: Ctx,
  night: Ctx,
  pbr: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: Kind,
  rnd: () => number,
  warm = 0.5,
) {
  if (w <= 0 || h <= 0) return;
  if (kind === "frame") {
    day.fillStyle = "#3a3f46";
    night.fillStyle = "#000";
    pbr.fillStyle = "rgb(0,90,200)";
  } else if (kind === "slab" || kind === "panel") {
    const g = day.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, kind === "slab" ? "#e4e6e7" : "#eef0f1");
    g.addColorStop(1, kind === "slab" ? "#d5d8da" : "#dde1e4");
    day.fillStyle = g;
    night.fillStyle = "#000";
    pbr.fillStyle = "rgb(0,140,10)";
  } else if (kind === "glass") {
    // sky-lit glass with a glimpse of a lit office behind it
    const g = day.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "#9fb0c0");
    g.addColorStop(0.55, "#7f93a6");
    g.addColorStop(1, "#6a7e92");
    day.fillStyle = g;
    const lit = rnd() < 0.7;
    const k = lit ? 0.35 + rnd() * 0.65 : 0.04;
    night.fillStyle = `rgb(${Math.round(255 * k)},${Math.round(206 * k)},${Math.round(140 * k)})`;
    pbr.fillStyle = "rgb(0,14,175)";
  } else {
    // a showroom: warm interior, shelving, ceiling lights
    const g = day.createLinearGradient(0, y, 0, y + h);
    // a bright, warm-lit shop seen through glass: light ceiling, pale walls,
    // the floor darker (the renders' showrooms glow even by day)
    g.addColorStop(0, `rgb(${238 - warm * 8},${226 - warm * 14},${204 - warm * 22})`);
    g.addColorStop(0.45, `rgb(${206 - warm * 12},${190 - warm * 16},${164 - warm * 22})`);
    g.addColorStop(1, `rgb(${150 - warm * 12},${136 - warm * 14},${116 - warm * 16})`);
    day.fillStyle = g;
    const k = 0.75 + rnd() * 0.25;
    night.fillStyle = `rgb(${Math.round(255 * k)},${Math.round(214 * k)},${Math.round(160 * k)})`;
    pbr.fillStyle = "rgb(0,12,120)";
  }
  day.fillRect(x, y, w, h);
  night.fillRect(x, y, w, h);
  pbr.fillRect(x, y, w, h);
}

/** Interior detail over a showroom pane: shelves, products, lights, sky reflection. */
function furnish(day: Ctx, night: Ctx, x: number, y: number, w: number, h: number, rnd: () => number) {
  // ceiling light line
  day.fillStyle = "rgba(255,248,228,0.9)";
  day.fillRect(x, y + h * 0.06, w, Math.max(2, h * 0.025));
  night.fillStyle = "rgba(255,240,210,1)";
  night.fillRect(x, y + h * 0.06, w, Math.max(2, h * 0.025));
  // shelving and goods
  for (let i = 0; i < 3; i++) {
    const sy = y + h * (0.42 + i * 0.17);
    day.fillStyle = "rgba(120,96,70,0.55)";
    day.fillRect(x + w * 0.04, sy, w * 0.92, 3);
    for (let k = 0; k < 6; k++) {
      if (rnd() < 0.35) continue;
      const gx = x + w * (0.06 + k * 0.15) + rnd() * 6;
      const gh = h * (0.05 + rnd() * 0.07);
      day.fillStyle = `rgba(${70 + rnd() * 150},${60 + rnd() * 120},${60 + rnd() * 110},0.4)`;
      day.fillRect(gx, sy - gh, w * 0.08, gh);
    }
  }
  // the sky in the glass, strongest at the top
  const g = day.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(176,192,207,0.55)");
  g.addColorStop(0.45, "rgba(170,186,201,0.3)");
  g.addColorStop(1, "rgba(160,176,192,0.22)");
  day.fillStyle = g;
  day.fillRect(x, y, w, h);
}

function drawCurtain(day: Ctx, night: Ctx, pbr: Ctx, oy: number) {
  const rnd = rng(11);
  paint(day, night, pbr, 0, oy, W, TH, "panel", rnd);
  // mullion lines in metres across the tile, irregular like the renders
  const xs = [0, 0.58, 1.06, 1.74, 2.2, 2.92, 3.36, 4.08, 4.5, 5.26, TILE_W];
  const slab = 0.12 * PY;
  for (let c = 0; c < xs.length - 1; c++) {
    const x0 = xs[c] * PX, x1 = xs[c + 1] * PX;
    // a transom at a height of its own in each column
    const split = [1.05, 2.25, 2.85, 1.6][Math.floor(rnd() * 4)] * PY;
    const cells: [number, number][] = [
      [oy + TH - split, split - slab],
      [oy, TH - split],
    ];
    for (const [cy, ch] of cells) {
      const kind: Kind = rnd() < 0.62 ? "glass" : "panel";
      paint(day, night, pbr, x0, cy, x1 - x0, ch, kind, rnd);
      if (kind === "glass" && rnd() < 0.5) {
        // a lit desk row seen through the glass
        day.fillStyle = "rgba(232,214,182,0.35)";
        day.fillRect(x0, cy + ch * 0.55, x1 - x0, ch * 0.3);
      }
    }
    // transom
    paint(day, night, pbr, x0, oy + TH - split - 3, x1 - x0, 7, "frame", rnd);
  }
  // floor slab band, then the mullions over everything
  paint(day, night, pbr, 0, oy + TH - slab, W, slab, "frame", rnd);
  for (let c = 0; c < xs.length; c++) {
    const wide = c % 3 === 0 ? 14 : 9;
    paint(day, night, pbr, xs[c] * PX - wide / 2, oy, wide, TH, "frame", rnd);
  }
}

function drawShowroom(day: Ctx, night: Ctx, pbr: Ctx, oy: number, ground: boolean) {
  const rnd = rng(ground ? 29 : 17);
  const bay = ground ? 2.0 : 1.5;
  const slab = (ground ? 0.12 : 0.3) * PY;
  const transom = (ground ? 3.05 : 2.75) * PY;
  for (let x = 0; x < TILE_W - 1e-6; x += bay) {
    const x0 = x * PX, x1 = Math.min(TILE_W, x + bay) * PX;
    paint(day, night, pbr, x0, oy + slab * 0, x1 - x0, TH - slab, "interior", rnd, rnd());
    furnish(day, night, x0, oy + (TH - transom), x1 - x0, transom - slab, rnd);
  }
  // the transom band and floor
  paint(day, night, pbr, 0, oy + TH - transom - 4, W, 8, "frame", rnd);
  paint(day, night, pbr, 0, oy + TH - slab, W, slab, ground ? "frame" : "slab", rnd);
  for (let x = 0; x <= TILE_W + 1e-6; x += bay) {
    paint(day, night, pbr, x * PX - 5, oy, 10, TH, "frame", rnd);
  }
  if (ground) {
    // a pair of glass doors in the middle bay
    const dx = (TILE_W / 2 - 0.9) * PX;
    day.strokeStyle = "#2f3338";
    day.lineWidth = 6;
    day.strokeRect(dx, oy + TH - 2.4 * PY, 1.8 * PX, 2.4 * PY - slab);
    day.beginPath();
    day.moveTo(dx + 0.9 * PX, oy + TH - 2.4 * PY);
    day.lineTo(dx + 0.9 * PX, oy + TH - slab);
    day.stroke();
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export type FacadeAtlas = { day: THREE.Texture; night: THREE.Texture; pbr: THREE.Texture; paving: THREE.Texture };

/** Court paving, as the renders lay it: large pale slabs, fine joints. 4.8 m a tile. */
function pavingCanvas() {
  const S = 1024;
  const c = canvas(S, S);
  const g = c.getContext("2d")!;
  const rnd = rng(5);
  const pm = S / 4.8;
  g.fillStyle = "#7d838a";
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < 4.8 - 1e-6; y += 0.6) {
    const shift = Math.round(y / 0.6) % 2 ? 0.6 : 0;
    for (let x = -0.6; x < 4.8; x += 1.2) {
      const v = 150 + Math.floor(rnd() * 14);
      g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      g.fillRect((x + shift) * pm + 2, y * pm + 2, 1.2 * pm - 4, 0.6 * pm - 4);
    }
  }
  // a little grain so the slabs aren't plastic
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? "70,72,76" : "255,255,255"},${0.05 + rnd() * 0.06})`;
    g.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  return c;
}

export function useFacadeAtlas(): FacadeAtlas {
  const gl = useThree((s) => s.gl);
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const atlas = useMemo(() => {
    const dayC = canvas(W, TH * 3);
    const nightC = canvas(W, TH * 3);
    const pbrC = canvas(W, TH * 3);
    const d = dayC.getContext("2d")!;
    const n = nightC.getContext("2d")!;
    const p = pbrC.getContext("2d")!;
    drawCurtain(d, n, p, 0);
    drawShowroom(d, n, p, TH, false);
    drawShowroom(d, n, p, TH * 2, true);
    const tex = (c: HTMLCanvasElement, srgb: boolean) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.anisotropy = aniso;
      return t;
    };
    const paving = new THREE.CanvasTexture(pavingCanvas());
    paving.colorSpace = THREE.SRGBColorSpace;
    paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
    // the apron's UVs run 9 m a unit (SiteModel's slab); a tile is 4.8 m
    paving.repeat.set(9 / 4.8, 9 / 4.8);
    paving.anisotropy = aniso;
    return { day: tex(dayC, true), night: tex(nightC, true), pbr: tex(pbrC, false), paving };
  }, [aniso]);
  useEffect(() => () => Object.values(atlas).forEach((t) => t.dispose()), [atlas]);
  return atlas;
}
