// 계략 창: 계략 고르기 → 노릴 도시 → (노릴 장수) → 보낼 장수 → 결과
import { CITIES, type CityId } from "../data/cities";
import { LORDS } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { PLOT, PLOTS, type PlotId } from "../data/plots";
import { readyOfficers } from "../rules/personnel";
import { canPlot, defenseInt, plotChance, plotOfficers, plotTargets, runPlot } from "../rules/plots";
import { getState } from "../store";
import { chanceWord, loyaltyWord, pickOfficer, rand, showResult } from "./personnel";
import { el, openPopup } from "./popup";

function pickCity(title: string, cities: CityId[], onPick: (c: CityId) => void, back: () => void) {
  if (cities.length === 1) { onPick(cities[0]); return; }
  const box = el("div", "card");
  box.append(el("h2", "", title));
  const menu = el("div", "menu");
  for (const c of cities) {
    const st = getState().cities[c];
    const b = el("button", "menu-item");
    b.type = "button";
    const tags = [st.alert ? "경계 중" : "", st.confused ? "혼란" : ""].filter(Boolean).join(" · ");
    b.append(el("b", "", CITIES[c].name), el("small", "", `${LORDS[st.owner!].name} 군 · 머리(지력) ${defenseInt(getState(), c)}${tags ? ` · ${tags}` : ""}`));
    b.addEventListener("click", () => onPick(c));
    menu.append(b);
  }
  box.append(menu);
  openPopup(box, back);
}

export function showPlots(from: CityId, onChange: () => void) {
  const s = getState();
  const back = () => showPlots(from, onChange);
  const targets = plotTargets(s, from);
  const ready = readyOfficers(s, from);
  const box = el("div", "card");
  box.append(el("h2", "", `계략 · ${CITIES[from].name}`),
    el("p", "muted", targets.length
      ? `노릴 수 있는 이웃 적 도시: ${targets.map(c => CITIES[c].name).join(", ")} · 한 번에 금 ${PLOT.gold} · 움직일 장수 ${ready.length}명`
      : "길로 이어진 적 도시가 없다."));
  const menu = el("div", "menu");
  for (const id of Object.keys(PLOTS) as PlotId[]) {
    const p = PLOTS[id];
    const b = el("button", "menu-item");
    b.type = "button";
    b.disabled = !targets.length || !ready.length || !canPlot(s, from);
    b.append(el("b", "", p.name), el("small", "", p.desc));
    b.addEventListener("click", () => pickCity(`${p.name} · 어느 도시를 노릴까`, targets, city => {
      const agent = (target?: string) => pickOfficer(`${p.name} · 누구를 보낼까`,
        `상대 도시의 머리(지력 ${defenseInt(getState(), city)})와 지력을 겨룬다. 실패하면 들킬 수 있다`, readyOfficers(getState(), from),
        [{ head: "지력", value: a => String(OFFICERS[a].int) }, { head: "가능성", value: a => chanceWord(plotChance(getState(), id, a, city, target)) }],
        a => showResult(runPlot(getState(), id, from, a, city, rand, target), onChange, back), back);
      if (!p.needsOfficer) { agent(); return; }
      pickOfficer(`${p.name} · 누구를 노릴까`, id === "rift" ? "충성을 떨어뜨리면 빼 오기가 쉬워진다" : "충성과 의리가 낮을수록 넘어온다",
        plotOfficers(getState(), city),
        [{ head: "무력", value: t => String(OFFICERS[t].war) }, { head: "충성", value: t => loyaltyWord(getState().officers[t].loyalty) },
          { head: "내통", value: t => (getState().officers[t].secretTo === getState().player ? "약속함" : "-") }],
        t => agent(t), back);
    }, back));
    menu.append(b);
  }
  box.append(menu);
  openPopup(box);
}
