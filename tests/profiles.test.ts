import { describe, expect, it } from "vitest";
import { OFFICER_IDS } from "../src/data/officers";
import { ITEMS, PROFILES, SKILLS } from "../src/data/profiles";
import { domesticGain } from "../src/rules/domestic";
import { trainGain } from "../src/rules/military";
import { defenseInt, plotChance } from "../src/rules/plots";
import { newGame } from "../src/rules/state";

describe("장수 카드 정보와 특기", () => {
  it("모든 장수에게 태어난 해·성별·설명·특기가 있고, 보물은 있는 것만", () => {
    for (const id of OFFICER_IDS) {
      const p = PROFILES[id];
      expect(p, id).toBeTruthy();
      expect(p.born).toBeGreaterThan(130);
      expect(p.born).toBeLessThan(190);
      expect(p.desc.length).toBeGreaterThan(5);
      expect(SKILLS[p.skill]).toBeTruthy();
      if (p.item) expect(ITEMS[p.item]).toBeTruthy();
    }
    expect(Object.keys(PROFILES).length).toBe(OFFICER_IDS.length);
  });

  it("농정: 개간 +50% / 연병: 훈련 +50%", () => {
    // 순욱(농정, 정치 97) vs 같은 정치라고 치면: 기본 2 + 97/15 = 8 → 12
    expect(domesticGain("farm", "xunyu")).toBe(Math.floor((2 + Math.floor(97 / 15)) * 1.5));
    expect(domesticGain("wall", "xunyu")).toBe(3 + Math.floor(97 / 20)); // 성벽에는 안 붙는다
    expect(trainGain("dongzhuo")).toBe(Math.floor((4 + Math.floor(80 / 12)) * 1.5));
  });

  it("신산: 계략 +10%, 간파: 지키는 도시 지력 +10", () => {
    const s = newGame("liubei", 0);
    // 진류 머리: 조조(95) / 순욱(95) — 간파 없음. 업에는 저수(91, 간파) → 101
    expect(defenseInt(s, "ye")).toBe(91 + 10);
    const caoAsAgent = plotChance({ ...s, player: "caocao" }, "arson", "caocao", "xiapi");
    const xunyuAsAgent = plotChance({ ...s, player: "caocao" }, "arson", "xunyu", "xiapi");
    expect(caoAsAgent).toBeGreaterThan(xunyuAsAgent); // 같은 지력 95, 조조는 신산
  });
});
