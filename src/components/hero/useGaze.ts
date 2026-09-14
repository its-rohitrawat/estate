"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { pointer, trackPointer } from "./pointerState";

const { clamp, damp } = THREE.MathUtils;

/** Depth of the invisible plane the cursor is projected onto. */
export const TARGET_Z = 2.0;

export const GAZE_LIMITS = {
  headYaw: 0.62,
  headPitch: 0.34,
  eyeYaw: 0.5,
  eyePitch: 0.3,
  /** the head only turns part of the way to the cursor */
  headEase: 0.82,
  headEasePitch: 0.68,
  /** how quickly each part catches up (higher = snappier) */
  headLambda: 4.2,
  eyeLambda: 11,
  torsoLambda: 1.7,
};

export type GazeRig = {
  /** whole bust — takes the breath and the sway */
  root?: THREE.Object3D | null;
  /** shoulders — follows the head late and only part of the way */
  torso?: THREE.Object3D | null;
  /** the head pivot; rotation is set directly */
  head?: THREE.Object3D | null;
  /** eyeball pivots, aimed individually so they converge */
  eyes?: (THREE.Object3D | null | undefined)[];
  /** called every frame with (blink 0..1, gazeDrop radians) */
  onFrame?: (blink: number, gazeDrop: number, t: number) => void;
};

/**
 * Drives a head/eye rig from the window cursor.
 *
 * The whole illusion is in the staging: eyes arrive first and travel furthest,
 * the head follows damped and clamped, the shoulders arrive last and barely
 * move. Blinks and an idle look-around keep it from reading as a puppet.
 */
export function useGaze(getRig: () => GazeRig, reducedMotion: boolean) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  useEffect(trackPointer, []);

  const world = useMemo(() => new THREE.Vector3(), []);
  const local = useMemo(() => new THREE.Vector3(), []);

  const s = useRef({
    yaw: 0,
    pitch: 0,
    torsoYaw: 0,
    torsoPitch: 0,
    eyeYaw: [] as number[],
    eyePitch: [] as number[],
    blink: 0,
    nextBlink: 1.6,
    blinkT: -1,
    t: 0,
    ordered: false,
  });

  useFrame((_, rawDelta) => {
    const rig = getRig();
    const head = rig.head;
    if (!head) return;

    const dt = Math.min(rawDelta, 1 / 20);
    const g = s.current;
    g.t += dt;

    if (!g.ordered) {
      head.rotation.order = "YXZ";
      rig.eyes?.forEach((e) => e && (e.rotation.order = "YXZ"));
      g.ordered = true;
    }

    // ---- project the cursor onto a plane in front of the bust ----
    const dist = Math.max(0.001, camera.position.z - TARGET_Z);
    const planeH = 2 * dist * Math.tan(((camera.fov ?? 35) * Math.PI) / 360);
    const planeW = planeH * (size.width / size.height);

    const idle = !pointer.seen || performance.now() - pointer.lastMove > 2600;
    let px = pointer.x;
    let py = pointer.y;
    if (idle) {
      if (reducedMotion) {
        px = 0;
        py = 0;
      } else {
        // a slow, unhurried look around the room
        px = Math.sin(g.t * 0.21) * 0.34 + Math.sin(g.t * 0.077) * 0.18;
        py = Math.sin(g.t * 0.17 + 1.1) * 0.2;
      }
    }

    world.set((px * planeW) / 2, (py * planeH) / 2, TARGET_Z);

    // ---- head ----
    head.updateWorldMatrix(true, false);
    local.copy(world);
    head.parent?.worldToLocal(local);
    local.sub(head.position);

    const horiz = Math.hypot(local.x, local.z) || 1e-6;
    const wantYaw = clamp(
      Math.atan2(local.x, local.z) * GAZE_LIMITS.headEase,
      -GAZE_LIMITS.headYaw,
      GAZE_LIMITS.headYaw,
    );
    const wantPitch = clamp(
      -Math.atan2(local.y, horiz) * GAZE_LIMITS.headEasePitch,
      -GAZE_LIMITS.headPitch,
      GAZE_LIMITS.headPitch,
    );

    g.yaw = damp(g.yaw, wantYaw, GAZE_LIMITS.headLambda, dt);
    g.pitch = damp(g.pitch, wantPitch, GAZE_LIMITS.headLambda, dt);
    head.rotation.set(g.pitch, g.yaw, g.yaw * -0.12);

    // ---- shoulders ----
    if (rig.torso) {
      g.torsoYaw = damp(g.torsoYaw, g.yaw * 0.3, GAZE_LIMITS.torsoLambda, dt);
      g.torsoPitch = damp(
        g.torsoPitch,
        g.pitch * 0.18,
        GAZE_LIMITS.torsoLambda,
        dt,
      );
      rig.torso.rotation.set(g.torsoPitch, g.torsoYaw, 0);
    }

    // ---- breath ----
    if (rig.root && !reducedMotion) {
      rig.root.position.y = Math.sin(g.t * 0.85) * 0.006;
      rig.root.rotation.z = Math.sin(g.t * 0.31) * 0.008;
    }

    // ---- eyes, aimed one at a time so they converge on near targets ----
    head.updateWorldMatrix(true, false);
    rig.eyes?.forEach((eye, i) => {
      if (!eye) return;
      eye.updateWorldMatrix(true, false);
      local.copy(world);
      eye.parent?.worldToLocal(local);
      local.sub(eye.position);

      const h = Math.hypot(local.x, local.z) || 1e-6;
      const wy = clamp(
        Math.atan2(local.x, local.z),
        -GAZE_LIMITS.eyeYaw,
        GAZE_LIMITS.eyeYaw,
      );
      const wp = clamp(
        -Math.atan2(local.y, h),
        -GAZE_LIMITS.eyePitch,
        GAZE_LIMITS.eyePitch,
      );

      g.eyeYaw[i] = damp(g.eyeYaw[i] ?? 0, wy, GAZE_LIMITS.eyeLambda, dt);
      g.eyePitch[i] = damp(g.eyePitch[i] ?? 0, wp, GAZE_LIMITS.eyeLambda, dt);
      eye.rotation.set(g.eyePitch[i], g.eyeYaw[i], 0);
    });

    // ---- blink ----
    if (!reducedMotion) {
      if (g.blinkT < 0) {
        g.nextBlink -= dt;
        if (g.nextBlink <= 0) g.blinkT = 0;
      } else {
        g.blinkT += dt;
        const shut = 0.075;
        const open = 0.13;
        g.blink =
          g.blinkT < shut
            ? g.blinkT / shut
            : g.blinkT < shut + open
              ? 1 - (g.blinkT - shut) / open
              : 0;
        if (g.blinkT > shut + open) {
          g.blinkT = -1;
          g.blink = 0;
          g.nextBlink = 2.2 + Math.random() * 4.2;
        }
      }
    }

    rig.onFrame?.(g.blink, g.pitch * 0.5, g.t);
  });
}
