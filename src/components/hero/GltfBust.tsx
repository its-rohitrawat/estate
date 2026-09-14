"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useGaze } from "./useGaze";

const HEAD_NAMES = [/^head$/i, /head/i, /mixamorig:?head/i];
const NECK_NAMES = [/^neck$/i, /neck/i, /spine2?$/i, /chest/i];
const EYE_L_NAMES = [/eye[._-]?l(eft)?$/i, /left[._-]?eye/i, /^eyeL$/];
const EYE_R_NAMES = [/eye[._-]?r(ight)?$/i, /right[._-]?eye/i, /^eyeR$/];

function findNode(root: THREE.Object3D, patterns: RegExp[]) {
  for (const p of patterns) {
    let hit: THREE.Object3D | null = null;
    root.traverse((o) => {
      if (!hit && p.test(o.name)) hit = o;
    });
    if (hit) return hit as THREE.Object3D;
  }
  return null;
}

/**
 * Drop-in replacement for the procedural bust.
 *
 * Set NEXT_PUBLIC_HERO_MODEL to a GLB under /public and this takes over,
 * driving whichever of head / neck / eye nodes it can find by name with the
 * same gaze rig. Falls back gracefully: a model with no eye bones still gets
 * head tracking.
 */
export default function GltfBust({
  url,
  reducedMotion,
}: {
  url: string;
  reducedMotion: boolean;
}) {
  const { scene } = useGLTF(url);
  const root = useRef<THREE.Group>(null);
  const model = useMemo(() => scene.clone(true), [scene]);

  const nodes = useMemo(() => {
    const head = findNode(model, HEAD_NAMES);
    return {
      head,
      torso: findNode(model, NECK_NAMES),
      eyes: [
        findNode(head ?? model, EYE_L_NAMES),
        findNode(head ?? model, EYE_R_NAMES),
      ].filter(Boolean) as THREE.Object3D[],
    };
  }, [model]);

  // frame the model the way the procedural bust is framed: ~2.6 units tall,
  // eye line a touch above centre
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = size.y > 0 ? 2.6 / size.y : 1;
    return { scale, y: -center.y * scale + 0.1 };
  }, [model]);

  useEffect(() => {
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, [model]);

  useGaze(
    () => ({
      root: root.current,
      torso: nodes.torso,
      head: nodes.head,
      eyes: nodes.eyes,
    }),
    reducedMotion,
  );

  if (!nodes.head && process.env.NODE_ENV !== "production") {
    console.warn(
      `[hero] ${url} has no node matching /head/ — nothing to track. ` +
        `Name the head node "Head" (and eyes "Eye_L" / "Eye_R").`,
    );
  }

  return (
    <group ref={root}>
      <primitive object={model} scale={fit.scale} position={[0, fit.y, 0]} />
    </group>
  );
}
