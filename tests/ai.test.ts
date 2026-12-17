import { describe, expect, it } from "vitest";
import { AI } from "../src/data/ai";
import { aiLordMonth, gameEnd, runAI } from "../src/rules/ai";
import { makeRandom } from "../src/rules/random";
import { citiesOf, endMonth, newGame, type GameState } from "../src/rules/state";

const city = (s: GameState, c: keyof GameState["cities"], patch: Partial<GameState["cities"]["xiapi"]>) =>
  ({ ...s, cities: { ...s.cities, [c]: { ...s.cities[c], ...patch } } });

describe("컴퓨터 군주", () => {
  it("이길 만한 이웃 공백지를 친다 (조조 → 허창)", () => {
    const s = city(newGame("liubei", 0), "chenliu", { troops: 20000 });
    const r = aiLordMonth(s, "caocao", makeRandom(3));
    expect(r.news.some(n => n.includes("허창"))).toBe(true);
    expect(r.state.player).toBe("liubei"); // 자리는 되돌린다
  });

  it("처음 몇 달은 플레이어를 공격하지 않는다", () => {
    let s = city(newGame("liubei", 0), "chenliu", { troops: 50000 });
    s = city(s, "xuchang", { troops: 99999 }); s = city(s, "ye", { troops: 99999 }); s = city(s, "pingyuan", { troops: 99999 }); // 다른 이웃은 너무 세게
    const early = aiLordMonth(s, "caocao", makeRandom(3));
    expect(early.wars).toEqual([]);
    const late = aiLordMonth({ ...s, turn: AI.peaceMonths }, "caocao", makeRandom(3));
    expect(late.wars.length).toBe(1);
    expect(late.wars[0].setup.city).toBe("xiapi");
  });

  it("병력이 모자라면 징병한다", () => {
    const s = city(newGame("liubei", 0), "changsha", { troops: 500, gold: 2000 });
    const r = aiLordMonth(s, "sunjian", makeRandom(1));
    expect(r.state.cities.changsha.troops).toBeGreaterThan(500);
  });

  it("플레이어 장수는 컴퓨터가 움직이지 않는다 (계략을 맞을 수는 있다)", () => {
    const s = newGame("liubei", 0);
    const r = runAI(s, makeRandom(9));
    for (const id of ["liubei", "guanyu", "zhangfei", "jianyong"]) expect(r.state.officers[id].acted).toBe(false);
    expect(r.state.player).toBe("liubei");
  });

  it("1년을 돌려도 깨지지 않고, 플레이어 몫을 빼면 같은 시드는 같은 결과", () => {
    let a = newGame("liubei", 0), b = newGame("liubei", 0);
    const ra = makeRandom(42), rb = makeRandom(42);
    for (let m = 0; m < 12; m++) { a = endMonth(runAI(a, ra).state); b = endMonth(runAI(b, rb).state); }
    expect(a).toEqual(b);
    expect(citiesOf(a, "dongzhuo").length + citiesOf(a, "yuanshao").length).toBeGreaterThan(0);
  });

  it("끝: 도시가 없으면 패배, 다른 군주가 다 사라지면 천하통일", () => {
    const s = newGame("liubei", 0);
    expect(gameEnd(s)).toBeNull();
    const none = Object.fromEntries(Object.entries(s.cities).map(([k, v]) => [k, { ...v, owner: v.owner === "liubei" ? null : v.owner }]));
    expect(gameEnd({ ...s, cities: none as GameState["cities"] })).toBe("lose");
    const all = Object.fromEntries(Object.entries(s.cities).map(([k, v]) => [k, { ...v, owner: v.owner ? "liubei" : null }]));
    expect(gameEnd({ ...s, cities: all as GameState["cities"] })).toBe("win");
  });
});
