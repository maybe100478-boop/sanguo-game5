// 군사 명령 (순수 규칙): 징병, 훈련. 출진·전투는 war.ts
import type { CityId } from "../data/cities";
import { OFFICERS } from "../data/officers";
import { hasSkill, SKILL_EFFECT as SK } from "../data/profiles";
import { MILITARY as M } from "../data/war";
import { iga } from "./josa";
import type { Outcome } from "./personnel";
import type { GameState } from "./state";

export const draftCost = (amount: number) => (amount / M.draft.per) * M.draft.gold;
export const canDraft = (s: GameState, city: CityId, amount: number) => s.cities[city].gold >= draftCost(amount);

/** 징병: 금으로 병사를 모은다. 민심이 조금 떨어진다. 맡은 장수는 행동 완료 */
export function draft(s: GameState, city: CityId, officer: string, amount: number): Outcome {
  if (!canDraft(s, city, amount)) return { state: s, ok: false, text: `금이 모자란다 (금 ${draftCost(amount)} 필요).` };
  const c = s.cities[city];
  const heart = Math.max(0, c.heart - (amount / M.draft.per) * M.draft.heart);
  // 새 병사가 섞이면 훈련도가 조금 묽어진다
  const training = Math.round((c.training * c.troops + 10 * amount) / (c.troops + amount));
  const state: GameState = {
    ...s,
    cities: { ...s.cities, [city]: { ...c, gold: c.gold - draftCost(amount), troops: c.troops + amount, heart, training } },
    officers: { ...s.officers, [officer]: { ...s.officers[officer], acted: true } }
  };
  return { state, ok: true, who: officer, text: `${iga(OFFICERS[officer].name)} 병사 ${amount}명을 모았다. (금 −${draftCost(amount)}, 민심 ${heart})` };
}

/** 훈련 오름: 특기 「연병」이면 +50% */
export const trainGain = (officer: string) => {
  const g = M.train.base + Math.floor(OFFICERS[officer].lead / M.train.perLead);
  return hasSkill(officer, "drill") ? Math.floor(g * SK.dev) : g;
};

/** 훈련: 통솔이 높을수록 많이 오른다 */
export function train(s: GameState, city: CityId, officer: string): Outcome {
  const c = s.cities[city];
  const training = Math.min(M.train.max, c.training + trainGain(officer));
  const state: GameState = {
    ...s,
    cities: { ...s.cities, [city]: { ...c, training } },
    officers: { ...s.officers, [officer]: { ...s.officers[officer], acted: true } }
  };
  return { state, ok: true, who: officer, text: `${iga(OFFICERS[officer].name)} 병사들을 조련했다. 훈련 ${c.training} → ${training}` };
}
