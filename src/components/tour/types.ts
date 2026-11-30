export type Focus =
  | { kind: "site" }
  | { kind: "district" }
  | { kind: "catchment" }
  | { kind: "society"; id: string }
  | { kind: "plot"; id: string };

export type Scale = "site" | "district" | "catchment";

export type Layers = {
  context: boolean;
  labels: boolean;
  rings: boolean;
  trees: boolean;
};

export const focusKey = (f: Focus) =>
  f.kind === "society" || f.kind === "plot" ? `${f.kind}:${f.id}` : f.kind;
