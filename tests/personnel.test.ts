import { describe, expect, it } from "vitest";
import { PERSONNEL } from "../src/data/personnel";
import {
  canReward, foundIn, hiddenIn, poach, poachChance, poachTargets, readyOfficers, recruit, recruitChance, reward, search, searchChance
} from "../src/rules/personnel";
import { endMonth, newGame, type GameState } from "../src/rules/state";

/** 늘 이 값을 내는 가짜 난수 (0 = 무조건 성공, 0.999 = 무조건 실패) */
const always = (v: number) => () => v;
const win = always(0), lose = always(0.999);
const at = (s: GameState, id: string, city: GameState["officers"][string]["city"]) =>
  ({ ...s, officers: { ...s.officers, [id]: { ...s.officers[id], city } } });

describe("인사: 탐색", () => {
  it("숨은 재야를 찾으면 찾은 목록으로 옮겨지고, 찾은 장수는 이번 달 행동 완료", () => {
    let s = newGame("liubei", 0);
    s = at(s, "zhaoyun", "xiapi"); // 조운을 하비에 숨겨 둔다
    for (const id of ["mizhu", "sunqian", "dianwei", "chengyu", "zhouyu", "taishici"]) s = at(s, id, "kuaiji"); // 다른 재야는 멀리
    expect(hiddenIn(s, "xiapi")).toEqual(["zhaoyun"]);
    const r = search(s, "xiapi", "jianyong", win);
    expect(r.ok).toBe(true);
    expect(r.who).toBe("zhaoyun");
    expect(foundIn(r.state, "xiapi")).toEqual(["zhaoyun"]);
    expect(r.state.officers.jianyong.acted).toBe(true);
    expect(readyOfficers(r.state, "xiapi")).not.toContain("jianyong");
  });

  it("못 찾으면 가끔 금을 줍거나 빈손", () => {
    const s = newGame("liubei", 0);
    const r = search(s, "xiapi", "jianyong", lose);
    expect(r.ok).toBe(false);
    expect(r.state.cities.xiapi.gold).toBe(s.cities.xiapi.gold);
  });

  it("이 도시와 이웃 도시에 숨은 재야를 찾을 수 있다", () => {
    const s = newGame("liubei", 0); // 하비 ↔ 진류·수춘
    const h = hiddenIn(s, "xiapi");
    expect(h).toEqual(expect.arrayContaining(["mizhu", "sunqian", "dianwei", "zhouyu"]));
    expect(h).not.toContain("zhugeliang"); // 양양은 멀다
  });

  it("지력·매력이 높을수록 잘 찾는다", () => {
    expect(searchChance("liubei")).toBeGreaterThan(searchChance("zhangfei"));
  });

  it("다음 달이 되면 다시 움직일 수 있다", () => {
    const r = search(newGame("liubei", 0), "xiapi", "jianyong", lose);
    expect(readyOfficers(endMonth(r.state), "xiapi")).toContain("jianyong");
  });
});

describe("인사: 등용", () => {
  it("성공하면 우리 장수가 되고, 인연이면 충성 100", () => {
    let s = at(newGame("liubei", 0), "zhaoyun", "xiapi");
    s = search(s, "xiapi", "jianyong", win).state;
    const r = recruit(s, "xiapi", "liubei", "zhaoyun", win);
    expect(r.ok).toBe(true);
    expect(r.state.officers.zhaoyun).toMatchObject({ lord: "liubei", city: "xiapi", loyalty: 100 });
  });

  it("인연이 있으면 등용이 쉽다", () => {
    const s = newGame("liubei", 0);
    expect(recruitChance(s, "jianyong", "zhaoyun")).toBeGreaterThan(recruitChance(s, "jianyong", "weiyan"));
  });

  it("실패하면 재야로 남고, 보낸 장수는 행동 완료", () => {
    const s = newGame("liubei", 0);
    const r = recruit(s, "xiapi", "jianyong", "weiyan", lose);
    expect(r.ok).toBe(false);
    expect(r.state.officers.weiyan.lord).toBeNull();
    expect(r.state.officers.jianyong.acted).toBe(true);
  });
});

describe("인사: 빼 오기", () => {
  it("길로 이어진 적 도시의 장수만, 군주는 빼고", () => {
    const s = newGame("liubei", 0); // 하비 ↔ 진류(조조)
    const t = poachTargets(s, "xiapi");
    expect(t).toContain("xunyu");
    expect(t).not.toContain("caocao");
    expect(t).not.toContain("lubu"); // 낙양은 이웃이 아니다
  });

  it("성공하면 선물 금을 내고 우리 도시로 온다", () => {
    const s = newGame("liubei", 0);
    const r = poach(s, "xiapi", "liubei", "yuejin", win);
    expect(r.ok).toBe(true);
    expect(r.state.officers.yuejin).toMatchObject({ lord: "liubei", city: "xiapi" });
    expect(r.state.cities.xiapi.gold).toBe(s.cities.xiapi.gold - PERSONNEL.poach.gift);
  });

  it("실패하면 선물만 날리고 상대 충성이 오른다", () => {
    const s = newGame("liubei", 0);
    const r = poach(s, "xiapi", "liubei", "yuejin", lose);
    expect(r.ok).toBe(false);
    expect(r.state.officers.yuejin.lord).toBe("caocao");
    expect(r.state.officers.yuejin.loyalty).toBeGreaterThan(s.officers.yuejin.loyalty);
  });

  it("충성이 낮고 의리가 낮을수록 쉽다. 금이 모자라면 못 한다", () => {
    const s = newGame("liubei", 0);
    const low = { ...s, officers: { ...s.officers, yuejin: { ...s.officers.yuejin, loyalty: 30 } } };
    expect(poachChance(low, "liubei", "yuejin")).toBeGreaterThan(poachChance(s, "liubei", "yuejin"));
    expect(poachChance(s, "liubei", "yuejin")).toBeGreaterThan(poachChance(s, "liubei", "xiahoudun")); // 하후돈은 의리 5·인연
    const poor = { ...s, cities: { ...s.cities, xiapi: { ...s.cities.xiapi, gold: 0 } } };
    expect(poach(poor, "xiapi", "liubei", "yuejin", win).ok).toBe(false);
  });
});

describe("인사: 포상", () => {
  it("금을 내고 충성이 오른다. 군주와 충성 100은 안 된다", () => {
    const s = newGame("caocao", 0);
    const r = reward(s, "chenliu", "yuejin");
    expect(r.state.officers.yuejin.loyalty).toBe(Math.min(100, s.officers.yuejin.loyalty + PERSONNEL.reward.loyalty));
    expect(r.state.cities.chenliu.gold).toBe(s.cities.chenliu.gold - PERSONNEL.reward.gold);
    expect(canReward(s, "chenliu", "caocao")).toBe(false);
    expect(canReward(s, "chenliu", "xiahoudun")).toBe(false); // 이미 100
  });
});
