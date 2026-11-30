"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ViewMode, ViewPreset } from "@/components/masterplan/types";
import { SITE_STATS } from "@/lib/siteModel";
import { formatKm, readDistrict, type District } from "@/lib/district";
import TourHud, { type Chapter } from "./TourHud";
import type { Focus, Layers, Scale } from "./types";

const TourCanvas = dynamic(() => import("./TourCanvas"), {
  ssr: false,
  loading: () => <Loading />,
});

function Loading() {
  return (
    <div className="absolute inset-0 grid place-items-center" aria-hidden>
      <p className="text-[0.62rem] tracking-[0.24em] text-white/40 uppercase">Loading</p>
    </div>
  );
}

/** The district data, fetched once, outside the canvas so the HUD can use it. */
function useDistrict() {
  const [d, setD] = useState<District | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () => {
      try {
        const v = readDistrict();
        if (live) setD(v);
      } catch (p) {
        if (p instanceof Promise) p.then(load, () => live && setFailed(true));
        else if (live) setFailed(true);
      }
    };
    load();
    return () => {
      live = false;
    };
  }, []);
  return { district: d, failed };
}

const STEP_MS = 7000;

function useLowSpec() {
  const [low, setLow] = useState(false);
  useEffect(() => {
    const n = navigator.hardwareConcurrency ?? 8;
    const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    // decided after mount: the server can't know, and the canvas mounts later anyway
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLow(n <= 4 || mobile || window.innerWidth < 768);
  }, []);
  return low;
}

export default function VirtualTour() {
  const { district, failed } = useDistrict();
  const lowSpec = useLowSpec();

  const [mode, setModeState] = useState<ViewMode>("render");
  const [preset, setPreset] = useState<ViewPreset>("aerial");
  // opens on chapter 01: the site
  const [focus, setFocus] = useState<Focus>({ kind: "site" });
  const [nonce, setNonce] = useState(0);
  const [blocks, setBlocks] = useState<string[]>([]);
  const [hoveredPlot, setHoveredPlot] = useState<string | null>(null);
  const [selectedPlot, setSelectedPlot] = useState<string | null>(null);
  const [hoveredSociety, setHoveredSociety] = useState<string | null>(null);
  const [selectedSociety, setSelectedSociety] = useState<string | null>(null);
  const [layers, setLayers] = useState<Layers>({
    context: true,
    labels: true,
    rings: true,
    trees: true,
  });
  const [touring, setTouring] = useState(false);
  const [step, setStep] = useState(0);
  // the instruction line gives way once the visitor has moved the camera
  const [moved, setMoved] = useState(false);

  // nearest first: the numbering on the callouts and in the list
  const order = useMemo(
    () =>
      district
        ? [...district.data.societies]
            .sort((a, b) => a.dist.straight - b.dist.straight)
            .map((s) => s.id)
        : [],
    [district],
  );

  /** Seven chapters, each a view the brief asks for. */
  const stops = useMemo<Chapter[]>(() => {
    if (!district) return [];
    const d = district.data;
    const far = Math.max(...d.societies.map((s) => s.dist.straight));
    const spr = d.connectivity.find((c) => /Southern Peripheral/.test(c.name));
    return [
      {
        kicker: "Aarize South Drive",
        title: "The Site",
        sub: `${SITE_STATS.plots} SCO plots · B + G + 4 · 2.1 acres`,
        focus: { kind: "site" },
        mode: "render",
        preset: "aerial",
      },
      {
        kicker: "Aarize South Drive",
        title: "The Court",
        sub: "Rows A and B face row E across it",
        focus: { kind: "site" },
        mode: "render",
        preset: "eye",
      },
      {
        kicker: "Aarize South Drive",
        title: "Night",
        sub: "Shopfronts and offices lit",
        focus: { kind: "site" },
        mode: "night",
        preset: "aerial",
      },
      {
        kicker: "Sector 69, Gurugram",
        title: "Neighbours",
        sub: `${d.societies.length} projects within ${formatKm(far)}`,
        focus: { kind: "district" },
        mode: "render",
        preset: "aerial",
      },
      {
        kicker: "Sector 69, Gurugram",
        title: "Roads",
        sub: spr ? "SPR about 1.3 km north · Sohna Road · NH-48" : "The road network",
        focus: { kind: "district" },
        mode: "render",
        preset: "plan",
      },
      {
        kicker: "Gurugram",
        title: "Catchment",
        sub: "Rings at 3, 5 and 8 km from the site",
        focus: { kind: "catchment" },
        mode: "render",
        preset: "aerial",
      },
      {
        kicker: "Aarize South Drive",
        title: "Site Plan",
        sub: "Plots and roads from the architect's DWG",
        focus: { kind: "site" },
        mode: "plan",
        preset: "plan",
      },
    ];
  }, [district]);

  const goTo = useCallback((f: Focus) => {
    setFocus(f);
    setNonce((n) => n + 1);
  }, []);

  const applyStop = useCallback(
    (i: number) => {
      const s = stops[i];
      if (!s) return;
      setSelectedPlot(null);
      setSelectedSociety(null);
      setModeState(s.mode);
      setPreset(s.preset);
      goTo(s.focus);
      setStep(i);
    },
    [stops, goTo],
  );

  const stopTour = useCallback(() => setTouring(false), []);
  const startTour = useCallback(() => {
    setTouring(true);
    applyStop(0);
  }, [applyStop]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!touring) return;
    timer.current = setTimeout(() => {
      if (step + 1 >= stops.length) setTouring(false);
      else applyStop(step + 1);
    }, STEP_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [touring, step, stops.length, applyStop]);

  const setMode = useCallback((m: ViewMode) => {
    setModeState(m);
    // plan is only legible from above, so take the camera there too
    if (m === "plan") setPreset("plan");
    else setPreset((p) => (p === "plan" ? "aerial" : p));
  }, []);

  const changePreset = useCallback((p: ViewPreset) => {
    setPreset(p);
    setNonce((n) => n + 1);
  }, []);

  const setScale = useCallback(
    (s: Scale) => {
      setTouring(false);
      setSelectedSociety(null);
      if (s !== "site") setSelectedPlot(null);
      goTo({ kind: s });
    },
    [goTo],
  );

  const selectSociety = useCallback(
    (id: string | null) => {
      setTouring(false);
      setSelectedPlot(null);
      if (!id || id === selectedSociety) {
        setSelectedSociety(null);
        if (id) goTo({ kind: "district" });
        return;
      }
      setSelectedSociety(id);
      goTo({ kind: "society", id });
    },
    [selectedSociety, goTo],
  );

  const selectPlot = useCallback(
    (id: string | null) => {
      setSelectedPlot(id);
      if (id) {
        setTouring(false);
        setSelectedSociety(null);
        goTo({ kind: "plot", id });
      }
    },
    [goTo],
  );

  const toggleBlock = useCallback(
    (b: string) => {
      setBlocks((cur) => (cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b]));
      // rows are a site-level control: bring the site into view
      if (focus.kind !== "site" && focus.kind !== "plot") goTo({ kind: "site" });
    },
    [focus.kind, goTo],
  );
  const clearBlocks = useCallback(() => setBlocks([]), []);

  const clearAll = useCallback(() => {
    setSelectedPlot(null);
    setSelectedSociety(null);
  }, []);

  // keyboard: Esc clears, the arrows step through the chapters
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "Escape") {
        setTouring(false);
        clearAll();
      } else if ((e.key === "ArrowRight" || e.key === "ArrowDown") && stops.length) {
        setTouring(false);
        applyStop(Math.min(stops.length - 1, step + 1));
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowUp") && stops.length) {
        setTouring(false);
        applyStop(Math.max(0, step - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stops.length, step, applyStop, clearAll]);

  const onUserMove = useCallback(() => {
    setTouring(false);
    setMoved(true);
  }, []);

  // full-screen page: nothing behind it should scroll
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const scale: Scale =
    focus.kind === "plot" || focus.kind === "site"
      ? "site"
      : focus.kind === "catchment"
        ? "catchment"
        : "district";

  return (
    <div className="fixed inset-0 z-[60] overflow-hidden bg-ink">
      {district && !failed ? (
        <TourCanvas
          className="absolute inset-0"
          cursor={!!(hoveredPlot || hoveredSociety)}
          onMissed={clearAll}
          mode={mode}
          preset={preset}
          focus={focus}
          nonce={nonce}
          blocks={blocks}
          layers={layers}
          order={order}
          hoveredPlot={hoveredPlot}
          selectedPlot={selectedPlot}
          hoveredSociety={hoveredSociety}
          selectedSociety={selectedSociety}
          lowSpec={lowSpec}
          onHoverPlot={setHoveredPlot}
          onSelectPlot={selectPlot}
          onHoverSociety={setHoveredSociety}
          onSelectSociety={selectSociety}
          onSite={() => setScale("site")}
          onUserMove={onUserMove}
        />
      ) : failed ? (
        <div className="absolute inset-0 grid place-items-center">
          <p className="text-[0.66rem] tracking-[0.2em] text-white/60 uppercase">
            The model could not load. Refresh to try again.
          </p>
        </div>
      ) : (
        <Loading />
      )}

      {district && (
        <TourHud
          district={district}
          mode={mode}
          preset={preset}
          scale={scale}
          blocks={blocks}
          layers={layers}
          order={order}
          hoveredPlot={hoveredPlot}
          selectedPlot={selectedPlot}
          hoveredSociety={hoveredSociety}
          selectedSociety={selectedSociety}
          chapters={stops}
          chapter={step}
          playing={touring}
          moved={moved}
          setMode={setMode}
          setPreset={changePreset}
          setScale={setScale}
          toggleBlock={toggleBlock}
          clearBlocks={clearBlocks}
          setLayers={setLayers}
          selectSociety={selectSociety}
          clearPlot={() => setSelectedPlot(null)}
          setChapter={(i) => {
            setTouring(false);
            applyStop(i);
          }}
          play={startTour}
          pause={stopTour}
        />
      )}
    </div>
  );
}
