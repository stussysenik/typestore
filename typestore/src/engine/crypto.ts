/**
 * Runtime mirror of `types/crypto.ts` — constant-product AMM + slippage.
 */

export interface Pool {
  x: string;
  y: string;
  rx: number;
  ry: number;
}

export interface Verdict {
  ok: boolean;
  result: string;
  detail: string;
}

/** The constant-product invariant. */
export function k(pool: Pool): number {
  return pool.rx * pool.ry;
}

/** Compute swap output for amountIn of tokenIn. */
export function swap(pool: Pool, tokenIn: string, amountIn: number): Verdict {
  if (tokenIn !== pool.x && tokenIn !== pool.y) {
    return { ok: false, result: `⛔ Token ${tokenIn} is not in this pool (${pool.x}/${pool.y}).`, detail: "" };
  }
  if (amountIn > pool.rx) {
    return {
      ok: false,
      result: `⛔ Swap rejected — ${amountIn} exceeds the ${pool.x} reserve of ${pool.rx}.`,
      detail: `reserve ${pool.x} = ${pool.rx}`,
    };
  }
  if (amountIn <= 0) return { ok: false, result: "⛔ Amount must be positive.", detail: "" };

  const inIsX = tokenIn === pool.x;
  const reserveIn = inIsX ? pool.rx : pool.ry;
  const reserveOut = inIsX ? pool.ry : pool.rx;
  const kVal = pool.rx * pool.ry;
  const reserveInAfter = reserveIn + amountIn;
  const out = reserveOut - Math.ceil(kVal / reserveInAfter);

  if (out <= 0) return { ok: false, result: "⛔ Swap would drain the pool.", detail: "" };
  return {
    ok: true,
    result: `✅ Swap outputs ${out}.`,
    detail: `in ${amountIn} ${tokenIn} → out ${out} ${inIsX ? pool.y : pool.x}`,
  };
}

/** Band price impact into a slippage tier. */
export function slippage(pool: Pool, tokenIn: string, amountIn: number): Verdict {
  if (tokenIn !== pool.x && tokenIn !== pool.y) {
    return { ok: false, result: `⛔ Token ${tokenIn} not in pool.`, detail: "" };
  }
  const reserve = tokenIn === pool.x ? pool.rx : pool.ry;
  if (reserve <= 0) return { ok: false, result: "⛔ Empty reserve.", detail: "" };
  const pct = (amountIn * 100) / reserve;
  let result: string;
  if (pct > 5) result = "🔴 High slippage (>5%) — price impact significant.";
  else if (pct > 2) result = "🟠 Medium slippage (2–5%) — proceed with caution.";
  else if (pct > 1) result = "🟡 Low slippage (1–2%).";
  else result = "🟢 Negligible slippage (<1%).";
  return { ok: true, result, detail: `impact ≈ ${pct.toFixed(2)}% of ${tokenIn} reserve` };
}

/** Validate a liquidity-addition ratio. */
export function addLiquidity(pool: Pool, tokenA: string, amtA: number, amtB: number): Verdict {
  if (tokenA !== pool.x) return { ok: false, result: `⛔ ${tokenA} is not ${pool.x}.`, detail: "" };
  if (pool.rx === 0) return { ok: true, result: `✅ Initial liquidity: ${amtA} ${pool.x} + ${amtB} ${pool.y}.`, detail: "" };
  const ok = amtA * pool.ry === amtB * pool.rx;
  return {
    ok,
    result: ok
      ? `✅ Liquidity added: ${amtA} ${pool.x} + ${amtB} ${pool.y}.`
      : `⛔ Ratio mismatch — must deposit ${pool.x}:${pool.y} in proportion to reserves.`,
    detail: `target ratio ${pool.rx}:${pool.ry}`,
  };
}

export type { Pool as CryptoPool };
