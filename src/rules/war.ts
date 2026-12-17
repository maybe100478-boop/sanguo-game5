// 전쟁 (순수 규칙). 세 부분으로 나눈다:
//   1) 준비 makeWarSetup: 누가 어디를 치나, 부대(장수·병력·작전), 지키는 쪽 부대
//   2) 계산기 resolveAuto: 30일 자동 전투 → WarReport (나중에 칸 지도 턴제 계산기를 같은 모양으로 붙인다)
//   3) 반영 applyWar: 점령·포로·퇴각을 게임 상태에 넣는다 (계산기와 상관없이 공통)
import { CITIES, type CityId } from "../data/cities";
import { LORDS, type LordId } from "../data/lords";
import { OFFICER_IDS, OFFICERS } from "../data/officers";
import { hasSkill, itemOf, SKILL_EFFECT as SK } from "../data/profiles";
import { MILITARY, TACTICS, WAR, type TacticId } from "../data/war";
import { eulreul, iga } from "./josa";
import type { Random } from "./random";
import { citiesOf, peaceWith, pickGovernor, type GameState } from "./state";

/* ---------- 1) 준비 ---------- */

export type UnitSetup = {
  /** 부대장 (null = 장수 없는 수비대) */
  officer: string | null;
  troops: number;
  tactic: TacticId;
};

export type WarSetup = {
  from: CityId;
  city: CityId;
  attacker: LordId;
  defender: LordId | null;
  atk: UnitSetup[];
  def: UnitSetup[];
  /** 양쪽 훈련도 (도시 값) */
  atkTraining: number;
  defTraining: number;
  wall: number;
  confused: boolean;
  /** 들고 간 식량 */
  food: number;
  /** 지키는 쪽인데 공격 군주와 내통한 장수 (전투 중에 돌아선다) */
  betrayers: string[];
};

/** 출진할 수 있는 곳: 길로 이어진, 내 것이 아닌 도시 */
/** 출진할 수 있는 곳: 길로 이어진, 내 것이 아니고 동맹·휴전 상대가 아닌 도시 */
export const warTargets = (s: GameState, from: CityId) => CITIES[from].roads.filter(c => s.cities[c].owner !== s.player && !peaceWith(s, s.cities[c].owner));

/** 출진 가능? 혼란 중이면 못 나간다 */
export function canMarch(s: GameState, from: CityId): string | null {
  const c = s.cities[from];
  if (c.confused > 0) return "헛소문으로 혼란에 빠져 출진할 수 없다.";
  if (c.troops < 500) return "병사가 너무 적다 (500명 이상).";
  if (!warTargets(s, from).length) return "길로 이어진 공격할 도시가 없다.";
  return null;
}

/** 지키는 쪽 부대: 그 도시의 장수 (강한 순 최대 5명)에게 병력을 나눈다. 장수가 없으면 수비대 하나 */
export function defenderUnits(s: GameState, city: CityId): UnitSetup[] {
  const c = s.cities[city];
  const ids = OFFICER_IDS.filter(id => s.officers[id].lord && s.officers[id].lord === c.owner && s.officers[id].city === city && !s.officers[id].captiveOf)
    .sort((a, b) => (OFFICERS[b].lead + OFFICERS[b].war) - (OFFICERS[a].lead + OFFICERS[a].war))
    .slice(0, MILITARY.maxUnits);
  if (!ids.length) return [{ officer: null, troops: c.troops, tactic: "defend" }];
  const each = Math.floor(c.troops / ids.length);
  // 지력이 높으면 화계, 아니면 수비
  return ids.map(id => ({ officer: id, troops: each, tactic: OFFICERS[id].int >= 85 ? "fire" : "defend" }));
}

export function makeWarSetup(s: GameState, from: CityId, city: CityId, atk: UnitSetup[]): WarSetup {
  const total = atk.reduce((n, u) => n + u.troops, 0);
  const days = WAR.maxDays;
  const need = Math.ceil((total / 100) * MILITARY.foodPer100PerDay * days);
  const def = defenderUnits(s, city);
  return {
    from, city, attacker: s.player, defender: s.cities[city].owner, atk, def,
    betrayers: def.map(u => u.officer).filter((id): id is string => !!id && s.officers[id].secretTo === s.player),
    atkTraining: s.cities[from].training, defTraining: s.cities[city].training,
    wall: s.cities[city].wall, confused: s.cities[city].confused > 0,
    food: Math.min(s.cities[from].food, need)
  };
}

/* ---------- 2) 계산기 (자동 전투) ---------- */

export type Side = "atk" | "def";

export type WarUnit = {
  /** a0~a4, d0~d4 */
  key: string;
  side: Side;
  officer: string | null;
  start: number;
  troops: number;
  tactic: TacticId;
  /** 무너지거나 잡혀서 빠졌나 */
  out: boolean;
};

export type WarEvent =
  | { kind: "day"; day: number }
  | { kind: "hit"; from: string; to: string; damage: number; troops: number }
  | { kind: "fire"; from: string; to: string; damage: number; troops: number; ok: boolean }
  | { kind: "duel"; a: string; b: string; winner: string; captured: boolean }
  | { kind: "betray"; unit: string }
  | { kind: "rout"; unit: string }
  | { kind: "hungry" }
  | { kind: "end"; winner: Side };

export type WarReport = {
  winner: Side;
  days: number;
  units: WarUnit[];
  events: WarEvent[];
  /** 일기토로 잡힌 장수 */
  duelCaptives: string[];
  /** 돌아선 장수 (내통) */
  betrayed: string[];
};

export const stat = (u: Pick<WarUnit, "officer">) => u.officer ? OFFICERS[u.officer] : { ...WAR.militia, name: "수비대", pol: 0, cha: 0 };
export const unitName = (u: Pick<WarUnit, "officer">) => (u.officer ? OFFICERS[u.officer].name : "수비대");

/** 부대 힘: 통솔·훈련·무력, 혼란, 보물 (자동 전투와 칸 지도 전투가 같이 쓴다) */
export function unitPower(setup: WarSetup, side: Side, officer: string | null, training: number) {
  const o = stat({ officer });
  let p = (1 - WAR.leadWeight + (o.lead / 100) * WAR.leadWeight) * (1 - WAR.trainWeight + (training / 100) * WAR.trainWeight) * (0.8 + o.war / 500);
  if (side === "def" && setup.confused) p *= WAR.confusedPower;
  return p * (1 + (itemOf(officer)?.power ?? 0)); // 보물 (적토마 등)
}

/** 일기토 무력: 특기 「일기」 +10, 보물(청룡언월도 등) */
export const duelWar = (officer: string | null) => stat({ officer }).war + (hasSkill(officer, "duel") ? SK.duel : 0) + (itemOf(officer)?.duel ?? 0);

/** 계산기 모양: 준비 → 결과. 칸 지도 턴제도 이 모양으로 만든다 */
export type WarResolver = (setup: WarSetup, rand: Random) => WarReport;

export const resolveAuto: WarResolver = (setup, rand) => {
  const units: WarUnit[] = [
    ...setup.atk.map((u, i) => ({ key: `a${i}`, side: "atk" as Side, officer: u.officer, start: u.troops, troops: u.troops, tactic: u.tactic, out: false })),
    ...setup.def.map((u, i) => ({ key: `d${i}`, side: "def" as Side, officer: u.officer, start: u.troops, troops: u.troops, tactic: u.tactic, out: false }))
  ];
  const events: WarEvent[] = [];
  const duelCaptives: string[] = [], betrayed: string[] = [];
  const alive = (side: Side) => units.filter(u => u.side === side && !u.out);
  const total = (side: Side) => alive(side).reduce((n, u) => n + u.troops, 0);
  const training = (u: WarUnit) => (u.side === "atk" ? setup.atkTraining : setup.defTraining);
  const power = (u: WarUnit) => unitPower(setup, u.side, u.officer, training(u));
  const checkRout = (u: WarUnit) => {
    if (!u.out && u.troops <= u.start * WAR.routAt) { u.out = true; events.push({ kind: "rout", unit: u.key }); }
  };
  let food = setup.food;
  let winner: Side = "def";
  let day = 0;

  for (day = 1; day <= WAR.maxDays; day++) {
    events.push({ kind: "day", day });
    // 내통: 그날 돌아선다
    if (day === WAR.betrayDay) for (const u of alive("def")) {
      if (u.officer && setup.betrayers.includes(u.officer)) {
        u.side = "atk"; betrayed.push(u.officer); events.push({ kind: "betray", unit: u.key });
      }
    }
    // 일기토 (하루 한 번)
    const ta = alive("atk").filter(u => u.officer && stat(u).war >= WAR.duel.minWar);
    const td = alive("def").filter(u => u.officer && stat(u).war >= WAR.duel.minWar);
    if (ta.length && td.length && rand() < WAR.duel.chance) {
      const a = ta[Math.floor(rand() * ta.length)], b = td[Math.floor(rand() * td.length)];
      const sa = duelWar(a.officer) + rand() * 30, sb = duelWar(b.officer) + rand() * 30;
      const [win, lose] = sa >= sb ? [a, b] : [b, a];
      lose.troops = Math.floor(lose.troops * (1 - WAR.duel.loserLoss));
      const captured = rand() < WAR.duel.captureChance;
      if (captured && lose.officer) { lose.out = true; duelCaptives.push(lose.officer); }
      events.push({ kind: "duel", a: a.key, b: b.key, winner: win.key, captured });
      checkRout(lose);
    }
    // 서로 친다 (빠른 순서는 따지지 않고, 양쪽 모두 한 번씩)
    for (const u of [...alive("atk"), ...alive("def")]) {
      if (u.out) continue;
      const foes = alive(u.side === "atk" ? "def" : "atk");
      if (!foes.length) break;
      const target = foes.reduce((m, f) => (f.troops < m.troops ? f : m)); // 약한 부대부터
      const t = TACTICS[u.tactic];
      if (u.tactic === "fire") {
        const chance = WAR.fire.base + (stat(u).int - stat(target).int) * WAR.fire.perInt;
        const fireMul = (hasSkill(u.officer, "fire") ? SK.fireMul : 1) + (itemOf(u.officer)?.fire ?? 0); // 특기 「화공」, 백우선
        if (rand() < Math.max(0.05, chance) * 0.5 * fireMul) {
          const ok = rand() < 0.5 + (stat(u).int - stat(target).int) * 0.01;
          const dmg = Math.round(stat(u).int * WAR.fire.perIntDamage * (0.8 + rand() * 0.4));
          if (ok) { target.troops = Math.max(0, target.troops - dmg); events.push({ kind: "fire", from: u.key, to: target.key, damage: dmg, troops: target.troops, ok }); checkRout(target); }
          else { const back = Math.round(dmg * WAR.fire.backfire); u.troops = Math.max(0, u.troops - back); events.push({ kind: "fire", from: u.key, to: u.key, damage: back, troops: u.troops, ok }); checkRout(u); }
          continue;
        }
      }
      let dealt = t.dealt + (u.tactic === "charge" && hasSkill(u.officer, "charge") ? SK.charge : 0); // 특기 「돌격」
      if (u.tactic === "encircle") dealt += Math.min(WAR.encircleMax, Math.max(0, total(u.side) / Math.max(1, total(target.side)) - 1) * 0.3);
      let taken = TACTICS[target.tactic].taken * (target.tactic === "defend" && hasSkill(target.officer, "wall") ? 1 - SK.wall : 1); // 특기 「철벽」
      if (target.side === "def") taken *= 1 - setup.wall * WAR.wallReduce;
      const dmg = Math.max(1, Math.round(u.troops * WAR.hitRate * power(u) * dealt * taken * (0.85 + rand() * 0.3)));
      target.troops = Math.max(0, target.troops - dmg);
      events.push({ kind: "hit", from: u.key, to: target.key, damage: dmg, troops: target.troops });
      checkRout(target);
    }
    // 들고 간 식량
    food -= (total("atk") / 100) * MILITARY.foodPer100PerDay;
    if (food < 0 && alive("atk").length) {
      events.push({ kind: "hungry" });
      for (const u of alive("atk")) { u.out = true; events.push({ kind: "rout", unit: u.key }); }
    }
    if (!alive("def").length) { winner = "atk"; break; }
    if (!alive("atk").length) { winner = "def"; break; }
  }
  day = Math.min(day, WAR.maxDays);
  events.push({ kind: "end", winner });
  return { winner, days: day, units, events, duelCaptives, betrayed };
};

/* ---------- 3) 반영 ---------- */

export type WarResult = { state: GameState; captured: boolean; prisoners: string[]; text: string[]; lordFell: LordId | null };

export function applyWar(s0: GameState, setup: WarSetup, report: WarReport, rand: Random): WarResult {
  let s: GameState = { ...s0, cities: { ...s0.cities }, officers: { ...s0.officers } };
  const text: string[] = [];
  const from = s.cities[setup.from], target = s.cities[setup.city];
  const survivors = (side: Side) => report.units.filter(u => u.side === side && !u.out);
  const sentTroops = setup.atk.reduce((n, u) => n + u.troops, 0);
  const atkLeft = survivors("atk").reduce((n, u) => n + u.troops, 0);
  const defLeft = survivors("def").reduce((n, u) => n + u.troops, 0);
  const atkOfficers = setup.atk.map(u => u.officer).filter((x): x is string => !!x);
  const foodUsed = Math.min(setup.food, Math.ceil((sentTroops / 100) * MILITARY.foodPer100PerDay * report.days));
  // 출발 도시: 보낸 병사·식량이 빠진다, 보낸 장수는 이번 달 행동 완료
  s.cities[setup.from] = { ...from, troops: from.troops - sentTroops, food: from.food - foodUsed };
  for (const id of atkOfficers) s.officers[id] = { ...s.officers[id], acted: true };
  for (const id of report.betrayed) s.officers[id] = { ...s.officers[id], lord: setup.attacker, loyalty: 70, secretTo: null, acted: true };

  const prisoners: string[] = [];
  const capture = (id: string, by: LordId = setup.attacker) => { s.officers[id] = { ...s.officers[id], captiveOf: by, city: setup.city, acted: true }; prisoners.push(id); };
  for (const id of report.duelCaptives) {
    if (s.officers[id].lord !== setup.attacker) capture(id);
    // 공격 쪽 장수가 일기토에서 잡혔고 성을 지켜 냈으면 지키는 쪽 포로 (함락되면 풀려난다)
    else if (setup.defender && report.winner === "def" && id !== LORDS[setup.attacker].officer) capture(id, setup.defender); // 군주는 몸을 피한다
  }

  let lordFell: LordId | null = null;
  if (report.winner === "atk") {
    // 점령: 공격 장수가 들어가고 살아남은 병사가 도시 병력이 된다
    // 지키던 군주의 장수만 (주인 없는 땅이면 아무도 없다. 그곳의 재야는 그대로 둔다)
    const defOfficers = setup.defender ? OFFICER_IDS.filter(id => s.officers[id].lord === setup.defender && s.officers[id].city === setup.city && !s.officers[id].captiveOf) : [];
    const flee = setup.defender ? CITIES[setup.city].roads.filter(c => s.cities[c].owner === setup.defender) : [];
    for (const id of defOfficers) {
      if (!flee.length || rand() < WAR.captureChance) capture(id);
      else { s.officers[id] = { ...s.officers[id], city: flee[Math.floor(rand() * flee.length)] }; text.push(`${iga(OFFICERS[id].name)} ${CITIES[s.officers[id].city].name} 쪽으로 달아났다.`); }
    }
    for (const id of [...atkOfficers, ...report.betrayed]) if (!s.officers[id].captiveOf) s.officers[id] = { ...s.officers[id], city: setup.city };
    s.cities[setup.city] = { ...target, owner: setup.attacker, troops: atkLeft, food: target.food + Math.max(0, setup.food - foodUsed), alert: 0, confused: 0, governor: null };
    s.cities[setup.city].governor = pickGovernor(s.officers, setup.city, setup.attacker);
    text.unshift(`${eulreul(CITIES[setup.city].name)} 점령했다!`);
    // 군주가 잡혔거나 도시가 하나도 없으면 그 세력은 무너진다
    if (setup.defender && (prisoners.includes(LORDS[setup.defender].officer) || citiesOf(s, setup.defender).length === 0)) {
      lordFell = setup.defender;
      // 남은 도시는 주인 없는 땅이 되고, 병사 절반이 흩어진다
      for (const c of citiesOf(s, setup.defender)) s.cities[c] = { ...s.cities[c], owner: null, governor: null, troops: Math.floor(s.cities[c].troops * 0.5) };
      for (const id of OFFICER_IDS) if (s.officers[id].lord === setup.defender && !s.officers[id].captiveOf) s.officers[id] = { ...s.officers[id], lord: null, loyalty: 0, found: true };
      text.push(`${LORDS[setup.defender].name} 세력이 무너졌다!`);
    }
  } else {
    // 퇴각: 살아남은 병사가 돌아온다
    s.cities[setup.from] = { ...s.cities[setup.from], troops: s.cities[setup.from].troops + atkLeft };
    s.cities[setup.city] = { ...target, troops: defLeft };
    text.unshift(`${CITIES[setup.city].name} 공략에 실패하고 물러났다.`);
  }
  if (prisoners.length) text.push(`포로: ${prisoners.map(id => OFFICERS[id].name).join(", ")}`);
  return { state: s, captured: report.winner === "atk", prisoners, text, lordFell };
}

/* ---------- 포로 ---------- */

export const recruitPrisonerChance = (s: GameState, id: string) =>
  Math.max(0.05, Math.min(0.9, 0.6 - OFFICERS[id].duty * 0.08 + (OFFICERS[id].bond === s.player ? 0.3 : 0) + (s.officers[id].lord === null ? 0.2 : 0)));

/** 포로 등용 (실패하면 그대로 포로) */
export function recruitPrisoner(s: GameState, id: string, rand: Random): { state: GameState; ok: boolean } {
  if (rand() >= recruitPrisonerChance(s, id)) return { state: s, ok: false };
  return { state: { ...s, officers: { ...s.officers, [id]: { ...s.officers[id], lord: s.player, captiveOf: null, loyalty: 60 + OFFICERS[id].duty * 4, found: true, secretTo: null } } }, ok: true };
}

/** 풀어 주기: 원래 군주의 도시로 돌아가거나, 군주가 없으면 재야로 */
export function releasePrisoner(s: GameState, id: string): GameState {
  const o = s.officers[id];
  const home = o.lord ? citiesOf(s, o.lord)[0] : undefined;
  return { ...s, officers: { ...s.officers, [id]: { ...o, captiveOf: null, city: home ?? o.city, lord: home ? o.lord : null, found: true } } };
}

export const prisonersOf = (s: GameState) => OFFICER_IDS.filter(id => s.officers[id].captiveOf === s.player);
