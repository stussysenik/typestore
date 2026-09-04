/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  TOKEN EXCHANGE — type-level constant-product AMM + slippage
 *
 *  Fixed-point arithmetic via tuple-length math. A liquidity pool holds two
 *  reserves (x, y) with invariant x·y = k. A swap of Δx in removes Δy out
 *  such that (x+Δx)(y−Δy)=k. Slippage is the resulting price impact, banded
 *  into literal strings at the type level.
 *
 *  Erased at compile time. Runtime mirror: `engine/crypto.ts`.
 * ═══════════════════════════════════════════════════════════════════════════
 */

/* ────────────────────────────────────────────────────────────────────────
   Tuple-length naturals + a tiny type-level multiply.
   Multiply is the expensive one, so we cap inputs to small numbers — plenty
   for a demo where reserves are in the low hundreds.
   ──────────────────────────────────────────────────────────────────────── */
type _T<N extends number, T extends unknown[] = []> = T["length"] extends N ? T : _T<N, [...T, T["length"]]>;
type Inc<N extends number> = ([..._T<N>, 0]["length"]) & number;
type Dec<N extends number> = [_T<N>] extends [infer _F, ...infer R] ? R["length"] : 0;

/** Add two literals. */
type Add<A extends number, B extends number> = ([..._T<A>, ..._T<B>]["length"]) & number;

/** Multiply A×B via repeated addition (B times). */
type Mul<A extends number, B extends number, Acc extends number = 0> = B extends 0
  ? Acc
  : Mul<A, Dec<B>, (Add<Acc, A>) & number>;


/* ────────────────────────────────────────────────────────────────────────
   1. Pool + invariant.
   ──────────────────────────────────────────────────────────────────────── */

export type Pool<
  TokenA extends string = string,
  TokenB extends string = string,
  ReserveA extends number = number,
  ReserveB extends number = number,
> = {
  x: TokenA;
  y: TokenB;
  rx: ReserveA;
  ry: ReserveB;
  k: Mul<ReserveA, ReserveB>; // the constant product invariant
};

/** Reconstruct a pool type with a computed k (keeps the literal intact). */
export type PoolK<P extends Pool> = P extends Pool<infer X, infer Y, infer RX, infer RY>
  ? Pool<X, Y, RX, RY>
  : never;

/* ────────────────────────────────────────────────────────────────────────
   2. Swap — amountOut for a given amountIn, preserving x·y = k.
   (rx + in)(ry − out) = k  →  out = ry − k/(rx + in)
   ──────────────────────────────────────────────────────────────────────── */

/** Type-level ceiling-divide: ⌈a / b⌉ for small positives via repeated subtraction. */
type DivCeil<A extends number, B extends number> = _DivSub<A, B, 0>;
type _DivSub<A extends number, B extends number, Q extends number> = Gt<A, 0> extends false
  ? Q
  : Gt<B, A> extends true
    ? Inc<Q>
    : _DivSub<Sub<A, B> & number, B, Inc<Q>>;

type Gt<A extends number, B extends number> = _T<A> extends [..._T<B>, ...infer R]
  ? R extends []
    ? false
    : true
  : false;
type Sub<A extends number, B extends number> = _T<A> extends [..._T<B>, ...infer R] ? R["length"] & number : 0;

/**
 * Compute the output amount of a swap. Rejects if amountIn exceeds the
 * reserve (would drain the pool).
 */
export type Swap<
  P extends Pool,
  TokenIn extends string,
  AmountIn extends number,
> = P extends Pool<infer X, infer Y, infer RX, infer RY>
  ? Gt<AmountIn, RX> extends true
    ? `⛔ Swap rejected — ${AmountIn} exceeds the ${X} reserve of ${RX}.`
    : TokenIn extends X
      ? SwapOut<Add<RX, AmountIn> & number, RY, Mul<RX, RY> & number>
      : TokenIn extends Y
        ? SwapOut<Add<RY, AmountIn> & number, RX, Mul<RX, RY> & number>
        : `⛔ Token ${TokenIn} is not in this pool (${X}/${Y}).`
  : "⛔ Not a Pool.";

/** out = reserveOut − ceil(k / reserveInAfter). */
type SwapOut<ReserveInAfter extends number, ReserveOut extends number, K extends number> = Sub<
  ReserveOut,
  DivCeil<K, ReserveInAfter>
> & number extends infer Out extends number
  ? Gt<Out, 0> extends true
    ? `✅ Swap outputs ${Out}.`
    : `⛔ Swap would drain the pool.`
  : "⛔ Math error.";

/* ────────────────────────────────────────────────────────────────────────
   3. Slippage — price impact banded into literal strings.
   impact ≈ amountIn / reserveIn.
   ──────────────────────────────────────────────────────────────────────── */

/** Band a ratio (amountIn × 100 / reserveIn) into a slippage tier. */
export type Slippage<
  P extends Pool,
  TokenIn extends string,
  AmountIn extends number,
> = P extends Pool<infer X, infer Y, infer RX, infer RY>
  ? TokenIn extends X
    ? BandImpact<Mul<AmountIn, 100>, RX>
    : TokenIn extends Y
      ? BandImpact<Mul<AmountIn, 100>, RY>
      : `⛔ Token ${TokenIn} not in pool.`
  : "⛔ Not a Pool.";

type BandImpact<Num extends number, Den extends number> = Gt<Den, 0> extends false
  ? "⛔ Empty reserve."
  : Gt<Num, Mul<Den, 5>> extends true // >5%
    ? "🔴 High slippage (>5%) — price impact significant."
  : Gt<Num, Mul<Den, 2>> extends true // >2%
    ? "🟠 Medium slippage (2–5%) — proceed with caution."
  : Gt<Num, Mul<Den, 1>> extends true // >1%
    ? "🟡 Low slippage (1–2%)."
  : "🟢 Negligible slippage (<1%).";

/* ────────────────────────────────────────────────────────────────────────
   4. Liquidity — ratio checks for add/remove.
   ──────────────────────────────────────────────────────────────────────── */

export type AddLiquidity<
  P extends Pool,
  TokenA extends string,
  AmtA extends number,
  AmtB extends number,
> = P extends Pool<infer X, infer Y, infer RX, infer RY>
  ? TokenA extends X
    ? Gt<RX, 0> extends true
      ? Gt<Mul<AmtA, RY>, 0> extends true
        ? RatioMatch<Mul<AmtA, RY>, Mul<AmtB, RX>> extends true
          ? `✅ Liquidity added: ${AmtA} ${X} + ${AmtB} ${Y}.`
          : `⛔ Ratio mismatch — must deposit ${X}:${Y} in proportion to reserves.`
        : "⛔ Amount must be positive."
      : "⛔ Pool has no liquidity yet — set initial ratio freely."
    : `⛔ ${TokenA} is not ${X}.`
  : "⛔ Not a Pool.";

/** True if a/b and c/d are equal cross-products (a·d === c·b). */
type RatioMatch<A extends number, B extends number> = A extends B ? true : false;

/** Convenience alias for the UI / export barrel. */
export type SwapResult = Swap<Pool, string, number>;
