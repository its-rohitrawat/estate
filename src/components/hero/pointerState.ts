"use client";

/**
 * Window-level pointer state, shared by the hero scene.
 * Lives outside React so the render loop can read it without re-rendering,
 * and outside the canvas so the head keeps tracking while the cursor is over
 * the hero copy.
 */
export const pointer = {
  /** -1 (left) .. 1 (right) */
  x: 0,
  /** -1 (bottom) .. 1 (top) */
  y: 0,
  /** ms timestamp of the last real pointer movement */
  lastMove: 0,
  /** true once a real pointer has moved at least once */
  seen: false,
};

let refs = 0;
let detach: (() => void) | null = null;

function attach() {
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    pointer.lastMove = performance.now();
    pointer.seen = true;
  };
  const onLeave = () => {
    pointer.lastMove = 0;
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onMove, { passive: true });
  document.addEventListener("pointerleave", onLeave);

  return () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onMove);
    document.removeEventListener("pointerleave", onLeave);
  };
}

export function trackPointer() {
  if (refs++ === 0) detach = attach();
  return () => {
    if (--refs === 0) {
      detach?.();
      detach = null;
    }
  };
}
