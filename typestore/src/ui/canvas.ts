/**
 * Drag-and-drop node-graph canvas.
 *
 * • Nodes are module instances the user drops from the store.
 * • Drag a node by its body; drag from an output port (right) to an input
 *   port (left) to create a wire.
 * • Each wire runs the relevant engine and glows green (valid) or red
 *   (invalid). A live "compilation readout" lists every wire's verdict.
 *
 * Layered DOM (bottom → top): svg wires · node layer · port layer · readout.
 */

import { el, svgEl } from "../dom";
import { onCanvasAddRequest } from "../canvas-commands";
import { pluginFor, type ModuleId } from "../state";
import { validateTransaction } from "../engine/ledger";

/* ── node + wire data ── */
interface CfgLedger {
  kind: "ledger";
  account: "Asset" | "Liability" | "Equity" | "Revenue" | "Expense";
  side: "debit" | "credit";
}
interface CfgRpg {
  kind: "rpg";
  entity: "Hero" | "Monster";
}
interface CfgCrypto {
  kind: "crypto";
  token: "USDC" | "ETH";
}
type Cfg = CfgLedger | CfgRpg | CfgCrypto;

interface CNode {
  id: string;
  module: ModuleId;
  x: number;
  y: number;
  cfg: Cfg;
}
interface Wire {
  id: string;
  from: string;
  to: string;
}

let nodes: CNode[] = [];
let wires: Wire[] = [];
let wireCounter = 0;

const DEFAULT_CFG: Record<ModuleId, Cfg> = {
  ledger: { kind: "ledger", account: "Asset", side: "debit" },
  rpg: { kind: "rpg", entity: "Hero" },
  crypto: { kind: "crypto", token: "USDC" },
};

/* ── interaction state ── */
interface Drag {
  id: string;
  dx: number;
  dy: number;
}
let drag: Drag | null = null;
let pending: { fromId: string; x: number; y: number } | null = null;

/* ── cached layers (rebuilt on each redraw) ── */
let wrap: HTMLElement;
let svg: SVGSVGElement;

export function renderCanvas(): HTMLElement {
  drag = null;
  pending = null;

  svg = svgEl("svg", { class: "canvas-svg" }) as unknown as SVGSVGElement;
  const nodeLayer = el("div", { style: { position: "absolute", inset: "0" } });
  const portLayer = el("div", { style: { position: "absolute", inset: "0", "pointer-events": "none" } });
  const readout = el("div", { style: readoutStyle() });
  readout.append(readoutTitle());

  wrap = el("div", { class: "canvas-wrap" });
  // ordered layers
  wrap.append(svg, nodeLayer, portLayer, readout);

  wrap.addEventListener("pointermove", onMove);
  wrap.addEventListener("pointerup", onUp);

  onCanvasAddRequest(addNode);
  paint();

  return el(
    "div",
    { class: "view", style: { position: "relative", height: "100%" } },
    el(
      "div", { class: "canvas-toolbar" },
      el("button", { class: "btn sm", onClick: () => { nodes = []; wires = []; paint(); } }, "Clear"),
      el("button", { class: "btn sm", onClick: () => seedDemo() }, "Demo"),
    ),
    wrap,
    el("div", { class: "canvas-hint" }, "Drag a node to move it · drag from a node's output port ◉ (right) to another's input port ◉ (left) to wire them"),
  );
}

function readoutStyle(): Record<string, string> {
  return {
    position: "absolute",
    top: "16px",
    right: "16px",
    width: "300px",
    background: "var(--panel-solid)",
    border: "1px solid var(--stroke-strong)",
    borderRadius: "var(--radius)",
    padding: "12px 14px",
    "font-family": "var(--mono)",
    "font-size": "11.5px",
    "max-height": "40%",
    "overflow-y": "auto",
    "pointer-events": "none",
  };
}
function readoutTitle(): HTMLElement {
  return el("div", { style: { color: "var(--txt-faint)", "text-transform": "uppercase", "letter-spacing": "0.6px", "font-size": "10px", "margin-bottom": "6px" } }, "Compilation Readout");
}

/* ── demo seed ── */
function seedDemo(): void {
  nodes = [
    { id: "d0", module: "ledger", x: 60, y: 80, cfg: { kind: "ledger", account: "Revenue", side: "credit" } },
    { id: "d1", module: "ledger", x: 360, y: 80, cfg: { kind: "ledger", account: "Asset", side: "debit" } },
    { id: "d2", module: "ledger", x: 360, y: 240, cfg: { kind: "ledger", account: "Liability", side: "debit" } },
  ];
  wires = [
    { id: "w0", from: "d0", to: "d1" },
    { id: "w1", from: "d1", to: "d2" },
  ];
  wireCounter = 2;
  paint();
}

/* ── add node ── */
function addNode(module: ModuleId): void {
  const col = nodes.length % 3;
  const row = Math.floor(nodes.length / 3);
  nodes.push({
    id: `n${nodes.length}`,
    module,
    x: 60 + col * 230,
    y: 60 + row * 150,
    cfg: structuredCloneSafe(DEFAULT_CFG[module]),
  });
  paint();
}

function structuredCloneSafe<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/* ── paint ── */
function paint(): void {
  // svg
  while (svg.firstChild) svg.removeChild(svg.firstChild);

  // node + port layers are children 1, 2
  const nodeLayer = wrap.children[1] as HTMLElement;
  const portLayer = wrap.children[2] as HTMLElement;
  while (nodeLayer.firstChild) nodeLayer.removeChild(nodeLayer.firstChild);
  while (portLayer.firstChild) portLayer.removeChild(portLayer.firstChild);

  // wires beneath everything
  for (const w of wires) drawWire(svg, w);
  if (pending) drawPending();

  // nodes
  for (const n of nodes) {
    const node = buildNode(n);
    node.style.left = `${n.x}px`;
    node.style.top = `${n.y}px`;
    nodeLayer.append(node);
  }

  // ports (on top, re-enable pointer events per-port)
  for (const n of nodes) {
    const meta = pluginFor(n.module);
    const out = port(`${meta.accent}`, `${n.x + 168}px`, `${n.y + 24}px`, true);
    const inn = port(`${meta.accent}`, `${n.x}px`, `${n.y + 24}px`, false);
    out.addEventListener("pointerdown", (e) => { e.stopPropagation(); startWire(e, n.id); });
    portLayer.append(out, inn);
  }

  // readout content
  const readout = wrap.children[3] as HTMLElement;
  while (readout.childNodes.length > 1) readout.removeChild(readout.lastChild!);
  if (wires.length === 0) {
    readout.append(el("div", {}, "— no wires — drop nodes and connect them"));
  }
  for (const w of wires) {
    const from = nodes.find((n) => n.id === w.from);
    const to = nodes.find((n) => n.id === w.to);
    if (!from || !to) continue;
    const v = evaluateWire(from, to);
    readout.append(el("div", {}, `${v.ok ? "✅" : "❌"} ${v.result}`));
  }
}

function port(accent: string, left: string, top: string, isOut: boolean): HTMLElement {
  const p = el("div", { class: `port ${isOut ? "out" : "in"} ${accent}` });
  p.style.left = left;
  p.style.top = top;
  return p;
}

function buildNode(n: CNode): HTMLElement {
  const meta = pluginFor(n.module);
  const cfg = n.cfg;
  const line = cfg.kind === "ledger" ? `${cfg.account} · ${cfg.side}` : cfg.kind === "rpg" ? cfg.entity : cfg.token;
  const node = el(
    "div", { class: "cnode" },
    el("div", { class: "cn-head" }, el("span", {}, meta.icon), el("span", {}, meta.name)),
    el("div", { class: "cn-body" }, el("div", {}, meta.tag), el("div", {}, line)),
  );
  node.dataset.id = n.id;
  node.addEventListener("pointerdown", (e) => {
    const t = e.target as HTMLElement;
    if (t.classList.contains("port")) return;
    const rect = wrap.getBoundingClientRect();
    drag = { id: n.id, dx: e.clientX - rect.left - n.x, dy: e.clientY - rect.top - n.y };
  });
  return node;
}

/* ── wire geometry ── */
function center(n: CNode): { x: number; y: number } {
  return { x: n.x + 84, y: n.y + 30 };
}
function cubicPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
  return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
}
function drawWire(svgEl: SVGSVGElement, w: Wire): void {
  const from = nodes.find((n) => n.id === w.from);
  const to = nodes.find((n) => n.id === w.to);
  if (!from || !to) return;
  const v = evaluateWire(from, to);
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", cubicPath(center(from), center(to)));
  p.setAttribute("class", `wire ${v.ok ? "ok" : "err"}`);
  svgEl.append(p);
}
function drawPending(): void {
  if (!pending) return;
  const from = nodes.find((n) => n.id === pending!.fromId);
  if (!from) return;
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", cubicPath(center(from), { x: pending!.x, y: pending!.y }));
  p.setAttribute("class", "wire");
  p.setAttribute("stroke", "#94a3b8");
  p.setAttribute("stroke-dasharray", "5 5");
  svg.append(p);
}

/* ── validation ── */
function evaluateWire(from: CNode, to: CNode): { ok: boolean; result: string } {
  if (from.cfg.kind === "ledger" && to.cfg.kind === "ledger") {
    const v = validateTransaction(from.cfg.account, to.cfg.account);
    return { ok: v.ok, result: `${from.cfg.account}→${to.cfg.account}: ${v.result}` };
  }
  if (from.cfg.kind === "crypto" && to.cfg.kind === "ledger") {
    const v = validateTransaction("Asset", to.cfg.account);
    return { ok: v.ok, result: `${from.cfg.token}→${to.cfg.account}: ${v.result}` };
  }
  if (from.cfg.kind === "rpg" && to.cfg.kind === "rpg") {
    const ok = from.cfg.entity !== to.cfg.entity;
    return { ok, result: `${from.cfg.entity}→${to.cfg.entity}: ${ok ? "⚔️ combat link" : "⚠ same entity"}` };
  }
  return { ok: true, result: `${pluginFor(from.module).name} → ${pluginFor(to.module).name}: connected` };
}

/* ── pointer ── */
function onMove(e: PointerEvent): void {
  const rect = wrap.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  if (drag) {
    const n = nodes.find((nn) => nn.id === drag!.id);
    if (n) {
      n.x = clamp(x - drag.dx, 0, rect.width - 170);
      n.y = clamp(y - drag.dy, 0, rect.height - 70);
      paint();
    }
  } else if (pending) {
    pending.x = x;
    pending.y = y;
    paint();
  }
}
function onUp(e: PointerEvent): void {
  if (pending) {
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const target = nodes.find((n) => Math.abs(n.x - x) < 16 && Math.abs(n.y + 24 - y) < 16);
    if (target && target.id !== pending.fromId) {
      wires.push({ id: `w${wireCounter++}`, from: pending.fromId, to: target.id });
    }
    pending = null;
    paint();
  }
  drag = null;
}
function startWire(e: PointerEvent, fromId: string): void {
  e.preventDefault();
  const rect = wrap.getBoundingClientRect();
  pending = { fromId, x: e.clientX - rect.left, y: e.clientY - rect.top };
  paint();
}
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(v, hi));
}
