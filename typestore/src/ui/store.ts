/**
 * Marketplace grid of plugin cards. Each card offers "Open" (panel) and
 * "Add to canvas" (drop a node on the node-graph canvas).
 */

import { el } from "../dom";
import { PLUGINS, set, type ModuleId } from "../state";
import { requestAddNode } from "../canvas-commands";

export function renderStore(): HTMLElement {
  return el(
    "div",
    { class: "view store" },
    el("h1", {}, "🧩 TypeStore"),
    el(
      "p",
      {},
      "Zero-Runtime Applets — plugins whose logic lives entirely in the TypeScript type system. Open one to play with it live, or drop it on the canvas to wire plugins together.",
    ),
    el(
      "div",
      { class: "plugin-grid" },
      ...PLUGINS.map((p) =>
        el(
          "div",
          { class: "card" },
          el("div", { class: "icon" }, p.icon),
          el("h3", {}, p.name),
          el("span", { class: `badge ${p.accent}` }, p.tag),
          el("p", { class: "desc" }, p.blurb),
          el(
            "div",
            { class: "actions" },
            el(
              "button",
              {
                class: "btn primary",
                onClick: () => set({ view: p.id as ModuleId, activePlugin: p.id as ModuleId }),
              },
              "Open",
            ),
            el(
              "button",
              {
                class: "btn ghost",
                onClick: () => {
                  set({ view: "canvas" });
                  requestAddNode(p.id as ModuleId);
                },
              },
              "Add to canvas →",
            ),
          ),
        ),
      ),
    ),
  );
}
