/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  FINTECH LEDGER — type-level double-entry bookkeeping engine
 *
 *  The whole corporate-compliance rule set lives HERE, in the type system.
 *  Nothing in this file executes at runtime — it is erased at compile time.
 *  The UI mirrors these rules via `engine/ledger.ts` so the browser can show
 *  the verdict live, while THIS file is exactly what gets exported as the
 *  `.d.ts` blueprint.
 * ═══════════════════════════════════════════════════════════════════════════
 */

export type AccountType = "Asset" | "Liability" | "Equity" | "Revenue" | "Expense";

/** Side of a ledger line. */
export type Side = "debit" | "credit";

/**
 * A single journal line: an account, a side, and a (string-literal) amount.
 * Amounts are string literals so the type engine can render them; the runtime
 * mirror parses them.
 */
export type Line<A extends AccountType = AccountType, S extends Side = Side, Amt extends string = string> = {
  account: A;
  side: S;
  amount: Amt;
};

/* ────────────────────────────────────────────────────────────────────────
   1. Routing rules — which accounts may legally transact with which.
   Implemented as a conditional type over a (From, To) pair.
   ──────────────────────────────────────────────────────────────────────── */

/** Map an account to the set of accounts it is allowed to feed into. */
export type AllowedDestinations<From extends AccountType> = From extends "Asset"
  ? "Expense" | "Liability" | "Asset"
  : From extends "Expense"
    ? "Asset"
    : From extends "Liability"
      ? "Asset" | "Equity"
      : From extends "Equity"
        ? "Liability" | "Expense"
        : From extends "Revenue"
          ? "Asset" | "Equity"
          : never;

/**
 * Validate a single inter-account transaction route.
 * Returns a literal success string, or a literal error string — so the verdict
 * is itself a type-level value the UI can render.
 */
export type ValidateTransaction<From extends AccountTypes, To extends AccountTypes> =
  To extends AllowedDestinations<From>
    ? From extends "Asset"
      ? "✅ Balanced ledger entry: Asset reclassified."
      : From extends "Revenue"
        ? "✅ Revenue recognized into the correct statement."
        : From extends "Liability"
          ? "✅ Obligation settled or restructured."
          : From extends "Expense"
            ? "✅ Expense cleared against an Asset."
            : "✅ Equity movement approved."
    : `❌ COMPLIANCE VIOLATION: ${From} cannot route directly to ${To}. Expected one of: ${AllowedDestinations<From>}.`;

/* ────────────────────────────────────────────────────────────────────────
   2. Tuple-length arithmetic — the backbone of type-level summation.
   We represent natural numbers as tuple lengths, then fold a list of lines
   into a net balance.
   ──────────────────────────────────────────────────────────────────────── */

/** Build a tuple of length N (e.g. _Tuple<3, "x"> = ["x","x","x"]). */
type _Tuple<N extends number, T extends unknown[] = []> = T["length"] extends N
  ? T
  : _Tuple<N, [...T, T["length"]]>;

/**
 * Sum a list of string-literal amounts into a single number literal.
 * Only accepts non-negative integer strings. Falls back to `number` (the
 * "I couldn't prove it" case) for non-literal inputs — which is fine, because
 * the UI only feeds it literals.
 */
type SumAmounts<Amounts extends string[], Acc extends number = 0> = Amounts extends [
  infer Head extends string,
  ...infer Tail extends string[],
]
  ? `${Head}` extends `${infer N extends number}`
    ? SumAmounts<Tail, ([..._Tuple<Acc>, ..._Tuple<N>]["length"]) & number>
    : Acc
  : Acc;

/* ────────────────────────────────────────────────────────────────────────
   3. Balance check — debits must equal credits.
   ──────────────────────────────────────────────────────────────────────── */

/** Collect the amounts on one side of a list of lines. */
type CollectSide<Lines extends Line[], S extends Side, Acc extends string[] = []> = Lines extends [
  infer L extends Line,
  ...infer Rest extends Line[],
]
  ? L["side"] extends S
    ? CollectSide<Rest, S, [...Acc, L["amount"]]>
    : CollectSide<Rest, S, Acc>
  : Acc;

/** The verdict of folding a ledger: balanced, or imbalanced by N. */
export type CheckBalance<Lines extends Line[]> = SumAmounts<CollectSide<Lines, "debit">> extends SumAmounts<
  CollectSide<Lines, "credit">
>
  ? "🟢 BALANCED — debits equal credits."
  : `🔴 IMBALANCED — debits exceed credits by ${AbsDiff<
      SumAmounts<CollectSide<Lines, "debit">> & number,
      SumAmounts<CollectSide<Lines, "credit">> & number
    >}.`;

/** Absolute difference between two number literals (for the imbalance readout). */
type AbsDiff<A extends number, B extends number> = A extends B
  ? 0
  : Greater<A, B> extends true
    ? _Diff<A, B>
    : _Diff<B, A>;

type Greater<A extends number, B extends number> = _Tuple<A> extends [..._Tuple<B>, ...infer Rest]
  ? Rest extends []
    ? false
    : true
  : false;

type _Diff<A extends number, B extends number> = _Tuple<A> extends [..._Tuple<B>, ...infer Rest]
  ? Rest["length"] & number
  : 0;

/* ────────────────────────────────────────────────────────────────────────
   4. The top-level compliance check — routing AND balance, combined.
   ──────────────────────────────────────────────────────────────────────── */

/**
 * Run the full compliance suite over a sequence of transactions.
 * `T` is a tuple of [From, To] route pairs; `Lines` are the journal lines.
 */
export type CompliantLedger<
  Routes extends [AccountType, AccountType][],
  Lines extends Line[],
> = CheckBalance<Lines> extends `🔴 IMBALANCED — ${string}`
  ? CheckBalance<Lines>
  : { [K in keyof Routes]: ValidateTransaction<Routes[K][0], Routes[K][1]> };

/** Convenience alias used by the UI for a single-route, many-line ledger. */
export type LedgerVerdict<From extends AccountType, To extends AccountType, Lines extends Line[]> = {
  route: ValidateTransaction<From, To>;
  balance: CheckBalance<Lines>;
};

/** Re-export convenience alias used by the runtime mirror + UI. */
export type AccountTypes = AccountType;
