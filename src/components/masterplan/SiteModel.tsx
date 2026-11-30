"use client";

import { useEffect, useMemo } from "react";
import { Html } from "@react-three/drei";
import {
  FLOOR_H,
  ROAD_NOTES,
  SITE,
  SITE_NOTES,
  plotById,
} from "@/lib/siteModel";
import {
  convexHull,
  discRing,
  expandRing,
  ribbon,
  roadLines,
  slab,
} from "./geometry";
import Planting from "./Planting";
import { AlongLabel, nearestOnLines } from "./labels";
import { FLAT, useLabelStyle } from "@/components/tour/labelStyle";
import PlotBlock from "./PlotBlock";
import { useSurfaceTextures, type SceneTextures } from "./textures";
import { useFacadeAtlas } from "./facadeAtlas";
import UmbrellaSky from "./UmbrellaSky";
import type { ViewMode } from "./types";

export type SiteModelProps = {
  mode: ViewMode;
  tex: SceneTextures;
  blocks: string[];
  hovered: string | null;
  selected: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  /** The drawing's own text, shown in plan mode. Off at district scale. */
  annotations?: boolean;
  /** The hover/selection pin above the active plot. */
  pin?: boolean;
};

/**
 * South Drive as drawn: paved apron, planting beds, kerbs, palms and the 41
 * plots. Content only — camera, light, sky and the wider ground belong to the
 * tour scene that hosts it.
 */
export default function SiteModel({
  mode,
  tex,
  blocks,
  hovered,
  selected,
  onHover,
  onSelect,
  annotations = true,
  pin = true,
}: SiteModelProps) {
  const roads = useMemo(() => roadLines(SITE.roads), []);
  const surf = useSurfaceTextures();
  const atlas = useFacadeAtlas();

  const ground = useMemo(() => {
    const pts = [
      ...SITE.plots.flatMap((p) => p.poly),
      ...SITE.roads.flatMap((r) => r.pts),
    ];
    const apron = expandRing(convexHull(pts), 9);
    const kerbs = ribbon(
      SITE.roads.filter((r) => !r.closed).map((r) => r.pts),
      0.55,
      0.035,
    );
    const beds = SITE.notes
      .filter((n) => /OPEN SPACE|UTILITY|STP/.test(n.t))
      .map((n) => slab(discRing(n.p[0], n.p[1], 9.5), 6));
    return { apron: slab(apron, 9), kerbs, beds };
  }, []);

  useEffect(
    () => () => {
      roads.dispose();
      ground.apron.dispose();
      ground.kerbs.dispose();
      ground.beds.forEach((b) => b.dispose());
    },
    [roads, ground],
  );

  const photo = mode === "render" || mode === "night";
  const shown = (b: string) => blocks.length === 0 || blocks.includes(b);
  const activeId = hovered ?? selected;
  const activePlot = activeId ? plotById(activeId) : null;

  return (
    <>
      {photo && (
        <>
          {/* the court: pale stone slabs, as the renders pave it */}
          <mesh geometry={ground.apron} position={[0, -0.02, 0]} receiveShadow>
            <meshStandardMaterial
              map={atlas.paving}
              color={mode === "night" ? "#5d6878" : "#ffffff"}
              roughness={0.78}
              metalness={0.02}
            />
          </mesh>

          {/* planting beds where the drawing says open space or utility */}
          {ground.beds.map((b, i) => (
            <mesh key={i} geometry={b} position={[0, 0.012, 0]} receiveShadow>
              <meshStandardMaterial
                map={surf.grassMap}
                normalMap={surf.grassNormal}
                roughnessMap={surf.grassRough}
                color={mode === "night" ? "#495c40" : "#729785"}
                roughness={1}
                metalness={0}
              />
            </mesh>
          ))}

          {/* the A_ROAD lines, laid as the dark granite bands that run
              through the renders' paving */}
          <mesh geometry={ground.kerbs}>
            <meshStandardMaterial
              color={mode === "night" ? "#30343c" : "#555a61"}
              roughness={0.6}
              metalness={0.05}
            />
          </mesh>

          <Planting lit={mode !== "night"} />
          <UmbrellaSky night={mode === "night"} />
        </>
      )}

      {/* ---------- roads, straight off the A_ROAD layer ---------- */}
      {!photo && (
        <lineSegments geometry={roads}>
          <lineBasicMaterial
            color="#a7abb6"
            transparent
            opacity={mode === "plan" ? 1 : 0.8}
          />
        </lineSegments>
      )}

      {/* ---------- the plots ---------- */}
      {SITE.plots.map((p) => (
        <PlotBlock
          key={p.id}
          plot={p}
          mode={mode}
          tex={tex}
          atlas={atlas}
          dimmed={!shown(p.block)}
          hovered={hovered === p.id}
          selected={selected === p.id}
          far={!annotations}
          onHover={(id) => onHover(shown(p.block) ? id : null)}
          onSelect={(id) =>
            shown(p.block) && onSelect(selected === id ? null : id)
          }
        />
      ))}

      {/* ---------- the pin on the active plot ---------- */}
      {pin && activePlot && (
        <Html
          position={[
            activePlot.c[0],
            activePlot.floors * FLOOR_H + 6,
            activePlot.c[1],
          ]}
          center
          zIndexRange={[20, 10]}
          style={{ pointerEvents: "none" }}
        >
          <div className="-translate-y-2 text-center whitespace-nowrap text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">
            <p className="display text-[1.6rem] leading-none">{activePlot.id}</p>
            <p className="mt-1 text-[0.54rem] tracking-[0.2em] uppercase text-white/80">
              {activePlot.area} m² · {activePlot.floors} storey
              {activePlot.floors > 1 ? "s" : ""}
            </p>
          </div>
        </Html>
      )}

      {/* ---------- the drawing's own labels, at site scale ---------- */}
      {annotations && <SiteLabels plan={mode === "plan"} />}
    </>
  );
}

/** The drawing's text, tidied: "6M WIDE ROAD" -> "6 m road". */
function tidy(t: string) {
  const w = t.match(/(\d+(?:\.\d+)?)\s*M/);
  const m = w ? `${parseFloat(w[1])} m` : "";
  if (/PASSAGE/.test(t)) return `${m} passage`;
  if (/ROAD/.test(t)) return `${m} road`;
  if (/UNDER\s*GROUND STP/.test(t)) return "Underground STP";
  if (/ENTRY/.test(t)) return "Entry & exit";
  if (/OPEN SPACE/.test(t)) return "Open space";
  if (/UTILITY/.test(t)) return "Utility";
  return t.charAt(0) + t.slice(1).toLowerCase();
}

/**
 * Labels taken from the site plan itself, put where the drawing puts them:
 * each row's name over its middle unit, the road widths lying along the
 * internal roads, and the open spaces, utility parcels and entry.
 */
function SiteLabels({ plan }: { plan: boolean }) {
  const design = useLabelStyle();
  const cls = FLAT[design].site;
  const lines = useMemo(() => SITE.roads.map((r) => r.pts.flat()), []);
  const rows = useMemo(() => {
    const out: { b: string; x: number; z: number; h: number }[] = [];
    for (const b of SITE.meta.blocks) {
      if (b === "S") continue;
      const ps = SITE.plots.filter((p) => p.block === b);
      const mid = ps[Math.floor(ps.length / 2)];
      if (mid) out.push({ b, x: mid.c[0], z: mid.c[1], h: mid.floors * FLOOR_H });
    }
    return out;
  }, []);
  const roads = useMemo(
    () =>
      ROAD_NOTES.map((n) => {
        const hit = nearestOnLines(n.p[0], n.p[1], lines);
        return { t: tidy(n.t), x: n.p[0], z: n.p[1], dir: [hit.dx, hit.dz] as [number, number] };
      }),
    [lines],
  );
  return (
    <>
      {rows.map((r) => (
        <Html
          key={r.b}
          position={[r.x, plan ? 0.8 : r.h + 4.5, r.z]}
          center
          zIndexRange={[8, 4]}
          style={{ pointerEvents: "none" }}
        >
          <span className={`block whitespace-nowrap ${cls}`}>Row {r.b}</span>
        </Html>
      ))}
      {roads.map((r, i) => (
        <AlongLabel
          key={`${r.t}-${i}`}
          pos={[r.x, 0.4, r.z]}
          dir={r.dir}
          zIndexRange={[8, 4]}
          className={FLAT[design].minor}
        >
          {r.t}
        </AlongLabel>
      ))}
      {SITE_NOTES.map((n, i) => (
        <Html
          key={`${n.t}-${i}`}
          position={[n.p[0], 0.6, n.p[1]]}
          center
          zIndexRange={[8, 4]}
          style={{ pointerEvents: "none" }}
        >
          <span className={`block whitespace-nowrap ${cls}`}>
            {tidy(n.t)}
          </span>
        </Html>
      ))}
    </>
  );
}
