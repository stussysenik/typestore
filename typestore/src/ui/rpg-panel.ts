/**
 * Micro-RPG interactive panel. A grid map with a hero, a monster, and an
 * inventory. Arrow buttons move the hero (bounds-checked), "Attack" resolves
 * combat, and "Equip" fills inventory slots — all evaluated live via the
 * runtime mirror, with the matching type expression rendered alongside.
 */

import { el } from "../dom";
import { pluginFor } from "../state";
import type { Dir, Entity, Item, Pos } from "../types/rpg";
import { attack, equip, isAlive, move } from "../engine/rpg";
import { exprBlock, kw, lit, op, renderOutput, ty } from "./output";
import { rerenderPanel } from "./panel-host";

const GRID_W = 6;
const GRID_H = 5;

interface RPGState {
  player: Entity;
  enemy: Entity;
  inv: Item[];
  cap: number;
  log: string[];
}

const S: RPGState = {
  player: { name: "Hero", hp: 10, atk: 4 },
  enemy: { name: "Goblin", hp: 8, atk: 2 },
  inv: [{ name: "Rusty Sword", slot: "weapon" }],
  cap: 3,
  log: ["You enter the dungeon. A Goblin blocks your path."],
};

// Fixed grid layout: player start, enemy position, walls, exit.
const PLAYER_START: Pos = { r: 4, c: 1 };
const ENEMY_POS: Pos = { r: 1, c: 4 };
const WALLS: string[] = ["2,2", "2,3", "3,3"];
const EXIT: string = "0,5";

let playerPos: Pos = { ...PLAYER_START };

export function renderRpgPanel(): HTMLElement {
  const meta = pluginFor("rpg");

  const moveExpr = (d: Dir) =>
    [op("type "), kw("Move"), op("<"), ty(`Pos<${playerPos.r},${playerPos.c}>`), op(", "), lit(`"${d}"`), op(", "), ty(`Grid<${GRID_W},${GRID_H}>`), op(">")];

  const atkExpr = [
    op("type "), kw("Attack"), op("<"), ty(`Entity<"${S.player.name}",${S.player.hp},${S.player.atk}>`), op(", "), ty(`Entity<"${S.enemy.name}",${S.enemy.hp},${S.enemy.atk}>`), op(">"),
  ];

  const enemyAlive = isAlive(S.enemy);
  const playerAlive = isAlive(S.player);

  const configComment = [
    `// grid: ${GRID_W}x${GRID_H}`,
    `// player "${S.player.name}" @ (${playerPos.r},${playerPos.c}) hp=${S.player.hp} atk=${S.player.atk}`,
    `// enemy  "${S.enemy.name}" @ (${ENEMY_POS.r},${ENEMY_POS.c}) hp=${S.enemy.hp} atk=${S.enemy.atk}`,
    `// inventory: ${S.inv.length}/${S.cap}`,
    ...S.inv.map((i) => `//   ${i.name} (${i.slot})`),
  ].join("\n");

  return el(
    "div", { class: "view" },
    el("div", { class: "panel" },
      el("div", { class: "panel-main" },
        el("h2", {}, `${meta.icon} ${meta.name}`),
        el("p", { class: "sub" }, "Move with the arrows. Attack the Goblin. Equip loot. The whole state machine is type-level."),

        el("div", { class: "section-title" }, "Dungeon Map"),
        buildMap(),

        el("div", { class: "row", style: { "margin-top": "16px" } },
          el("div", { class: "stack" },
            el("div", { class: "section-title" }, "Move"),
            dpad(),
          ),
          el("div", { class: "stack" },
            el("div", { class: "section-title" }, "Combat & Gear"),
            el("button", { class: "btn primary", disabled: !enemyAlive, onClick: doAttack }, enemyAlive ? "⚔ Attack Goblin" : "Goblin defeated"),
            el("button", { class: "btn", onClick: doEquip }, "🎒 Equip Health Potion"),
            el("button", { class: "btn ghost", onClick: reset }, "↺ Reset"),
          ),
        ),

        el("div", { class: "section-title", style: { "margin-top": "18px" } }, "Stats"),
        statBar("HP", S.player.hp, 10, "hp"),
        el("div", { class: "detail", style: { "margin-top": "6px" } }, `Enemy HP: ${S.enemy.hp} · Inventory ${S.inv.length}/${S.cap}`),

        el("div", { class: "section-title", style: { "margin-top": "14px" } }, "Event Log"),
        el("div", { class: "log" }, ...S.log.slice(-6).map((l) => el("div", {}, l))),
      ),

      el("div", { class: "panel-side" },
        el("div", { class: "section-title" }, "Live Verification"),
        renderOutput({
          module: "rpg",
          tokens: atkExpr,
          ok: enemyAlive && playerAlive,
          verdict: enemyAlive
            ? "⚔ Combat ready. Attack resolves via the type-level Attack<> engine."
            : "🏆 Victory! Goblin defeated — the type engine returned a defeat literal.",
          detail: `player hp ${S.player.hp}/10 · enemy hp ${S.enemy.hp}/8 · inv ${S.inv.length}/${S.cap}`,
          configComment,
        }),
        el("div", { class: "output", style: { "margin-top": "14px" } },
          el("div", { class: "head" }, el("span", { class: "dot" }), "Move Preview (type-level)"),
          el("div", { class: "body" },
            ...(["N", "S", "E", "W"] as Dir[]).flatMap((d) => [
              exprBlock(moveExpr(d)),
              el("div", { class: "detail" }, previewMove(d)),
              el("div", { style: { height: "4px" } }),
            ]),
          ),
        ),
      ),
    ),
  );
}

function buildMap(): HTMLElement {
  const cells: HTMLElement[] = [];
  for (let r = 0; r < GRID_H; r++) {
    for (let c = 0; c < GRID_W; c++) {
      const key = `${r},${c}`;
      let cls = "cell";
      let content = "";
      if (playerPos.r === r && playerPos.c === c) { cls += " player"; content = "🧙"; }
      else if (isAlive(S.enemy) && ENEMY_POS.r === r && ENEMY_POS.c === c) { cls += " enemy"; content = "👺"; }
      else if (WALLS.includes(key)) { cls += " wall"; content = "▒"; }
      else if (EXIT === key) { cls += " exit"; content = "🚪"; }
      cells.push(el("div", { class: cls }, content));
    }
  }
  return el("div", { class: "grid-map", style: { "grid-template-columns": `repeat(${GRID_W}, 40px)` } }, ...cells);
}

function dpad(): HTMLElement {
  const mk = (d: Dir, label: string, cls: string) =>
    el("button", { class: cls, onClick: () => doMove(d) }, label);
  return el("div", { class: "dpad" },
    mk("N", "▲", "up"), mk("W", "◀", "left"), mk("E", "▶", "right"), mk("S", "▼", "down"),
  );
}

function statBar(label: string, value: number, max: number, cls: string): HTMLElement {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return el("div", { class: "stat-bar" },
    el("span", { style: { width: "28px" } }, label),
    el("div", { class: "track" }, el("div", { class: `fill ${cls}`, style: { width: `${pct}%` } })),
    el("span", { style: { width: "40px", "text-align": "right" } }, `${value}/${max}`),
  );
}

/* ── actions ── */
function doMove(d: Dir): void {
  const res = move(playerPos, d, { w: GRID_W, h: GRID_H });
  if ("error" in res) {
    S.log.push(`🚧 ${res.error}`);
  } else {
    playerPos = res.pos;
    S.log.push(`Moved ${d} → (${playerPos.r},${playerPos.c}).`);
  }
  rerenderPanel();
}

function previewMove(d: Dir): string {
  const res = move(playerPos, d, { w: GRID_W, h: GRID_H });
  return "error" in res ? res.error : `→ Pos<${res.pos.r},${res.pos.c}>`;
}

function doAttack(): void {
  const res = attack(S.player, S.enemy);
  if ("defeated" in res) {
    S.enemy = { ...S.enemy, hp: 0 };
    S.log.push(`🏆 ${res.message}`);
  } else {
    S.enemy = res.entity;
    S.log.push(`⚔ You strike for ${S.player.atk}. Goblin HP ${S.enemy.hp}.`);
    // enemy retaliates
    if (isAlive(S.enemy)) {
      const counter = attack(S.enemy, S.player);
      if ("defeated" in counter) {
        S.player = { ...S.player, hp: 0 };
        S.log.push(`💀 ${counter.message}`);
      } else {
        S.player = counter.entity;
        S.log.push(`🩸 Goblin hits for ${S.enemy.atk}. Your HP ${S.player.hp}.`);
      }
    }
  }
  rerenderPanel();
}

function doEquip(): void {
  const res = equip(S.inv, S.cap, { name: "Health Potion", slot: "potion" });
  if ("error" in res) {
    S.log.push(res.error);
  } else {
    S.inv = res.inv;
    S.log.push(`🎒 Equipped Health Potion (${S.inv.length}/${S.cap}).`);
  }
  rerenderPanel();
}

function reset(): void {
  S.player = { name: "Hero", hp: 10, atk: 4 };
  S.enemy = { name: "Goblin", hp: 8, atk: 2 };
  S.inv = [{ name: "Rusty Sword", slot: "weapon" }];
  S.log = ["You enter the dungeon. A Goblin blocks your path."];
  playerPos = { ...PLAYER_START };
  rerenderPanel();
}
