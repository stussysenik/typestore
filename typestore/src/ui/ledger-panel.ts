/**
 * FinTech Ledger interactive panel. Users pick a source + target account and
 * build a list of journal entries; the type-level routing + balance rules are
 * evaluated live via the runtime mirror, and the matching type expression is
 * rendered alongside the verdict.
 */

import { el } from "../dom";
import { pluginFor } from "../state";
import type { AccountType, Line } from "../types/ledger";
import { allowedDestinations, compliantLedger } from "../engine/ledger";
import { kw, op, renderOutput, txt, ty } from "./output";
import { rerenderPanel } from "./panel-host";


const ACCOUNTS: AccountType[] = ["Asset", "Liability", "Equity", "Revenue", "Expense"];

interface LState {
  from: AccountType;
  to: AccountType;
  lines: Line[];
}

const S: LState = {
  from: "Asset",
  to: "Expense",
  lines: [
    { account: "Asset", side: "debit", amount: "1000" },
    { account: "Revenue", side: "credit", amount: "1000" },
  ],
};

export function renderLedgerPanel(): HTMLElement {
  const meta = pluginFor("ledger");
  const { route, balance } = compliantLedger(S.from, S.to, S.lines);
  const ok = route.ok && balance.ok;

  const expr = [
    op("type "), kw("ValidateTransaction"), op("<"), ty(`"${S.from}"`), op(", "), ty(`"${S.to}"`), op(">"),
    txt(" · "),
    op("type "), kw("CheckBalance"), op("<"), ty(`[${S.lines.length} entries]`), op(">"),
  ];

  const configComment = [
    `// source account: ${S.from}`,
    `// target account: ${S.to}`,
    `// journal entries: ${S.lines.length}`,
    ...S.lines.map((l) => `//   ${l.side} ${l.amount} -> ${l.account}`),
  ].join("\n");

  const allowed = allowedDestinations(S.from);

  return el(
    "div", { class: "view" },
    el("div", { class: "panel" },
      /* main column */
      el("div", { class: "panel-main" },
        el("h2", {}, `${meta.icon} ${meta.name}`),
        el("p", { class: "sub" }, "Drag accounts together and watch the type system enforce double-entry compliance in real time."),

        el("div", { class: "section-title" }, "Transaction Route"),
        el("div", { class: "row" },
          accountField("Source Account", S.from, (v) => { S.from = v; redraw(); }),
          el("div", { style: { "align-self": "flex-end", color: "var(--txt-faint)", "font-size": "22px" } }, "→"),
          accountField("Target Account", S.to, (v) => { S.to = v; redraw(); }),
        ),

        el("p", { class: "detail", style: { "margin-top": "8px" } },
          `Allowed destinations from ${S.from}: ${allowed.join(", ")}`),

        el("div", { class: "section-title", style: { "margin-top": "22px" } }, "Journal Entries"),
        el("button", { class: "btn sm", style: { "margin-bottom": "10px" }, onClick: addEntry }, "+ Add balanced entry"),
        el("div", { class: "entry-list" }, ...S.lines.map((l, i) => entryRow(l, i))),
      ),

      /* side column — output */
      el("div", { class: "panel-side" },
        el("div", { class: "section-title" }, "Live Verification"),
        renderOutput({
          module: "ledger",
          tokens: expr,
          ok,
          verdict: ok ? `${route.result} ${balance.result}` : (route.ok ? balance.result : route.result),
          detail: `${route.detail} · ${balance.detail}`,
          configComment,
        }),
      ),
    ),
  );
}

function accountField(label: string, value: AccountType, onChange: (v: AccountType) => void): HTMLElement {
  return el("label", { class: "field" }, label,
    el("select",
      { value, onInput: (e) => onChange((e.target as HTMLSelectElement).value as AccountType) },
      ...ACCOUNTS.map((a) => el("option", { value: a }, a)),
    ),
  );
}

function entryRow(l: Line, i: number): HTMLElement {
  return el("div", { class: "entry" },
    el("span", { class: "acct", style: { background: "var(--bg-2)" } }, l.account),
    el("span", { class: "arrow" }, l.side === "debit" ? "dr" : "cr"),
    el("span", {}, l.amount),
    el("button", { class: "btn sm", style: { "margin-left": "auto" }, onClick: () => { S.lines.splice(i, 1); redraw(); } }, "✕"),
  );
}

function addEntry(): void {
  // Add a balanced pair: debit the source, credit the target.
  S.lines.push({ account: S.from, side: "debit", amount: "100" });
  S.lines.push({ account: S.to, side: "credit", amount: "100" });
  redraw();
}

/* ── redraw plumbing: re-mount the ledger view ── */
function redraw(): void {
  rerenderPanel();
}
