// 계략 (순수 규칙): 이간 · 선동 · 방화 · 헛소문 · 내통.
// 길로 이어진 이웃 적 도시에, 이 도시의 장수 한 명을 보낸다. 금이 들고, 보낸 장수는 그 달 행동 완료.
import { CITIES, type CityId } from "../data/cities";
import { LORDS } from "../data/lords";
import { OFFICER_IDS, OFFICERS } from "../data/officers";
import { PLOT, PLOT_EFFECT as E, PLOTS, type PlotId } from "../data/plots";
import { hasSkill, SKILL_EFFECT as SK } from "../data/profiles";
import type { Outcome } from "./personnel";
import type { Random } from "./random";
import { eunneun, iga } from "./josa";
import { peaceWith, type CityState, type GameState, type OfficerState } from "./state";

const clamp = (p: number) => Math.max(PLOT.minChance, Math.min(PLOT.maxChance, p));
const setCity = (s: GameState, c: CityId, patch: Partial<CityState>): GameState => ({ ...s, cities: { ...s.cities, [c]: { ...s.cities[c], ...patch } } });
const setOfficer = (s: GameState, id: string, patch: Partial<OfficerState>): GameState => ({ ...s, officers: { ...s.officers, [id]: { ...s.officers[id], ...patch } } });
const between = (rand: Random, a: number, b: number) => a + rand() * (b - a);

/** 계략을 걸 수 있는 곳: 길로 이어진 적 도시 */
export const plotTargets = (s: GameState, from: CityId) => CITIES[from].roads.filter(c => s.cities[c].owner && s.cities[c].owner !== s.player && !peaceWith(s, s.cities[c].owner));

/** 상대 도시를 지키는 머리 (가장 높은 지력) */
export function defenseInt(s: GameState, city: CityId) {
  const owner = s.cities[city].owner;
  // 특기 「간파」 장수는 지력 +10으로 막는다
  const ints = OFFICER_IDS.filter(id => s.officers[id].lord === owner && s.officers[id].city === city).map(id => OFFICERS[id].int + (hasSkill(id, "insight") ? SK.insight : 0));
  return ints.length ? Math.max(...ints) : PLOT.emptyInt;
}

/** 이간·내통 대상: 그 도시의 적 장수 (군주 제외) */
export const plotOfficers = (s: GameState, city: CityId) => OFFICER_IDS.filter(id => {
  const o = s.officers[id];
  return o.city === city && o.lord && o.lord === s.cities[city].owner && LORDS[o.lord].officer !== id;
});

export function plotChance(s: GameState, plot: PlotId, agent: string, city: CityId, target?: string) {
  let p = PLOTS[plot].base + (OFFICERS[agent].int - defenseInt(s, city)) * PLOT.perInt - (s.cities[city].alert > 0 ? PLOT.alertPenalty : 0)
    + (hasSkill(agent, "plot") ? SK.plot : 0); // 특기 「신산」
  if (plot === "betray" && target) p -= s.officers[target].loyalty * E.betray.perLoyalty + OFFICERS[target].duty * E.betray.perDuty - 0.3;
  if (plot === "betray" && target && OFFICERS[target].bond === s.player) p += 0.2;
  return clamp(p);
}

export const canPlot = (s: GameState, from: CityId) => s.cities[from].gold >= PLOT.gold;

export function runPlot(s: GameState, plot: PlotId, from: CityId, agent: string, city: CityId, rand: Random, target?: string): Outcome {
  if (!canPlot(s, from)) return { state: s, ok: false, text: `계략에 쓸 금 ${PLOT.gold}이 모자란다.` };
  const chance = plotChance(s, plot, agent, city, target);
  let t = setOfficer(setCity(s, from, { gold: s.cities[from].gold - PLOT.gold }), agent, { acted: true });
  const a = OFFICERS[agent].name, cname = CITIES[city].name, c = t.cities[city];
  if (rand() >= chance) {
    if (rand() < PLOT.caughtChance) {
      t = setCity(t, city, { alert: PLOT.alertMonths });
      return { state: t, ok: false, who: agent, text: `${a}의 ${iga(PLOTS[plot].name)} 들통났다! ${eunneun(cname)} ${PLOT.alertMonths}달 동안 경계한다.` };
    }
    return { state: t, ok: false, who: agent, text: `${a}의 ${eunneun(PLOTS[plot].name)} 먹히지 않았다.` };
  }
  switch (plot) {
    case "rift": {
      const id = target!, o = t.officers[id];
      const drop = Math.round(between(rand, E.rift.min, E.rift.max) * (1 - OFFICERS[id].duty * 0.08));
      const loyalty = Math.max(0, o.loyalty - drop);
      return { state: setOfficer(t, id, { loyalty }), ok: true, who: id, text: `${a}의 이간이 통했다. ${OFFICERS[id].name}의 마음이 흔들린다 (충성 -${drop}).` };
    }
    case "incite": {
      const drop = Math.round(between(rand, E.incite.min, E.incite.max));
      let heart = Math.max(0, c.heart - drop), troops = c.troops;
      let text = `${a}의 선동으로 ${cname}의 민심이 떨어졌다 (-${drop}).`;
      if (heart < E.incite.revoltBelow) {
        const lost = Math.floor(troops * E.incite.revoltTroopLoss);
        troops -= lost; heart += E.incite.revoltHeartBack;
        text += ` 백성들이 들고일어났다! 병사 ${lost}명이 흩어졌다.`;
      }
      return { state: setCity(t, city, { heart, troops }), ok: true, who: agent, text };
    }
    case "arson": {
      const food = Math.floor(c.food * between(rand, E.arson.foodMin, E.arson.foodMax)), gold = Math.floor(c.gold * E.arson.goldRate);
      return { state: setCity(t, city, { food: c.food - food, gold: c.gold - gold }), ok: true, who: agent, text: `${iga(a)} ${cname}의 창고에 불을 놓았다! 식량 ${food}, 금 ${gold}이 타 버렸다.` };
    }
    case "rumor":
      return { state: setCity(t, city, { confused: E.rumor.months + 1, training: Math.max(0, c.training - E.rumor.training) }), ok: true, who: agent,
        text: `${cname}에 헛소문이 퍼졌다. 다음 달까지 혼란에 빠지고 훈련이 떨어졌다 (-${E.rumor.training}).` };
    case "betray": {
      const id = target!;
      return { state: setOfficer(t, id, { secretTo: s.player }), ok: true, who: id, text: `${iga(OFFICERS[id].name)} 몰래 손을 잡았다. 전쟁이 나면 우리 편으로 돌아설 것이다.` };
    }
  }
}
