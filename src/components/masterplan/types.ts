export type ViewMode = "render" | "massing" | "plan" | "night";
export type ViewPreset = "aerial" | "eye" | "plan";

export type MasterplanState = {
  mode: ViewMode;
  preset: ViewPreset;
  /** Blocks currently shown. Empty means all. */
  blocks: string[];
  hovered: string | null;
  selected: string | null;
};
