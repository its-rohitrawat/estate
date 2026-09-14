"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  createHeadGeometry,
  createShouldersGeometry,
  EAR_OFFSET,
  EYE_OFFSET,
  EYE_RADIUS,
  HEAD_MESH_Y,
} from "./headGeometry";
import { useGaze } from "./useGaze";

const { lerp } = THREE.MathUtils;

/**
 * Lid angles. Rotating a cap by +x about X increases its polar angle, so the
 * coverage of the upper cap is [x, x + 70deg] measured from straight up, and the
 * front of the eyeball sits at 90deg. Open therefore has to stop short of 90,
 * and shut has to cross it.
 */
const LID_SPAN = Math.PI * 0.389; // 70deg
const LID_LOWER_START = Math.PI * 0.611; // 110deg
const LID_OPEN = { upper: 0.2, lower: -0.12 };
const LID_SHUT = { upper: 0.74, lower: -0.22 };

// A mirror-polish bronze hides the sculpt: every plane becomes a reflection
// rather than a shaded surface. Held back to ~0.7 so the form reads.
const BRONZE = {
  color: "#b98b52",
  metalness: 0.72,
  roughness: 0.34,
  clearcoat: 0.22,
  clearcoatRoughness: 0.5,
} as const;

/**
 * A sculpted bronze bust whose head, eyes and shoulders follow the cursor.
 * Entirely procedural — no model file — so it ships with the bundle.
 * Drop a rigged GLB at NEXT_PUBLIC_HERO_MODEL to swap it out; see GltfBust.
 */
export default function Bust({ reducedMotion }: { reducedMotion: boolean }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyeL = useRef<THREE.Group>(null);
  const eyeR = useRef<THREE.Group>(null);
  const lidsL = useRef<THREE.Group>(null);
  const lidsR = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);

  const headGeo = useMemo(() => createHeadGeometry(), []);
  const irisGeo = useMemo(
    () =>
      new THREE.SphereGeometry(
        EYE_RADIUS * 1.015,
        44,
        28,
        0,
        Math.PI * 2,
        0,
        0.56,
      ),
    [],
  );
  const pupilGeo = useMemo(
    () =>
      new THREE.SphereGeometry(
        EYE_RADIUS * 1.03,
        36,
        22,
        0,
        Math.PI * 2,
        0,
        0.24,
      ),
    [],
  );
  const upperLidGeo = useMemo(
    () =>
      new THREE.SphereGeometry(
        EYE_RADIUS * 1.035,
        48,
        30,
        0,
        Math.PI * 2,
        0,
        LID_SPAN,
      ),
    [],
  );
  const lowerLidGeo = useMemo(
    () =>
      new THREE.SphereGeometry(
        EYE_RADIUS * 1.035,
        48,
        30,
        0,
        Math.PI * 2,
        LID_LOWER_START,
        LID_SPAN,
      ),
    [],
  );
  const shouldersGeo = useMemo(() => createShouldersGeometry(), []);

  useEffect(() => {
    const geos = [
      headGeo,
      irisGeo,
      pupilGeo,
      upperLidGeo,
      lowerLidGeo,
      shouldersGeo,
    ];
    return () => geos.forEach((g) => g.dispose());
  }, [headGeo, irisGeo, pupilGeo, upperLidGeo, lowerLidGeo, shouldersGeo]);

  const onFrame = useCallback(
    (blink: number, gazeDrop: number, t: number) => {
      for (const ref of [lidsL, lidsR]) {
        const g = ref.current;
        if (!g) continue;
        const [up, low] = g.children as THREE.Mesh[];
        up.rotation.x =
          lerp(LID_OPEN.upper, LID_SHUT.upper, blink) + gazeDrop * 0.55;
        low.rotation.x =
          lerp(LID_OPEN.lower, LID_SHUT.lower, blink) + gazeDrop * 0.2;
      }
      if (halo.current && !reducedMotion) halo.current.rotation.z = t * 0.045;
    },
    [reducedMotion],
  );

  useGaze(
    useCallback(
      () => ({
        root: root.current,
        torso: torso.current,
        head: head.current,
        eyes: [eyeL.current, eyeR.current],
        onFrame,
      }),
      [onFrame],
    ),
    reducedMotion,
  );

  const eyes: {
    pos: [number, number, number];
    eye: typeof eyeL;
    lids: typeof lidsL;
  }[] = [
    {
      pos: [-EYE_OFFSET.x, EYE_OFFSET.y, EYE_OFFSET.z],
      eye: eyeL,
      lids: lidsL,
    },
    { pos: [EYE_OFFSET.x, EYE_OFFSET.y, EYE_OFFSET.z], eye: eyeR, lids: lidsR },
  ];

  return (
    <group ref={root}>
      {/* a quiet architectural frame behind the bust */}
      <mesh ref={halo} position={[0, 0.16, -1.2]}>
        <torusGeometry args={[1.5, 0.011, 12, 220]} />
        <meshStandardMaterial
          color="#c2a36b"
          metalness={1}
          roughness={0.22}
          emissive="#8d7342"
          emissiveIntensity={0.4}
        />
      </mesh>

      <group ref={torso}>
        {/* neck and shoulders, revolved from one silhouette */}
        <mesh geometry={shouldersGeo} position={[0, -0.16, -0.03]}>
          <meshPhysicalMaterial {...BRONZE} color="#ad8049" roughness={0.36} />
        </mesh>

        <group ref={head}>
          <mesh geometry={headGeo} position={[0, HEAD_MESH_Y, 0]} castShadow>
            <meshPhysicalMaterial {...BRONZE} envMapIntensity={1.15} />
          </mesh>

          {[-1, 1].map((sx) => (
            <mesh
              key={`ear-${sx}`}
              position={[sx * EAR_OFFSET.x, EAR_OFFSET.y, EAR_OFFSET.z]}
              rotation={[0, sx * -0.35, sx * 0.12]}
              scale={[0.34, 1, 0.62]}
            >
              <sphereGeometry args={[0.175, 32, 24]} />
              <meshPhysicalMaterial {...BRONZE} />
            </mesh>
          ))}

          {eyes.map(({ pos, eye, lids }, i) => (
            <group key={i}>
              {/* the eyeball group is what gets aimed */}
              <group ref={eye} position={pos}>
                <mesh>
                  <sphereGeometry args={[EYE_RADIUS, 48, 32]} />
                  <meshPhysicalMaterial
                    color="#e3d8c4"
                    roughness={0.14}
                    metalness={0}
                    clearcoat={1}
                    clearcoatRoughness={0.06}
                  />
                </mesh>
                <mesh geometry={irisGeo} rotation={[Math.PI / 2, 0, 0]}>
                  <meshPhysicalMaterial
                    color="#6f4a28"
                    roughness={0.16}
                    metalness={0.1}
                    clearcoat={1}
                    clearcoatRoughness={0.05}
                  />
                </mesh>
                <mesh geometry={pupilGeo} rotation={[Math.PI / 2, 0, 0]}>
                  <meshStandardMaterial color="#08060a" roughness={0.35} />
                </mesh>
              </group>

              {/* lids belong to the head, not the eyeball */}
              <group ref={lids} position={pos}>
                <mesh geometry={upperLidGeo}>
                  <meshPhysicalMaterial {...BRONZE} side={THREE.DoubleSide} />
                </mesh>
                <mesh geometry={lowerLidGeo}>
                  <meshPhysicalMaterial {...BRONZE} side={THREE.DoubleSide} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
