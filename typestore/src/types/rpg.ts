/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  MICRO-RPG ENGINE — type-level grid, combat & inventory state machine
 *
 *  The entire game — movement bounds, attacks, defeat, inventory limits — is
 *  expressed as conditional & recursive types. Erased at compile time.
 *  Runtime mirror: `engine/rpg.ts`.
 * ═══════════════════════════════════════════════════════════════════════════
 */

export type Dir = "N" | "S" | "E" | "W";

/** A grid coordinate. */
export type Pos<R extends number = number, C extends number = number> = { r: R; c: C };

/** Grid dimensions. */
export type Grid<W extends number, H extends number> = { w: W; h: H };

/* ────────────────────────────────────────────────────────────────────────
   Tuple-length naturals (shared mini-lib).
   ──────────────────────────────────────────────────────────────────────── */
type _T<N extends number, T extends unknown[] = []> = T["length"] extends N ? T : _T<N, [...T, T["length"]]>;
type Inc<N extends number> = ([..._T<N>, 0]["length"]) & number;
type Dec<N extends number> = [_T<N>] extends [infer _F, ...infer R] ? R["length"] : 0;
type Gt<A extends number, B extends number> = _T<A> extends [..._T<B>, ...infer R]
  ? R extends []
    ? false
    : true
  : false;
type Sub<A extends number, B extends number> = _T<A> extends [..._T<B>, ...infer R] ? R["length"] & number : 0;

/* ────────────────────────────────────────────────────────────────────────
   1. Movement — bounds-checked at the type level.
   ──────────────────────────────────────────────────────────────────────── */

export type Move<
  P extends Pos,
  D extends Dir,
  G extends Grid<number, number>,
> = D extends "N"
  ? Gt<P["r"], 0> extends true
    ? Pos<Dec<P["r"] & number>, P["c"]>
    : "🚧 Out of bounds — already at the north wall."
  : D extends "S"
    ? Gt<Sub<G["h"] & number, Inc<P["r"] & number>>, 0> extends true
      ? Pos<Inc<P["r"] & number>, P["c"]>
      : "🚧 Out of bounds — already at the south wall."
    : D extends "W"
      ? Gt<P["c"], 0> extends true
        ? Pos<P["r"], Dec<P["c"] & number>>
        : "🚧 Out of bounds — already at the west wall."
      : D extends "E"
        ? Gt<Sub<G["w"] & number, Inc<P["c"] & number>>, 0> extends true
          ? Pos<P["r"], Inc<P["c"] & number>>
          : "🚧 Out of bounds — already at the east wall."
        : "🚧 Unknown direction.";

/* ────────────────────────────────────────────────────────────────────────
   2. Combat — recursive HP subtraction, defeat detection.
   ──────────────────────────────────────────────────────────────────────── */

export type Entity<
  Name extends string = string,
  HP extends number = number,
  ATK extends number = number,
> = { name: Name; hp: HP; atk: ATK };

/** Apply one hit; if HP would drop to 0 or below, the defender is defeated. */
export type Attack<
  Attacker extends Entity,
  Defender extends Entity,
> = Gt<Defender["hp"], Attacker["atk"]> extends true
  ? Defender extends Entity<infer N, infer _H, infer A>
    ? Entity<N, Sub<Defender["hp"], Attacker["atk"]> & number, A>
    : Defender
  : Defender extends Entity<infer N, infer _H, infer _A>
    ? `💀 ${N} was defeated by ${Attacker["name"]}.`
    : "💀 Target defeated.";

/** Is this entity still standing? */
export type IsAlive<E extends Entity> = Gt<E["hp"], 0> extends true ? true : false;

/* ────────────────────────────────────────────────────────────────────────
   3. Inventory — fixed slot limit, type-level overflow rejection.
   ──────────────────────────────────────────────────────────────────────── */

/** Count how many items are in a tuple. */
type Count<T extends unknown[]> = T["length"];

export type Equip<
  Inv extends Item[],
  Capacity extends number,
  NewItem extends Item,
> = Gt<Capacity, Count<Inv>> extends true
  ? [...Inv, NewItem]
  : `🎒 Inventory full ($Capacity/${Capacity}) — cannot equip ${NewItem["name"]}.`;

export type Item<Name extends string = string, Slot extends "weapon" | "armor" | "potion" = "weapon" | "armor" | "potion"> = {
  name: Name;
  slot: Slot;
};

/** The full game state — grid, player, enemies, inventory. */
export type GameState<
  G extends Grid<number, number>,
  Player extends Entity,
  Enemies extends Entity[],
  Inv extends Item[],
  InvCap extends number,
> = {
  grid: G;
  player: Player;
  enemies: Enemies;
  inventory: Inv;
  capacity: InvCap;
};

/** One tick: move the player, then resolve an attack on the first enemy. */
export type Tick<
  S extends GameState<any, any, any, any, any>,
  D extends Dir,
> = S extends GameState<infer _G, infer _P, infer _Es, infer _Inv, infer _Cap>
  ? Move<S["player"], D, S["grid"]> extends infer NewPos
    ? NewPos extends Pos
      ? Attack<S["player"], S["enemies"][0]> extends infer Result
        ? Result extends Entity
          ? "⚔️ Struck the enemy. Combat continues."
          : Result extends string
            ? Result
            : "⚔️ Combat resolved."
      : "❌ Tick error."
      : NewPos extends string
        ? NewPos // propagated out-of-bounds message
        : "❌ Tick error."
    : "❌ Tick error."
  : "❌ Not a GameState.";

/** Re-export convenience alias. */
export type RPGEntity = Entity;
