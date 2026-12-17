import { describe, expect, it } from "vitest";
import { DOMESTIC } from "../src/data/domestic";
import { canDomestic, domestic, domesticGain, move, moveTargets } from "../src/rules/domestic";
import { newGame, type GameState } from "../src/rules/state";

const take = (s: GameState): GameState => ({ ...s, cities: { ...s.cities, shouchun: { ...s.cities.shouchun, owner: "liubei" } } });

describe("내정", () => {
  it("정치가 높을수록 많이 오르고, 금이 든다. 맡은 장수는 행동 완료", () => {
    const s = newGame("liubei", 0);
    expect(domesticGain("farm", "liubei")).toBeGreaterThan(domesticGain("farm", "zhangfei"));
    const r = domestic(s, "xiapi", "farm", "liubei");
    expect(r.state.cities.xiapi.farm).toBe(s.cities.xiapi.farm + domesticGain("farm", "liubei"));
    expect(r.state.cities.xiapi.gold).toBe(s.cities.xiapi.gold - DOMESTIC.farm.gold);
    expect(r.state.officers.liubei.acted).toBe(true);
  });

  it("민심 달래기는 매력, 식량이 든다", () => {
    const s = newGame("liubei", 0);
    const r = domestic(s, "xiapi", "heart", "liubei");
    expect(r.state.cities.xiapi.heart).toBe(Math.min(100, s.cities.xiapi.heart + domesticGain("heart", "liubei")));
    expect(r.state.cities.xiapi.food).toBe(s.cities.xiapi.food - DOMESTIC.heart.food);
  });

  it("금이 없거나 최고면 못 한다", () => {
    const s = newGame("liubei", 0);
    expect(canDomestic({ ...s, cities: { ...s.cities, xiapi: { ...s.cities.xiapi, gold: 0 } } }, "xiapi", "trade")).toContain("금");
    expect(canDomestic({ ...s, cities: { ...s.cities, xiapi: { ...s.cities.xiapi, wall: 100 } } }, "xiapi", "wall")).toContain("최고");
  });
});

describe("이동", () => {
  it("길로 이어진 내 도시로만", () => {
    expect(moveTargets(newGame("liubei", 0), "xiapi")).toEqual([]);
    expect(moveTargets(take(newGame("liubei", 0)), "xiapi")).toEqual(["shouchun"]);
  });

  it("장수와 병력·금·식량을 옮기고, 태수를 다시 정한다", () => {
    const s = take(newGame("liubei", 0));
    const r = move(s, "xiapi", "shouchun", ["guanyu", "zhangfei"], { troops: 2000, gold: 100, food: 1000 });
    expect(r.ok).toBe(true);
    expect(r.state.officers.guanyu).toMatchObject({ city: "shouchun", acted: true });
    expect(r.state.cities.xiapi.troops).toBe(s.cities.xiapi.troops - 2000);
    expect(r.state.cities.shouchun.troops).toBe(s.cities.shouchun.troops + 2000);
    expect(r.state.cities.shouchun.gold).toBe(s.cities.shouchun.gold + 100);
    expect(r.state.cities.shouchun.governor).toBe("guanyu"); // 능력 합이 가장 높은 장수
    expect(r.state.cities.xiapi.governor).toBe("liubei");    // 군주가 남아 있으면 군주
  });

  it("가진 것보다 많이는 못 옮기고, 장수 없이는 못 옮긴다", () => {
    const s = take(newGame("liubei", 0));
    expect(move(s, "xiapi", "shouchun", ["guanyu"], { troops: 999999, gold: 0, food: 0 }).state.cities.xiapi.troops).toBe(0);
    expect(move(s, "xiapi", "shouchun", [], { troops: 10, gold: 0, food: 0 }).ok).toBe(false);
  });
});
