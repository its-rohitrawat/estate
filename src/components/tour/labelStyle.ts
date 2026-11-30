"use client";

import { useSyncExternalStore } from "react";

/**
 * Four label designs, switchable from the menu while one is chosen:
 *   editorial  the reference's language: no boxes, serif names, hairline leaders
 *   paper      cream tags with ink text, like the sheets
 *   marker     a numbered disc on the roof, the name beside it, map lettering
 *   technical  drawing annotations: an elbow leader, the name on a rule
 */
export type LabelStyle = "editorial" | "paper" | "marker" | "technical";

export const LABEL_STYLES: { k: LabelStyle; label: string }[] = [
  { k: "editorial", label: "Editorial" },
  { k: "paper", label: "Paper" },
  { k: "marker", label: "Marker" },
  { k: "technical", label: "Technical" },
];

let style: LabelStyle = "editorial";
const subs = new Set<() => void>();

export function setLabelStyle(s: LabelStyle) {
  if (s === style) return;
  style = s;
  subs.forEach((f) => f());
}

export function useLabelStyle() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => style,
    () => style,
  );
}

/** A soft dark halo for white text. */
export const HALO = "[text-shadow:0_1px_2px_rgba(0,0,0,0.85),0_0_14px_rgba(0,0,0,0.55)]";
/** A soft dark pool behind box-free lettering: contrast over a white roof, and no edge. */
export const SCRIM =
  "bg-[radial-gradient(closest-side,rgba(0,0,0,0.6),rgba(0,0,0,0.45)_72%,rgba(0,0,0,0))]";
/** Map lettering: ink with a paper halo, as a printed map does it. */
export const INK_HALO =
  "[text-shadow:0_0_1px_#ece6da,0_0_2px_#ece6da,0_0_3px_#ece6da,0_0_8px_rgba(236,230,218,0.85)]";

/** Class sets for the flat labels (roads, the site plan's notes, places), per design. */
export const FLAT: Record<LabelStyle, { road: string; minor: string; site: string; place: string }> = {
  editorial: {
    road: `${SCRIM} px-3 py-1 text-[0.64rem] tracking-[0.26em] uppercase text-white ${HALO}`,
    minor: `${SCRIM} px-3 py-1 text-[0.56rem] tracking-[0.24em] uppercase text-white ${HALO}`,
    site: `${SCRIM} px-3.5 py-1.5 text-[0.62rem] tracking-[0.24em] uppercase text-white ${HALO}`,
    place: `${SCRIM} px-3 py-1 text-[0.6rem] tracking-[0.3em] uppercase text-white ${HALO}`,
  },
  paper: {
    road: "rounded-full bg-paper px-2.5 py-1 text-[0.62rem] font-medium tracking-[0.12em] uppercase text-ink-warm shadow-[0_4px_14px_rgba(0,0,0,0.3)]",
    minor: "rounded-full bg-paper/90 px-2 py-0.5 text-[0.54rem] font-medium tracking-[0.12em] uppercase text-ink-warm shadow-[0_4px_14px_rgba(0,0,0,0.25)]",
    site: "rounded-full bg-paper px-2.5 py-1 text-[0.6rem] font-medium tracking-[0.14em] uppercase text-ink-warm shadow-[0_4px_14px_rgba(0,0,0,0.3)]",
    place: "display rounded-full bg-paper/85 px-3 py-0.5 text-[0.86rem] italic text-ink-warm shadow-[0_4px_14px_rgba(0,0,0,0.25)]",
  },
  marker: {
    road: `text-[0.8rem] font-semibold text-ink-warm ${INK_HALO}`,
    minor: `text-[0.7rem] font-medium text-ink-warm ${INK_HALO}`,
    site: `text-[0.76rem] font-semibold text-ink-warm ${INK_HALO}`,
    place: `text-[0.66rem] font-semibold tracking-[0.18em] uppercase text-ink-warm ${INK_HALO}`,
  },
  technical: {
    road: "bg-black/75 px-2 py-[3px] text-[0.56rem] tracking-[0.3em] uppercase text-white",
    minor: "bg-black/65 px-1.5 py-[2px] text-[0.5rem] tracking-[0.28em] uppercase text-white/90",
    site: "flex items-center gap-1.5 bg-black/75 px-2 py-[3px] text-[0.54rem] tracking-[0.26em] uppercase text-white before:block before:h-1.5 before:w-1.5 before:bg-white before:content-['']",
    place: "border border-white/60 bg-black/55 px-2 py-[3px] text-[0.54rem] tracking-[0.34em] uppercase text-white",
  },
};
