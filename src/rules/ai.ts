// 컴퓨터 군주 (순수 규칙). 플레이어와 같은 명령·규칙을 쓴다.
// 방법: 잠깐 그 군주 자리에 앉아서(state.player 를 바꿔서) 같은 함수를 부르고, 끝나면 되돌린다.
import { PERSONALITY, AI } from "../data/ai";
import { CITIES, type CityId } from "../data/cities";
import { DOMESTIC, type DomesticId } from "../data/domestic";
import { LORDS, type LordId } from "../data/lords";
import { OFFICERS } from "../data/officers";

import { MILITARY, type TacticId } from "../data/war";
import { canDomestic, domestic } from "./domestic";
import { eulreul, iga } from "./josa";
import { draft, canDraft, train } from "./military";
import { canReward, foundIn, hiddenIn, poach, poachChance, poachTargets, readyOfficers, recruit, reward, search } from "./personnel";
import { canPlot, plotOfficers, runPlot } from "./plots";
import type { Random } from "./random";
import { aliveLords, citiesOf, newRelations, peaceWith, type GameState } from "./state";
import { applyWar, canMarch, makeWarSetup, prisonersOf, recruitPrisoner, releasePrisoner, resolveAuto, warTargets, type UnitSetup, type WarReport, type WarSetup } from "./war";

/** 플레이어가 알아야 할 전쟁 (플레이어 도시가 공격받았을 때) */
export type AiWar = { setup: WarSetup; report: WarReport; text: string[] };
/** 내 도시로 쳐들어오는 싸움 (내가 싸우는 방식을 고를 때까지 미뤄 둔다) */
export type PendingAttack = { lord: LordId; from: CityId; target: CityId };
export type AiResult = { state: GameState; news: string[]; wars: AiWar[]; pending: PendingAttack[] };

/** 그 군주 자리에 앉은 상태 (외교는 그 군주 쪽에서 본 관계) */
function asLord(s0: GameState, lord: LordId): GameState {
  const view = newRelations();
  view[s0.player] = s0.diplomacy[lord];
  return { ...s0, player: lord, diplomacy: view };
}

/** 출진할 부대: 강한 장수 순 최대 5명, 병력의 sendRate 를 나눈다. 군주는 웬만하면 안 나간다 (잡히면 세력이 무너진다) */
function aiTeam(s: GameState, lord: LordId, city: CityId): UnitSetup[] | null {
  const all = readyOfficers(s, city);
  const ready = all.filter(id => id !== LORDS[lord].officer).length ? all.filter(id => id !== LORDS[lord].officer) : all;
  if (!ready.length) return null;
  const team = [...ready].sort((a, b) => (OFFICERS[b].lead + OFFICERS[b].war) - (OFFICERS[a].lead + OFFICERS[a].war)).slice(0, MILITARY.maxUnits);
  const each = Math.floor((s.cities[city].troops * AI.sendRate) / team.length);
  return team.map(id => ({ officer: id, troops: each, tactic: (OFFICERS[id].int >= 85 ? "fire" : "charge") as TacticId }));
}

/** 미뤄 둔 싸움을 지금 상태로 다시 준비한다. 그 사이 상황이 바뀌어 못 오면 null */
export function pendingSetup(s: GameState, p: PendingAttack): WarSetup | null {
  if (s.cities[p.from].owner !== p.lord || s.cities[p.target].owner !== s.player) return null;
  const v = asLord(s, p.lord);
  if (canMarch(v, p.from) || !warTargets(v, p.from).includes(p.target)) return null;
  const units = aiTeam(v, p.lord, p.from);
  return units ? makeWarSetup(v, p.from, p.target, units) : null;
}

export const attackHead = (setup: WarSetup, captured: boolean) =>
  `${LORDS[setup.attacker].name} 군이 ${CITIES[setup.from].name}에서 ${eulreul(CITIES[setup.city].name)} 쳤다 → ${captured ? "점령" : "물러남"}`;

/** 내 도시 싸움을 자동 전투로 끝낸다 (소식 한 줄 + 다시 보기) */
export function resolvePendingAuto(s: GameState, setup: WarSetup, rand: Random): { state: GameState; war: AiWar } {
  const report = resolveAuto(setup, rand);
  const res = applyWar(s, setup, report, rand);
  return { state: res.state, war: { setup, report, text: [attackHead(setup, res.captured), ...res.text] } };
}


/** 한 군주의 한 달 */
export function aiLordMonth(s0: GameState, lord: LordId, rand: Random, defer = false): AiResult {
  const player = s0.player;
  // 그 군주 자리에 앉는다
  let s: GameState = asLord(s0, lord);
  const news: string[] = [], wars: AiWar[] = [], pending: PendingAttack[] = [];
  const P = PERSONALITY[lord];
  const name = LORDS[lord].name;
  let attacked = false;

  for (const city of citiesOf(s, lord)) {
    // 1) 출진: 이길 만한 이웃 (한 달에 한 번)
    if (!attacked && !canMarch(s, city)) {
      const mine = s.cities[city];
      const targets = warTargets(s, city).filter(t => {
        const owner = s.cities[t].owner;
        if (owner === player && s.turn < AI.peaceMonths) return false;
        return mine.troops >= AI.minAttackTroops && mine.troops * AI.sendRate >= Math.max(1000, s.cities[t].troops) * P.attackRatio;
      });
      const units = aiTeam(s, lord, city);
      if (targets.length && units) {
        const target = targets.sort((a, b) => s.cities[a].troops - s.cities[b].troops)[0];
        attacked = true;
        // 내 도시로 쳐들어올 때는 미뤄 두고, 내가 싸우는 방식을 고른다
        if (defer && s.cities[target].owner === player) { pending.push({ lord, from: city, target }); continue; }
        const setup = makeWarSetup(s, city, target, units);
        const report = resolveAuto(setup, rand);
        const res = applyWar(s, setup, report, rand);
        s = res.state;
        const head = attackHead(setup, res.captured);
        news.push(head);
        if (setup.defender === player) wars.push({ setup, report, text: [head, ...res.text] });
        continue;
      }
    }
    // 2) 그 밖의 명령: 움직일 수 있는 장수마다 하나씩
    for (const id of readyOfficers(s, city)) {
      const c = s.cities[city];
      const o = OFFICERS[id];
      // 병력이 모자라면 징병, 금이 넉넉하면 더 모은다
      if (c.troops < AI.wantTroops || (c.gold >= AI.richGold && c.troops < AI.maxTroops)) {
        const n = [5000, 3000, 1000].find(x => canDraft(s, city, x));
        if (n) { s = draft(s, city, id, n).state; continue; }
      }
      // 훈련
      if (c.training < AI.wantTraining && o.lead >= 60) { s = train(s, city, id).state; continue; }
      // 재야 등용 / 탐색
      const found = foundIn(s, city);
      if (found.length && o.cha >= 50) {
        const r = recruit(s, city, id, found[0], rand); s = r.state;
        if (r.ok) news.push(`${name} 군이 ${eulreul(OFFICERS[found[0]].name)} 등용했다.`);
        continue;
      }
      if (hiddenIn(s, city).length && o.int + o.cha >= 120 && rand() < 0.5) { s = search(s, city, id, rand).state; continue; }
      // 계략 (이웃 적, 특히 플레이어)
      const enemies = CITIES[city].roads.filter(t => s.cities[t].owner && s.cities[t].owner !== lord && !peaceWith(s, s.cities[t].owner));
      if (enemies.length && o.int >= 75 && canPlot(s, city) && rand() < P.plotChance) {
        const target = enemies.find(t => s.cities[t].owner === player) ?? enemies[0];
        const victims = plotOfficers(s, target).filter(v => s.officers[v].loyalty < 90);
        const r = victims.length && rand() < 0.6
          ? runPlot(s, "rift", city, id, target, rand, victims[0])
          : runPlot(s, "arson", city, id, target, rand);
        s = r.state;
        if (s.cities[target].owner === player) news.push(`${name} 군의 계략: ${r.text}`);
        continue;
      }
      // 빼 오기
      const poachable = poachTargets(s, city).filter(v => poachChance(s, id, v) >= 0.25);
      if (poachable.length && rand() < P.poachChance) {
        const v = poachable[0], from = s.officers[v].lord;
        const r = poach(s, city, id, v, rand); s = r.state;
        if (r.ok) news.push(`${iga(OFFICERS[v].name)} ${LORDS[from!].name} 군을 떠나 ${name} 군으로 넘어갔다!`);
        continue;
      }
      // 내정: 농업·상업, 낮으면 민심·성벽
      const dev = (["heart", "farm", "trade", "wall"] as DomesticId[]).find(k => (k === "heart" ? c.heart < 50 : c[k] < AI.wantDev) && !canDomestic(s, city, k));
      if (dev && (DOMESTIC[dev].stat === "pol" ? o.pol : o.cha) >= 40) { s = domestic(s, city, dev, id).state; continue; }
    }
    // 포상: 충성이 낮은 장수
    for (const id of Object.keys(s.officers)) {
      if (s.officers[id].city === city && s.officers[id].loyalty < AI.rewardBelow && canReward(s, city, id)) s = reward(s, city, id).state;
    }
  }
  // 포로: 등용 시도, 안 되면 풀어 준다
  for (const id of prisonersOf(s)) {
    const r = recruitPrisoner(s, id, rand);
    s = r.ok ? r.state : releasePrisoner(s, id);
    if (r.ok) news.push(`${name} 군이 포로 ${eulreul(OFFICERS[id].name)} 등용했다.`);
  }
  return { state: { ...s, player, diplomacy: s0.diplomacy }, news, wars, pending };
}

/** 모든 컴퓨터 군주의 한 달 (플레이어 빼고, 살아 있는 군주만) */
export function runAI(s0: GameState, rand: Random, defer = false): AiResult {
  let s = s0;
  const news: string[] = [], wars: AiWar[] = [], pending: PendingAttack[] = [];
  for (const lord of aliveLords(s0)) {
    if (lord === s0.player || !aliveLords(s).includes(lord)) continue;
    const r = aiLordMonth(s, lord, rand, defer);
    s = r.state; news.push(...r.news); wars.push(...r.wars); pending.push(...r.pending);
  }
  return { state: s, news, wars, pending };
}

/** 끝났나: 내 도시가 없으면 패배, 다른 군주가 모두 사라지면 천하통일 */
export function gameEnd(s: GameState): "win" | "lose" | null {
  if (!citiesOf(s, s.player).length) return "lose";
  if (aliveLords(s).every(l => l === s.player)) return "win";
  return null;
}

