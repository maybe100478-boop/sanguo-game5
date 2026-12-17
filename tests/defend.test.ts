import { describe, expect, it } from "vitest";
import { AI } from "../src/data/ai";
import { aiLordMonth, pendingSetup, resolvePendingAuto } from "../src/rules/ai";
import { makeRandom } from "../src/rules/random";
import { newGame, type GameState } from "../src/rules/state";
import { applyWar, type WarReport } from "../src/rules/war";

const city = (s: GameState, c: keyof GameState["cities"], patch: Partial<GameState["cities"]["xiapi"]>) =>
  ({ ...s, cities: { ...s.cities, [c]: { ...s.cities[c], ...patch } } });

/** 조조가 하비(플레이어)만 칠 수 있는 판 */
const ready = () => {
  let s = city(newGame("liubei", 0), "chenliu", { troops: 50000 });
  s = city(s, "xuchang", { troops: 99999 }); s = city(s, "ye", { troops: 99999 }); s = city(s, "pingyuan", { troops: 99999 });
  return { ...s, turn: AI.peaceMonths };
};

describe("내 도시 지키기", () => {
  it("미루기: 내 도시로 쳐들어오는 싸움은 바로 끝내지 않고 남겨 둔다", () => {
    const s = ready();
    const r = aiLordMonth(s, "caocao", makeRandom(3), true);
    expect(r.pending).toEqual([{ lord: "caocao", from: "chenliu", target: "xiapi" }]);
    expect(r.wars).toEqual([]);
    expect(r.state.cities.xiapi).toEqual(s.cities.xiapi); // 아직 아무 일 없음
  });

  it("남긴 싸움을 지금 상태로 준비하고, 자동 전투로 끝낼 수 있다", () => {
    const s = ready();
    const setup = pendingSetup(s, { lord: "caocao", from: "chenliu", target: "xiapi" })!;
    expect(setup.attacker).toBe("caocao");
    expect(setup.defender).toBe("liubei");
    expect(setup.atk.length).toBeGreaterThan(0);
    expect(setup.atk.some(u => u.officer === "caocao")).toBe(false); // 군주는 안 나온다
    const r = resolvePendingAuto(s, setup, makeRandom(1));
    expect(r.war.text[0]).toContain("하비");
    expect(r.state.player).toBe("liubei");
  });

  it("그 사이 상황이 바뀌면 (도시 주인이 바뀌면) 싸움은 없다", () => {
    const s = city(ready(), "xiapi", { owner: "yuanshu" });
    expect(pendingSetup(s, { lord: "caocao", from: "chenliu", target: "xiapi" })).toBeNull();
  });

  it("지켜 내면 일기토에서 잡은 공격 쪽 장수는 내 포로", () => {
    const s = ready();
    const setup = pendingSetup(s, { lord: "caocao", from: "chenliu", target: "xiapi" })!;
    const victim = setup.atk[0].officer!;
    const report: WarReport = {
      winner: "def", days: 5, duelCaptives: [victim], betrayed: [], events: [],
      units: [...setup.atk.map((u, i) => ({ key: `a${i}`, side: "atk" as const, officer: u.officer, start: u.troops, troops: u.officer === victim ? 0 : u.troops, tactic: u.tactic, out: u.officer === victim })),
        ...setup.def.map((u, i) => ({ key: `d${i}`, side: "def" as const, officer: u.officer, start: u.troops, troops: u.troops, tactic: u.tactic, out: false }))]
    };
    const r = applyWar(s, setup, report, makeRandom(1));
    expect(r.state.officers[victim].captiveOf).toBe("liubei");
    expect(r.prisoners).toContain(victim);
  });
});
