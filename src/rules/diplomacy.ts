// 외교 (순수 규칙): 선물 · 휴전 · 동맹 · 파기. 플레이어와 다른 군주 사이.
import { PERSONALITY } from "../data/ai";
import type { CityId } from "../data/cities";
import { DIPLO as D } from "../data/diplomacy";
import { hasSkill, SKILL_EFFECT as SK } from "../data/profiles";
import { LORDS, type LordId } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { eulreul, iga } from "./josa";
import type { Outcome } from "./personnel";
import type { Random } from "./random";
import { aliveLords, lordTotals, type GameState } from "./state";

/** 싸우지 않는 사이인가 (동맹 또는 휴전) */
export const atPeace = (s: GameState, lord: LordId) => s.diplomacy[lord].ally > 0 || s.diplomacy[lord].truce > 0;
export const relationText = (s: GameState, lord: LordId) => {
  const r = s.diplomacy[lord];
  return r.ally ? `동맹 ${r.ally}달` : r.truce ? `휴전 ${r.truce}달` : "적대";
};

/** 외교 상대: 살아 있는 다른 군주 */
export const diploTargets = (s: GameState) => aliveLords(s).filter(l => l !== s.player);

const clamp = (p: number) => Math.max(D.minChance, Math.min(D.maxChance, p));

export function pactChance(s: GameState, kind: "truce" | "ally", envoy: string, lord: LordId) {
  const mine = Math.max(1, lordTotals(s, s.player).troops), theirs = lordTotals(s, lord).troops;
  let p = D[kind].base + OFFICERS[envoy].cha * D.perCha + s.diplomacy[lord].trust * D.perTrust;
  p -= Math.max(0, theirs / mine - 1) * D.strongerPenalty;
  if (kind === "ally" && PERSONALITY[lord].attackRatio < 1.5) p -= D.aggressivePenalty;
  if (hasSkill(envoy, "virtue")) p += SK.virtue; // 특기 「인덕」
  return clamp(p);
}

const setRel = (s: GameState, lord: LordId, patch: Partial<GameState["diplomacy"][LordId]>): GameState =>
  ({ ...s, diplomacy: { ...s.diplomacy, [lord]: { ...s.diplomacy[lord], ...patch } } });
const spend = (s: GameState, city: CityId, gold: number, envoy: string): GameState => ({
  ...s,
  cities: { ...s.cities, [city]: { ...s.cities[city], gold: s.cities[city].gold - gold } },
  officers: { ...s.officers, [envoy]: { ...s.officers[envoy], acted: true } }
});

export function gift(s: GameState, city: CityId, envoy: string, lord: LordId): Outcome {
  if (s.cities[city].gold < D.gift.gold) return { state: s, ok: false, text: `금 ${D.gift.gold}이 필요하다.` };
  const trust = Math.min(100, s.diplomacy[lord].trust + D.gift.trust);
  return { state: setRel(spend(s, city, D.gift.gold, envoy), lord, { trust }), ok: true, who: envoy, text: `${iga(OFFICERS[envoy].name)} ${LORDS[lord].name}에게 선물을 전했다. 신뢰 ${trust}` };
}

export function propose(s: GameState, kind: "truce" | "ally", city: CityId, envoy: string, lord: LordId, rand: Random): Outcome {
  const cost = D[kind].gold;
  if (s.cities[city].gold < cost) return { state: s, ok: false, text: `예물로 쓸 금 ${cost}이 필요하다.` };
  const name = kind === "ally" ? "동맹" : "휴전";
  const t = spend(s, city, cost, envoy);
  const L = LORDS[lord].name;
  if (rand() < pactChance(s, kind, envoy, lord)) {
    const patch = kind === "ally" ? { ally: D.ally.months, truce: 0 } : { truce: D.truce.months };
    return { state: setRel(t, lord, patch), ok: true, who: LORDS[lord].officer, text: `${iga(L)} ${eulreul(name)} 받아들였다! (${D[kind].months}달)` };
  }
  return { state: setRel(t, lord, { trust: Math.min(100, s.diplomacy[lord].trust + D.failTrust) }), ok: false, who: LORDS[lord].officer, text: `${L}: "${name}이라니, 아직은 이르오." 거절당했다.` };
}

/** 파기: 동맹·휴전을 깬다. 신뢰가 크게 떨어진다 (장수 행동은 쓰지 않는다) */
export function breakPact(s: GameState, lord: LordId): Outcome {
  if (!atPeace(s, lord)) return { state: s, ok: false, text: "깰 약속이 없다." };
  return { state: setRel(s, lord, { ally: 0, truce: 0, trust: Math.max(0, s.diplomacy[lord].trust - D.breakTrust) }), ok: true, text: `${LORDS[lord].name}와(과)의 약속을 깼다. 이제 다시 적이다.` };
}
