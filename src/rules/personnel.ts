// 인사 명령 (순수 규칙): 탐색, 등용, 빼 오기, 포상.
// 명령을 맡은 장수는 그 달에 행동 완료가 된다. 결과는 { state, ok, text } 로 돌려준다.
import { CITIES, type CityId } from "../data/cities";
import { LORDS } from "../data/lords";
import { OFFICER_IDS, OFFICERS } from "../data/officers";
import { PERSONNEL as P } from "../data/personnel";
import { hasSkill, SKILL_EFFECT as SK } from "../data/profiles";
import type { Random } from "./random";
import { eulreul, iga } from "./josa";
import { peaceWith, type GameState, type OfficerState } from "./state";

export type Outcome = { state: GameState; ok: boolean; text: string; who?: string };

const clamp = (p: number) => Math.max(P.minChance, Math.min(P.maxChance, p));
const setOfficer = (s: GameState, id: string, patch: Partial<OfficerState>): GameState =>
  ({ ...s, officers: { ...s.officers, [id]: { ...s.officers[id], ...patch } } });
const addGold = (s: GameState, city: CityId, n: number): GameState =>
  ({ ...s, cities: { ...s.cities, [city]: { ...s.cities[city], gold: s.cities[city].gold + n } } });

/** 이 도시에서 명령을 맡을 수 있는 내 장수 (이번 달 아직 안 움직인) */
export const readyOfficers = (s: GameState, city: CityId) =>
  OFFICER_IDS.filter(id => s.officers[id].lord === s.player && s.officers[id].city === city && !s.officers[id].acted);

/** 이 도시에서 탐색·등용이 닿는 곳: 이 도시 + 길로 이어진 이웃 도시 */
export const searchArea = (city: CityId): CityId[] => [city, ...CITIES[city].roads];
/** 이 도시 둘레에 숨어 있는 (아직 못 찾은) 재야 */
export const hiddenIn = (s: GameState, city: CityId) =>
  OFFICER_IDS.filter(id => !s.officers[id].lord && !s.officers[id].found && searchArea(city).includes(s.officers[id].city));
/** 이 도시 둘레에서 찾아낸 재야 */
export const foundIn = (s: GameState, city: CityId) =>
  OFFICER_IDS.filter(id => !s.officers[id].lord && s.officers[id].found && searchArea(city).includes(s.officers[id].city));

/* ---------- 탐색 ---------- */

export const searchChance = (searcher: string) => clamp(P.search.base + (OFFICERS[searcher].int + OFFICERS[searcher].cha) * P.search.perStat);

export function search(s: GameState, city: CityId, searcher: string, rand: Random): Outcome {
  const done = setOfficer(s, searcher, { acted: true });
  const name = OFFICERS[searcher].name;
  const hidden = hiddenIn(s, city);
  if (hidden.length && rand() < searchChance(searcher)) {
    const id = hidden[Math.floor(rand() * hidden.length)];
    return { state: setOfficer(done, id, { found: true }), ok: true, who: id, text: `${iga(name)} ${CITIES[s.officers[id].city].name}에 숨어 지내던 ${eulreul(OFFICERS[id].name)} 찾아냈다!` };
  }
  if (rand() < P.search.goldChance) {
    const gold = Math.round(P.search.goldMin + rand() * (P.search.goldMax - P.search.goldMin));
    return { state: addGold(done, city, gold), ok: true, text: `인재는 없었지만, ${iga(name)} 금 ${gold}을 구해 왔다.` };
  }
  return { state: done, ok: false, text: `${iga(name)} 두루 찾아보았지만 아무도 만나지 못했다.` };
}

/* ---------- 등용 ---------- */

export function recruitChance(s: GameState, recruiter: string, target: string) {
  const lordCha = OFFICERS[LORDS[s.player].officer].cha;
  const bond = OFFICERS[target].bond === s.player ? P.recruit.bond : 0;
  return clamp(P.recruit.base + OFFICERS[recruiter].cha * P.recruit.perCha + lordCha * P.recruit.perLordCha + bond + (hasSkill(recruiter, "virtue") ? SK.virtue : 0));
}

export function recruit(s: GameState, city: CityId, recruiter: string, target: string, rand: Random): Outcome {
  const done = setOfficer(s, recruiter, { acted: true });
  const t = OFFICERS[target];
  if (rand() < recruitChance(s, recruiter, target)) {
    const loyalty = t.bond === s.player ? 100 : P.recruit.joinLoyalty + t.duty * 5;
    return { state: setOfficer(done, target, { lord: s.player, city, loyalty, found: true, acted: true }), ok: true, who: target, text: `${iga(t.name)} ${LORDS[s.player].name}의 뜻에 따르기로 했다!` };
  }
  return { state: done, ok: false, who: target, text: `${t.name}: "아직은 때가 아니오." 등용에 실패했다.` };
}

/* ---------- 빼 오기 ---------- */

/** 이 도시와 길로 이어진 적 도시의 장수 (군주 본인은 빼 올 수 없다) */
export function poachTargets(s: GameState, city: CityId) {
  const near = CITIES[city].roads.filter(c => s.cities[c].owner && s.cities[c].owner !== s.player && !peaceWith(s, s.cities[c].owner));
  return OFFICER_IDS.filter(id => {
    const o = s.officers[id];
    return o.lord && o.lord !== s.player && near.includes(o.city) && LORDS[o.lord].officer !== id;
  });
}

export function poachChance(s: GameState, recruiter: string, target: string) {
  const t = OFFICERS[target], st = s.officers[target];
  const bond = t.bond === s.player ? P.poach.bond : 0;
  return clamp(P.poach.base + OFFICERS[recruiter].cha * P.poach.perCha - st.loyalty * P.poach.perLoyalty - t.duty * P.poach.perDuty + bond + P.poach.giftBonus
    + (hasSkill(recruiter, "virtue") ? SK.virtue : 0)); // 특기 「인덕」
}

export const canPoach = (s: GameState, city: CityId) => s.cities[city].gold >= P.poach.gift;

export function poach(s: GameState, city: CityId, recruiter: string, target: string, rand: Random): Outcome {
  if (!canPoach(s, city)) return { state: s, ok: false, text: `선물로 보낼 금 ${P.poach.gift}이 모자란다.` };
  const done = addGold(setOfficer(s, recruiter, { acted: true }), city, -P.poach.gift);
  const t = OFFICERS[target], st = s.officers[target];
  const from = LORDS[st.lord!].name;
  if (rand() < poachChance(s, recruiter, target)) {
    return { state: setOfficer(done, target, { lord: s.player, city, loyalty: P.poach.joinLoyalty, acted: true }), ok: true, who: target, text: `${iga(t.name)} ${eulreul(from)} 떠나 우리 편으로 넘어왔다!` };
  }
  // 실패하면 들켜서 오히려 충성이 오른다
  return { state: setOfficer(done, target, { loyalty: Math.min(100, st.loyalty + P.poach.failLoyalty) }), ok: false, who: target, text: `${t.name}: "${from} 공을 배신할 수는 없소." 선물만 날렸다.` };
}

/* ---------- 포상 ---------- */

export const canReward = (s: GameState, city: CityId, id: string) =>
  s.cities[city].gold >= P.reward.gold && s.officers[id].lord === s.player && s.officers[id].loyalty < 100 && LORDS[s.player].officer !== id;

export function reward(s: GameState, city: CityId, id: string): Outcome {
  if (!canReward(s, city, id)) return { state: s, ok: false, text: "포상할 수 없다." };
  const loyalty = Math.min(100, s.officers[id].loyalty + P.reward.loyalty);
  return { state: setOfficer(addGold(s, city, -P.reward.gold), id, { loyalty }), ok: true, who: id, text: `${OFFICERS[id].name}에게 금 ${P.reward.gold}을 내렸다. 충성 ${loyalty}` };
}
