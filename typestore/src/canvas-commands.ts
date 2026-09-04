/**
 * Tiny decoupled command bus so the store view can request the canvas to add
 * a node without importing the canvas (which would create a cycle). The canvas
 * subscribes once; any module can emit.
 */

import type { ModuleId } from "./state";

type AddHandler = (id: ModuleId) => void;

let handler: AddHandler | null = null;

/** Canvas calls this once on mount to receive add-node requests. */
export function onCanvasAddRequest(h: AddHandler): void {
  handler = h;
}

/** Store (or anything) calls this to ask the canvas to drop a node. */
export function requestAddNode(id: ModuleId): void {
  handler?.(id);
}
