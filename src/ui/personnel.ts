// 인사 창: 탐색 · 등용 · 빼 오기 · 포상. 명령 → (대상) → 보낼 장수 → 결과
import { CITIES, type CityId } from "../data/cities";
import { LORDS } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { PERSONNEL } from "../data/personnel";
import {
  canPoach, canReward, foundIn, poach, poachChance, poachTargets, readyOfficers, recruit, recruitChance, reward, search, searchChance,
  type Outcome
} from "../rules/personnel";
import { makeRandom, newSeed } from "../rules/random";
import { getState, setState } from "../store";
import { el, openPopup } from "./popup";
import { faceEl } from "./portrait";

export const rand = makeRandom(newSeed());
/** 확률을 말로 */
export const chanceWord = (p: number) => (p >= 0.6 ? "높음" : p >= 0.3 ? "보통" : p >= 0.1 ? "낮음" : "거의 없음");
export const loyaltyWord = (n: number) => (n >= 85 ? "높음" : n >= 65 ? "보통" : "낮음");

type Col = { head: string; value: (id: string) => string };

/** 장수 고르기 표 */
export function pickOfficer(title: string, note: string, ids: string[], cols: Col[], onPick: (id: string) => void, back: () => void) {
  const box = el("div", "card");
  box.append(el("h2", "", title), el("p", "muted", note));
  if (!ids.length) box.append(el("p", "", "고를 수 있는 장수가 없다."));
  else {
    const table = el("table", "table");
    const head = el("tr");
    for (const h of ["장수", ...cols.map(c => c.head)]) head.append(el("th", "", h));
    table.append(head);
    for (const id of ids) {
      const tr = el("tr", "click");
      const name = el("td");
      const who = el("span", "who");
      who.append(faceEl(id), OFFICERS[id].name);
      name.append(who);
      tr.append(name);
      for (const c of cols) tr.append(el("td", "", c.value(id)));
      tr.addEventListener("click", () => onPick(id));
      table.append(tr);
    }
    box.append(table);
  }
  openPopup(box, back);
}

/** 결과 창 */
export function showResult(r: Outcome, onChange: () => void, back: () => void) {
  setState(r.state);
  onChange();
  const box = el("div", "card result");
  if (r.who) box.append(faceEl(r.who, r.ok ? "#f3d98f" : "#8a7c66"));
  box.append(el("h2", "", r.ok ? "성공" : "실패"), el("p", "", r.text));
  box.classList.add(r.ok ? "ok" : "fail");
  openPopup(box, back);
  box.querySelector(".popup-close")!.textContent = "확인";
}

const STAT = (k: "int" | "cha" | "war") => ({ head: { int: "지력", cha: "매력", war: "무력" }[k], value: (id: string) => String(OFFICERS[id][k]) });

export function showPersonnel(city: CityId, onChange: () => void) {
  const s = getState();
  const back = () => showPersonnel(city, onChange);
  const ready = readyOfficers(s, city);
  const found = foundIn(s, city);
  const targets = poachTargets(s, city);
  const box = el("div", "card");
  box.append(el("h2", "", `인사 · ${CITIES[city].name}`), el("p", "muted", `이번 달 움직일 수 있는 장수 ${ready.length}명 · 금 ${s.cities[city].gold}`));
  const menu = el("div", "menu");
  const item = (name: string, desc: string, enabled: boolean, run: () => void) => {
    const b = el("button", "menu-item");
    b.type = "button";
    b.disabled = !enabled;
    b.append(el("b", "", name), el("small", "", desc));
    b.addEventListener("click", run);
    menu.append(b);
  };

  item("탐색", "이 도시와 길로 이어진 이웃 도시에 숨은 재야를 찾는다", ready.length > 0, () =>
    pickOfficer("탐색 · 누구를 보낼까", "지력과 매력이 높을수록 잘 찾는다", ready, [STAT("int"), STAT("cha"), { head: "찾을 가능성", value: id => chanceWord(searchChance(id)) }],
      id => showResult(search(getState(), city, id, rand), onChange, back), back));

  item("등용", found.length ? `찾아낸 재야 ${found.length}명을 데려온다` : "찾아낸 재야가 없다 (먼저 탐색)", found.length > 0 && ready.length > 0, () =>
    pickOfficer("등용 · 누구를 데려올까", "인연이 있는 장수는 잘 따라온다", found, [{ head: "있는 곳", value: id => CITIES[getState().officers[id].city].name }, STAT("war"), STAT("int"), STAT("cha"), { head: "인연", value: id => (OFFICERS[id].bond === s.player ? "있음" : "-") }],
      target => pickOfficer(`등용 · ${OFFICERS[target].name}에게 누구를 보낼까`, "매력이 높을수록 잘 설득한다", readyOfficers(getState(), city),
        [STAT("cha"), { head: "가능성", value: id => chanceWord(recruitChance(getState(), id, target)) }],
        id => showResult(recruit(getState(), city, id, target, rand), onChange, back), back), back));

  item("빼 오기", targets.length ? `이웃 적 장수 ${targets.length}명 · 선물 금 ${PERSONNEL.poach.gift}` : "길로 이어진 적 도시가 없다", targets.length > 0 && ready.length > 0 && canPoach(s, city), () =>
    pickOfficer("빼 오기 · 누구를 꼬여 올까", "충성이 낮을수록, 의리가 약할수록 잘 넘어온다. 군주는 빼 올 수 없다", targets,
      [{ head: "소속", value: id => `${LORDS[getState().officers[id].lord!].name} · ${CITIES[getState().officers[id].city].name}` }, STAT("war"), STAT("int"),
        { head: "충성", value: id => loyaltyWord(getState().officers[id].loyalty) }],
      target => pickOfficer(`빼 오기 · ${OFFICERS[target].name}에게 누구를 보낼까`, `선물로 금 ${PERSONNEL.poach.gift}을 보낸다. 실패하면 금만 날린다`, readyOfficers(getState(), city),
        [STAT("cha"), { head: "가능성", value: id => chanceWord(poachChance(getState(), id, target)) }],
        id => showResult(poach(getState(), city, id, target, rand), onChange, back), back), back));

  const mine = Object.keys(s.officers).filter(id => canReward(s, city, id) && s.officers[id].city === city);
  item("포상", `금 ${PERSONNEL.reward.gold}을 주고 충성 +${PERSONNEL.reward.loyalty} (빼앗기지 않게)`, mine.length > 0, () =>
    pickOfficer("포상 · 누구에게 줄까", `금 ${PERSONNEL.reward.gold} · 충성 +${PERSONNEL.reward.loyalty}. 행동은 쓰지 않는다`, mine,
      [{ head: "충성", value: id => String(getState().officers[id].loyalty) }],
      id => showResult(reward(getState(), city, id), onChange, back), back));

  box.append(menu);
  openPopup(box);
}
