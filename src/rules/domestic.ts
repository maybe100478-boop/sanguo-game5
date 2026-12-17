// 내정 (개간·상업·성벽 수리·민심 달래기)과 이동 (내 도시끼리 장수·병력·금·식량 옮기기). 순수 규칙.
import { CITIES, type CityId } from "../data/cities";
import { DOMESTIC, type DomesticId } from "../data/domestic";
import { OFFICERS } from "../data/officers";
import { hasSkill, SKILL_EFFECT as SK } from "../data/profiles";
import { eulreul, iga } from "./josa";
import type { Outcome } from "./personnel";
import { pickGovernor, type CityState, type GameState } from "./state";

export const domesticGain = (cmd: DomesticId, officer: string) => {
  const d = DOMESTIC[cmd];
  const gain = d.base + Math.floor(OFFICERS[officer][d.stat] / d.per);
  // 특기 「농정」(개간·상업), 「축성」(성벽) +50%
  const boost = ((cmd === "farm" || cmd === "trade") && hasSkill(officer, "farm")) || (cmd === "wall" && hasSkill(officer, "build"));
  return boost ? Math.floor(gain * SK.dev) : gain;
};

/** 할 수 있나: 금·식량이 있고 아직 최고가 아니어야 */
export function canDomestic(s: GameState, city: CityId, cmd: DomesticId): string | null {
  const d = DOMESTIC[cmd], c = s.cities[city];
  if (c[cmd] >= d.max) return "이미 최고다";
  if (c.gold < d.gold) return `금 ${d.gold} 필요`;
  if (c.food < d.food) return `식량 ${d.food} 필요`;
  return null;
}

export function domestic(s: GameState, city: CityId, cmd: DomesticId, officer: string): Outcome {
  const why = canDomestic(s, city, cmd);
  if (why) return { state: s, ok: false, text: why };
  const d = DOMESTIC[cmd], c = s.cities[city];
  const value = Math.min(d.max, c[cmd] + domesticGain(cmd, officer));
  const label = { farm: "농업", trade: "상업", wall: "성벽", heart: "민심" }[cmd];
  return {
    state: {
      ...s,
      cities: { ...s.cities, [city]: { ...c, [cmd]: value, gold: c.gold - d.gold, food: c.food - d.food } },
      officers: { ...s.officers, [officer]: { ...s.officers[officer], acted: true } }
    },
    ok: true, who: officer, text: `${iga(OFFICERS[officer].name)} ${eulreul(d.name)} 맡았다. ${label} ${c[cmd]} → ${value}`
  };
}

/* ---------- 이동 ---------- */

/** 옮겨 갈 수 있는 곳: 길로 이어진 내 도시 */
export const moveTargets = (s: GameState, from: CityId) => CITIES[from].roads.filter(c => s.cities[c].owner === s.player);

export type Cargo = { troops: number; gold: number; food: number };

/** 장수(1명 이상)와 함께 병력·금·식량을 옮긴다. 옮긴 장수는 행동 완료, 태수는 양쪽에서 다시 정한다 */
export function move(s: GameState, from: CityId, to: CityId, officers: string[], cargo: Cargo): Outcome {
  if (!officers.length) return { state: s, ok: false, text: "옮길 장수를 골라야 한다." };
  if (!moveTargets(s, from).includes(to)) return { state: s, ok: false, text: "길로 이어진 내 도시로만 옮길 수 있다." };
  const a = s.cities[from], b = s.cities[to];
  const take = (k: keyof Cargo) => Math.max(0, Math.min(a[k], Math.floor(cargo[k])));
  const t: Cargo = { troops: take("troops"), gold: take("gold"), food: take("food") };
  const off = { ...s.officers };
  for (const id of officers) off[id] = { ...off[id], city: to, acted: true };
  const shift = (c: CityState, sign: 1 | -1): CityState => {
    const troops = c.troops + sign * t.troops;
    // 들어온 병사와 훈련도를 섞는다
    const training = sign > 0 && troops > 0 ? Math.round((c.training * c.troops + a.training * t.troops) / troops) : c.training;
    return { ...c, troops, gold: c.gold + sign * t.gold, food: c.food + sign * t.food, training };
  };
  const cities = { ...s.cities, [from]: shift(a, -1), [to]: shift(b, 1) };
  cities[from] = { ...cities[from], governor: pickGovernor(off, from, s.player) };
  cities[to] = { ...cities[to], governor: pickGovernor(off, to, s.player) };
  const names = officers.map(id => OFFICERS[id].name).join(", ");
  const parts = [t.troops && `병력 ${t.troops}`, t.gold && `금 ${t.gold}`, t.food && `식량 ${t.food}`].filter(Boolean).join(", ");
  return { state: { ...s, cities, officers: off }, ok: true, who: officers[0], text: `${names} → ${CITIES[to].name}${parts ? ` (${parts})` : ""}` };
}
