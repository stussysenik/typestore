/**
 * Runtime mirror of `types/ledger.ts`. The type-level rules are the source of
 * truth (and what gets exported); this file replicates them as plain functions
 * so the UI can compute a verdict live in the browser.
 */

import type { AccountType, Line } from "../types/ledger";

export interface Verdict {
  ok: boolean;
  result: string;
  detail: string;
}

/** Map an account to the accounts it may legally route to. */
const ALLOWED: Record<AccountType, AccountType[]> = {
  Asset: ["Expense", "Liability", "Asset"],
  Expense: ["Asset"],
  Liability: ["Asset", "Equity"],
  Equity: ["Liability", "Expense"],
  Revenue: ["Asset", "Equity"],
};

export function allowedDestinations(from: AccountType): AccountType[] {
  return ALLOWED[from];
}

/** Validate a single inter-account route. */
export function validateTransaction(from: AccountType, to: AccountType): Verdict {
  const ok = ALLOWED[from].includes(to);
  return {
    ok,
    result: ok
      ? from === "Asset"
        ? "✅ Balanced ledger entry: Asset reclassified."
        : from === "Revenue"
          ? "✅ Revenue recognized into the correct statement."
          : from === "Liability"
            ? "✅ Obligation settled or restructured."
            : from === "Expense"
              ? "✅ Expense cleared against an Asset."
              : "✅ Equity movement approved."
      : `❌ COMPLIANCE VIOLATION: ${from} cannot route directly to ${to}. Expected one of: ${ALLOWED[from].join(", ")}.`,
    detail: `${from} → ${to}`,
  };
}

/** Sum the amounts on one side of a list of lines. */
export function sumSide(lines: Line[], side: "debit" | "credit"): number {
  return lines
    .filter((l) => l.side === side)
    .reduce((acc, l) => acc + (parseFloat(l.amount) || 0), 0);
}

/** Check that debits equal credits. */
export function checkBalance(lines: Line[]): Verdict {
  const debit = sumSide(lines, "debit");
  const credit = sumSide(lines, "credit");
  const ok = Math.abs(debit - credit) < 1e-9;
  return {
    ok,
    result: ok
      ? "🟢 BALANCED — debits equal credits."
      : `🔴 IMBALANCED — debits exceed credits by ${(debit - credit).toFixed(2)}.`,
    detail: `debit ${debit.toFixed(2)} · credit ${credit.toFixed(2)}`,
  };
}

/** Full compliance: route + balance. */
export function compliantLedger(
  from: AccountType,
  to: AccountType,
  lines: Line[],
): { route: Verdict; balance: Verdict } {
  return { route: validateTransaction(from, to), balance: checkBalance(lines) };
}

export type { AccountType, Line };
