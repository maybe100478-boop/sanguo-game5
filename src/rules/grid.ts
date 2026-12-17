// 칸 지도 턴제 전투 (규칙). 자동 전투와 같은 준비(WarSetup)를 받아 같은 결과(WarReport)를 낸다.
// 하루 = 공격 쪽 차례 → 지키는 쪽 차례. 부대마다 한 번 움직이고 한 번 행동(공격·화계·대기).
// 공격 쪽은 본성 칸에 들어가거나 적을 모두 무너뜨리면 이긴다. 날짜가 다 가거나, 군량이 떨어지거나, 퇴각하면 진다.
import { GRID, TERRAIN, type Terrain } from "../data/grid";
import { hasSkill, itemOf, SKILL_EFFECT as SK } from "../data/profiles";
import { MILITARY, WAR } from "../data/war";
import type { Random } from "./random";
import { duelWar, stat, unitPower, type Side, type WarEvent, type WarReport, type WarResolver, type WarSetup, type WarUnit } from "./war";

export type GridUnit = WarUnit & {
  x: number; y: number;
  moved: boolean; acted: boolean;
  /** 대기(수비 자세) 중 */
  guard: boolean;
  /** 남은 화계 횟수 */
  fires: number;
};

export type GridEvent =
  | WarEvent
  | { kind: "move"; unit: string; path: [number, number][] }
  | { kind: "guard"; unit: string }
  | { kind: "phase"; side: Side };

export type Battle = {
  setup: WarSetup;
  rand: Random;
  map: Terrain[][]; // map[y][x]
  units: GridUnit[];
  day: number;
  /** 지금 움직이는 쪽 */
  turn: Side;
  food: number;
  winner: Side | null;
  log: WarEvent[];
  duelCaptives: string[];
  betrayed: string[];
  retreated: boolean;
};

const other = (s: Side): Side => (s === "atk" ? "def" : "atk");
const key = (x: number, y: number) => y * GRID.cols + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < GRID.cols && y < GRID.rows;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/* ---------- 판 만들기 ---------- */

export function makeMap(rand: Random): Terrain[][] {
  const { cols, rows, wallX, gates, keep, field } = GRID;
  for (;;) {
    const map: Terrain[][] = [];
    for (let y = 0; y < rows; y++) {
      const row: Terrain[] = [];
      for (let x = 0; x < cols; x++) {
        if (x === wallX) row.push(gates.includes(y) ? "gate" : "wall");
        else if (x > wallX) row.push(x === keep[0] && y === keep[1] ? "keep" : "yard");
        else if (x < 2) row.push("plain");
        else {
          const r = rand();
          row.push(r < field.rock ? "rock" : r < field.rock + field.hill ? "hill" : r < field.rock + field.hill + field.forest ? "forest" : "plain");
        }
      }
      map.push(row);
    }
    // 바위가 길을 막으면 다시 만든다
    const seen = new Set<number>([key(0, 0)]);
    const q: [number, number][] = [[0, 0]];
    while (q.length) {
      const [x, y] = q.shift()!;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (inside(nx, ny) && map[ny][nx] !== "rock" && !seen.has(key(nx, ny))) { seen.add(key(nx, ny)); q.push([nx, ny]); }
      }
    }
    if (seen.size === cols * rows - map.flat().filter(t => t === "rock").length) return map;
  }
}

export function createBattle(setup: WarSetup, rand: Random): Battle {
  const map = makeMap(rand);
  const mk = (side: Side, i: number, u: WarSetup["atk"][number], at: [number, number]): GridUnit => ({
    key: `${side === "atk" ? "a" : "d"}${i}`, side, officer: u.officer, start: u.troops, troops: u.troops, tactic: u.tactic, out: false,
    x: at[0], y: at[1], moved: false, acted: false, guard: false, fires: GRID.fire.uses
  });
  const defStart = setup.def.length === 1 ? [GRID.keep] : GRID.defStart;
  const units = [
    ...setup.atk.map((u, i) => mk("atk", i, u, GRID.atkStart[i])),
    ...setup.def.map((u, i) => mk("def", i, u, defStart[i]))
  ];
  const b: Battle = { setup, rand, map, units, day: 0, turn: "atk", food: setup.food, winner: null, log: [], duelCaptives: [], betrayed: [], retreated: false };
  startDay(b, []);
  return b;
}

/* ---------- 묻기 ---------- */

export const unitAt = (b: Battle, x: number, y: number) => b.units.find(u => !u.out && u.x === x && u.y === y);
export const alive = (b: Battle, side: Side) => b.units.filter(u => u.side === side && !u.out);
export const unitOf = (b: Battle, k: string) => b.units.find(u => u.key === k)!;

export const moveRange = (u: GridUnit) => GRID.move + (hasSkill(u.officer, "charge") || (itemOf(u.officer)?.power ?? 0) >= 0.08 ? 1 : 0);

const stepCost = (b: Battle, side: Side, x: number, y: number) => {
  const t = b.map[y][x];
  if (side === "def" && (t === "wall" || t === "gate")) return 1; // 지키는 쪽은 성벽 위를 쉽게 다닌다
  return TERRAIN[t].cost;
};

/** 갈 수 있는 칸 (칸 번호 → 쓴 이동력). 적이 있는 칸은 못 지나가고, 우리 편 칸은 지나가되 멈출 수 없다 */
export function reachable(b: Battle, u: GridUnit, range = moveRange(u)): Map<number, number> {
  const best = new Map<number, number>([[key(u.x, u.y), 0]]);
  const q: [number, number, number][] = [[u.x, u.y, 0]];
  while (q.length) {
    q.sort((a, c) => a[2] - c[2]);
    const [x, y, c] = q.shift()!;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny)) continue;
      const o = unitAt(b, nx, ny);
      if (o && o.side !== u.side) continue;
      const nc = c + stepCost(b, u.side, nx, ny);
      if (nc > range || nc >= (best.get(key(nx, ny)) ?? Infinity)) continue;
      best.set(key(nx, ny), nc);
      q.push([nx, ny, nc]);
    }
  }
  for (const k of [...best.keys()]) {
    const x = k % GRID.cols, y = Math.floor(k / GRID.cols);
    const o = unitAt(b, x, y);
    if (o && o !== u) best.delete(k);
  }
  return best;
}

export const cellOf = (k: number): [number, number] => [k % GRID.cols, Math.floor(k / GRID.cols)];

/** 길 (움직임 보여 주기용) */
function pathTo(b: Battle, u: GridUnit, tx: number, ty: number): [number, number][] {
  const prev = new Map<number, number>();
  const best = new Map<number, number>([[key(u.x, u.y), 0]]);
  const q: [number, number, number][] = [[u.x, u.y, 0]];
  while (q.length) {
    q.sort((a, c) => a[2] - c[2]);
    const [x, y, c] = q.shift()!;
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny)) continue;
      const o = unitAt(b, nx, ny);
      if (o && o.side !== u.side) continue;
      const nc = c + stepCost(b, u.side, nx, ny);
      if (nc >= (best.get(key(nx, ny)) ?? Infinity)) continue;
      best.set(key(nx, ny), nc); prev.set(key(nx, ny), key(x, y)); q.push([nx, ny, nc]);
    }
  }
  const path: [number, number][] = [];
  let k = key(tx, ty);
  while (k !== key(u.x, u.y) && prev.has(k)) { path.unshift(cellOf(k)); k = prev.get(k)!; }
  return path;
}

/** 붙어서 칠 수 있는 적 */
export const meleeTargets = (b: Battle, u: GridUnit, x = u.x, y = u.y) =>
  alive(b, other(u.side)).filter(f => dist(f, { x, y }) === 1);

export const canFire = (u: GridUnit) => stat(u).int >= GRID.fire.minInt && u.fires > 0;
export const fireTargets = (b: Battle, u: GridUnit, x = u.x, y = u.y) =>
  canFire(u) ? alive(b, other(u.side)).filter(f => dist(f, { x, y }) <= GRID.fire.range) : [];

const training = (b: Battle, side: Side) => (side === "atk" ? b.setup.atkTraining : b.setup.defTraining);
const power = (b: Battle, u: GridUnit) => unitPower(b.setup, u.side, u.officer, training(b, u.side));

/** 성 지형·숲·언덕에서 받는 피해 배율 */
export function terrainTaken(b: Battle, u: GridUnit) {
  const t = b.map[u.y][u.x];
  let m = TERRAIN[t].taken;
  if (u.side === "def" && (t === "wall" || t === "gate" || t === "yard" || t === "keep")) m *= Math.max(GRID.wallTaken.min, 1 - b.setup.wall * GRID.wallTaken[t]);
  return m;
}
const guardTaken = (u: GridUnit) => (u.guard ? GRID.guard * (hasSkill(u.officer, "wall") ? 1 - SK.wall : 1) : 1);

/** 협공: 상대 옆에 붙은 우리 편 (나 빼고) */
const helpers = (b: Battle, u: GridUnit, target: GridUnit) => Math.min(3, alive(b, u.side).filter(a => a !== u && dist(a, target) === 1).length);

/** 칠 때 피해 (흔들림 빼고) */
export function hitDamage(b: Battle, u: GridUnit, target: GridUnit, asCounter = false) {
  const dealt = asCounter ? GRID.counter : 1 + (hasSkill(u.officer, "charge") ? SK.charge : 0) + helpers(b, u, target) * GRID.surround;
  return u.troops * GRID.hit * power(b, u) * dealt * terrainTaken(b, target) * guardTaken(target);
}

export const fireChance = (u: GridUnit, target: GridUnit) => {
  const f = GRID.fire;
  const c = f.base + (stat(u).int - stat(target).int) * f.perInt + (hasSkill(u.officer, "fire") ? f.skill : 0) + (itemOf(u.officer)?.fire ?? 0);
  return Math.max(0.1, Math.min(0.95, c));
};
export const fireDamage = (b: Battle, u: GridUnit, target: GridUnit) =>
  u.troops * GRID.hit * (stat(u).int / 100) * GRID.fire.power * (b.map[target.y][target.x] === "forest" ? GRID.fire.forest : 1) * (target.side === "def" ? terrainTaken(b, target) : 1);

/* ---------- 행동 ---------- */

function checkRout(b: Battle, u: GridUnit, ev: GridEvent[]) {
  if (!u.out && u.troops <= u.start * WAR.routAt) { u.out = true; push(b, ev, { kind: "rout", unit: u.key }); }
}

function push(b: Battle, ev: GridEvent[], e: GridEvent) {
  ev.push(e);
  if (e.kind !== "move" && e.kind !== "guard" && e.kind !== "phase") b.log.push(e);
}

function checkEnd(b: Battle, ev: GridEvent[]) {
  if (b.winner) return;
  const keepUnit = unitAt(b, GRID.keep[0], GRID.keep[1]);
  if (keepUnit?.side === "atk" || !alive(b, "def").length) b.winner = "atk";
  else if (!alive(b, "atk").length) b.winner = "def";
  if (b.winner) push(b, ev, { kind: "end", winner: b.winner });
}

export function moveUnit(b: Battle, u: GridUnit, x: number, y: number): GridEvent[] {
  const ev: GridEvent[] = [];
  if (b.winner || u.moved || u.acted || u.side !== b.turn) return ev;
  if (!reachable(b, u).has(key(x, y))) return ev;
  if (x !== u.x || y !== u.y) {
    const path = pathTo(b, u, x, y);
    u.x = x; u.y = y;
    push(b, ev, { kind: "move", unit: u.key, path });
  }
  u.moved = true;
  checkEnd(b, ev);
  return ev;
}

export function attack(b: Battle, u: GridUnit, target: GridUnit): GridEvent[] {
  const ev: GridEvent[] = [];
  if (b.winner || u.acted || u.side !== b.turn || target.out || dist(u, target) !== 1 || target.side === u.side) return ev;
  u.acted = true; u.moved = true; u.guard = false;
  const rand = b.rand;
  // 일기토
  if (u.officer && target.officer && stat(u).war >= WAR.duel.minWar && stat(target).war >= WAR.duel.minWar && rand() < GRID.duelChance) {
    const sa = duelWar(u.officer) + rand() * 30, sb = duelWar(target.officer) + rand() * 30;
    const [win, lose] = sa >= sb ? [u, target] : [target, u];
    lose.troops = Math.floor(lose.troops * (1 - WAR.duel.loserLoss));
    const captured = rand() < WAR.duel.captureChance;
    if (captured) { lose.out = true; b.duelCaptives.push(lose.officer!); }
    push(b, ev, { kind: "duel", a: u.key, b: target.key, winner: win.key, captured });
    checkRout(b, lose, ev);
    checkEnd(b, ev);
    return ev;
  }
  const dmg = Math.max(1, Math.round(hitDamage(b, u, target) * (0.85 + rand() * 0.3)));
  target.troops = Math.max(0, target.troops - dmg);
  push(b, ev, { kind: "hit", from: u.key, to: target.key, damage: dmg, troops: target.troops });
  checkRout(b, target, ev);
  if (!target.out) {
    const back = Math.max(1, Math.round(hitDamage(b, target, u, true) * (0.85 + rand() * 0.3)));
    u.troops = Math.max(0, u.troops - back);
    push(b, ev, { kind: "hit", from: target.key, to: u.key, damage: back, troops: u.troops });
    checkRout(b, u, ev);
  }
  checkEnd(b, ev);
  return ev;
}

export function fire(b: Battle, u: GridUnit, target: GridUnit): GridEvent[] {
  const ev: GridEvent[] = [];
  if (b.winner || u.acted || u.side !== b.turn || !fireTargets(b, u).includes(target)) return ev;
  u.acted = true; u.moved = true; u.guard = false; u.fires--;
  const ok = b.rand() < fireChance(u, target);
  const dmg = Math.round(fireDamage(b, u, target) * (0.8 + b.rand() * 0.4));
  if (ok) {
    target.troops = Math.max(0, target.troops - dmg);
    push(b, ev, { kind: "fire", from: u.key, to: target.key, damage: dmg, troops: target.troops, ok });
    checkRout(b, target, ev);
  } else {
    const back = Math.round(dmg * GRID.fire.backfire);
    u.troops = Math.max(0, u.troops - back);
    push(b, ev, { kind: "fire", from: u.key, to: u.key, damage: back, troops: u.troops, ok });
    checkRout(b, u, ev);
  }
  checkEnd(b, ev);
  return ev;
}

/** 대기: 다음 차례까지 덜 다친다 */
export function guard(b: Battle, u: GridUnit): GridEvent[] {
  if (b.winner || u.acted || u.side !== b.turn) return [];
  u.acted = true; u.moved = true; u.guard = true;
  return [{ kind: "guard", unit: u.key }];
}

/** 퇴각: 공격 쪽이 물러난다 (살아남은 병사는 돌아간다) */
export function retreat(b: Battle): GridEvent[] {
  if (b.winner) return [];
  b.retreated = true;
  b.winner = "def";
  const ev: GridEvent[] = [];
  push(b, ev, { kind: "end", winner: "def" });
  return ev;
}

function startDay(b: Battle, ev: GridEvent[]) {
  b.day++;
  b.turn = "atk";
  push(b, ev, { kind: "day", day: b.day });
  if (b.day === WAR.betrayDay) for (const u of alive(b, "def")) {
    if (u.officer && b.setup.betrayers.includes(u.officer)) {
      u.side = "atk"; b.betrayed.push(u.officer); push(b, ev, { kind: "betray", unit: u.key });
    }
  }
  startPhase(b, "atk", ev);
  checkEnd(b, ev);
}

function startPhase(b: Battle, side: Side, ev: GridEvent[]) {
  b.turn = side;
  for (const u of alive(b, side)) { u.moved = false; u.acted = false; u.guard = false; }
  push(b, ev, { kind: "phase", side });
}

/** 차례 끝: 공격 → 지키기, 지키기 → 다음 날 (군량·날짜 확인) */
export function endTurn(b: Battle): GridEvent[] {
  const ev: GridEvent[] = [];
  if (b.winner) return ev;
  if (b.turn === "atk") { startPhase(b, "def", ev); return ev; }
  // 하루 끝: 군량
  b.food -= (alive(b, "atk").reduce((n, u) => n + u.troops, 0) / 100) * MILITARY.foodPer100PerDay;
  if (b.food < 0) {
    push(b, ev, { kind: "hungry" });
    for (const u of alive(b, "atk")) { u.out = true; push(b, ev, { kind: "rout", unit: u.key }); }
    checkEnd(b, ev);
    return ev;
  }
  if (b.day >= GRID.maxDays) { b.winner = "def"; push(b, ev, { kind: "end", winner: "def" }); return ev; }
  startDay(b, ev);
  return ev;
}

/* ---------- 컴퓨터 ---------- */

/** 목표 칸까지 거리 (유닛 무시, 그 쪽 이동 비용) */
function distanceMap(b: Battle, side: Side, tx: number, ty: number): Map<number, number> {
  const best = new Map<number, number>([[key(tx, ty), 0]]);
  const q: [number, number, number][] = [[tx, ty, 0]];
  while (q.length) {
    q.sort((a, c) => a[2] - c[2]);
    const [x, y, c] = q.shift()!;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny)) continue;
      const nc = c + stepCost(b, side, x, y);
      if (b.map[ny][nx] === "rock" || nc >= (best.get(key(nx, ny)) ?? Infinity)) continue;
      best.set(key(nx, ny), nc); q.push([nx, ny, nc]);
    }
  }
  return best;
}

type Plan = { x: number; y: number; act: "attack" | "fire" | "guard" | "none"; target?: GridUnit; score: number };

/** 한 부대가 할 일을 고른다 */
function planFor(b: Battle, u: GridUnit): Plan {
  const reach = reachable(b, u);
  const [kx, ky] = GRID.keep;
  // 공격 쪽: 본성에 닿으면 바로 들어간다
  if (u.side === "atk" && reach.has(key(kx, ky))) return { x: kx, y: ky, act: "none", score: 1e9 };
  let best: Plan = { x: u.x, y: u.y, act: "guard", score: -1 };
  const toKeep = distanceMap(b, u.side, kx, ky);
  for (const [k] of reach) {
    const [x, y] = cellOf(k);
    // 지키는 쪽은 성 밖으로 나가지 않는다
    if (u.side === "def" && x < GRID.wallX) continue;
    // 본성에 앉은 부대는 자리를 비우지 않는다
    if (u.side === "def" && u.x === kx && u.y === ky && (x !== kx || y !== ky)) continue;
    const ghost = { ...u, x, y };
    const place = u.side === "def" ? (1 - terrainTaken(b, ghost)) * 400 : TERRAIN[b.map[y][x]].taken < 1 ? 30 : 0;
    for (const f of meleeTargets(b, u, x, y)) {
      const dmg = hitDamage(b, ghost, f);
      const back = f.troops - dmg > f.start * WAR.routAt ? hitDamage(b, f, ghost, true) : 0;
      const score = dmg - back * 0.6 + (f.troops - dmg <= f.start * WAR.routAt ? 800 : 0) + place;
      if (score > best.score) best = { x, y, act: "attack", target: f, score };
    }
    for (const f of fireTargets(b, u, x, y)) {
      const c = fireChance(u, f), dmg = fireDamage(b, u, f);
      const score = c * dmg - (1 - c) * dmg * GRID.fire.backfire + place;
      if (score > best.score) best = { x, y, act: "fire", target: f, score };
    }
  }
  if (best.act !== "guard") return best;
  // 칠 적이 없으면: 공격 쪽은 본성 쪽으로, 지키는 쪽은 본성 곁을 지킨다
  if (u.side === "atk") {
    let pick = best, bestD = toKeep.get(key(u.x, u.y)) ?? 99;
    for (const [k] of reach) {
      const d = toKeep.get(k) ?? 99;
      if (d < bestD) { bestD = d; const [x, y] = cellOf(k); pick = { x, y, act: "guard", score: 0 }; }
    }
    return pick;
  }
  // 지키는 쪽: 본성이 비었으면 들어가 앉는다
  if (!unitAt(b, kx, ky) && reach.has(key(kx, ky))) return { x: kx, y: ky, act: "guard", score: 0 };
  return best;
}

/** 컴퓨터 차례: 그 쪽 부대를 하나씩 움직인다 */
export function aiTurn(b: Battle): GridEvent[] {
  const ev: GridEvent[] = [];
  const side = b.turn;
  // 본성을 지키는 쪽: 본성이 비었고 공격 쪽이 가까우면 가장 가까운 부대가 먼저 들어간다
  const order = alive(b, side).sort((a, c) => c.troops - a.troops);
  if (side === "def" && !unitAt(b, ...GRID.keep)) {
    const near = order.filter(u => reachable(b, u).has(key(...GRID.keep)));
    if (near.length) { order.splice(order.indexOf(near[0]), 1); order.unshift(near[0]); }
  }
  for (const u of order) {
    if (b.winner) break;
    if (u.out || u.side !== side) continue;
    let p = planFor(b, u);
    if (side === "def" && order[0] === u && !unitAt(b, ...GRID.keep) && reachable(b, u).has(key(...GRID.keep))) {
      // 본성으로 들어가서 칠 수 있으면 친다
      const ghost = { ...u, x: GRID.keep[0], y: GRID.keep[1] };
      const t = meleeTargets(b, u, ghost.x, ghost.y)[0];
      p = { x: ghost.x, y: ghost.y, act: t ? "attack" : "guard", target: t, score: 0 };
    }
    ev.push(...moveUnit(b, u, p.x, p.y));
    if (b.winner) break;
    if (p.act === "attack" && p.target) ev.push(...attack(b, u, p.target));
    else if (p.act === "fire" && p.target) ev.push(...fire(b, u, p.target));
    else if (p.act === "guard") ev.push(...guard(b, u));
  }
  return ev;
}

/* ---------- 결과 ---------- */

export function toReport(b: Battle): WarReport {
  return {
    winner: b.winner ?? "def",
    days: Math.min(b.day, WAR.maxDays),
    units: b.units.map(({ key: k, side, officer, start, troops, tactic, out }) => ({ key: k, side, officer, start, troops, tactic, out })),
    events: b.log,
    duelCaptives: b.duelCaptives,
    betrayed: b.betrayed
  };
}

/** 양쪽 모두 컴퓨터가 두는 칸 지도 전투 (시험·균형 확인용, 계산기 모양) */
export const resolveGridAuto: WarResolver = (setup, rand) => {
  const b = createBattle(setup, rand);
  for (let guardLoop = 0; !b.winner && guardLoop < 200; guardLoop++) {
    aiTurn(b);
    endTurn(b);
  }
  return toReport(b);
};
