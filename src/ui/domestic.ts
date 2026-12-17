// 내정 창 (개간·상업·성벽 수리·민심 달래기)과 이동 창
import { CITIES, type CityId } from "../data/cities";
import { DOMESTIC, type DomesticId } from "../data/domestic";
import { OFFICERS } from "../data/officers";
import { canDomestic, domestic, domesticGain, move, moveTargets } from "../rules/domestic";
import { readyOfficers } from "../rules/personnel";
import { getState } from "../store";
import { pickOfficer, showResult } from "./personnel";
import { el, openPopup } from "./popup";
import { faceEl } from "./portrait";

const LABEL: Record<DomesticId, string> = { farm: "농업", trade: "상업", wall: "성벽", heart: "민심" };

export function showDomestic(city: CityId, onChange: () => void) {
  const s = getState();
  const back = () => showDomestic(city, onChange);
  const c = s.cities[city];
  const ready = readyOfficers(s, city);
  const box = el("div", "card");
  box.append(el("h2", "", `내정 · ${CITIES[city].name}`),
    el("p", "muted", `농업 ${c.farm} · 상업 ${c.trade} · 성벽 ${c.wall} · 민심 ${c.heart} · 금 ${c.gold} · 식량 ${c.food} · 움직일 장수 ${ready.length}명`));
  const menu = el("div", "menu");
  for (const id of Object.keys(DOMESTIC) as DomesticId[]) {
    const d = DOMESTIC[id];
    const why = canDomestic(s, city, id);
    const b = el("button", "menu-item");
    b.type = "button";
    b.disabled = !!why || !ready.length;
    const cost = d.gold ? `금 ${d.gold}` : `식량 ${d.food}`;
    b.append(el("b", "", d.name), el("small", "", `${d.desc} · ${cost}${why ? ` · ${why}` : ""}`));
    b.addEventListener("click", () => pickOfficer(`${d.name} · 누구에게 맡길까`, `${d.stat === "pol" ? "정치" : "매력"}가 높을수록 많이 오른다 · 지금 ${LABEL[id]} ${c[id]}`, readyOfficers(getState(), city),
      [{ head: d.stat === "pol" ? "정치" : "매력", value: o => String(OFFICERS[o][d.stat]) }, { head: "오름", value: o => `+${domesticGain(id, o)}` }],
      o => showResult(domestic(getState(), city, id, o), onChange, back), back));
    menu.append(b);
  }
  box.append(menu);
  openPopup(box);
}

/** 이동: 길로 이어진 내 도시로 장수 + 병력·금·식량 */
export function showMove(from: CityId, onChange: () => void) {
  const s = getState();
  const targets = moveTargets(s, from);
  const box = el("div", "card march");
  box.append(el("h2", "", `이동 · ${CITIES[from].name}`));
  if (!targets.length) {
    box.append(el("p", "", "길로 이어진 내 도시가 없다. 이웃 도시를 점령하면 옮길 수 있다."));
    openPopup(box);
    return;
  }
  let to = targets[0];
  const chosen = new Set<string>();
  const rates = { troops: 0, gold: 0, food: 0 };
  const dest = el("div", "lords");
  const list = el("div", "rows");
  const sliders = el("div", "rows");
  const summary = el("p", "muted");
  const go = el("button", "btn gold", "옮기기");
  go.type = "button";
  const c = s.cities[from];
  const amount = (k: keyof typeof rates) => Math.floor(c[k] * rates[k]);

  const draw = () => {
    dest.replaceChildren(el("span", "muted", "어디로:"));
    for (const t of targets) {
      const b = el("button", t === to ? "btn tac on" : "btn tac", CITIES[t].name);
      b.type = "button";
      b.addEventListener("click", () => { to = t; draw(); });
      dest.append(b);
    }
    list.replaceChildren();
    for (const id of readyOfficers(getState(), from)) {
      const on = chosen.has(id);
      const row = el("div", on ? "row unit on" : "row unit");
      const btn = el("button", "btn", on ? "보냄" : "남음");
      btn.type = "button";
      btn.addEventListener("click", () => { if (on) chosen.delete(id); else chosen.add(id); draw(); });
      const who = el("span", "who");
      who.append(faceEl(id), OFFICERS[id].name);
      row.append(btn, who, el("small", "muted", `통솔 ${OFFICERS[id].lead} · 무력 ${OFFICERS[id].war} · 정치 ${OFFICERS[id].pol}`));
      list.append(row);
    }
    summary.textContent = `${CITIES[from].name} → ${CITIES[to].name} · 장수 ${chosen.size}명 · 병력 ${amount("troops")} · 금 ${amount("gold")} · 식량 ${amount("food")}`;
    go.disabled = chosen.size === 0;
  };
  for (const [k, name] of [["troops", "병력"], ["gold", "금"], ["food", "식량"]] as const) {
    const row = el("div", "troops-row");
    const input = el("input");
    input.type = "range"; input.min = "0"; input.max = "100"; input.step = "10"; input.value = "0"; input.id = `move-${k}`;
    const label = el("b", "", "0");
    input.addEventListener("input", () => { rates[k] = Number(input.value) / 100; label.textContent = String(amount(k)); draw(); });
    row.append(el("span", "", `${name} (${c[k]})`), input, label);
    sliders.append(row);
  }
  go.addEventListener("click", () => showResult(move(getState(), from, to, [...chosen], { troops: amount("troops"), gold: amount("gold"), food: amount("food") }), onChange, () => {}));
  box.append(dest, el("p", "muted", "보낼 장수 (1명 이상) — 옮긴 장수는 이번 달 행동 완료"), list, sliders, summary, go);
  draw();
  openPopup(box);
}
