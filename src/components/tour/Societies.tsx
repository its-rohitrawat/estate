"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import {
  centroid,
  formatKm,
  pairs,
  type District,
  type Society,
} from "@/lib/district";
import type { ViewMode } from "@/components/masterplan/types";
import { buildMassing, flatKey, injectFlatten, type MassItem } from "./massing";
import { flatFor, type Facades } from "./Buildings";
import { useDeclutter } from "./declutter";
import { HALO, INK_HALO, SCRIM, useLabelStyle } from "./labelStyle";

const { damp } = THREE.MathUtils;
const BRONZE = new THREE.Color("#c9a86d");

function SocietyMass({
  s,
  district,
  mode,
  facades,
  hovered,
  selected,
  ghost,
  onHover,
  onSelect,
}: {
  s: Society;
  district: District;
  mode: ViewMode;
  facades: Facades;
  hovered: boolean;
  selected: boolean;
  /** Hidden but still clickable: the real towers are in the scan. */
  ghost: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const geo = useMemo(() => {
    const main: MassItem[] = [];
    const aux: MassItem[] = [];
    const tint = new THREE.Color("#ece5d8");
    for (const t of s.towers) {
      const [cx, cz] = centroid(t.p);
      const item: MassItem = {
        ring: pairs(t.p),
        ground: district.heightAt(cx, cz),
        height: t.f * s.ftf,
        ftf: s.ftf,
        tint: t.u ? new THREE.Color("#d6ccbc") : tint,
      };
      (t.u || s.kind !== "residential" ? aux : main).push(item);
    }
    return {
      main: main.length ? buildMassing(main) : null,
      aux: aux.length ? buildMassing(aux) : null,
    };
  }, [s, district]);

  // the compound, as a hoarding when it's still a building site
  const site = useMemo(() => {
    const ring = pairs(s.compound);
    const pts: number[] = [];
    ring.forEach(([x, z]) => pts.push(x, district.heightAt(x, z) + 0.4, z));
    pts.push(pts[0], pts[1], pts[2]);
    const line = new THREE.BufferGeometry();
    line.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    let hoarding: THREE.BufferGeometry | null = null;
    if (s.underConstruction) {
      const items: MassItem[] = [];
      // a 3 m perimeter screen, one quad per edge
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz) || 1;
        const nx = (-dz / len) * 0.3;
        const nz = (dx / len) * 0.3;
        items.push({
          ring: [a, b, [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]],
          ground: district.heightAt(a[0], a[1]),
          height: 3,
          ftf: 3,
          tint: new THREE.Color("#c8ced6"),
        });
      }
      hoarding = buildMassing(items).walls;
    }
    return { line, hoarding };
  }, [s, district]);

  useEffect(
    () => () => {
      geo.main?.walls.dispose();
      geo.main?.roofs.dispose();
      geo.aux?.walls.dispose();
      geo.aux?.roofs.dispose();
      site.line.dispose();
      site.hoarding?.dispose();
    },
    [geo, site],
  );

  const uFlat = useRef({ value: flatFor(mode) });
  const onCompile = useCallback(
    (shader: Parameters<typeof injectFlatten>[0]) => injectFlatten(shader, uFlat.current),
    [],
  );
  const main = useRef<THREE.MeshStandardMaterial>(null);
  const aux = useRef<THREE.MeshStandardMaterial>(null);
  const roof = useRef<THREE.MeshStandardMaterial>(null);
  const roof2 = useRef<THREE.MeshStandardMaterial>(null);
  const line = useRef<THREE.LineBasicMaterial>(null);

  const glow = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    uFlat.current.value = damp(uFlat.current.value, flatFor(mode), 5, dt);
    glow.current = damp(glow.current, selected ? 1 : hovered ? 0.6 : 0, 9, dt);
    const night = mode === "night";
    for (const m of [main.current, aux.current]) {
      if (!m) continue;
      if (night) {
        m.emissive.set("#ffffff");
        m.emissiveIntensity = 0.95 + glow.current * 0.6;
      } else {
        m.emissive.copy(BRONZE);
        m.emissiveIntensity = glow.current * (mode === "render" ? 0.3 : 0.55);
      }
    }
    for (const r of [roof.current, roof2.current]) {
      if (r) r.emissiveIntensity = night ? 0 : glow.current * 0.4;
    }
    if (line.current) line.current.opacity = (mode === "plan" ? 0.75 : 0.32) + glow.current * 0.6;
  });

  const photo = mode === "render" || mode === "night";
  const wallColor =
    mode === "night" ? "#4a5068" : mode === "massing" ? "#b0a898" : mode === "plan" ? "#8d7342" : "#ffffff";
  const roofColor = mode === "night" ? "#30364a" : mode === "plan" ? "#8d7342" : "#ffffff";
  const wall = (ref: typeof main, day: THREE.Texture, night: THREE.Texture) => (
    <meshStandardMaterial
      key={mode}
      ref={ref}
      map={photo ? day : null}
      emissiveMap={mode === "night" ? night : null}
      emissive={BRONZE}
      emissiveIntensity={0}
      vertexColors={photo}
      color={wallColor}
      roughness={0.7}
      metalness={0.04}
      onBeforeCompile={onCompile}
      customProgramCacheKey={flatKey}
    />
  );
  const roofMat = (ref: typeof roof) => (
    <meshStandardMaterial
      key={mode}
      ref={ref}
      vertexColors={photo}
      color={roofColor}
      roughness={0.9}
      emissive={BRONZE}
      emissiveIntensity={0}
      onBeforeCompile={onCompile}
      customProgramCacheKey={flatKey}
    />
  );

  const handlers = {
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onHover(s.id);
    },
    onPointerOut: () => onHover(null),
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onSelect(s.id);
    },
  };

  return (
    <group visible={!ghost}>
      {geo.main && (
        <>
          <mesh geometry={geo.main.walls} castShadow receiveShadow {...handlers}>
            {wall(main, facades.towerDay, facades.towerNight)}
          </mesh>
          <mesh geometry={geo.main.roofs} castShadow receiveShadow {...handlers}>
            {roofMat(roof)}
          </mesh>
        </>
      )}
      {geo.aux && (
        <>
          <mesh geometry={geo.aux.walls} castShadow receiveShadow {...handlers}>
            {wall(aux, facades.lowDay, facades.lowNight)}
          </mesh>
          <mesh geometry={geo.aux.roofs} castShadow receiveShadow {...handlers}>
            {roofMat(roof2)}
          </mesh>
        </>
      )}
      {site.hoarding && (
        <mesh geometry={site.hoarding} castShadow {...handlers}>
          <meshStandardMaterial color="#c8ced6" roughness={0.6} transparent opacity={0.85} />
        </mesh>
      )}
      <lineLoop geometry={site.line} raycast={() => null}>
        <lineBasicMaterial ref={line} color="#c9a86d" transparent opacity={0.45} />
      </lineLoop>
    </group>
  );
}

function Callout({
  s,
  district,
  index,
  hovered,
  selected,
  onHover,
  onSelect,
}: {
  s: Society;
  district: District;
  index: number;
  hovered: boolean;
  selected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  // The leader lands on the roof of the society's tallest modelled block (a
  // map pin is often the gate on the road); with no blocks modelled, on the
  // middle of the compound.
  const anchor = useMemo(() => {
    let best: { x: number; z: number; base: number; roof: number } | null = null;
    for (const t of s.towers) {
      const [x, z] = centroid(t.p);
      const base = district.heightAt(x, z);
      const roof = base + t.f * s.ftf;
      if (!best || roof - base > best.roof - best.base) best = { x, z, base, roof };
    }
    if (!best) {
      const [x, z] = centroid(s.compound);
      const base = district.heightAt(x, z);
      best = { x, z, base, roof: base };
    }
    return best;
  }, [s, district]);
  const mx = anchor.x;
  const mz = anchor.z;
  const ground = anchor.roof;
  const top = anchor.roof + Math.max(14, (anchor.roof - anchor.base) * 0.35);
  const stem = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([mx, ground, mz, mx, top, mz], 3));
    return g;
  }, [mx, mz, ground, top]);
  useEffect(() => () => stem.dispose(), [stem]);
  const on = hovered || selected;
  const design = useLabelStyle();
  const idx = String(index + 1).padStart(2, "0");
  const dist = formatKm(s.dist.straight);
  const uc = s.underConstruction ? " · under construction" : "";
  // marker sits on the roof itself; the others float at the top of a leader
  const onRoof = design === "marker";
  const at: [number, number, number] = onRoof ? [mx, ground + 2, mz] : [mx, top, mz];
  const label = useDeclutter(
    `soc-${s.id}`,
    at,
    selected ? 95 : hovered ? 90 : 80 - index,
    onRoof ? 0 : -0.5,
    design === "technical" || onRoof ? 0.5 : 0,
  );
  const stemColor = design === "paper" ? "#ece6da" : "#ffffff";

  const body = (() => {
    if (design === "editorial") {
      return (
        <span className={`block -translate-y-full text-center text-white ${SCRIM} px-5 pt-2 pb-3 ${HALO}`}>
          <span className={`display block text-[1.5rem] leading-none ${on ? "italic" : ""}`}>{s.name}</span>
          <span className="mt-1 block text-[0.54rem] tracking-[0.24em] uppercase text-white/85">
            {idx} · {dist}
            {uc}
          </span>
        </span>
      );
    }
    if (design === "paper") {
      return (
        <span className="block -translate-y-full pb-2.5">
          <span
            className={`relative flex items-center gap-3 rounded-[5px] px-3 py-2 text-left shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition-colors duration-300 ${
              on ? "bg-ink-warm text-paper" : "bg-paper text-ink-warm"
            }`}
          >
            <span className="display text-[1.4rem] leading-none tabular-nums">{idx}</span>
            <span className="block">
              <span className="block text-[0.84rem] leading-tight font-medium tracking-[-0.01em]">{s.name}</span>
              <span className="block text-[0.54rem] tracking-[0.16em] uppercase opacity-60">
                {dist}
                {uc}
              </span>
            </span>
            <span
              className={`absolute -bottom-[5px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 ${
                on ? "bg-ink-warm" : "bg-paper"
              }`}
            />
          </span>
        </span>
      );
    }
    if (design === "marker") {
      // the disc's centre sits on the anchor; the name hangs to its right
      return (
        <span className={`flex translate-x-[calc(50%-14px)] items-center gap-2 text-left ${INK_HALO}`}>
          <span
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[0.68rem] font-semibold tabular-nums [text-shadow:none] shadow-[0_2px_10px_rgba(0,0,0,0.35)] ring-2 transition-colors duration-300 ${
              on ? "bg-paper text-ink-warm ring-ink-warm" : "bg-ink-warm text-paper ring-paper"
            }`}
          >
            {idx}
          </span>
          <span className="block">
            <span className="block text-[0.86rem] leading-tight font-semibold text-ink-warm">{s.name}</span>
            <span className="block text-[0.62rem] font-medium text-ink-warm/85">
              {dist}
              {uc}
            </span>
          </span>
        </span>
      );
    }
    // technical: the leader turns at the top, the name sits on a rule
    return (
      <span className="flex translate-x-1/2 -translate-y-1/2 items-end text-left text-white">
        <span className="block h-px w-7 shrink-0 bg-white" />
        <span className={`block border-b border-white px-2.5 py-1.5 transition-colors duration-300 ${on ? "bg-black" : "bg-black/75"}`}>
          <span className="block text-[0.7rem] font-medium tracking-[0.16em] uppercase">{s.name}</span>
          <span className="mt-0.5 block text-[0.52rem] tracking-[0.2em] text-white/75 uppercase">
            {idx} — {dist}
            {uc}
          </span>
        </span>
      </span>
    );
  })();

  return (
    <group>
      {!onRoof && (
        <>
          <mesh position={[mx, ground + 0.6, mz]} raycast={() => null}>
            <sphereGeometry args={[on ? 2.2 : 1.6, 12, 8]} />
            <meshBasicMaterial color={stemColor} />
          </mesh>
          <lineSegments geometry={stem} raycast={() => null}>
            <lineBasicMaterial color={stemColor} transparent opacity={on ? 0.95 : 0.7} />
          </lineSegments>
        </>
      )}
      <Html position={at} center zIndexRange={[30, 12]} style={{ pointerEvents: "none" }}>
        <button
          ref={label}
          type="button"
          onPointerEnter={() => onHover(s.id)}
          onPointerLeave={() => onHover(null)}
          // the canvas listens on the element these labels share with it; a
          // click that bubbled there would count as a miss and clear the pick
          onClick={(e) => {
            e.stopPropagation();
            onSelect(s.id);
          }}
          className="pointer-events-auto block whitespace-nowrap transition-opacity duration-300 data-[hidden=1]:pointer-events-none data-[hidden=1]:opacity-0"
        >
          {body}
        </button>
      </Html>
    </group>
  );
}

export default function Societies({
  district,
  mode,
  facades,
  order,
  hovered,
  selected,
  labels,
  ghost = false,
  onHover,
  onSelect,
}: {
  district: District;
  mode: ViewMode;
  facades: Facades;
  /** Society ids in display order (nearest first). */
  order: string[];
  hovered: string | null;
  selected: string | null;
  labels: boolean;
  /** Photorealistic surroundings are showing the real towers. */
  ghost?: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const list = district.data.societies;
  return (
    <group>
      {list.map((s) => (
        <SocietyMass
          key={s.id}
          s={s}
          district={district}
          mode={mode}
          facades={facades}
          hovered={hovered === s.id}
          selected={selected === s.id}
          ghost={ghost}
          onHover={onHover}
          onSelect={onSelect}
        />
      ))}
      {labels &&
        list.map((s) => (
          <Callout
            key={s.id}
            s={s}
            district={district}
            index={order.indexOf(s.id)}
            hovered={hovered === s.id}
            selected={selected === s.id}
            onHover={onHover}
            onSelect={onSelect}
          />
        ))}
    </group>
  );
}
