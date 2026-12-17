// 장수 목록 창과 장수 카드
import { loadArt } from "../cardArt";
import { LORDS } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { ITEMS, PROFILES, SKILLS } from "../data/profiles";
import { dateOf } from "../rules/state";
import type { GameState } from "../rules/state";
import { el, openPopup } from "./popup";

const STATS = [["lead", "통솔"], ["war", "무력"], ["int", "지력"], ["pol", "정치"], ["cha", "매력"]] as const;

export function showOfficerList(s: GameState, title: string, ids: string[], back?: () => void) {
  const box = el("div", "card");
  box.append(el("h2", "", `${title} · ${ids.length}명`));
  const table = el("table", "table");
  const head = el("tr");
  for (const h of ["장수", "행동", "통솔", "무력", "지력", "정치", "매력", "특기", "충성"]) head.append(el("th", "", h));
  table.append(head);
  for (const id of ids) {
    const o = OFFICERS[id], st = s.officers[id];
    const tr = el("tr", "click");
    const isLord = st.lord && LORDS[st.lord].officer === id;
    for (const v of [o.name, st.acted ? "완료" : "○", o.lead, o.war, o.int, o.pol, o.cha, SKILLS[PROFILES[id].skill].name, isLord ? "군주" : st.lord ? st.loyalty : "재야"]) tr.append(el("td", "", String(v)));
    tr.addEventListener("click", () => showOfficerCard(s, id, () => showOfficerList(s, title, ids, back)));
    table.append(tr);
  }
  box.append(table);
  openPopup(box, back);
}

export function showOfficerCard(s: GameState, id: string, back?: () => void) {
  const o = OFFICERS[id], st = s.officers[id];
  const box = el("div", "card ocard");
  const art = el("div", "art");
  void loadArt(id).then(src => {
    if (src instanceof HTMLImageElement) { const img = el("img"); img.src = src.src; img.alt = o.name; art.append(img); }
    else art.append(src);
  });
  const info = el("div", "col grow");
  const lord = st.lord ? LORDS[st.lord].name : null;
  const pf = PROFILES[id];
  const age = dateOf(s.turn).year - pf.born;
  const title = el("div", "card-title");
  title.append(el("h2", "", o.name), el("span", "muted", `${age}세 · ${pf.gender}`));
  info.append(title, el("p", "muted", lord ? `${lord} 군 · ${LORDS[st.lord!].officer === id ? "군주" : `충성 ${st.loyalty}`}` : st.captiveOf ? `포로 (${LORDS[st.captiveOf].name} 군)` : "재야 (아무도 섬기지 않음)"),
    el("p", "desc", pf.desc));
  const bars = el("div", "bars");
  for (const [k, name] of STATS) {
    const bar = el("span", "bar"), fill = el("i");
    fill.style.width = `${o[k]}%`;
    bar.append(fill);
    bars.append(el("span", "", name), bar, el("b", "", String(o[k])));
  }
  info.append(bars);
  // 특기 · 보물
  const tags = el("div", "tags");
  const tag = (kind: string, name: string, desc: string) => { const t = el("div", `tag ${kind}`); t.append(el("b", "", name), el("span", "", desc)); tags.append(t); };
  tag("skill", `특기 「${SKILLS[pf.skill].name}」`, SKILLS[pf.skill].desc);
  if (pf.item) tag("item", `보물 「${ITEMS[pf.item].name}」`, ITEMS[pf.item].desc);
  info.append(tags);
  box.append(art, info);
  openPopup(box, back);
}
