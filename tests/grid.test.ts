import { describe, expect, it } from "vitest";
import { GRID } from "../src/data/grid";
import {
  alive, attack, createBattle, endTurn, fire, fireTargets, guard, meleeTargets, moveUnit, reachable, resolveGridAuto, retreat, toReport, unitOf
} from "../src/rules/grid";
import { makeRandom } from "../src/rules/random";
import { newGame } from "../src/rules/state";
import { applyWar, makeWarSetup, type UnitSetup } from "../src/rules/war";

const s0 = newGame("liubei", 0);
const s = { ...s0, cities: { ...s0.cities, xiapi: { ...s0.cities.xiapi, troops: 9000 } } };
const trio = (n: number): UnitSetup[] => [
  { officer: "guanyu", troops: n, tactic: "charge" }, { officer: "zhangfei", troops: n, tactic: "charge" }, { officer: "liubei", troops: n, tactic: "charge" }
];
const winRate = (atk: UnitSetup[], target: "shouchun" | "chenliu") => {
  const setup = makeWarSetup(s, "xiapi", target, atk);
  let wins = 0;
  for (let seed = 1; seed <= 60; seed++) if (resolveGridAuto(setup, makeRandom(seed)).winner === "atk") wins++;
  return wins / 60;
};

describe("칸 지도 전투", () => {
  it("판: 성벽 줄·성문·본성, 처음 자리", () => {
    const b = createBattle(makeWarSetup(s, "xiapi", "chenliu", trio(2000)), makeRandom(1));
    expect(b.map[GRID.keep[1]][GRID.keep[0]]).toBe("keep");
    expect(b.map[GRID.gates[0]][GRID.wallX]).toBe("gate");
    expect(b.map[0][GRID.wallX]).toBe("wall");
    expect(alive(b, "atk").map(u => [u.x, u.y])).toEqual(GRID.atkStart.slice(0, 3));
    expect(b.day).toBe(1);
    expect(b.turn).toBe("atk");
  });

  it("움직이기: 이동력 안에서만, 한 번만", () => {
    const b = createBattle(makeWarSetup(s, "xiapi", "chenliu", trio(2000)), makeRandom(2));
    const u = unitOf(b, "a0");
    expect(reachable(b, u).has(9 + 0 * GRID.cols)).toBe(false); // 너무 멀다
    moveUnit(b, u, 2, 3);
    expect([u.x, u.y]).toEqual([2, 3]);
    moveUnit(b, u, 3, 3);
    expect([u.x, u.y]).toEqual([2, 3]); // 두 번은 못 움직인다
  });

  it("붙어서 치면 피해와 맞받아치기, 대기하면 덜 다친다", () => {
    const b = createBattle(makeWarSetup(s, "xiapi", "chenliu", trio(2000)), makeRandom(3));
    const a = unitOf(b, "a0"), d = unitOf(b, "d0");
    a.x = d.x - 1; a.y = d.y;
    expect(meleeTargets(b, a)).toContain(d);
    const before = [a.troops, d.troops];
    const ev = attack(b, a, d);
    expect(ev.some(e => e.kind === "hit" || e.kind === "duel")).toBe(true);
    expect(d.troops + a.troops).toBeLessThan(before[0] + before[1]);
    expect(a.acted).toBe(true);
    // 대기
    const g = unitOf(b, "a1");
    guard(b, g);
    expect(g.guard).toBe(true);
  });

  it("화계는 지력 60 이상, 두 칸까지", () => {
    const b = createBattle(makeWarSetup(s, "xiapi", "chenliu", [{ officer: "zhangfei", troops: 2000, tactic: "charge" }, { officer: "jianyong", troops: 2000, tactic: "fire" }]), makeRandom(4));
    const zf = unitOf(b, "a0"), jy = unitOf(b, "a1"), d = unitOf(b, "d0");
    zf.x = d.x - 2; zf.y = d.y; jy.x = d.x - 2; jy.y = d.y + 1 === GRID.rows ? d.y - 1 : d.y + 1;
    expect(fireTargets(b, zf)).toEqual([]); // 장비는 지력이 낮다
    jy.y = d.y; jy.x = d.x - 2; zf.x = 0;
    expect(fireTargets(b, jy)).toContain(d);
    const ev = fire(b, jy, d);
    expect(ev.some(e => e.kind === "fire")).toBe(true);
  });

  it("본성에 들어가면 함락, 퇴각하면 실패", () => {
    const b = createBattle(makeWarSetup(s, "xiapi", "chenliu", trio(2000)), makeRandom(5));
    const keepUnit = alive(b, "def").find(u => u.x === GRID.keep[0] && u.y === GRID.keep[1])!;
    keepUnit.out = true;
    const a = unitOf(b, "a0");
    a.x = GRID.keep[0] - 1; a.y = GRID.keep[1];
    for (const u of alive(b, "def")) if (Math.abs(u.x - a.x) + Math.abs(u.y - a.y) <= 1) u.x = 11, u.y = 0;
    moveUnit(b, a, GRID.keep[0], GRID.keep[1]);
    expect(b.winner).toBe("atk");
    const b2 = createBattle(makeWarSetup(s, "xiapi", "chenliu", trio(2000)), makeRandom(6));
    retreat(b2);
    expect(b2.winner).toBe("def");
    const r = applyWar(s, b2.setup, toReport(b2), makeRandom(1));
    expect(r.captured).toBe(false);
    expect(r.state.cities.xiapi.troops).toBe(9000); // 아무도 안 다쳤으니 모두 돌아온다
  });

  it("날짜가 다 가면 지키는 쪽 승리", () => {
    const b = createBattle(makeWarSetup(s, "xiapi", "chenliu", trio(2000)), makeRandom(7));
    b.food = 1e9;
    for (let i = 0; i < GRID.maxDays * 2 + 2 && !b.winner; i++) endTurn(b);
    expect(b.winner).toBe("def");
    expect(b.day).toBe(GRID.maxDays);
  });

  it("컴퓨터끼리 둬도 끝난다 · 결과를 반영할 수 있다", () => {
    const setup = makeWarSetup(s, "xiapi", "shouchun", trio(1333));
    const rep = resolveGridAuto(setup, makeRandom(11));
    expect(["atk", "def"]).toContain(rep.winner);
    expect(rep.days).toBeLessThanOrEqual(GRID.maxDays);
    applyWar(s, setup, rep, makeRandom(1));
  });

  it("균형 (대략): 명장 셋 4000은 빈 땅을 대체로 이기고, 2000이면 어렵고, 진류는 못 이긴다", () => {
    const strong = winRate(trio(1333), "shouchun"), weak = winRate(trio(667), "shouchun"), chen = winRate(trio(1333), "chenliu");
    console.log("grid win rates", strong, weak, chen);
    expect(strong).toBeGreaterThan(0.6);
    expect(weak).toBeLessThan(strong);
    expect(chen).toBeLessThan(0.25);
  });
});
