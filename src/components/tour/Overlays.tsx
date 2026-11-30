"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import type { Line2 } from "three-stdlib";
import {
  RING_LABELS,
  pairs,
  type District,
  type Society,
} from "@/lib/district";
import type { ViewMode } from "@/components/masterplan/types";
import { useTier } from "./tourStore";
import { DECLUTTER_CLS, useDeclutter } from "./declutter";
import { AlongLabel, nearestOnLines } from "@/components/masterplan/labels";
import { FLAT, useLabelStyle } from "./labelStyle";

/** A map label that gives way to more important ones when they collide. */
function MapLabel({
  id,
  pos,
  pri,
  className,
  children,
}: {
  id: string;
  pos: [number, number, number];
  pri: number;
  className: string;
  children: React.ReactNode;
}) {
  const ref = useDeclutter(id, pos, pri);
  return (
    <Html position={pos} center zIndexRange={[9, 2]} style={{ pointerEvents: "none" }}>
      <span ref={ref} className={`block ${DECLUTTER_CLS} ${className}`}>
        {children}
      </span>
    </Html>
  );
}

function BeaconLabel({ onSelect }: { onSelect: () => void }) {
  const ref = useDeclutter("south-drive", [0, 300, 0], 100, -0.5);
  return (
    <Html position={[0, 300, 0]} center zIndexRange={[40, 20]} style={{ pointerEvents: "none" }}>
      <button
        ref={ref}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className={`pointer-events-auto -translate-y-1/2 text-center whitespace-nowrap text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.75)] ${DECLUTTER_CLS}`}
      >
        <span className="block text-[0.56rem] tracking-[0.26em] uppercase">Aarize</span>
        <span className="display block text-[1.7rem] leading-none">South Drive</span>
        <span className="mx-auto mt-1.5 block h-px w-8 bg-white" />
      </button>
    </Html>
  );
}

function gradientTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#000");
  g.addColorStop(0.55, "#2a2a2a");
  g.addColorStop(1, "#fff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/* catchment rings                                                     */
/* ------------------------------------------------------------------ */

const RING_STYLE = [
  { w: 0.006, h: 90 },
  { w: 0.0055, h: 140 },
  { w: 0.005, h: 210 },
];

export function CatchmentRings({
  district,
  mode,
}: {
  district: District;
  mode: ViewMode;
}) {
  const [cx, cz] = district.data.southDrive.pin;
  const rings = district.data.rings;
  const grad = useMemo(() => gradientTexture(), []);

  const geos = useMemo(
    () =>
      rings.map((ring, i) => {
        const N = 360;
        const w = ring.r * RING_STYLE[i].w;
        const H = RING_STYLE[i].h;
        const band: number[] = [];
        const curtain: number[] = [];
        const cuv: number[] = [];
        const bi: number[] = [];
        const ci: number[] = [];
        for (let k = 0; k <= N; k++) {
          const a = (k / N) * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const xo = cx + ca * (ring.r + w / 2);
          const zo = cz + sa * (ring.r + w / 2);
          const xi = cx + ca * (ring.r - w / 2);
          const zi = cz + sa * (ring.r - w / 2);
          const xm = cx + ca * ring.r;
          const zm = cz + sa * ring.r;
          const g = district.heightAt(xm, zm);
          band.push(xi, district.heightAt(xi, zi) + 1.2, zi, xo, district.heightAt(xo, zo) + 1.2, zo);
          curtain.push(xm, g, zm, xm, g + H, zm);
          cuv.push(k / N, 0, k / N, 1);
          if (k < N) {
            const o = k * 2;
            bi.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
            ci.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
          }
        }
        const b = new THREE.BufferGeometry();
        b.setAttribute("position", new THREE.Float32BufferAttribute(band, 3));
        b.setIndex(bi);
        const c = new THREE.BufferGeometry();
        c.setAttribute("position", new THREE.Float32BufferAttribute(curtain, 3));
        c.setAttribute("uv", new THREE.Float32BufferAttribute(cuv, 2));
        c.setIndex(ci);
        // north point, for the label
        const ny = district.heightAt(cx, cz - ring.r);
        return { band: b, curtain: c, label: [cx, ny + H + 14, cz - ring.r] as const };
      }),
    [rings, cx, cz, district],
  );
  useEffect(
    () => () => {
      geos.forEach((g) => {
        g.band.dispose();
        g.curtain.dispose();
      });
      grad.dispose();
    },
    [geos, grad],
  );

  const night = mode === "night";
  const color = night ? "#e8b872" : mode === "render" ? "#e0b265" : "#c9a86d";

  return (
    <group>
      {geos.map((g, i) => (
        <group key={i}>
          <mesh geometry={g.band} renderOrder={5} raycast={() => null}>
            <meshBasicMaterial
              color={color}
              transparent
              opacity={night ? 0.95 : 0.85 - i * 0.12}
              depthWrite={false}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={g.curtain} renderOrder={6} raycast={() => null}>
            <meshBasicMaterial
              color={color}
              alphaMap={grad}
              transparent
              opacity={night ? 0.55 : 0.36}
              depthWrite={false}
              toneMapped={false}
              side={THREE.DoubleSide}
              blending={night ? THREE.AdditiveBlending : THREE.NormalBlending}
            />
          </mesh>
          <MapLabel
            id={`ring-${i}`}
            pos={[g.label[0], g.label[1], g.label[2]]}
            pri={60 - i}
            className="text-center whitespace-nowrap"
          >
            <span className="block text-[1.05rem] tracking-[-0.02em] text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.75)]">
              {rings[i].r / 1000} km
            </span>
            <span className="mt-0.5 block text-[0.52rem] tracking-[0.22em] text-white/70 uppercase [text-shadow:0_1px_8px_rgba(0,0,0,0.75)]">
              {RING_LABELS[i]} · {rings[i].from / 1000}–{rings[i].r / 1000} km
            </span>
          </MapLabel>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* route to the selected society                                       */
/* ------------------------------------------------------------------ */

export function RouteLine({
  district,
  society,
}: {
  district: District;
  society: Society;
}) {
  const points = useMemo(() => {
    const raw = pairs(society.dist.route ?? []);
    const out: [number, number, number][] = [];
    for (let i = 0; i < raw.length - 1; i++) {
      const [x1, z1] = raw[i];
      const [x2, z2] = raw[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 12));
      for (let k = 0; k < n; k++) {
        const x = x1 + ((x2 - x1) * k) / n;
        const z = z1 + ((z2 - z1) * k) / n;
        out.push([x, district.heightAt(x, z) + 2.2, z]);
      }
    }
    const last = raw[raw.length - 1];
    if (last) out.push([last[0], district.heightAt(last[0], last[1]) + 2.2, last[1]]);
    return out;
  }, [society, district]);

  const ref = useRef<Line2>(null);
  useFrame((_, dt) => {
    const m = ref.current?.material as unknown as { dashOffset: number } | undefined;
    if (m) m.dashOffset -= dt * 60;
  });

  if (points.length < 2) return null;
  return (
    <Line
      ref={ref}
      points={points}
      color="#f0c27a"
      lineWidth={3.2}
      dashed
      dashSize={26}
      gapSize={14}
      transparent
      opacity={0.95}
      renderOrder={20}
      toneMapped={false}
    />
  );
}

/* ------------------------------------------------------------------ */
/* South Drive beacon                                                  */
/* ------------------------------------------------------------------ */

export function SiteBeacon({
  mode,
  onSelect,
}: {
  mode: ViewMode;
  onSelect: () => void;
}) {
  const tier = useTier();
  const grad = useMemo(() => gradientTexture(), []);
  useEffect(() => () => grad.dispose(), [grad]);
  const far = tier !== "site";
  const night = mode === "night";
  return (
    <group>
      {far && (
        <mesh position={[0, 140, 0]} renderOrder={7} raycast={() => null}>
          <cylinderGeometry args={[9, 22, 280, 32, 1, true]} />
          <meshBasicMaterial
            color={night ? "#ffcf87" : "#e9bd70"}
            alphaMap={grad}
            transparent
            opacity={night ? 0.75 : 0.5}
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
      {far && <BeaconLabel onSelect={onSelect} />}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* map labels: sectors, villages, arterials, stations                  */
/* ------------------------------------------------------------------ */

/** A road name lying on its road, giving way to more important labels. */
function RoadName({ id, pos, dir, pri, major, children }: {
  id: string;
  pos: [number, number, number];
  dir: [number, number];
  pri: number;
  major: boolean;
  children: React.ReactNode;
}) {
  const ref = useDeclutter(id, pos, pri, 0, 0, dir);
  const design = useLabelStyle();
  return (
    <AlongLabel
      pos={pos}
      dir={dir}
      outerRef={ref}
      outerClassName={DECLUTTER_CLS}
      className={major ? FLAT[design].road : FLAT[design].minor}
    >
      {children}
    </AlongLabel>
  );
}

const MAJOR_ROADS = new Set(["m", "t", "p", "s"]);

export function MapLabels({ district }: { district: District }) {
  const tier = useTier();
  const design = useLabelStyle();
  const d = district.data;
  const places = useMemo(
    () =>
      d.places
        .filter((p) => ["suburb", "village", "town"].includes(p.k))
        .slice(0, 46),
    [d.places],
  );
  // every label sits on its road's centreline, turned along it
  const roads = useMemo(() => {
    const curated = d.roadLabels.map((r) => {
      const near = d.roads.filter((x) => !x.s && Math.abs(x.p[0] - r.x) < 3000 && Math.abs(x.p[1] - r.z) < 3000);
      const hit = nearestOnLines(r.x, r.z, near.map((x) => x.p));
      return { id: `r-${r.n}`, n: r.n, x: hit.x, z: hit.z, dir: [hit.dx, hit.dz] as [number, number], d: r.d, major: true };
    });
    // plus the named arterials OSM has near the site, once each, at the
    // middle of their longest stretch within reach
    const seen = new Set(d.roadLabels.map((r) => r.n.split(" ")[0].toLowerCase()));
    const byName = new Map<string, { p: number[]; len: number }>();
    for (const r of d.roads) {
      if (!r.n || r.s || !MAJOR_ROADS.has(r.c)) continue;
      if (seen.has(r.n.split(" ")[0].toLowerCase())) continue;
      let len = 0;
      for (let i = 0; i + 3 < r.p.length; i += 2) len += Math.hypot(r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1]);
      const cur = byName.get(r.n);
      if (!cur || len > cur.len) byName.set(r.n, { p: r.p, len });
    }
    const extra = [...byName.entries()]
      .filter(([, v]) => v.len > 250)
      .map(([n, v]) => {
        // the point halfway along the way
        let half = v.len / 2;
        for (let i = 0; i + 3 < v.p.length; i += 2) {
          const ax = v.p[i], az = v.p[i + 1], bx = v.p[i + 2], bz = v.p[i + 3];
          const seg = Math.hypot(bx - ax, bz - az);
          if (half <= seg && seg > 0) {
            const t = half / seg;
            return {
              id: `o-${n}`,
              n,
              x: ax + (bx - ax) * t,
              z: az + (bz - az) * t,
              dir: [(bx - ax) / seg, (bz - az) / seg] as [number, number],
              d: Math.hypot(ax, az),
              major: false,
            };
          }
          half -= seg;
        }
        return null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x && x.d < 4200);
    return [...curated, ...extra];
  }, [d.roadLabels, d.roads]);
  const maxD = tier === "site" ? 0 : tier === "district" ? 3400 : 9000;
  const roadReach = (r: { d: number; major: boolean }) =>
    tier === "site" ? (r.major ? 900 : 600) : tier === "district" ? (r.major ? 2600 : 2200) : r.major ? 9000 : 0;
  return (
    <group>
      {places
        .filter((p) => p.d < maxD)
        .map((p) => (
          <MapLabel
            key={`p-${p.n}`}
            id={`p-${p.n}`}
            pos={[p.x, district.heightAt(p.x, p.z) + 8, p.z]}
            pri={20 - p.d / 1000}
            className={`whitespace-nowrap ${FLAT[design].place}`}
          >
            {p.n}
          </MapLabel>
        ))}
      {roads
        .filter((r) => r.d < roadReach(r))
        .map((r) => (
          <RoadName
            key={r.id}
            id={r.id}
            pos={[r.x, district.heightAt(r.x, r.z) + 2, r.z]}
            dir={r.dir}
            pri={(r.major ? 40 : 28) - r.d / 1000}
            major={r.major}
          >
            {r.n}
          </RoadName>
        ))}
      {tier === "catchment" &&
        d.stations.map((s) => (
          <MapLabel
            key={`s-${s.n}`}
            id={`s-${s.n}`}
            pos={[s.x, district.heightAt(s.x, s.z) + 10, s.z]}
            pri={15}
            className="text-[0.54rem] tracking-[0.18em] whitespace-nowrap text-[#b9c8ec] uppercase [text-shadow:0_1px_8px_rgba(0,0,0,0.75)]"
          >
            <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#9fb4e6]" />
            {s.n}
          </MapLabel>
        ))}
    </group>
  );
}
