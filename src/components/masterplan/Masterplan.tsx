"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import Hud from "./Hud";
import type { ViewMode, ViewPreset } from "./types";

const MasterplanCanvas = dynamic(() => import("./MasterplanCanvas"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center" aria-hidden>
      <p className="font-mono text-[0.6rem] tracking-[0.24em] text-bone/25 uppercase">
        Loading site geometry
      </p>
    </div>
  ),
});

export default function Masterplan({
  className = "",
  canvasClassName = "absolute inset-0",
}: {
  className?: string;
  /** Lets the page frame the model off-centre without moving the HUD. */
  canvasClassName?: string;
}) {
  const [mode, setMode] = useState<ViewMode>("render");
  const [preset, setPreset] = useState<ViewPreset>("aerial");
  const [blocks, setBlocks] = useState<string[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const toggleBlock = useCallback((b: string) => {
    setBlocks((cur) =>
      cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b],
    );
  }, []);

  const changeMode = useCallback((m: ViewMode) => {
    setMode(m);
    // plan mode is only legible from above, so take the camera there too
    if (m === "plan") setPreset("plan");
    else setPreset((p) => (p === "plan" ? "aerial" : p));
  }, []);

  // the caller owns positioning; a built-in `relative` here would fight it
  return (
    <div className={className}>
      <MasterplanCanvas
        className={canvasClassName}
        mode={mode}
        preset={preset}
        blocks={blocks}
        hovered={hovered}
        selected={selected}
        onHover={setHovered}
        onSelect={setSelected}
      />
      <Hud
        mode={mode}
        preset={preset}
        blocks={blocks}
        hovered={hovered}
        selected={selected}
        setMode={changeMode}
        setPreset={setPreset}
        toggleBlock={toggleBlock}
        clearBlocks={() => setBlocks([])}
        setSelected={setSelected}
      />
    </div>
  );
}
