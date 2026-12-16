import { describe, expect, it } from "vitest";
import { CITIES, CITY_IDS } from "../src/data/cities";
import { LORD_IDS, LORDS } from "../src/data/lords";
import { OFFICER_IDS, OFFICERS } from "../src/data/officers";
import { ECON } from "../src/data/rules";
import { citiesOf, dateOf, endMonth, lordTotals, newGame, officersIn, officersOf } from "../src/rules/state";
import { loadGame, saveGame, type Storage } from "../src/rules/save";

describe("데이터", () => {
  it("길은 양쪽에 다 적혀 있고, 모든 도시가 이어져 있다", () => {
    for (const c of CITY_IDS) for (const n of CITIES[c].roads) expect(CITIES[n].roads).toContain(c);
    const seen = new Set(["luoyang"]);
    const queue = ["luoyang" as const] as string[];
    while (queue.length) for (const n of CITIES[queue.shift() as keyof typeof CITIES].roads) if (!seen.has(n)) { seen.add(n); queue.push(n); }
    expect(seen.size).toBe(CITY_IDS.length);
  });

  it("군주마다 자기 장수가 있고, 장수가 있는 도시는 그 군주 땅이다", () => {
    for (const l of LORD_IDS) {
      expect(OFFICERS[LORDS[l].officer].lord).toBe(l);
      for (const id of OFFICER_IDS) if (OFFICERS[id].lord === l) expect(LORDS[l].cities).toContain(OFFICERS[id].city);
    }
    expect(new Set(OFFICER_IDS).size).toBe(OFFICER_IDS.length);
  });
});

describe("게임 상태", () => {
  it("새 게임: 190년 1월, 군주 도시·태수·장수", () => {
    const s = newGame("caocao", 0);
    expect(dateOf(s.turn).text).toBe("190년 1월");
    expect(citiesOf(s, "caocao")).toEqual(["chenliu"]);
    expect(s.cities.chenliu.governor).toBe("caocao");
    expect(officersIn(s, "chenliu")).toContain("xunyu");
    expect(s.cities.xuchang.owner).toBeNull();
    expect(s.officers.guojia.found).toBe(false); // 재야는 아직 못 찾음
    expect(officersOf(s, "liubei")).toEqual(["liubei", "guanyu", "zhangfei", "jianyong"]);
    expect(s.officers.guanyu.loyalty).toBe(100); // 인연
  });

  it("다음 달: 금이 상업만큼 들어오고, 병사가 식량을 먹는다. 가을엔 수확", () => {
    const s = newGame("caocao", 0);
    const t = endMonth(s);
    const c0 = s.cities.chenliu, c1 = t.cities.chenliu;
    expect(c1.gold).toBe(c0.gold + c0.trade * ECON.goldPerTrade);
    expect(c1.food).toBe(c0.food - Math.ceil(c0.troops / 100));
    expect(t.cities.xuchang.gold).toBe(s.cities.xuchang.gold); // 공백지는 그대로
    // 8월 → 9월: 수확 (농업 × 인구 × 2) − 병사 식량
    let u = s;
    for (let i = 0; i < 7; i++) u = endMonth(u);
    expect(dateOf(u.turn).month).toBe(8);
    const v = endMonth(u);
    const c = u.cities.chenliu;
    expect(v.cities.chenliu.food - c.food).toBe(c.farm * c.people * ECON.foodPerFarm - Math.ceil(c.troops / 100));
  });

  it("식량이 바닥나면 병사가 줄어든다", () => {
    const s = newGame("caocao", 0);
    const hungry = { ...s, cities: { ...s.cities, chenliu: { ...s.cities.chenliu, food: 0 } } };
    expect(endMonth(hungry).cities.chenliu.troops).toBeLessThan(s.cities.chenliu.troops);
  });

  it("세력 합계", () => {
    const t = lordTotals(newGame("yuanshao", 0), "yuanshao");
    expect(t.cities).toBe(2);
    expect(t.troops).toBe(CITIES.nanpi.start.troops + CITIES.ye.start.troops);
  });

  it("저장하고 다시 읽는다", () => {
    const m = new Map<string, string>();
    const st: Storage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } };
    const s = endMonth(newGame("sunjian", 1));
    saveGame(st, s);
    expect(loadGame(st)).toEqual(s);
  });
});
