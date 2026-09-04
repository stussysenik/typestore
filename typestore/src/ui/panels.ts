/**
 * Panel registry — maps a ModuleId to its panel renderer. Each panel is a
 * function returning an HTMLElement, re-rendered from scratch on every state
 * change (the app is tiny; this keeps things simple and correct).
 */

import type { ModuleId } from "../state";
import { renderLedgerPanel } from "./ledger-panel";
import { renderRpgPanel } from "./rpg-panel";
import { renderCryptoPanel } from "./crypto-panel";

export type PanelRenderer = () => HTMLElement;

const PANELS: Record<ModuleId, PanelRenderer> = {
  ledger: renderLedgerPanel,
  rpg: renderRpgPanel,
  crypto: renderCryptoPanel,
};

export function renderPanel(id: ModuleId): HTMLElement {
  return PANELS[id]();
}
