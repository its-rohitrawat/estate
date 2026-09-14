"use client";

import { BLOCKS, FLOOR_H, SITE, SITE_STATS, plotById } from "@/lib/siteModel";
import type { ViewMode, ViewPreset } from "./types";

const MODES: { k: ViewMode; label: string; note: string }[] = [
  {
    k: "render",
    label: "Render",
    note: "Facades from the project's own visuals",
  },
  { k: "massing", label: "Massing", note: "Licensed envelope, B+G+4" },
  { k: "plan", label: "Plan", note: "The drawing, flat" },
  { k: "night", label: "Night", note: "Occupied" },
];

const PRESETS: { k: ViewPreset; label: string }[] = [
  { k: "aerial", label: "Aerial" },
  { k: "eye", label: "Eye" },
  { k: "plan", label: "Top" },
];

function Chip({
  on,
  children,
  onClick,
  title,
}: {
  on: boolean;
  children: React.ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className={`border px-2 py-1 font-mono text-[0.55rem] tracking-[0.12em] uppercase transition-colors duration-200 sm:px-3 sm:py-1.5 sm:text-[0.6rem] sm:tracking-[0.16em] ${
        on
          ? "border-bronze bg-bronze/15 text-bronze"
          : "border-bone/15 text-bone/45 hover:border-bone/35 hover:text-bone/80"
      }`}
    >
      {children}
    </button>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-bone/8 py-2">
      <span className="font-mono text-[0.58rem] tracking-[0.16em] text-bone/35 uppercase">
        {k}
      </span>
      <span className="font-mono text-[0.68rem] text-bone/85">{v}</span>
    </div>
  );
}

export default function Hud({
  mode,
  preset,
  blocks,
  selected,
  hovered,
  setMode,
  setPreset,
  toggleBlock,
  clearBlocks,
  setSelected,
}: {
  mode: ViewMode;
  preset: ViewPreset;
  blocks: string[];
  selected: string | null;
  hovered: string | null;
  setMode: (m: ViewMode) => void;
  setPreset: (p: ViewPreset) => void;
  toggleBlock: (b: string) => void;
  clearBlocks: () => void;
  setSelected: (id: string | null) => void;
}) {
  const active = selected ?? hovered;
  const plot = active ? plotById(active) : null;
  const modeNote = MODES.find((m) => m.k === mode)?.note ?? "";

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {/* ---- controls ---- */}
      <div className="pointer-events-auto absolute bottom-3 left-0 w-full px-3 sm:bottom-6 sm:left-6 sm:w-auto sm:px-0">
        <div className="border border-bone/12 bg-ink/80 p-3 backdrop-blur-md sm:p-5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:items-start sm:gap-x-8 sm:gap-y-4">
            <div className="flex items-center gap-2 sm:block">
              <p className="w-14 font-mono text-[0.5rem] tracking-[0.18em] text-bone/30 uppercase sm:mb-2 sm:w-auto sm:text-[0.55rem] sm:tracking-[0.2em]">
                Mode
              </p>
              <div className="flex gap-1.5">
                {MODES.map((m) => (
                  <Chip
                    key={m.k}
                    on={mode === m.k}
                    onClick={() => setMode(m.k)}
                    title={m.note}
                  >
                    {m.label}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:block">
              <p className="w-14 font-mono text-[0.5rem] tracking-[0.18em] text-bone/30 uppercase sm:mb-2 sm:w-auto sm:text-[0.55rem] sm:tracking-[0.2em]">
                Camera
              </p>
              <div className="flex gap-1.5">
                {PRESETS.map((p) => (
                  <Chip
                    key={p.k}
                    on={preset === p.k}
                    onClick={() => setPreset(p.k)}
                  >
                    {p.label}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:block">
              <p className="w-14 font-mono text-[0.5rem] tracking-[0.18em] text-bone/30 uppercase sm:mb-2 sm:w-auto sm:text-[0.55rem] sm:tracking-[0.2em]">
                Rows
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Chip on={blocks.length === 0} onClick={clearBlocks}>
                  All
                </Chip>
                {BLOCKS.map((b) => (
                  <Chip
                    key={b.block}
                    on={blocks.includes(b.block)}
                    onClick={() => toggleBlock(b.block)}
                    title={`${b.count} plots · ${b.area} m²`}
                  >
                    {b.block}
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-3 font-mono text-[0.5rem] tracking-[0.12em] text-bone/30 uppercase sm:mt-4 sm:text-[0.56rem] sm:tracking-[0.14em]">
            <span className="hidden sm:inline">
              {modeNote} · drag to orbit · scroll to zoom ·{" "}
            </span>
            <span className="sm:hidden">{modeNote} · drag · pinch · </span>
            tap a plot
          </p>
        </div>
      </div>

      {/* ---- readout ---- */}
      <div className="pointer-events-auto absolute top-28 right-6 hidden w-[15.5rem] sm:block">
        <div className="border border-bone/12 bg-ink/80 p-5 backdrop-blur-md">
          {plot ? (
            <>
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">
                  {plot.use === "SCO" ? "SCO plot" : "Service"}
                </p>
                {selected && (
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="font-mono text-[0.58rem] tracking-[0.16em] text-bone/35 uppercase hover:text-bronze"
                  >
                    Clear
                  </button>
                )}
              </div>
              <p className="display mt-2 text-4xl text-bone">{plot.id}</p>
              <div className="mt-5">
                <Row k="Plot area" v={`${plot.area} m²`} />
                <Row k="Storeys" v={`${plot.floors}`} />
                <Row
                  k="Envelope"
                  v={`${Math.round(plot.area * plot.floors).toLocaleString()} m²`}
                />
                <Row k="Height" v={`${(plot.floors * FLOOR_H).toFixed(1)} m`} />
                <Row
                  k="Row"
                  v={plot.block === "S" ? "Service" : `Block ${plot.block}`}
                />
                <Row k="Frontage" v={`${plot.poly.length} sided`} />
              </div>
            </>
          ) : (
            <>
              <p className="eyebrow">Masterplan</p>
              <p className="display mt-2 text-4xl text-bone">
                {SITE_STATS.plots}
                <span className="ml-2 text-base text-bone/40">plots</span>
              </p>
              <div className="mt-5">
                <Row k="SCO plots" v={`${SITE_STATS.scoPlots}`} />
                <Row k="Rows" v={`A — E`} />
                <Row
                  k="Plot area"
                  v={`${SITE_STATS.plotArea.toLocaleString()} m²`}
                />
                <Row
                  k="Envelope"
                  v={`${SITE_STATS.builtUp.toLocaleString()} m²`}
                />
                <Row
                  k="Site extent"
                  v={`${SITE_STATS.siteWidth} × ${SITE_STATS.siteDepth} m`}
                />
                <Row
                  k="Plot range"
                  v={`${SITE_STATS.smallest}–${SITE_STATS.largest} m²`}
                />
              </div>
              <p className="mt-4 font-mono text-[0.55rem] leading-relaxed tracking-[0.1em] text-bone/25 uppercase">
                Hover a plot for its record
              </p>
            </>
          )}
        </div>
      </div>

      {/* ---- north and scale, the way a drawing carries them ---- */}
      <div className="absolute right-6 bottom-[5.5rem] hidden items-center justify-end gap-5 lg:flex">
        <span className="flex items-center gap-1.5 font-mono text-[0.56rem] tracking-[0.2em] text-bone/35 uppercase">
          <svg
            width="11"
            height="16"
            viewBox="0 0 11 16"
            fill="none"
            aria-hidden
          >
            <path
              d="M5.5 0.5L5.5 15.5M5.5 0.5L1.5 5M5.5 0.5L9.5 5"
              stroke="currentColor"
            />
          </svg>
          N
        </span>
        <span className="flex items-center gap-2 font-mono text-[0.56rem] tracking-[0.2em] text-bone/35 uppercase">
          <span className="inline-block h-[5px] w-12 border-x border-b border-bone/30" />
          25 m grid
        </span>
      </div>

      {/* ---- provenance ---- */}
      <div className="absolute bottom-4 right-4 hidden sm:right-6 sm:bottom-6 lg:block">
        <p className="max-w-[15rem] text-right font-mono text-[0.54rem] leading-relaxed tracking-[0.12em] text-bone/25 uppercase">
          Geometry read from {SITE.meta.source} · {SITE.roads.length} road runs
          · {SITE.meta.units}
        </p>
      </div>
    </div>
  );
}
