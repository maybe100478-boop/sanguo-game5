import { describe, expect, it } from "vitest";
import { MILITARY } from "../src/data/war";
import { draft, draftCost, train, trainGain } from "../src/rules/military";
import { makeRandom } from "../src/rules/random";
import { citiesOf, newGame, type GameState } from "../src/rules/state";
import {
  applyWar, canMarch, defenderUnits, makeWarSetup, prisonersOf, recruitPrisoner, releasePrisoner, resolveAuto, warTargets, type UnitSetup
} from "../src/rules/war";

const r = () => makeRandom(12345);
const withCity = (s: GameState, c: keyof GameState["cities"], patch: Partial<GameState["cities"]["xiapi"]>) =>
  ({ ...s, cities: { ...s.cities, [c]: { ...s.cities[c], ...patch } } });

describe("징병·훈련", () => {
  it("징병: 금을 내고 병사가 늘고 민심이 조금 준다", () => {
    const s = newGame("liubei", 0);
    const t = draft(s, "xiapi", "jianyong", 1000).state.cities.xiapi;
    expect(t.troops).toBe(s.cities.xiapi.troops + 1000);
    expect(t.gold).toBe(s.cities.xiapi.gold - draftCost(1000));
    expect(t.heart).toBe(s.cities.xiapi.heart - MILITARY.draft.heart);
    expect(draft(s, "xiapi", "jianyong", 5000).ok).toBe(false); // 금 300이라 모자람
  });

  it("훈련: 통솔이 높을수록 많이 오른다", () => {
    const s = newGame("liubei", 0);
    expect(trainGain("guanyu")).toBeGreaterThan(trainGain("jianyong"));
    expect(train(s, "xiapi", "guanyu").state.cities.xiapi.training).toBe(s.cities.xiapi.training + trainGain("guanyu"));
  });
});

describe("출진 준비", () => {
  it("길로 이어진 남의 도시만, 혼란 중이면 못 나간다", () => {
    const s = newGame("liubei", 0);
    expect(warTargets(s, "xiapi")).toEqual(["chenliu", "shouchun", "beihai"]);
    expect(canMarch(s, "xiapi")).toBeNull();
    expect(canMarch(withCity(s, "xiapi", { confused: 1 }), "xiapi")).toContain("혼란");
  });

  it("지키는 쪽: 도시 장수에게 병력을 나누고, 빈 땅은 수비대 하나", () => {
    const s = newGame("liubei", 0);
    const d = defenderUnits(s, "chenliu");
    expect(d.length).toBe(MILITARY.maxUnits);
    expect(d.reduce((n, u) => n + u.troops, 0)).toBeLessThanOrEqual(s.cities.chenliu.troops);
    expect(defenderUnits(s, "shouchun")).toEqual([{ officer: null, troops: s.cities.shouchun.troops, tactic: "defend" }]);
  });
});

describe("자동 전투와 반영", () => {
  const atk = (troops: number): UnitSetup[] => [
    { officer: "guanyu", troops, tactic: "charge" }, { officer: "zhangfei", troops, tactic: "charge" }, { officer: "liubei", troops, tactic: "encircle" }
  ];

  it("큰 병력으로 빈 땅(수춘)을 치면 이기고 점령, 장수가 들어간다", () => {
    const s = withCity(newGame("liubei", 0), "xiapi", { troops: 9000 });
    const setup = makeWarSetup(s, "xiapi", "shouchun", atk(3000));
    const rep = resolveAuto(setup, r());
    expect(rep.winner).toBe("atk");
    const res = applyWar(s, setup, rep, r());
    expect(res.captured).toBe(true);
    expect(res.state.cities.shouchun.owner).toBe("liubei");
    expect(res.state.officers.guanyu.city).toBe("shouchun");
    expect(res.state.cities.xiapi.troops).toBe(0);
    expect(citiesOf(res.state, "liubei")).toEqual(["xiapi", "shouchun"]);
    // 수춘에 숨어 있던 재야(주유)는 포로가 아니다
    expect(res.prisoners).toEqual([]);
    expect(res.state.officers.zhouyu).toMatchObject({ lord: null, captiveOf: null });
  });

  it("작은 병력으로 큰 도시를 치면 지고, 남은 병사가 돌아온다", () => {
    const s = newGame("liubei", 0);
    const setup = makeWarSetup(s, "xiapi", "chenliu", [{ officer: "jianyong", troops: 800, tactic: "defend" }]);
    const rep = resolveAuto(setup, r());
    expect(rep.winner).toBe("def");
    const res = applyWar(s, setup, rep, r());
    expect(res.state.cities.chenliu.owner).toBe("caocao");
    expect(res.state.cities.xiapi.troops).toBeLessThanOrEqual(s.cities.xiapi.troops);
    expect(res.state.officers.jianyong.acted).toBe(true);
  });

  it("같은 준비·같은 난수면 같은 결과", () => {
    const s = withCity(newGame("liubei", 0), "xiapi", { troops: 9000 });
    const setup = makeWarSetup(s, "xiapi", "chenliu", atk(3000));
    expect(resolveAuto(setup, r())).toEqual(resolveAuto(setup, r()));
  });

  it("내통한 장수는 전투 중에 우리 편으로 돌아선다", () => {
    let s = withCity(newGame("liubei", 0), "xiapi", { troops: 9000 });
    s = { ...s, officers: { ...s.officers, xiahoudun: { ...s.officers.xiahoudun, secretTo: "liubei" } } };
    const setup = makeWarSetup(s, "xiapi", "chenliu", atk(3000));
    expect(setup.betrayers).toEqual(["xiahoudun"]);
    const rep = resolveAuto(setup, r());
    expect(rep.betrayed).toEqual(["xiahoudun"]);
    expect(rep.events.some(e => e.kind === "betray")).toBe(true);
    expect(applyWar(s, setup, rep, r()).state.officers.xiahoudun.lord).toBe("liubei");
  });

  it("마지막 도시를 잃으면 그 세력이 무너지고, 진 장수는 포로가 된다", () => {
    let s = newGame("caocao", 0); // 조조로 하비(유비) 공격
    s = withCity(s, "chenliu", { troops: 30000, training: 100 });
    const setup = makeWarSetup(s, "chenliu", "xiapi", [
      { officer: "xiahoudun", troops: 10000, tactic: "charge" }, { officer: "xiahouyuan", troops: 10000, tactic: "charge" }, { officer: "caoren", troops: 10000, tactic: "encircle" }
    ]);
    const rep = resolveAuto(setup, r());
    expect(rep.winner).toBe("atk");
    const res = applyWar(s, setup, rep, r());
    expect(res.lordFell).toBe("liubei");
    expect(prisonersOf(res.state).length).toBeGreaterThan(0); // 달아날 곳이 없으니 모두 포로
    expect(citiesOf(res.state, "liubei")).toEqual([]);
  });
});

describe("포로", () => {
  it("등용하면 우리 장수, 풀어 주면 원래 군주에게 돌아가거나 재야", () => {
    let s = newGame("liubei", 0);
    s = { ...s, officers: { ...s.officers, yuejin: { ...s.officers.yuejin, captiveOf: "liubei", city: "xiapi" } } };
    expect(prisonersOf(s)).toEqual(["yuejin"]);
    const ok = recruitPrisoner(s, "yuejin", () => 0);
    expect(ok.state.officers.yuejin).toMatchObject({ lord: "liubei", captiveOf: null });
    const back = releasePrisoner(s, "yuejin");
    expect(back.officers.yuejin).toMatchObject({ lord: "caocao", city: "chenliu", captiveOf: null });
  });
});
