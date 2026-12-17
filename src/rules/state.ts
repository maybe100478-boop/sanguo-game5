// 게임 상태 (그림 없는 순수 규칙). 한 턴 = 한 달.
// 함수는 상태를 고치지 않고 새 상태를 돌려준다.
import { CITIES, CITY_IDS, type CityId } from "../data/cities";
import { LORD_IDS, LORDS, type LordId } from "../data/lords";
import { OFFICER_IDS, OFFICERS } from "../data/officers";
import { CALENDAR, ECON, SEASONS } from "../data/rules";

export type CityState = {
  owner: LordId | null;
  /** 태수 (그 도시를 맡은 장수) */
  governor: string | null;
  gold: number;
  food: number;
  /** 인구 (만 명) */
  people: number;
  farm: number;
  trade: number;
  /** 민심 0~100 */
  heart: number;
  wall: number;
  troops: number;
  training: number;
  /** 계략에 들켜 경계 중인 남은 달 수 (그동안 계략이 잘 안 통한다) */
  alert: number;
  /** 헛소문으로 혼란에 빠진 남은 달 수 (전쟁 단계에서 출진 못 하게 쓴다) */
  confused: number;
};

export type OfficerState = {
  lord: LordId | null;
  city: CityId;
  /** 충성 0~100 (재야는 0) */
  loyalty: number;
  /** 재야 장수를 찾았나 (군주를 섬기는 장수는 늘 true) */
  found: boolean;
  /** 이번 달에 이미 명령을 수행했나 (장수는 한 달에 한 번) */
  acted: boolean;
  /** 내통 약속: 전쟁 때 이 군주 편으로 돌아선다 (없으면 null) */
  secretTo: LordId | null;
  /** 포로로 잡혀 있으면 잡은 군주 (풀려나거나 등용될 때까지) */
  captiveOf: LordId | null;
};

export type GameState = {
  createdAt: number;
  turn: number;
  player: LordId;
  cities: Record<CityId, CityState>;
  officers: Record<string, OfficerState>;
  /** 플레이어와 다른 군주의 관계 (신뢰, 동맹·휴전 남은 달) */
  diplomacy: Record<LordId, Relation>;
  /** 달 가운데: 컴퓨터는 움직였고, 내 도시로 쳐들어온 싸움이 남아 있다 (다 끝나면 한 달이 지난다) */
  midMonth?: { lord: LordId; from: CityId; target: CityId }[];
};

export type Relation = { trust: number; ally: number; truce: number };
/** 지금 행동하는 군주(s.player)와 owner 가 동맹·휴전 사이인가 */
export const peaceWith = (s: GameState, owner: LordId | null) =>
  !!owner && owner !== s.player && (s.diplomacy[owner].ally > 0 || s.diplomacy[owner].truce > 0);

export const newRelations = (): Record<LordId, Relation> =>
  Object.fromEntries(LORD_IDS.map(l => [l, { trust: 30, ally: 0, truce: 0 }])) as Record<LordId, Relation>;

/** 도시에서 태수 고르기: 군주가 있으면 군주, 없으면 능력 합이 가장 높은 장수 */
export function pickGovernor(officers: Record<string, OfficerState>, city: CityId, lord: LordId): string | null {
  const here = OFFICER_IDS.filter(id => officers[id].lord === lord && officers[id].city === city);
  if (here.includes(LORDS[lord].officer)) return LORDS[lord].officer;
  const sum = (id: string) => { const o = OFFICERS[id]; return o.lead + o.war + o.int + o.pol + o.cha; };
  return here.sort((a, b) => sum(b) - sum(a))[0] ?? null;
}

export function newGame(player: LordId, now: number): GameState {
  const officers: Record<string, OfficerState> = Object.fromEntries(OFFICER_IDS.map(id => {
    const o = OFFICERS[id];
    return [id, { lord: o.lord, city: o.city, loyalty: o.lord ? (o.bond === o.lord || LORDS[o.lord].officer === id ? 100 : 55 + o.duty * 7) : 0, found: !!o.lord, acted: false, secretTo: null, captiveOf: null }];
  }));
  const owner = (c: CityId) => LORD_IDS.find(l => LORDS[l].cities.includes(c)) ?? null;
  const cities = Object.fromEntries(CITY_IDS.map(c => {
    const st = CITIES[c].start;
    const lord = owner(c);
    return [c, { ...st, owner: lord, governor: lord ? pickGovernor(officers, c, lord) : null, training: lord ? 40 : 20, alert: 0, confused: 0 }];
  })) as Record<CityId, CityState>;
  return { createdAt: now, turn: 0, player, cities, officers, diplomacy: newRelations() };
}

/** 턴 → 날짜 */
export function dateOf(turn: number): { year: number; month: number; season: string; text: string } {
  const m = CALENDAR.startMonth - 1 + turn;
  const year = CALENDAR.startYear + Math.floor(m / 12);
  const month = (m % 12) + 1;
  const season = SEASONS[month - 1];
  return { year, month, season, text: `${year}년 ${month}월` };
}

/** 한 도시의 한 달: 금(상업), 가을이면 식량(농업), 병사가 먹는 식량 */
export function cityMonth(c: CityState, month: number): CityState {
  // 경계·혼란은 한 달씩 풀린다
  if (c.alert || c.confused) c = { ...c, alert: Math.max(0, c.alert - 1), confused: Math.max(0, c.confused - 1) };
  if (!c.owner) return c;
  let { gold, food, troops } = c;
  gold += Math.round(c.trade * ECON.goldPerTrade);
  if (month === ECON.harvestMonth) food += Math.round(c.farm * c.people * ECON.foodPerFarm);
  food -= Math.ceil((troops / 100) * ECON.foodPer100Troops);
  if (food < 0) { food = 0; troops = Math.floor(troops * (1 - ECON.starveLoss)); }
  return { ...c, gold, food, troops };
}

/** 다음 달로: 모든 도시 수입·식량 */
export function endMonth(s: GameState): GameState {
  const month = dateOf(s.turn + 1).month;
  const cities = Object.fromEntries(CITY_IDS.map(id => [id, cityMonth(s.cities[id], month)])) as Record<CityId, CityState>;
  // 새 달: 모든 장수가 다시 움직일 수 있다
  const officers = Object.fromEntries(Object.entries(s.officers).map(([id, o]) => [id, o.acted ? { ...o, acted: false } : o]));
  // 동맹·휴전은 한 달씩 줄어든다
  const diplomacy = Object.fromEntries(Object.entries(s.diplomacy).map(([l, r]) => [l, { ...r, ally: Math.max(0, r.ally - 1), truce: Math.max(0, r.truce - 1) }])) as GameState["diplomacy"];
  return { ...s, turn: s.turn + 1, cities, officers, diplomacy };
}

/* ---------- 조회 ---------- */

export const citiesOf = (s: GameState, lord: LordId) => CITY_IDS.filter(c => s.cities[c].owner === lord);
export const officersOf = (s: GameState, lord: LordId) => OFFICER_IDS.filter(id => s.officers[id].lord === lord);
/** 도시에 있는 장수 (그 도시 주인 편) */
export const officersIn = (s: GameState, city: CityId) => OFFICER_IDS.filter(id => s.officers[id].city === city && s.officers[id].lord !== null && s.officers[id].lord === s.cities[city].owner);
/** 군주 세력 합계 */
export function lordTotals(s: GameState, lord: LordId) {
  const cs = citiesOf(s, lord);
  const sum = (k: "gold" | "food" | "troops") => cs.reduce((n, c) => n + s.cities[c][k], 0);
  return { cities: cs.length, officers: officersOf(s, lord).length, gold: sum("gold"), food: sum("food"), troops: sum("troops") };
}
/** 살아남은 군주 (도시가 하나라도 있는) */
export const aliveLords = (s: GameState) => LORD_IDS.filter(l => citiesOf(s, l).length > 0);
