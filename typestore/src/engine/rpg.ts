/**
 * Runtime mirror of `types/rpg.ts` — grid movement, combat, inventory.
 */

import type { Dir, Entity, Item, Pos } from "../types/rpg";

export interface Verdict {
  ok: boolean;
  result: string;
  detail: string;
}

export interface Grid {
  w: number;
  h: number;
}

/** Bounds-checked move. */
export function move(pos: Pos, dir: Dir, grid: Grid): { pos: Pos } | { error: string } {
  let { r, c } = pos;
  if (dir === "N") r -= 1;
  if (dir === "S") r += 1;
  if (dir === "W") c -= 1;
  if (dir === "E") c += 1;
  if (r < 0) return { error: "🚧 Out of bounds — already at the north wall." };
  if (r >= grid.h) return { error: "🚧 Out of bounds — already at the south wall." };
  if (c < 0) return { error: "🚧 Out of bounds — already at the west wall." };
  if (c >= grid.w) return { error: "🚧 Out of bounds — already at the east wall." };
  return { pos: { r, c } };
}

/** Resolve one attack; returns the updated defender, or a defeat message. */
export function attack(attacker: Entity, defender: Entity): { entity: Entity } | { defeated: true; message: string } {
  const next = defender.hp - attacker.atk;
  if (next <= 0) return { defeated: true, message: `💀 ${defender.name} was defeated by ${attacker.name}.` };
  return { entity: { ...defender, hp: next } };
}

export function isAlive(e: Entity): boolean {
  return e.hp > 0;
}

/** Try to equip an item; returns the new inventory, or an error message. */
export function equip(inv: Item[], capacity: number, item: Item): { inv: Item[] } | { error: string } {
  if (inv.length >= capacity) {
    return { error: `🎒 Inventory full (${capacity}/${capacity}) — cannot equip ${item.name}.` };
  }
  return { inv: [...inv, item] };
}

export type { Dir, Entity, Item, Pos };
