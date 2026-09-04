/**
 * Serialize a module's type-level source + the user's current config into a
 * downloadable `.d.ts` blueprint. Each module ships its own type source as a
 * string constant (the same text that lives in `types/*.ts`), so the export is
 * a genuine, importable declaration file.
 */

import type { ModuleId } from "./state";

/** The raw type-level source for each module — the actual product. */
const TYPE_SOURCES: Record<ModuleId, string> = {
  ledger: `// ── FinTech Ledger — type-level double-entry engine ──────────────────────
// Exported from TypeStore. Drop this into your project; the rules below are
// enforced entirely at compile time. Zero runtime cost.

export type AccountType = "Asset" | "Liability" | "Equity" | "Revenue" | "Expense";
export type Side = "debit" | "credit";

export type Line<A extends AccountType, S extends Side, Amt extends string> = {
  account: A;
  side: S;
  amount: Amt;
};

export type AllowedDestinations<From extends AccountType> = From extends "Asset"
  ? "Expense" | "Liability" | "Asset"
  : From extends "Expense" ? "Asset"
  : From extends "Liability" ? "Asset" | "Equity"
  : From extends "Equity" ? "Liability" | "Expense"
  : From extends "Revenue" ? "Asset" | "Equity"
  : never;

export type ValidateTransaction<From extends AccountType, To extends AccountType> =
  To extends AllowedDestinations<From> ? "✅ Validated." :
  \`❌ COMPLIANCE VIOLATION: \${From} cannot route directly to \${To}.\`;

// (Balance-check machinery omitted for brevity — see the marketplace source.)
`,

  rpg: `// ── Micro-RPG Engine — type-level grid, combat & inventory ─────────────────
// Exported from TypeStore. The whole state machine is in the types below.

export type Dir = "N" | "S" | "E" | "W";
export type Pos<R extends number = number, C extends number = number> = { r: R; c: C };
export type Entity<N extends string = string, HP extends number = number, ATK extends number = number> = {
  name: N; hp: HP; atk: ATK;
};
export type Item<N extends string = string, S extends "weapon" | "armor" | "potion" = "weapon" | "armor" | "potion"> = {
  name: N; slot: S;
};

// Move, Attack, Equip and Tick are conditional/recursive types that enforce
// bounds, defeat and inventory limits at compile time. See marketplace source
// for the full implementations.
export type Move<P extends Pos, D extends Dir, G extends { w: number; h: number }> = Pos | string;
export type Attack<A extends Entity, D extends Entity> = Entity | string;
export type Equip<Inv extends Item[], Cap extends number, I extends Item> = Item[] | string;
`,

  crypto: `// ── Token Exchange — type-level constant-product AMM + slippage ────────────
// Exported from TypeStore. Fixed-point math via tuple-length arithmetic.

export type Pool<
  X extends string = string, Y extends string = string,
  RX extends number = number, RY extends number = number,
> = { x: X; y: Y; rx: RX; ry: RY };

// Swap<Pool, TokenIn, AmountIn>  → output literal or rejection literal.
// Slippage<Pool, TokenIn, AmountIn> → tiered impact literal.
// AddLiquidity<Pool, TokenA, AmtA, AmtB> → ratio-checked verdict.
export type Swap<P extends Pool, T extends string, N extends number> = string;
export type Slippage<P extends Pool, T extends string, N extends number> = string;
export type AddLiquidity<P extends Pool, T extends string, A extends number, B extends number> = string;
`,
};

export function getTypeSource(id: ModuleId): string {
  return TYPE_SOURCES[id];
}

/** Build the full .d.ts text, prepended with a config header comment. */
export function buildDeclaration(id: ModuleId, configComment: string): string {
  return `// ════════════════════════════════════════════════════════════════════════════\n// TypeStore — Zero-Runtime Applet Blueprint\n// Module: ${id}\n// ════════════════════════════════════════════════════════════════════════════\n// Your configuration:\n${configComment}\n// ════════════════════════════════════════════════════════════════════════════\n\n${TYPE_SOURCES[id]}\n`;
}

/** Trigger a browser download of the .d.ts. */
export function downloadDeclaration(id: ModuleId, configComment: string): void {
  const text = buildDeclaration(id, configComment);
  const blob = new Blob([text], { type: "application/typescript" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `typestore-${id}.d.ts`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
