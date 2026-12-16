import { describe, expect, it } from "vitest";
import { PLOT, PLOT_EFFECT } from "../src/data/plots";
import { defenseInt, plotChance, plotOfficers, plotTargets, runPlot } from "../src/rules/plots";
import { endMonth, newGame } from "../src/rules/state";

const win = () => 0, lose = () => 0.999;
const s0 = () => newGame("liubei", 0); // 하비 ↔ 진류(조조), 수춘(공백지)

describe("계략", () => {
  it("이웃 적 도시만 노릴 수 있고, 상대 도시의 머리는 가장 높은 지력", () => {
    const s = s0();
    expect(plotTargets(s, "xiapi")).toEqual(["chenliu"]);
    expect(defenseInt(s, "chenliu")).toBe(95); // 조조·순욱
    expect(plotOfficers(s, "chenliu")).not.toContain("caocao");
  });

  it("지력이 높을수록, 경계 중이 아닐수록 잘 된다", () => {
    const s = s0();
    expect(plotChance(s, "arson", "jianyong", "chenliu")).toBeGreaterThan(plotChance(s, "arson", "zhangfei", "chenliu"));
    const alert = { ...s, cities: { ...s.cities, chenliu: { ...s.cities.chenliu, alert: 2 } } };
    expect(plotChance(alert, "arson", "jianyong", "chenliu")).toBeLessThan(plotChance(s, "arson", "jianyong", "chenliu"));
  });

  it("이간: 적 장수 충성이 떨어진다. 금이 들고 보낸 장수는 행동 완료", () => {
    const s = s0();
    const r = runPlot(s, "rift", "xiapi", "jianyong", "chenliu", win, "yuejin");
    expect(r.ok).toBe(true);
    expect(r.state.officers.yuejin.loyalty).toBeLessThan(s.officers.yuejin.loyalty);
    expect(r.state.cities.xiapi.gold).toBe(s.cities.xiapi.gold - PLOT.gold);
    expect(r.state.officers.jianyong.acted).toBe(true);
  });

  it("선동: 민심 하락, 너무 낮으면 반란으로 병사가 흩어진다", () => {
    const s = s0();
    const r = runPlot(s, "incite", "xiapi", "jianyong", "chenliu", win);
    expect(r.state.cities.chenliu.heart).toBeLessThan(s.cities.chenliu.heart);
    const low = { ...s, cities: { ...s.cities, chenliu: { ...s.cities.chenliu, heart: 20 } } };
    const r2 = runPlot(low, "incite", "xiapi", "jianyong", "chenliu", win);
    expect(r2.state.cities.chenliu.troops).toBeLessThan(s.cities.chenliu.troops);
  });

  it("방화: 식량과 금이 탄다 / 헛소문: 혼란과 훈련 하락", () => {
    const s = s0();
    const a = runPlot(s, "arson", "xiapi", "jianyong", "chenliu", win).state.cities.chenliu;
    expect(a.food).toBeLessThan(s.cities.chenliu.food);
    expect(a.gold).toBeLessThan(s.cities.chenliu.gold);
    const r = runPlot(s, "rumor", "xiapi", "jianyong", "chenliu", win).state;
    expect(r.cities.chenliu.confused).toBeGreaterThan(0);
    expect(r.cities.chenliu.training).toBe(s.cities.chenliu.training - PLOT_EFFECT.rumor.training);
    // 두 달 뒤에는 풀린다
    expect(endMonth(endMonth(r)).cities.chenliu.confused).toBe(0);
  });

  it("내통: 몰래 약속이 남는다", () => {
    const r = runPlot(s0(), "betray", "xiapi", "jianyong", "chenliu", win, "yuejin");
    expect(r.state.officers.yuejin.secretTo).toBe("liubei");
    expect(r.state.officers.yuejin.lord).toBe("caocao"); // 아직은 조조 편
  });

  it("실패하면 가끔 들켜서 상대가 경계한다", () => {
    const r = runPlot(s0(), "arson", "xiapi", "jianyong", "chenliu", (() => { let i = 0; return () => (i++ === 0 ? 0.999 : 0); })());
    expect(r.ok).toBe(false);
    expect(r.state.cities.chenliu.alert).toBe(PLOT.alertMonths);
    expect(runPlot(s0(), "arson", "xiapi", "jianyong", "chenliu", lose).state.cities.chenliu.alert).toBe(0);
  });

  it("금이 모자라면 못 한다", () => {
    const s = s0();
    const poor = { ...s, cities: { ...s.cities, xiapi: { ...s.cities.xiapi, gold: 10 } } };
    expect(runPlot(poor, "arson", "xiapi", "jianyong", "chenliu", win).ok).toBe(false);
  });
});
