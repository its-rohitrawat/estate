"use client";

import { useCallback, useMemo } from "react";
import {
  Bloom,
  EffectComposer,
  N8AO,
  SMAA,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import SiteModel from "@/components/masterplan/SiteModel";
import { useSceneTextures } from "@/components/masterplan/textures";
import type { ViewMode, ViewPreset } from "@/components/masterplan/types";
import { readDistrict } from "@/lib/district";
import Atmosphere from "./Atmosphere";
import PhotorealTiles from "./PhotorealTiles";
import { usePhotoreal } from "./photoreal";
import ContextBuildings, { useFacades } from "./Buildings";
import CameraRig from "./CameraRig";
import { CatchmentRings, MapLabels, RouteLine, SiteBeacon } from "./Overlays";
import Societies from "./Societies";
import Terrain from "./Terrain";
import Trees from "./Trees";
import { Bushes, ModelTowers } from "./Models";
import { useTier } from "./tourStore";
import { Declutter } from "./declutter";
import type { Focus, Layers } from "./types";

export type TourSceneProps = {
  mode: ViewMode;
  preset: ViewPreset;
  focus: Focus;
  nonce: number;
  blocks: string[];
  layers: Layers;
  order: string[];
  hoveredPlot: string | null;
  selectedPlot: string | null;
  hoveredSociety: string | null;
  selectedSociety: string | null;
  lowSpec: boolean;
  /** The performance monitor has stepped quality down. */
  degraded: boolean;
  onHoverPlot: (id: string | null) => void;
  onSelectPlot: (id: string | null) => void;
  onHoverSociety: (id: string | null) => void;
  onSelectSociety: (id: string) => void;
  onSite: () => void;
  onUserMove: () => void;
};

function Effects({
  mode,
  lowSpec,
  degraded,
  real,
  neutral,
}: {
  mode: ViewMode;
  lowSpec: boolean;
  degraded: boolean;
  /** Photogrammetry on screen: its light and shadow are already in the photos. */
  real: boolean;
  /** Photographs on screen (the scan or the satellite ground): keep their colours. */
  neutral: boolean;
}) {
  const night = mode === "night";
  // Each pass is a full-screen cost, so only what earns it: AO grounds the
  // massing (dropped when the monitor steps quality down), bloom only at night
  // where it carries the street lighting. Over the scan AO would darken
  // shadows the photographs already have, so it stays off there.
  const ao = !lowSpec && !degraded && mode !== "plan" && !real;
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO
        enabled={ao}
        halfRes
        screenSpaceRadius
        aoRadius={34}
        distanceFalloff={0.6}
        intensity={mode === "massing" ? 2.6 : 2.1}
        quality="low"
        color="#0b0a0c"
      />
      {night ? (
        <Bloom
          mipmapBlur
          intensity={0.8}
          luminanceThreshold={0.55}
          luminanceSmoothing={0.22}
          radius={0.72}
        />
      ) : (
        <></>
      )}
      {/* Neutral keeps photographs' colours as shot; ACES would grade them */}
      <ToneMapping mode={neutral ? ToneMappingMode.NEUTRAL : ToneMappingMode.ACES_FILMIC} />
      <SMAA />
      {/* a daylight aerial wants only a whisper of vignette over photographs */}
      <Vignette offset={0.3} darkness={night ? 0.62 : neutral ? 0.22 : 0.42} />
    </EffectComposer>
  );
}

export default function TourScene(p: TourSceneProps) {
  const district = readDistrict();
  const tex = useSceneTextures();
  const facades = useFacades();
  const tier = useTier();
  const photo = usePhotoreal();
  // Google's scan stands in for the tour's own district in Render mode
  const real = p.mode === "render" && photo.status === "ready";
  // The supplied models cost millions of triangles, so each is drawn only
  // where it reads: towers at site and district scale, trees and bushes close
  // up. Elsewhere the light stand-ins (massing, crowns) take their place.
  const towers = p.mode === "render" && tier !== "catchment";
  const closeUp = p.mode === "render" && tier === "site";
  const selected = useMemo(
    () => district.data.societies.find((s) => s.id === p.selectedSociety) ?? null,
    [district, p.selectedSociety],
  );
  const onSelectPlot = p.onSelectPlot;
  const selectPlot = useCallback((id: string | null) => onSelectPlot(id), [onSelectPlot]);

  return (
    <>
      <Atmosphere mode={p.mode} lowSpec={p.lowSpec} />
      <CameraRig
        district={district}
        focus={p.focus}
        preset={p.preset}
        nonce={p.nonce}
        onUserMove={p.onUserMove}
      />

      <PhotorealTiles district={district} active={p.mode === "render"} />
      {/* hidden rather than unmounted: repainting the ground is slow */}
      <group visible={!real}>
        <Terrain district={district} mode={p.mode} lowSpec={p.lowSpec} />
        {p.layers.context && (
          <>
            <ContextBuildings district={district} mode={p.mode} facades={facades} hideTall={towers} />
            {/* the supplied tower, standing in for every generic tall block */}
            <ModelTowers district={district} visible={towers} />
          </>
        )}
        {p.layers.trees && (
          <>
            <Trees
              district={district}
              mode={p.mode}
              max={p.lowSpec ? 3000 : 7000}
              modelled={closeUp}
              modelMax={p.lowSpec ? 60 : 140}
            />
            <Bushes district={district} visible={closeUp} count={p.lowSpec ? 50 : 110} />
          </>
        )}
      </group>

      <Societies
        district={district}
        mode={p.mode}
        facades={facades}
        order={p.order}
        hovered={p.hoveredSociety}
        selected={p.selectedSociety}
        labels={p.layers.labels}
        ghost={real}
        onHover={p.onHoverSociety}
        onSelect={p.onSelectSociety}
      />

      {/* South Drive itself: the DWG model, unchanged, at the origin */}
      <SiteModel
        mode={p.mode}
        tex={tex}
        blocks={p.blocks}
        hovered={p.hoveredPlot}
        selected={p.selectedPlot}
        onHover={p.onHoverPlot}
        onSelect={selectPlot}
        annotations={tier === "site"}
      />
      <SiteBeacon mode={p.mode} onSelect={p.onSite} />

      {p.layers.rings && <CatchmentRings district={district} mode={p.mode} />}
      {/* drawn from OpenStreetMap, so not laid over Google's scan */}
      {!real && selected?.dist.route && <RouteLine district={district} society={selected} />}
      {!real && p.layers.labels && <MapLabels district={district} />}

      <Declutter />
      <Effects
        mode={p.mode}
        lowSpec={p.lowSpec}
        degraded={p.degraded}
        real={real}
        neutral={real || (p.mode === "render" && !!district.data.ground)}
      />
    </>
  );
}
