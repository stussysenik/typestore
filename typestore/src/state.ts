/**
 * Tiny immutable store + plugin registry. UI subscribes; callers `set` a new
 * copy. No dependencies — just a subscribe/get/set triplet.
 */

export type ModuleId = "ledger" | "rpg" | "crypto";

export interface PluginMeta {
  id: ModuleId;
  name: string;
  icon: string;
  blurb: string;
  accent: "ledger" | "rpg" | "crypto";
  tag: string;
}

export const PLUGINS: PluginMeta[] = [
  {
    id: "ledger",
    name: "FinTech Ledger",
    icon: "📒",
    blurb:
      "Double-entry bookkeeping engine. Drag accounts together and watch the type system enforce that every debit finds its credit — in real time.",
    accent: "ledger",
    tag: "FinTech · Compliance",
  },
  {
    id: "rpg",
    name: "Micro-RPG Engine",
    icon: "⚔️",
    blurb:
      "A grid-bound hero, monsters, and an inventory — the whole state machine expressed as recursive conditional types. Move, fight, loot.",
    accent: "rpg",
    tag: "Game State · Logic",
  },
  {
    id: "crypto",
    name: "Token Exchange",
    icon: "💱",
    blurb:
      "Constant-product AMM with type-level fixed-point math. Slide token amounts and watch slippage boundaries recalculate at the type level.",
    accent: "crypto",
    tag: "DeFi · Routing",
  },
];

export type ViewName = "store" | "canvas" | ModuleId;

export interface AppState {
  view: ViewName;
  activePlugin: ModuleId | null;
}

const INITIAL: AppState = { view: "store", activePlugin: null };

type Listener = (s: AppState) => void;

let state: AppState = INITIAL;
const listeners = new Set<Listener>();

export function getState(): AppState {
  return state;
}

export function set(patch: Partial<AppState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l(state);
}

export function subscribe(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function pluginFor(id: ModuleId): PluginMeta {
  const p = PLUGINS.find((x) => x.id === id);
  if (!p) throw new Error(`unknown plugin ${id}`);
  return p;
}
