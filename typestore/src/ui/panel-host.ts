/**
 * Panel re-render plumbing. The shell mounts a panel into a stable host
 * element; the panel can then re-render itself (on local state changes) by
 * calling `rerenderPanel()` without disturbing the rest of the shell.
 */

import { clear } from "../dom";
import { renderPanel } from "./panels";

let host: HTMLElement | null = null;
let currentId: string | null = null;

/** Mount a panel into `container`. Replaces any previously-mounted panel. */
export function mountPanel(container: HTMLElement, id: string): void {
  host = container;
  currentId = id;
  rerenderPanel();
}

/** Re-run the current panel's renderer into its host. */
export function rerenderPanel(): void {
  if (!host || !currentId) return;
  clear(host);
  host.append(renderPanel(currentId as never));
}
