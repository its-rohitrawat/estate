"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { BLOCKS, FLOOR_H, plotById } from "@/lib/siteModel";
import { RING_LABELS, formatKm, ringOf, type District, type Society } from "@/lib/district";
import type { ViewMode, ViewPreset } from "@/components/masterplan/types";
import type { Focus, Layers, Scale } from "./types";
import { usePhotoreal } from "./photoreal";
import { LABEL_STYLES, setLabelStyle, useLabelStyle } from "./labelStyle";

export type Chapter = {
  kicker: string;
  title: string;
  sub: string;
  focus: Focus;
  mode: ViewMode;
  preset: ViewPreset;
};

const MODES: { k: ViewMode; label: string }[] = [
  { k: "render", label: "Render" },
  { k: "massing", label: "Massing" },
  { k: "plan", label: "Plan" },
  { k: "night", label: "Night" },
];
const PRESETS: { k: ViewPreset; label: string }[] = [
  { k: "aerial", label: "Aerial" },
  { k: "eye", label: "Eye" },
  { k: "plan", label: "Top" },
];
const SCALES: { k: Scale; label: string }[] = [
  { k: "site", label: "Site" },
  { k: "district", label: "District" },
  { k: "catchment", label: "Catchment" },
];
const KIND: Record<Society["kind"], string> = {
  residential: "Residential",
  commercial: "Commercial",
  institution: "Institution",
};
const STATUS: Record<string, { label: string; dot: string }> = {
  existing: { label: "Existing", dot: "bg-[#5f8f6a]" },
  partial: { label: "Partly built", dot: "bg-[#b8925a]" },
  proposed: { label: "Proposed", dot: "bg-[#8a72b0]" },
};
const pad = (n: number) => String(n).padStart(2, "0");

/* ------------------------------------------------------------------ */
/* small pieces                                                        */
/* ------------------------------------------------------------------ */

/** A tracked uppercase text toggle, underlined when on. */
function Opt({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className={`relative py-1 text-[0.66rem] tracking-[0.18em] uppercase transition-colors duration-300 ${
        on ? "text-white" : "text-white/50 hover:text-white/85"
      }`}
    >
      {children}
      <span
        className={`absolute inset-x-0 -bottom-px h-px origin-left bg-white transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          on ? "scale-x-100" : "scale-x-0"
        }`}
      />
    </button>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="text-[0.56rem] tracking-[0.22em] text-white/40 uppercase">{label}</span>
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}

/** A fact row on a dark card. */
function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-white/12 py-2.5">
      <span className="shrink-0 text-[0.6rem] tracking-[0.18em] text-white/50 uppercase">{k}</span>
      <span className="text-right text-[0.8rem] leading-snug text-white/90">{v}</span>
    </div>
  );
}

/** A fact row on a paper sheet. */
function PaperFact({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-ink-warm/12 py-2.5">
      <span className="shrink-0 text-[0.6rem] tracking-[0.18em] text-ink-warm/50 uppercase">{k}</span>
      <span className="text-right text-[0.82rem] leading-snug text-ink-warm">{v}</span>
    </div>
  );
}

/** Text that rises into place whenever `k` changes. */
function useRise(k: string | number, sel: string, root: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (!root.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        sel,
        { yPercent: 60, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.9, ease: "expo.out", stagger: 0.07 },
      );
    }, root);
    return () => ctx.revert();
  }, [k, sel, root]);
}

/* ------------------------------------------------------------------ */
/* the selection cards                                                 */
/* ------------------------------------------------------------------ */

function PlotCard({ id }: { id: string }) {
  const plot = plotById(id);
  if (!plot) return null;
  return (
    <>
      <p className="text-[0.6rem] tracking-[0.22em] text-white/60 uppercase">
        {plot.use === "SCO" ? `SCO plot · Row ${plot.block}` : "Service plot"}
      </p>
      <p className="display mt-2 text-[3.4rem] text-white">{plot.id}</p>
      <div className="mt-4">
        <Fact k="Plot area" v={`${plot.area} m²`} />
        <Fact k="Storeys" v={plot.use === "SCO" ? `${plot.floors} (B + G + 4)` : `${plot.floors}`} />
        <Fact k="Built-up envelope" v={`${Math.round(plot.area * plot.floors).toLocaleString()} m²`} />
        <Fact k="Height" v={`${(plot.floors * FLOOR_H).toFixed(1)} m`} />
      </div>
      <p className="mt-3 text-[0.66rem] leading-relaxed text-white/45">Outline and storeys from the architect&apos;s site plan (DWG).</p>
    </>
  );
}

function SocietyCard({ s, index }: { s: Society; index: number }) {
  const ring = ringOf(s.dist.straight);
  const footprint =
    s.footprints === "traced" ? "traced from satellite imagery, approximate" : s.footprints === "osm" ? "OpenStreetMap" : "not modelled";
  const approxFloors = s.towers.some((t) => t.af);
  return (
    <>
      <p className="text-[0.6rem] tracking-[0.22em] text-white/60 uppercase">
        {pad(index + 1)} · {KIND[s.kind]} · Sector {s.sector}
      </p>
      <p className="display mt-2 text-[2.6rem] text-white">{s.name}</p>
      <p className="mt-1.5 text-[0.78rem] text-white/60">{s.fullName ?? s.developer}</p>
      {s.underConstruction && (
        <p className="mt-2 text-[0.6rem] tracking-[0.2em] text-[#e0c08a] uppercase">Under construction</p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-6">
        <div>
          <p className="text-[0.56rem] tracking-[0.2em] text-white/50 uppercase">Straight line</p>
          <p className="mt-1 text-[1.9rem] leading-none tracking-[-0.03em] text-white">{formatKm(s.dist.straight)}</p>
        </div>
        <div>
          <p className="text-[0.56rem] tracking-[0.2em] text-white/50 uppercase">By road</p>
          <p className="mt-1 text-[1.9rem] leading-none tracking-[-0.03em] text-white">
            {s.dist.road ? formatKm(s.dist.road) : "—"}
          </p>
        </div>
      </div>
      <p className="mt-2 text-[0.64rem] leading-relaxed text-white/45">
        {ring < 3 ? `${RING_LABELS[ring as 0 | 1 | 2]} ring` : "Outside the rings"}. Road distance from the site entry over the
        OpenStreetMap network.
      </p>
      <div className="mt-4">
        {Object.entries(s.facts).map(([k, v]) => (
          <Fact key={k} k={k} v={v} />
        ))}
      </div>
      <div className="mt-4 space-y-1.5 text-[0.7rem] leading-relaxed text-white/60">
        <p>
          Footprints: {footprint}. Heights: {s.floorsLabel ?? "published floors"}
          {approxFloors ? ", some blocks estimated" : ""}, at {s.ftf} m a floor. Facades are generic.
        </p>
        {s.notes.map((n, i) => (
          <p key={i}>{n}</p>
        ))}
        {s.coordNote && <p>{s.coordNote}</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
        {s.sources.map((src) => (
          <a
            key={src.url}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[0.66rem] text-white/60 underline decoration-white/25 underline-offset-[3px] hover:text-white"
          >
            {src.label}
          </a>
        ))}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* the paper sheets                                                    */
/* ------------------------------------------------------------------ */

type SheetKind = "distances" | "connectivity" | "project";

function Sheet({
  kind,
  district,
  order,
  onPick,
  onClose,
}: {
  kind: SheetKind;
  district: District;
  order: string[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const d = district.data;
  const byId = new Map(d.societies.map((s) => [s.id, s]));

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(el, { xPercent: 100 }, { xPercent: 0, duration: 0.8, ease: "expo.out" });
      gsap.fromTo(
        "[data-rise]",
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8, ease: "expo.out", stagger: 0.04, delay: 0.15 },
      );
    }, el);
    return () => ctx.revert();
  }, [kind]);

  const close = useCallback(() => {
    const el = root.current;
    if (!el) return onClose();
    gsap.to(el, { xPercent: 100, duration: 0.5, ease: "power3.in", onComplete: onClose });
  }, [onClose]);

  const title = kind === "distances" ? "Distances" : kind === "connectivity" ? "Connectivity" : "South Drive";

  return (
    <div
      ref={root}
      className="pointer-events-auto absolute inset-y-0 right-0 z-30 flex w-full max-w-[34rem] flex-col bg-paper text-ink-warm"
      role="dialog"
      aria-label={title}
    >
      <div className="flex items-center justify-between px-8 pt-7">
        <p data-rise className="text-[0.6rem] tracking-[0.22em] text-ink-warm/55 uppercase">
          Aarize South Drive · Sector 69
        </p>
        <button
          type="button"
          onClick={close}
          className="text-[0.66rem] tracking-[0.18em] text-ink-warm uppercase underline decoration-ink-warm/30 underline-offset-4 hover:decoration-ink-warm"
        >
          Close
        </button>
      </div>
      <h2 data-rise className="display px-8 pt-6 text-[3.6rem] text-ink-warm">
        {title}
      </h2>
      <div data-scrollable className="mt-6 flex-1 overflow-y-auto px-8 pb-10">
        {kind === "distances" && (
          <>
            <div data-rise className="flex justify-end gap-6 pb-2 text-[0.56rem] tracking-[0.2em] text-ink-warm/45 uppercase">
              <span className="w-16 text-right">Straight</span>
              <span className="w-16 text-right">By road</span>
            </div>
            <ol className="border-t border-ink-warm/15">
              {order.map((id, i) => {
                const s = byId.get(id)!;
                return (
                  <li key={id} data-rise className="border-b border-ink-warm/12">
                    <button type="button" onClick={() => onPick(id)} className="group flex w-full items-baseline gap-4 py-3 text-left">
                      <span className="w-6 text-[0.62rem] text-ink-warm/40">{pad(i + 1)}</span>
                      <span className="flex-1 text-[0.95rem] tracking-[-0.01em] group-hover:underline group-hover:underline-offset-4">
                        {s.name}
                        {s.kind !== "residential" && (
                          <span className="ml-2 text-[0.56rem] tracking-[0.18em] text-ink-warm/45 uppercase">{KIND[s.kind]}</span>
                        )}
                      </span>
                      <span className="w-16 text-right text-[0.8rem] tabular-nums">{formatKm(s.dist.straight)}</span>
                      <span className="w-16 text-right text-[0.8rem] tabular-nums text-ink-warm/70">
                        {s.dist.road ? formatKm(s.dist.road) : "—"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p data-rise className="mt-3 text-[0.7rem] leading-relaxed text-ink-warm/55">
              Straight line from the site entry; by road over the OpenStreetMap network, one-way streets respected.
            </p>
            <div className="mt-8 space-y-5">
              {d.rings.map((r, i) => (
                <div key={r.r} data-rise>
                  <p className="text-[0.6rem] tracking-[0.2em] text-ink-warm/55 uppercase">
                    {RING_LABELS[i]} · {r.from / 1000}–{r.r / 1000} km
                  </p>
                  <p className="mt-1 text-[0.82rem] leading-relaxed">
                    {i === 0
                      ? `All ${d.societies.length} projects above, and ${r.places.length} sectors and villages.`
                      : `${r.places.length} sectors and villages${r.places.length ? ": " + r.places.slice(0, 8).join(", ") + (r.places.length > 8 ? " and others." : ".") : "."}`}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        {kind === "connectivity" && (
          <ul className="border-t border-ink-warm/15">
            {d.connectivity.map((c) => (
              <li key={c.name} data-rise className="border-b border-ink-warm/12 py-4">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-[0.95rem] leading-snug tracking-[-0.01em]">{c.name}</p>
                  <span className="flex shrink-0 items-center gap-1.5 text-[0.56rem] tracking-[0.2em] text-ink-warm/60 uppercase">
                    <span className={`h-1.5 w-1.5 rounded-full ${STATUS[c.status].dot}`} />
                    {STATUS[c.status].label}
                  </span>
                </div>
                <p className="mt-1.5 text-[0.78rem] leading-relaxed text-ink-warm/70">{c.detail}</p>
                <p className="mt-1.5 flex flex-wrap gap-x-3">
                  {c.sources.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-ink-warm/55 underline decoration-ink-warm/25 underline-offset-[3px] hover:text-ink-warm"
                    >
                      {s.label}
                    </a>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        )}

        {kind === "project" && (
          <>
            <div data-rise className="border-t border-ink-warm/15">
              {Object.entries(d.southDrive.facts).map(([k, v]) => (
                <PaperFact key={k} k={k} v={v} />
              ))}
            </div>
            <p data-rise className="mt-4 text-[0.78rem] leading-relaxed text-ink-warm/70">
              The 41 plots, internal roads and open spaces are read from the architect&apos;s site plan (DWG) and placed by
              matching it to the walled site in satellite imagery. The facades follow the project&apos;s renders.
            </p>
            <div data-rise className="mt-4 flex flex-wrap gap-x-3 gap-y-1">
              {d.southDrive.sources.map((s) => (
                <a
                  key={s.url}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[0.68rem] text-ink-warm/55 underline decoration-ink-warm/25 underline-offset-[3px] hover:text-ink-warm"
                >
                  {s.label}
                </a>
              ))}
            </div>
            <p data-rise className="mt-8 text-[0.6rem] tracking-[0.2em] text-ink-warm/55 uppercase">
              Rows
            </p>
            <div data-rise className="mt-1 border-t border-ink-warm/15">
              {BLOCKS.map((b) => (
                <PaperFact key={b.block} k={b.block === "S" ? "Service" : `Row ${b.block}`} v={`${b.count} plots · ${b.area} m²`} />
              ))}
            </div>
          </>
        )}

        <p className="mt-10 text-[0.62rem] leading-relaxed text-ink-warm/45">
          Map data © OpenStreetMap contributors (ODbL). Ground imagery contains modified Copernicus Sentinel data 2026.
          Elevation: AWS Terrain Tiles. Surrounding towers, trees and bushes are generic models.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* the HUD                                                             */
/* ------------------------------------------------------------------ */

export default function TourHud(p: {
  district: District;
  mode: ViewMode;
  preset: ViewPreset;
  scale: Scale;
  blocks: string[];
  layers: Layers;
  order: string[];
  hoveredPlot: string | null;
  selectedPlot: string | null;
  hoveredSociety: string | null;
  selectedSociety: string | null;
  chapters: Chapter[];
  chapter: number;
  playing: boolean;
  moved: boolean;
  setMode: (m: ViewMode) => void;
  setPreset: (p: ViewPreset) => void;
  setScale: (s: Scale) => void;
  toggleBlock: (b: string) => void;
  clearBlocks: () => void;
  setLayers: (fn: (l: Layers) => Layers) => void;
  selectSociety: (id: string | null) => void;
  clearPlot: () => void;
  setChapter: (i: number) => void;
  play: () => void;
  pause: () => void;
}) {
  const d = p.district.data;
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const photo = usePhotoreal();
  const real = p.mode === "render" && photo.status === "ready";
  const design = useLabelStyle();

  const plotId = p.selectedPlot ?? p.hoveredPlot;
  const societyId = p.selectedSociety ?? p.hoveredSociety;
  const society = societyId ? d.societies.find((s) => s.id === societyId) : null;
  const ch = p.chapters[p.chapter];
  const n = p.chapters.length;
  const frac = n > 1 ? p.chapter / (n - 1) : 0;

  // chapter text rises in on every change
  const caption = useRef<HTMLDivElement>(null);
  useRise(p.chapter, "[data-line]", caption);
  const index = useRef<HTMLDivElement>(null);
  useRise(p.chapter, "[data-line]", index);

  // the progress line: fill and dot travel together
  const fill = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    gsap.to(fill.current, { scaleX: frac, duration: 1.1, ease: "power3.inOut" });
    gsap.to(dot.current, { left: `${frac * 100}%`, duration: 1.1, ease: "power3.inOut" });
  }, [frac]);

  // the menu: a short list that drops in
  const menuList = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!menu || !menuList.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo("[data-item]", { y: -8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "expo.out", stagger: 0.025 });
    }, menuList);
    return () => ctx.revert();
  }, [menu]);

  // the selection card
  const card = useRef<HTMLDivElement>(null);
  const cardKey = plotId ? `plot:${plotId}` : society ? `soc:${society.id}` : "";
  useLayoutEffect(() => {
    if (!cardKey || !card.current) return;
    const t = gsap.fromTo(card.current, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "expo.out" });
    return () => {
      t.kill();
    };
  }, [cardKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        setSheet(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The left part of the screen scrolls through the chapters, as the
  // reference's model section does; the rest keeps scroll-to-zoom. A wheel
  // event is caught on its way down (capture), before the orbit controls see
  // it. Panels with their own content (cards, sheets) still scroll natively.
  const live = useRef({ chapter: p.chapter, n, setChapter: p.setChapter, busy: false });
  useEffect(() => {
    live.current = { chapter: p.chapter, n, setChapter: p.setChapter, busy: menu || !!sheet };
  });
  useEffect(() => {
    let acc = 0;
    let lockUntil = 0;
    const onWheel = (e: WheelEvent) => {
      const L = live.current;
      if (L.busy) return;
      const w = window.innerWidth;
      const zone = w >= 1024 ? Math.max(420, w * 0.34) : w * 0.5;
      if (e.clientX > zone) return;
      if (e.target instanceof Element && e.target.closest("[data-scrollable]")) return;
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now < lockUntil) return;
      acc += e.deltaY;
      // a trackpad sends many small deltas, a wheel a few big ones: step once
      // per gesture, then hold while the camera flies
      if (Math.abs(acc) > 60) {
        const next = Math.max(0, Math.min(L.n - 1, L.chapter + (acc > 0 ? 1 : -1)));
        acc = 0;
        if (next !== L.chapter) {
          L.setChapter(next);
          lockUntil = now + 1000;
        }
      }
    };
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    return () => window.removeEventListener("wheel", onWheel, { capture: true });
  }, []);

  // the cue under the chapter list breathes until the visitor has scrolled once
  const cue = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const t = gsap.fromTo(cue.current, { scaleY: 0, transformOrigin: "top" }, { scaleY: 1, duration: 1.2, ease: "power2.inOut", repeat: -1, yoyo: true });
    return () => {
      t.kill();
    };
  }, []);

  const openSheet = (k: SheetKind) => {
    setMenu(false);
    setSheet(k);
  };

  const controls = (
    <>
      <Group label="Mode">
        {MODES.map((m) => (
          <Opt key={m.k} on={p.mode === m.k} onClick={() => p.setMode(m.k)}>
            {m.label}
          </Opt>
        ))}
      </Group>
      <Group label="Camera">
        {PRESETS.map((x) => (
          <Opt key={x.k} on={p.preset === x.k} onClick={() => p.setPreset(x.k)}>
            {x.label}
          </Opt>
        ))}
      </Group>
      <Group label="Rows">
        <Opt on={p.blocks.length === 0} onClick={p.clearBlocks}>
          All
        </Opt>
        {BLOCKS.map((b) => (
          <Opt key={b.block} on={p.blocks.includes(b.block)} onClick={() => p.toggleBlock(b.block)} title={`${b.count} plots · ${b.area} m²`}>
            {b.block}
          </Opt>
        ))}
      </Group>
    </>
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-50 font-sans text-white select-none">
      {/* shade, so white type reads over a bright sky or a pale court */}
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/60 via-black/25 to-transparent" />

      {/* ---------------- header ---------------- */}
      <header data-label-blocker className="absolute inset-x-0 top-0 flex items-start justify-between gap-6 px-6 pt-5 pb-2 sm:px-8 sm:pt-6">
        <p className="text-[0.95rem] font-semibold tracking-[-0.01em] whitespace-nowrap uppercase">
          Aarize <span className="font-normal text-white/70">/</span> South Drive
        </p>

        <nav className="pointer-events-auto hidden items-center gap-10 xl:flex" aria-label="View">
          {controls}
        </nav>

        <div className="pointer-events-auto relative text-right">
          <button
            type="button"
            onClick={() => setMenu((v) => !v)}
            aria-expanded={menu}
            className="flex items-center gap-2 text-[0.8rem] font-semibold tracking-[0.02em] uppercase"
          >
            {menu ? "Close" : "Menu"}
            <span className="grid grid-cols-2 gap-[2px]" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="h-[3px] w-[3px] rounded-full bg-white" />
              ))}
            </span>
          </button>
          {menu && (
            <div
              ref={menuList}
              className="absolute right-0 mt-4 w-64 space-y-5 text-right [text-shadow:0_1px_10px_rgba(0,0,0,0.9)] [&_button]:text-right"
            >
              <div className="space-y-1.5">
                {SCALES.map((s) => (
                  <button
                    key={s.k}
                    data-item
                    type="button"
                    onClick={() => {
                      setMenu(false);
                      p.setScale(s.k);
                    }}
                    className={`block w-full text-[0.95rem] tracking-[-0.01em] ${p.scale === s.k ? "text-white" : "text-white/60 hover:text-white"}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                {(
                  [
                    ["distances", "Distances"],
                    ["connectivity", "Connectivity"],
                    ["project", "Project facts"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    data-item
                    type="button"
                    onClick={() => openSheet(k)}
                    className="block w-full text-[0.95rem] tracking-[-0.01em] text-white/60 hover:text-white"
                  >
                    {label}
                  </button>
                ))}
                <button
                  data-item
                  type="button"
                  onClick={() => {
                    setMenu(false);
                    if (p.playing) p.pause();
                    else p.play();
                  }}
                  className="block w-full text-[0.95rem] tracking-[-0.01em] text-white/60 hover:text-white"
                >
                  {p.playing ? "Stop the tour" : "Play the tour"}
                </button>
              </div>
              <div className="space-y-1">
                <p data-item className="text-[0.56rem] tracking-[0.22em] text-white/40 uppercase">
                  Label design
                </p>
                {LABEL_STYLES.map((x, i) => (
                  <button
                    key={x.k}
                    data-item
                    type="button"
                    onClick={() => setLabelStyle(x.k)}
                    className={`block w-full text-[0.8rem] ${design === x.k ? "text-white underline underline-offset-4" : "text-white/55 hover:text-white"}`}
                  >
                    {i + 1}. {x.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1">
                <p data-item className="text-[0.56rem] tracking-[0.22em] text-white/40 uppercase">
                  Layers
                </p>
                {(
                  [
                    ["rings", "Catchment rings"],
                    ["context", "Buildings"],
                    ["trees", "Trees"],
                    ["labels", "Labels"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    data-item
                    type="button"
                    onClick={() => p.setLayers((l) => ({ ...l, [k]: !l[k] }))}
                    className={`block w-full text-[0.8rem] ${p.layers[k] ? "text-white" : "text-white/40 line-through decoration-white/30"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {/* on smaller screens the view controls live here */}
              <div data-item className="flex flex-col items-end gap-3 xl:hidden">
                {controls}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ---------------- selection card ---------------- */}
      {cardKey && (
        <div
          ref={card}
          data-scrollable
          data-label-blocker
          className="pointer-events-auto absolute top-24 right-6 max-h-[calc(100%-17rem)] w-[min(23rem,calc(100%-3rem))] overflow-y-auto rounded-[14px] bg-black/45 p-6 backdrop-blur-md sm:right-8"
        >
          {(p.selectedPlot || p.selectedSociety) && (
            <button
              type="button"
              onClick={() => (p.selectedPlot ? p.clearPlot() : p.selectSociety(null))}
              className="float-right text-[0.6rem] tracking-[0.2em] text-white/60 uppercase hover:text-white"
            >
              Close
            </button>
          )}
          {plotId ? <PlotCard id={plotId} /> : society && <SocietyCard s={society} index={p.order.indexOf(society.id)} />}
        </div>
      )}

      {/* the left part scrolls the chapters: shade it a little, and list them */}
      <div className="absolute inset-y-0 left-0 hidden w-[34vw] min-w-[26rem] bg-gradient-to-r from-black/35 to-transparent lg:block" />
      <nav
        data-label-blocker
        className="pointer-events-auto absolute top-1/2 left-6 hidden -translate-y-1/2 lg:block sm:left-8"
        aria-label="Chapters"
      >
        <ol className="space-y-2.5">
          {p.chapters.map((c, i) => (
            <li key={c.title}>
              <button
                type="button"
                onClick={() => p.setChapter(i)}
                aria-current={i === p.chapter}
                className={`group flex items-center gap-3 text-left transition-colors duration-500 [text-shadow:0_1px_8px_rgba(0,0,0,0.6)] ${
                  i === p.chapter ? "text-white" : "text-white/55 hover:text-white/90"
                }`}
              >
                <span className="w-5 text-[0.6rem] tabular-nums tracking-[0.1em]">{pad(i + 1)}</span>
                <span
                  className={`h-px bg-white transition-all duration-500 ${i === p.chapter ? "w-8 opacity-100" : "w-3 opacity-50"}`}
                />
                <span className={`text-[0.78rem] tracking-[0.02em] ${i === p.chapter ? "font-medium" : ""}`}>{c.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-6 flex items-center gap-3 text-[0.56rem] tracking-[0.24em] text-white/70 uppercase">
          <span className="relative block h-8 w-px overflow-hidden bg-white/25">
            <span ref={cue} className="absolute inset-0 bg-white" />
          </span>
          Scroll here for the next chapter
        </p>
      </nav>

      {/* ---------------- chapter ---------------- */}
      <div ref={caption} data-label-blocker className="absolute bottom-[5.5rem] left-6 max-w-[min(40rem,60vw)] sm:left-8">
        <div className="overflow-hidden">
          <p data-line className="flex items-center gap-3 text-[0.6rem] tracking-[0.24em] text-white/75 uppercase">
            <span className="h-px w-6 bg-white/70" />
            {ch?.kicker}
          </p>
        </div>
        <div className="overflow-hidden pt-2">
          <h1 data-line className="text-[clamp(2.4rem,5.6vw,4.8rem)] leading-[0.95] tracking-[-0.045em]">
            {ch?.title}
          </h1>
        </div>
        <div className="overflow-hidden pt-3">
          <p data-line className="text-[0.66rem] tracking-[0.22em] text-white/80 uppercase">
            {ch?.sub}
          </p>
        </div>
      </div>

      <div ref={index} data-label-blocker className="absolute right-6 bottom-[5.5rem] text-right sm:right-8">
        <div className="overflow-hidden">
          <p data-line className="text-[clamp(3rem,6.4vw,5.6rem)] leading-[0.85] tracking-[-0.05em] tabular-nums">
            {pad(p.chapter + 1)}
          </p>
        </div>
        <p className="mt-2 text-[0.6rem] tracking-[0.22em] text-white/70 uppercase">Of {pad(n)}</p>
      </div>

      {/* the brief's instruction line, where the reference keeps its rotate hint */}
      <div
        className={`absolute bottom-[5.6rem] left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 transition-opacity duration-700 lg:flex ${
          p.moved ? "opacity-0" : "opacity-100"
        }`}
      >
        <span className="grid h-9 w-9 place-items-center rounded-full border border-white/40" aria-hidden>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 8a5 5 0 1 0 1.6-3.7M3 3v2.6h2.6" stroke="white" strokeWidth="1.1" />
          </svg>
        </span>
        <p className="text-[0.56rem] tracking-[0.22em] whitespace-nowrap text-white/75 uppercase">
          Facades from the project&apos;s own visuals · Drag to orbit · Scroll to zoom · Tap a plot
        </p>
      </div>


      {/* ---------------- progress line ---------------- */}
      <div data-label-blocker className="pointer-events-auto absolute right-6 bottom-12 left-6 sm:right-8 sm:left-8">
        <div className="relative h-4">
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/30" />
          <div ref={fill} className="absolute inset-x-0 top-1/2 h-px origin-left scale-x-0 bg-white" />
          {p.chapters.map((c, i) => (
            <button
              key={c.title}
              type="button"
              onClick={() => p.setChapter(i)}
              aria-label={c.title}
              className="absolute top-0 h-4 w-6 -translate-x-1/2"
              style={{ left: `${n > 1 ? (i / (n - 1)) * 100 : 0}%` }}
            >
              <span className="absolute top-1/2 left-1/2 h-2 w-px -translate-x-1/2 -translate-y-1/2 bg-white/70" />
            </button>
          ))}
          <div ref={dot} className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: 0 }} />
        </div>
      </div>

      {/* credits: small, but always on screen */}
      <p className="absolute right-6 bottom-4 left-6 truncate text-right text-[0.56rem] text-white/50 sm:right-8 sm:left-8">
        {real ? (
          <>
            <span aria-label="Google Maps" className="text-white/80">
              Google Maps
            </span>
            {photo.credits && <> · {photo.credits}</>} · surroundings: Google Maps 3D · South Drive: architect&apos;s drawing
          </>
        ) : (
          <>
            © OpenStreetMap contributors · Contains modified Copernicus Sentinel data 2026 · AWS Terrain Tiles
            {p.mode === "render" && " · Surrounding towers, trees and bushes are generic models"}
          </>
        )}
      </p>

      {sheet && (
        <Sheet
          kind={sheet}
          district={p.district}
          order={p.order}
          onPick={(id) => {
            setSheet(null);
            p.selectSociety(id);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
