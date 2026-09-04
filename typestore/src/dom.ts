/**
 * Tiny typed DOM hyperscale helpers. No framework — just ergonomic wrappers
 * over `document.createElement`.
 *
 * `Attrs` is intentionally permissive: it accepts any `on*` event handler, a
 * `style` object, and any property the element type supports, plus arbitrary
 * DOM properties (dataset, etc.). The trade-off is flexibility over exact
 * attribute typing — appropriate for a hand-rolled view layer this size.
 */

export interface Attrs {
  class?: string;
  style?: Record<string, string | number | undefined>;
  text?: string;
  html?: string;
  // Any on* event handler, e.g. onClick, onInput.
  [key: `on${string}`]: ((e: any) => void) | undefined;
  // Any other DOM/element property.
  [key: string]: any;
}

type Child = Node | string | null | undefined | false;

/** Create an element with attributes and children. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = String(v);
    else if (k === "text") node.textContent = String(v);
    else if (k === "html") node.innerHTML = String(v);
    else if (k === "style" && typeof v === "object") {
      for (const [sk, sv] of Object.entries(v)) {
        if (sv != null) (node.style as any)[sk] = sv;
      }
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else {
      (node as any)[k] = v;
    }
  }
  for (const c of children) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(c));
  }
  return node;
}

/** Create an SVG element (in the SVG namespace) with attributes + children. */
export function svgEl(
  tag: keyof SVGElementTagNameMap,
  attrs: Record<string, string | number | undefined> = {},
  ...children: (Node | string | null | undefined | false)[]
): SVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    node.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(c));
  }
  return node;
}

/** Remove all children of a node. */
export function clear(node: Element): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

/** Shorthand text node. */
export function txt(s: string): Text {
  return document.createTextNode(s);
}
