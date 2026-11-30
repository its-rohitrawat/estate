"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny external store for what the camera rig knows and the overlays need —
 * which zoom tier we're in — without re-rendering the scene on every frame.
 */
export type Tier = "site" | "district" | "catchment";

let tier: Tier = "district";
const subs = new Set<() => void>();

export function setTier(t: Tier) {
  if (t === tier) return;
  tier = t;
  subs.forEach((f) => f());
}

export function tierFor(distance: number): Tier {
  if (distance < 650) return "site";
  if (distance < 7000) return "district";
  return "catchment";
}

export function useTier() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => tier,
    () => tier,
  );
}
