"use client";

import { useSyncExternalStore } from "react";

/**
 * Google Photorealistic 3D Tiles key. A browser key by Google's design: it is
 * visible to anyone who opens the page, so it must be restricted in Google
 * Cloud to this site's addresses and to the Map Tiles API only. Leave it unset
 * and the tour draws its own surroundings instead.
 */
export const GOOGLE_TILES_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

/**
 * off      no key: the tour's own model of the district
 * loading  key present, the scan is streaming in (the tour's model shows meanwhile)
 * ready    the scan is aligned and drawn in Render mode
 * failed   the key, the referrer or the daily cap refused it: back to the tour's model
 */
export type PhotorealStatus = "off" | "loading" | "ready" | "failed";

type State = { status: PhotorealStatus; credits: string };

let state: State = { status: GOOGLE_TILES_KEY ? "loading" : "off", credits: "" };
const subs = new Set<() => void>();

export function setPhotoreal(next: Partial<State>) {
  const merged = { ...state, ...next };
  if (merged.status === state.status && merged.credits === state.credits) return;
  state = merged;
  subs.forEach((f) => f());
}

export function getPhotoreal() {
  return state;
}

export function usePhotoreal() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
}
