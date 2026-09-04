/**
 * App shell + view router. Renders the top bar and swaps the active view
 * (Store | Canvas | module panel) based on `state.view`. Re-renders on every
 * state change — the whole app is small enough that this is free.
 */

import { el, clear } from "../dom";
import { getState, pluginFor, set, subscribe, type ViewName } from "../state";
import { renderStore } from "./store";
import { renderCanvas } from "./canvas";
import { mountPanel } from "./panel-host";

const NAV: { id: ViewName; label: string }[] = [
  { id: "store", label: "🛍 Marketplace" },
  { id: "canvas", label: "🔗 Canvas" },
];

export function mountShell(root: HTMLElement): void {
  const topbar = renderTopbar();
  const content = el("div", { class: "content" });
  const shell = el("div", { class: "shell" }, topbar, content);
  root.append(shell);

  // First paint + subscribe for subsequent state changes.
  paint(content);
  subscribe(() => paint(content));
}

function renderTopbar(): HTMLElement {
  const state = getState();
  return el(
    "header",
    { class: "topbar" },
    el("div", { class: "brand" }, el("span", { class: "logo" }, "⟨/⟩"), el("span", { class: "name" }, "TypeStore"), el("span", { class: "tag" }, "zero-runtime")),
    el(
      "nav",
      { class: "nav" },
      ...NAV.map((n) =>
        el(
          "button",
          {
            class: getState().view === n.id ? "active" : "",
            onClick: () => set({ view: n.id }),
          },
          n.label,
        ),
      ),
    ),
    el("div", { class: "spacer" }),
    el("div", { class: "module-pill" }, state.activePlugin ? `active: ${pluginFor(state.activePlugin).name}` : "no module active"),
  );
}

function paint(content: HTMLElement): void {
  const state = getState();
  clear(content);

  // Rebuild topbar too (active states / pill), so remount the whole shell area.
  const shell = content.parentElement!;
  const oldTopbar = shell.querySelector(".topbar")!;
  oldTopbar.replaceWith(renderTopbar());

  if (state.view === "store") {
    content.append(renderStore());
  } else if (state.view === "canvas") {
    content.append(renderCanvas());
  } else {
    // Mount the active module panel into a stable host so it can re-render
    // itself on local state changes.
    const host = el("div", { style: { height: "100%" } });
    content.append(host);
    mountPanel(host, state.view);
  }
}
