"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * Media query as an external store, so the first client render already has the
 * right answer instead of setting state from an effect.
 */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    typeof window === "undefined"
      ? noop
      : (onChange) => {
          const mq = window.matchMedia(query);
          mq.addEventListener("change", onChange);
          return () => mq.removeEventListener("change", onChange);
        },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** True once the page has scrolled past `px`. */
export function useScrolledPast(px: number) {
  return useSyncExternalStore(
    typeof window === "undefined"
      ? noop
      : (onChange) => {
          window.addEventListener("scroll", onChange, { passive: true });
          return () => window.removeEventListener("scroll", onChange);
        },
    () => window.scrollY > px,
    () => false,
  );
}
