/**
 * Token Exchange interactive panel. A USDC/ETH constant-product pool with
 * sliders for swap amount and liquidity. The type-level AMM + slippage rules
 * are evaluated live via the runtime mirror, with the matching type expression
 * rendered alongside.
 */

import { el } from "../dom";
import { pluginFor } from "../state";
import type { Pool as CryptoPool } from "../engine/crypto";
import { addLiquidity, k, slippage, swap } from "../engine/crypto";
import { exprBlock, kw, lit, op, renderOutput, ty } from "./output";
import { rerenderPanel } from "./panel-host";

interface CState {
  pool: CryptoPool;
  tokenIn: "USDC" | "ETH";
  amountIn: number;
  liqA: number;
  liqB: number;
}

const S: CState = {
  pool: { x: "USDC", y: "ETH", rx: 100, ry: 50 },
  tokenIn: "USDC",
  amountIn: 5,
  liqA: 10,
  liqB: 5,
};

const MAX_SWAP = 40;

export function renderCryptoPanel(): HTMLElement {
  const meta = pluginFor("crypto");
  const swapVerdict = swap(S.pool, S.tokenIn, S.amountIn);
  const slipVerdict = slippage(S.pool, S.tokenIn, S.amountIn);
  const liqVerdict = addLiquidity(S.pool, "USDC", S.liqA, S.liqB);

  const swapExpr = [
    op("type "), kw("Swap"), op("<"), ty(`Pool<"${S.pool.x}","${S.pool.y}",${S.pool.rx},${S.pool.ry}>`), op(", "),
    lit(`"${S.tokenIn}"`), op(", "), ty(`${S.amountIn}`), op(">"),
  ];
  const slipExpr = [
    op("type "), kw("Slippage"), op("<"), ty(`Pool<…>`), op(", "), lit(`"${S.tokenIn}"`), op(", "), ty(`${S.amountIn}`), op(">"),
  ];

  const configComment = [
    `// pool ${S.pool.x}/${S.pool.y}: reserves ${S.pool.rx}/${S.pool.ry} (k=${k(S.pool)})`,
    `// swap ${S.amountIn} ${S.tokenIn} · slippage tier live`,
    `// add-liquidity deposit ${S.liqA} ${S.pool.x} + ${S.liqB} ${S.pool.y}`,
  ].join("\n");

  return el(
    "div", { class: "view" },
    el("div", { class: "panel" },
      el("div", { class: "panel-main" },
        el("h2", {}, `${meta.icon} ${meta.name}`),
        el("p", { class: "sub" }, "Constant-product AMM with type-level fixed-point math. Slide the amount and watch slippage boundaries recalculate."),

        poolCard(),
        swapControls(),
        liquidityControls(),
      ),

      el("div", { class: "panel-side" },
        el("div", { class: "section-title" }, "Live Verification"),
        renderOutput({
          module: "crypto",
          tokens: swapExpr,
          ok: swapVerdict.ok,
          verdict: `${swapVerdict.result}  ${slipVerdict.result}`,
          detail: `${swapVerdict.detail} · ${slipVerdict.detail}`,
          configComment,
        }),

        el("div", { class: "output", style: { "margin-top": "14px" } },
          el("div", { class: "head" }, el("span", { class: "dot" }), "Slippage Tier (type-level)"),
          el("div", { class: "body" }, exprBlock(slipExpr), el("div", { class: `verdict ${swapVerdict.ok ? "ok" : "err"}`, style: { marginTop: "10px" } }, slipVerdict.result), el("div", { class: "detail" }, slipVerdict.detail)),
        ),

        el("div", { class: "output", style: { "margin-top": "14px" } },
          el("div", { class: "head" }, el("span", { class: "dot" }), "Add Liquidity (type-level)"),
          el("div", { class: "body" },
            exprBlock([op("type "), kw("AddLiquidity"), op("<"), ty(`Pool<…>`), op(", "), lit('"USDC"'), op(", "), ty(`${S.liqA}`), op(", "), ty(`${S.liqB}`), op(">")]),
            el("div", { class: `verdict ${liqVerdict.ok ? "ok" : "err"}`, style: { marginTop: "10px" } }, liqVerdict.result),
            el("div", { class: "detail" }, liqVerdict.detail),
          ),
        ),
      ),
    ),
  );
}

function poolCard(): HTMLElement {
  return el("div", { class: "pool" },
    el("div", { class: "pair" }, "💠 ", `${S.pool.x}/${S.pool.y}`),
    el("div", { class: "reserves" },
      el("span", {}, `${S.pool.rx} ${S.pool.x}`),
      el("span", {}, `${S.pool.ry} ${S.pool.y}`),
    ),
    el("div", { class: "detail" }, `constant product k = ${k(S.pool)}`),
  );
}

function swapControls(): HTMLElement {
  return el("div", { class: "stack", style: { "margin-top": "18px" } },
    el("div", { class: "section-title" }, "Swap"),
    el("div", { class: "row" },
      el("label", { class: "field" }, "Token In",
        el("select", { value: S.tokenIn, onInput: (e) => { S.tokenIn = (e.target as HTMLSelectElement).value as "USDC" | "ETH"; rerenderPanel(); } },
          el("option", { value: "USDC" }, "USDC"),
          el("option", { value: "ETH" }, "ETH"),
        ),
      ),
    ),
    el("div", { class: "slider-row" },
      el("div", { class: "top" }, el("span", {}, "Amount In"), el("span", { class: "val" }, `${S.amountIn} ${S.tokenIn}`)),
      el("input", { type: "range", min: "0", max: String(MAX_SWAP), value: String(S.amountIn), onInput: (e) => { S.amountIn = Number((e.target as HTMLInputElement).value); rerenderPanel(); } }),
    ),
    el("div", { class: "slippage" },
      el("span", {}, "Slippage"),
      el("div", { class: "meter" }),
      el("span", {}, `${((S.amountIn / (S.tokenIn === "USDC" ? S.pool.rx : S.pool.ry)) * 100).toFixed(1)}%`),
    ),
  );
}

function liquidityControls(): HTMLElement {
  return el("div", { class: "stack", style: { "margin-top": "18px" } },
    el("div", { class: "section-title" }, "Add Liquidity"),
    el("div", { class: "row" },
      el("label", { class: "field" }, `USDC`,
        el("input", { type: "number", value: String(S.liqA), onInput: (e) => { S.liqA = Number((e.target as HTMLInputElement).value); rerenderPanel(); } }),
      ),
      el("label", { class: "field" }, `ETH`,
        el("input", { type: "number", value: String(S.liqB), onInput: (e) => { S.liqB = Number((e.target as HTMLInputElement).value); rerenderPanel(); } }),
      ),
    ),
  );
}
