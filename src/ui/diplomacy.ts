// 외교 창: 군주마다 관계·신뢰를 보고 선물 · 휴전 · 동맹 · 파기
import { CITIES, type CityId } from "../data/cities";
import { DIPLO } from "../data/diplomacy";
import { LORDS, type LordId } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { atPeace, breakPact, diploTargets, gift, pactChance, propose, relationText } from "../rules/diplomacy";
import { readyOfficers } from "../rules/personnel";
import { lordTotals } from "../rules/state";
import { getState } from "../store";
import { chanceWord, pickOfficer, rand, showResult } from "./personnel";
import { el, openPopup } from "./popup";
import { faceEl } from "./portrait";

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

export function showDiplomacy(city: CityId, onChange: () => void) {
  const s = getState();
  const back = () => showDiplomacy(city, onChange);
  const ready = readyOfficers(s, city);
  const gold = s.cities[city].gold;
  const box = el("div", "card march");
  box.append(el("h2", "", `외교 · ${CITIES[city].name}`),
    el("p", "muted", `사신으로 보낼 장수 ${ready.length}명 · 금 ${gold} · 사신의 매력과 상대의 신뢰가 중요하다. 상대가 훨씬 강하면 잘 받아 주지 않는다.`));
  const list = el("div", "rows");
  const me = lordTotals(s, s.player);
  for (const lord of diploTargets(s)) {
    const r = s.diplomacy[lord], t = lordTotals(s, lord);
    const row = el("div", atPeace(s, lord) ? "row unit on" : "row unit");
    const who = el("span", "who");
    who.append(faceEl(LORDS[lord].officer, hex(LORDS[lord].color)), `${LORDS[lord].name} 군`);
    const info = el("small", "muted", `${relationText(s, lord)} · 신뢰 ${r.trust} · 도시 ${t.cities} · 병력 ${t.troops}${t.troops > me.troops * 1.5 ? " (우리보다 훨씬 강함)" : ""}`);
    const acts = el("span", "tactics");
    const act = (name: string, enabled: boolean, title: string, run: () => void) => {
      const b = el("button", "btn tac", name);
      b.type = "button"; b.disabled = !enabled; b.title = title;
      b.addEventListener("click", run);
      acts.append(b);
    };
    const envoy = (title: string, chance: (id: string) => number | null, run: (id: string) => void) =>
      pickOfficer(title, "매력이 높은 장수일수록 잘 설득한다. 보낸 장수는 이번 달 행동 완료", readyOfficers(getState(), city),
        [{ head: "매력", value: id => String(OFFICERS[id].cha) }, ...(chance("") === null ? [] : [{ head: "가능성", value: (id: string) => chanceWord(chance(id)!) }])],
        run, back);
    act(`선물 ${DIPLO.gift.gold}`, ready.length > 0 && gold >= DIPLO.gift.gold, `신뢰 +${DIPLO.gift.trust}`, () =>
      envoy(`선물 · ${LORDS[lord].name}에게 누구를 보낼까`, () => null, id => showResult(gift(getState(), city, id, lord), onChange, back)));
    for (const kind of ["truce", "ally"] as const) {
      const name = kind === "ally" ? "동맹" : "휴전";
      act(name, ready.length > 0 && gold >= DIPLO[kind].gold && !(kind === "truce" ? atPeace(s, lord) : r.ally > 0),
        `${DIPLO[kind].months}달 · 예물 금 ${DIPLO[kind].gold}`, () =>
          envoy(`${name} · ${LORDS[lord].name}에게 누구를 보낼까 (예물 금 ${DIPLO[kind].gold})`, id => (id ? pactChance(getState(), kind, id, lord as LordId) : 0),
            id => showResult(propose(getState(), kind, city, id, lord, rand), onChange, back)));
    }
    act("파기", atPeace(s, lord), `약속을 깬다 (신뢰 −${DIPLO.breakTrust})`, () => showResult(breakPact(getState(), lord), onChange, back));
    row.append(who, info, acts);
    list.append(row);
  }
  box.append(list);
  openPopup(box);
}
