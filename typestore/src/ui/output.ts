/**
 * Shared "compiler stream" output card — used by every module panel. Renders:
 *   • the type expression (with syntax spans)
 *   • the live verdict (green/red)
 *   • a detail line
 *   • an Export .d.ts button
 */

import { el } from "../dom";
import { downloadDeclaration } from "../export";
import type { ModuleId } from "../state";

export interface OutputProps {
  module: ModuleId;
  /** The type expression to pretty-print, tokenized for spans. */
  tokens: Token[];
  ok: boolean;
  verdict: string;
  detail: string;
  /** Comment describing the current config, embedded into the export. */
  configComment: string;
}

export type Token = { t: "kw" | "ty" | "lit" | "op" | "txt"; v: string };

export function renderOutput(p: OutputProps): HTMLElement {
  const expr = el("div", { class: "type-expr" }, ...p.tokens.map(tokenSpan));
  const dotClass = p.ok ? "dot ok" : "dot err";

  return el("div", { class: "output" }, el("div", { class: "head" }, el("span", { class: dotClass }), "Compiler Stream Output"), el("div", { class: "body" }, expr, el("div", { class: `verdict ${p.ok ? "ok" : "err"}` }, p.verdict), el("div", { class: "detail" }, p.detail)), el("div", { class: "actions" }, el("button", { class: "btn primary", onClick: () => downloadDeclaration(p.module, p.configComment) }, "⬇ Export .d.ts Blueprint"), el("button", { class: "btn ghost", onClick: () => navigator.clipboard?.writeText(buildPlain(p)) }, "⎘ Copy Config")));
}

function tokenSpan(tok: Token): HTMLElement {
  if (tok.t === "txt") return el("span", {}, tok.v);
  return el("span", { class: tok.t }, tok.v);
}

/** Render an array of tokens into a syntax-highlighted type-expression block. */
export function exprBlock(tokens: Token[]): HTMLElement {
  return el("div", { class: "type-expr" }, ...tokens.map(tokenSpan));
}

/** Plain-text version of the config for the clipboard. */
function buildPlain(p: OutputProps): string {
  return `// TypeStore module: ${p.module}\n// ${p.configComment}\n// verdict: ${p.verdict}\n// ${p.detail}\n`;
}

/* ────────────────────────────────────────────────────────────────────────
   Token helpers — small DSL so panels can build expressions concisely.
   ──────────────────────────────────────────────────────────────────────── */

export const kw = (v: string): Token => ({ t: "kw", v });
export const ty = (v: string): Token => ({ t: "ty", v });
export const lit = (v: string): Token => ({ t: "lit", v });
export const op = (v: string): Token => ({ t: "op", v });
export const txt = (v: string): Token => ({ t: "txt", v });
