// 군사 창: 징병 · 훈련 · 출진(준비 창) · 포로
import { CITIES, type CityId } from "../data/cities";
import { LORDS } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { MILITARY, TACTICS, type TacticId } from "../data/war";
import { canDraft, draft, draftCost, train, trainGain } from "../rules/military";
import { readyOfficers } from "../rules/personnel";
import { canMarch, defenderUnits, makeWarSetup, prisonersOf, recruitPrisoner, recruitPrisonerChance, releasePrisoner, warTargets, type WarSetup } from "../rules/war";
import { iga } from "../rules/josa";
import { getState, setState } from "../store";
import { chanceWord, pickOfficer, rand, showResult } from "./personnel";
import { closePopup, el, openPopup } from "./popup";

/** 전투 방식: 자동 전투 / 칸 지도에서 직접 지휘 */
export type WarMode = "auto" | "grid";
import { faceEl, toast } from "./portrait";

export function showMilitary(city: CityId, onChange: () => void, onMarch: (setup: WarSetup, mode: WarMode) => void) {
  const s = getState();
  const back = () => showMilitary(city, onChange, onMarch);
  const ready = readyOfficers(s, city);
  const c = s.cities[city];
  const box = el("div", "card");
  box.append(el("h2", "", `군사 · ${CITIES[city].name}`), el("p", "muted", `병력 ${c.troops} · 훈련 ${c.training} · 금 ${c.gold} · 식량 ${c.food} · 움직일 장수 ${ready.length}명`));
  const menu = el("div", "menu");
  const item = (name: string, desc: string, enabled: boolean, run: () => void) => {
    const b = el("button", "menu-item");
    b.type = "button";
    b.disabled = !enabled;
    b.append(el("b", "", name), el("small", "", desc));
    b.addEventListener("click", run);
    menu.append(b);
  };
  item("징병", `금 ${MILITARY.draft.gold}에 병사 ${MILITARY.draft.per}명 (민심이 조금 준다)`, ready.length > 0 && canDraft(s, city, MILITARY.draft.per), () => {
    const pick = el("div", "card");
    pick.append(el("h2", "", "징병 · 몇 명을 모을까"));
    const row = el("div", "menu");
    for (const n of MILITARY.draft.options) {
      const b = el("button", "menu-item");
      b.type = "button";
      b.disabled = !canDraft(getState(), city, n);
      b.append(el("b", "", `${n}명`), el("small", "", `금 ${draftCost(n)}`));
      b.addEventListener("click", () => pickOfficer("징병 · 누구에게 맡길까", "맡은 장수는 이번 달 행동 완료", readyOfficers(getState(), city),
        [{ head: "매력", value: id => String(OFFICERS[id].cha) }], id => showResult(draft(getState(), city, id, n), onChange, back), back));
      row.append(b);
    }
    pick.append(row);
    openPopup(pick, back);
  });
  item("훈련", "병사를 조련한다. 통솔이 높은 장수일수록 많이 오른다", ready.length > 0 && c.training < MILITARY.train.max, () =>
    pickOfficer("훈련 · 누구에게 맡길까", `지금 훈련 ${c.training}`, ready,
      [{ head: "통솔", value: id => String(OFFICERS[id].lead) }, { head: "오름", value: id => `+${trainGain(id)}` }],
      id => showResult(train(getState(), city, id), onChange, back), back));
  const why = canMarch(s, city);
  item("출진", why ?? `이웃 도시를 친다: ${warTargets(s, city).map(t => CITIES[t].name).join(", ")}`, !why && ready.length > 0, () => {
    const targets = warTargets(getState(), city);
    const pick = el("div", "card");
    pick.append(el("h2", "", "출진 · 어디를 칠까"));
    const row = el("div", "menu");
    for (const t of targets) {
      const tc = getState().cities[t];
      const b = el("button", "menu-item");
      b.type = "button";
      const defs = defenderUnits(getState(), t).filter(u => u.officer).length;
      b.append(el("b", "", CITIES[t].name), el("small", "", `${tc.owner ? `${LORDS[tc.owner].name} 군` : "주인 없는 땅"} · 병력 ${tc.troops} · 장수 ${defs}명 · 성벽 ${tc.wall}${tc.confused ? " · 혼란 중" : ""}`));
      b.addEventListener("click", () => showMarch(city, t, onMarch, back));
      row.append(b);
    }
    pick.append(row);
    openPopup(pick, back);
  });
  const prisoners = prisonersOf(s);
  item("포로", prisoners.length ? `잡아 둔 포로 ${prisoners.length}명 (등용·풀어 주기)` : "잡아 둔 포로가 없다", prisoners.length > 0, () => showPrisoners(onChange, back));
  box.append(menu);
  openPopup(box);
}

/** 출진 준비: 부대장(최대 5) · 보낼 병력 · 부대마다 작전 */
function showMarch(from: CityId, target: CityId, onMarch: (setup: WarSetup, mode: WarMode) => void, back: () => void) {
  const s = getState();
  const ready = readyOfficers(s, from).sort((a, b) => (OFFICERS[b].lead + OFFICERS[b].war) - (OFFICERS[a].lead + OFFICERS[a].war));
  const chosen = new Map<string, TacticId>(ready.slice(0, Math.min(3, MILITARY.maxUnits)).map(id => [id, OFFICERS[id].int >= 85 ? "fire" : "charge"]));
  let rate = 0.8;
  const box = el("div", "card march");
  const tc = s.cities[target];
  box.append(el("h2", "", `출진 · ${CITIES[from].name} → ${CITIES[target].name}`),
    el("p", "muted", `상대: ${tc.owner ? `${LORDS[tc.owner].name} 군` : "주인 없는 땅 (수비대)"} · 병력 ${tc.troops} · 성벽 ${tc.wall} · 훈련 ${tc.training}`));
  const list = el("div", "rows");
  const troopsRow = el("div", "troops-row");
  const slider = el("input");
  slider.type = "range"; slider.min = "20"; slider.max = "100"; slider.step = "10"; slider.value = "80"; slider.id = "march-rate";
  const troopsText = el("b");
  troopsRow.append(el("span", "", "보낼 병력"), slider, troopsText);
  const summary = el("p", "muted");
  const go = el("button", "btn", "자동 전투");
  go.type = "button";
  const lead = el("button", "btn gold", "직접 지휘 (칸 지도)");
  lead.type = "button";
  const goRow = el("div", "go-row");
  goRow.append(go, lead);

  const total = () => Math.floor(s.cities[from].troops * rate);
  const units = () => {
    const ids = [...chosen.keys()];
    const each = Math.floor(total() / Math.max(1, ids.length));
    return ids.map(id => ({ officer: id, troops: each, tactic: chosen.get(id)! }));
  };
  const draw = () => {
    list.replaceChildren();
    for (const id of ready) {
      const on = chosen.has(id);
      const row = el("div", on ? "row unit on" : "row unit");
      const check = el("button", "btn", on ? "출전" : "대기");
      check.type = "button";
      check.addEventListener("click", () => {
        if (on) chosen.delete(id);
        else if (chosen.size < MILITARY.maxUnits) chosen.set(id, OFFICERS[id].int >= 85 ? "fire" : "charge");
        else toast(`부대장은 최대 ${MILITARY.maxUnits}명`);
        draw();
      });
      const name = el("span", "who");
      name.append(faceEl(id), `${OFFICERS[id].name}`);
      const stats = el("small", "muted", `통솔 ${OFFICERS[id].lead} · 무력 ${OFFICERS[id].war} · 지력 ${OFFICERS[id].int}`);
      const tactics = el("span", "tactics");
      for (const [t, info] of Object.entries(TACTICS) as [TacticId, (typeof TACTICS)[TacticId]][]) {
        const b = el("button", chosen.get(id) === t ? "btn tac on" : "btn tac", info.name);
        b.type = "button";
        b.title = info.desc;
        b.disabled = !on;
        b.addEventListener("click", () => { chosen.set(id, t); draw(); });
        tactics.append(b);
      }
      row.append(check, name, stats, tactics);
      list.append(row);
    }
    const u = units();
    troopsText.textContent = `${total()}명 (부대마다 ${u.length ? u[0].troops : 0})`;
    const setup = makeWarSetup(getState(), from, target, u);
    summary.textContent = `들고 갈 식량 ${setup.food} · 상대 부대 ${setup.def.length}개 · 작전: 돌격(세게, 많이 다침) · 포위(병력 많을 때) · 화계(지력) · 수비(덜 다침)`;
    go.disabled = lead.disabled = !u.length || total() < 500;
  };
  slider.addEventListener("input", () => { rate = Number(slider.value) / 100; draw(); });
  go.addEventListener("click", () => { closePopup(); onMarch(makeWarSetup(getState(), from, target, units()), "auto"); });
  lead.addEventListener("click", () => { closePopup(); onMarch(makeWarSetup(getState(), from, target, units()), "grid"); });
  box.append(list, troopsRow, summary, goRow);
  draw();
  openPopup(box, back);
}

/** 포로 처리: 등용 시도 / 풀어 주기 */
export function showPrisoners(onChange: () => void, back?: () => void) {
  const s = getState();
  const ids = prisonersOf(s);
  if (!ids.length) { back?.(); return; }
  const box = el("div", "card");
  box.append(el("h2", "", `포로 ${ids.length}명`), el("p", "muted", "등용에 실패하면 그대로 포로로 남는다. 풀어 주면 원래 군주에게 돌아간다."));
  const list = el("div", "rows");
  for (const id of ids) {
    const row = el("div", "row unit");
    const name = el("span", "who");
    name.append(faceEl(id), OFFICERS[id].name);
    const lord = s.officers[id].lord;
    const rec = el("button", "btn gold", `등용 (${chanceWord(recruitPrisonerChance(s, id))})`);
    rec.type = "button";
    rec.addEventListener("click", () => {
      const r = recruitPrisoner(getState(), id, rand);
      setState(r.state); onChange();
      toast(r.ok ? `${iga(OFFICERS[id].name)} 우리 편이 되었다!` : `${OFFICERS[id].name}: "죽어도 섬기지 않겠다."`);
      showPrisoners(onChange, back);
    });
    const rel = el("button", "btn", "풀어 주기");
    rel.type = "button";
    rel.addEventListener("click", () => { setState(releasePrisoner(getState(), id)); onChange(); showPrisoners(onChange, back); });
    row.append(name, el("small", "muted", lord ? `${LORDS[lord].name} 군` : "재야"), rec, rel);
    list.append(row);
  }
  box.append(list);
  openPopup(box, back);
}
