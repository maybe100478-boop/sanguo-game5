import { describe, expect, it } from "vitest";
import { makeRandom } from "../src/rules/random";
import { newGame } from "../src/rules/state";
import { makeWarSetup, resolveAuto, type UnitSetup } from "../src/rules/war";

/** 여러 시드로 돌려 공격 쪽이 이긴 비율 */
function winRate(atk: UnitSetup[], target: "shouchun" | "chenliu", troops = 9000) {
  const s0 = newGame("liubei", 0);
  const s = { ...s0, cities: { ...s0.cities, xiapi: { ...s0.cities.xiapi, troops } } };
  const setup = makeWarSetup(s, "xiapi", target, atk);
  let wins = 0;
  for (let seed = 1; seed <= 100; seed++) if (resolveAuto(setup, makeRandom(seed)).winner === "atk") wins++;
  return wins / 100;
}

describe("전쟁 균형 (대략)", () => {
  const trio = (n: number): UnitSetup[] => [
    { officer: "guanyu", troops: n, tactic: "charge" }, { officer: "zhangfei", troops: n, tactic: "charge" }, { officer: "liubei", troops: n, tactic: "charge" }
  ];
  it("명장 셋이 같은 병력(4000)이면 빈 땅 수비대를 대부분 이긴다", () => {
    expect(winRate(trio(1333), "shouchun")).toBeGreaterThan(0.7);
  });
  it("병력이 절반(2000)이면 성벽 있는 수비대를 이기기 어렵다", () => {
    expect(winRate(trio(667), "shouchun")).toBeLessThan(0.4);
  });
  it("조조의 진류(8000, 장수 7)는 4000으로는 거의 못 이긴다", () => {
    expect(winRate(trio(1333), "chenliu")).toBeLessThan(0.15);
  });
});
