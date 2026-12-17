import { describe, expect, it } from "vitest";
import { AI } from "../src/data/ai";
import { DIPLO } from "../src/data/diplomacy";
import { aiLordMonth } from "../src/rules/ai";
import { atPeace, breakPact, diploTargets, gift, pactChance, propose } from "../src/rules/diplomacy";
import { poachTargets } from "../src/rules/personnel";
import { plotTargets } from "../src/rules/plots";
import { makeRandom } from "../src/rules/random";
import { loadGame, SAVE_KEY, type Storage } from "../src/rules/save";
import { endMonth, newGame, type GameState } from "../src/rules/state";
import { warTargets } from "../src/rules/war";

const win = () => 0, lose = () => 0.999;
const city = (s: GameState, c: keyof GameState["cities"], patch: Partial<GameState["cities"]["xiapi"]>) =>
  ({ ...s, cities: { ...s.cities, [c]: { ...s.cities[c], ...patch } } });

describe("외교", () => {
  it("선물: 금을 내고 신뢰가 오른다", () => {
    const s = newGame("liubei", 0);
    const r = gift(s, "xiapi", "jianyong", "caocao");
    expect(r.state.diplomacy.caocao.trust).toBe(s.diplomacy.caocao.trust + DIPLO.gift.trust);
    expect(r.state.cities.xiapi.gold).toBe(s.cities.xiapi.gold - DIPLO.gift.gold);
    expect(r.state.officers.jianyong.acted).toBe(true);
  });

  it("매력·신뢰가 높을수록 쉽고, 동맹이 휴전보다 어렵다", () => {
    const s = newGame("liubei", 0);
    expect(pactChance(s, "truce", "liubei", "caocao")).toBeGreaterThan(pactChance(s, "truce", "zhangfei", "caocao"));
    expect(pactChance(s, "ally", "liubei", "caocao")).toBeLessThan(pactChance(s, "truce", "liubei", "caocao"));
    const trusted = { ...s, diplomacy: { ...s.diplomacy, caocao: { ...s.diplomacy.caocao, trust: 90 } } };
    expect(pactChance(trusted, "truce", "liubei", "caocao")).toBeGreaterThan(pactChance(s, "truce", "liubei", "caocao"));
  });

  it("휴전하면 그 군주 도시는 출진·계략·빼 오기 대상에서 빠진다. 달이 지나면 끝난다", () => {
    const s = newGame("liubei", 0);
    const r = propose(s, "truce", "xiapi", "liubei", "caocao", win);
    expect(r.ok).toBe(true);
    expect(atPeace(r.state, "caocao")).toBe(true);
    expect(warTargets(r.state, "xiapi")).toEqual(["shouchun", "beihai"]);
    expect(plotTargets(r.state, "xiapi")).toEqual([]);
    expect(poachTargets(r.state, "xiapi")).toEqual([]);
    let t = r.state;
    for (let i = 0; i < DIPLO.truce.months; i++) t = endMonth(t);
    expect(atPeace(t, "caocao")).toBe(false);
  });

  it("거절당하면 예물만 쓰고 신뢰가 조금 오른다", () => {
    const s = newGame("liubei", 0);
    const r = propose(s, "ally", "xiapi", "jianyong", "caocao", lose);
    expect(r.ok).toBe(false);
    expect(r.state.diplomacy.caocao.trust).toBe(s.diplomacy.caocao.trust + DIPLO.failTrust);
  });

  it("파기하면 다시 적, 신뢰가 크게 떨어진다", () => {
    const s = propose(newGame("liubei", 0), "ally", "xiapi", "liubei", "caocao", win).state;
    const r = breakPact(s, "caocao");
    expect(atPeace(r.state, "caocao")).toBe(false);
    expect(r.state.diplomacy.caocao.trust).toBeLessThan(s.diplomacy.caocao.trust);
  });

  it("동맹 중인 컴퓨터 군주는 플레이어를 치지 않는다", () => {
    let s = city(newGame("liubei", 0), "chenliu", { troops: 50000 });
    s = city(s, "xuchang", { troops: 99999 }); s = city(s, "ye", { troops: 99999 }); s = city(s, "pingyuan", { troops: 99999 });
    s = { ...s, turn: AI.peaceMonths };
    expect(aiLordMonth(s, "caocao", makeRandom(3)).wars.length).toBe(1);
    const allied = propose(s, "ally", "xiapi", "liubei", "caocao", win).state;
    const r = aiLordMonth(allied, "caocao", makeRandom(3));
    expect(r.wars).toEqual([]);
    expect(r.state.diplomacy).toEqual(allied.diplomacy); // 외교 관계는 그대로 돌아온다
  });

  it("외교 상대는 살아 있는 다른 군주. 4판 저장에는 처음 관계가 붙는다", () => {
    expect(diploTargets(newGame("liubei", 0))).toEqual(["dongzhuo", "yuanshao", "caocao", "sunjian", "gongsunzan", "liubiao", "yuanshu", "madeng", "liuzhang"]);
    const m = new Map<string, string>();
    const st: Storage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } };
    const { diplomacy: _d, ...v4 } = newGame("liubei", 0);
    st.setItem(SAVE_KEY, JSON.stringify({ version: 4, state: v4 }));
    expect(loadGame(st)!.diplomacy.caocao.trust).toBe(30);
  });
});
