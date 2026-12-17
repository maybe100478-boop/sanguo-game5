import Phaser from "phaser";
import { CITIES, type CityId } from "../data/cities";
import { LORDS, type LordId } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { FONT, FONT_PLAIN, SCREEN, TOP_BAR } from "../data/screen";
import { dateOf, endMonth, lordTotals, officersIn } from "../rules/state";
import { canFullscreen, toggleFullscreen } from "../fullscreen";
import { gameEnd, runAI, type AiResult } from "../rules/ai";
import { atPeace, relationText } from "../rules/diplomacy";
import { makeRandom, newSeed } from "../rules/random";
import { getState, setState } from "../store";
import { showOfficerList } from "../ui/officers";
import { showPersonnel } from "../ui/personnel";
import { showDiplomacy } from "../ui/diplomacy";
import { showDomestic, showMove } from "../ui/domestic";
import { showMilitary } from "../ui/military";
import { showPlots } from "../ui/plots";
import { closePopup, el, openPopup } from "../ui/popup";
import { faceEl, toast } from "../ui/portrait";
import { makeButton } from "./button";
import { makeCities, paintCities, type CityView } from "./cityLayer";
import { drawMap } from "./mapArt";

const aiRand = makeRandom(newSeed());
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
/** 명령 6가지와 아이콘 한자 */
const COMMANDS = [["내정", "政"], ["군사", "軍"], ["인사", "人"], ["계략", "計"], ["외교", "外"], ["이동", "移"]] as const;

/** 천하 지도: 도시를 누르면 오른쪽 판에 도시 정보·명령, 위에는 날짜·세력 합계·다음 달 */
export class MapScene extends Phaser.Scene {
  private views = new Map<CityId, CityView>();
  private top!: Phaser.GameObjects.Text;
  private dateText!: Phaser.GameObjects.Text;
  private selected: CityId | null = null;
  private sheet: HTMLElement | null = null;

  private focus: CityId | null = null;

  constructor() { super("map"); }

  init(data: { focus?: CityId }) { this.focus = data?.focus ?? null; }

  create() {
    const s = getState();
    const { width } = SCREEN;
    this.add.rectangle(width / 2, TOP_BAR / 2, width, TOP_BAR, 0x1a140e);
    const flag = this.add.rectangle(24, TOP_BAR / 2, 22, 22, LORDS[s.player].color).setOrigin(0, 0.5);
    flag.setStrokeStyle(2, 0xf3d98f);
    this.add.text(56, TOP_BAR / 2, `${LORDS[s.player].name} 군`, { fontFamily: FONT, fontSize: "30px", color: "#f3d98f" }).setOrigin(0, 0.5);
    this.dateText = this.add.text(190, TOP_BAR / 2, "", { fontFamily: FONT, fontSize: "30px", color: "#f1e4c8" }).setOrigin(0, 0.5);
    this.top = this.add.text(420, TOP_BAR / 2, "", { fontFamily: FONT_PLAIN, fontSize: "24px", color: "#e0d0b0" }).setOrigin(0, 0.5);
    makeButton(this, width - 110, TOP_BAR / 2, 190, 42, "다음 달 ▶", () => this.nextMonth(), 24);
    if (canFullscreen()) makeButton(this, width - 240, TOP_BAR / 2, 52, 42, "⛶", () => void toggleFullscreen(), 26);

    drawMap(this);
    this.views = makeCities(this, c => this.select(c));
    this.events.once("shutdown", () => { this.sheet?.remove(); closePopup(); });
    this.refresh();
    // 전쟁 다시 보기에서 돌아왔는데 이미 끝난 판이면
    const end = gameEnd(s);
    if (end) { this.showEnd(end); return; }
    const mine = s.cities[LORDS[s.player].capital].owner === s.player ? LORDS[s.player].capital : (Object.keys(s.cities) as CityId[]).find(c => s.cities[c].owner === s.player);
    this.select(this.focus ?? mine ?? LORDS[s.player].capital);
  }

  private refresh() {
    const s = getState();
    const d = dateOf(s.turn);
    this.dateText.setText(`${d.text} · ${d.season}`);
    const t = lordTotals(s, s.player);
    this.top.setText(`도시 ${t.cities}   금 ${t.gold}   병력 ${t.troops}`);
    paintCities(this.views, c => s.cities[c].owner);
    for (const [id, v] of this.views) v.ring.setVisible(id === this.selected);
  }

  private nextMonth() {
    closePopup();
    // 다른 군주들이 움직이고 → 한 달이 지난다
    const ai = runAI(getState(), aiRand);
    setState(endMonth(ai.state));
    for (const l of Object.keys(ai.state.diplomacy) as LordId[]) {
      const was = ai.state.diplomacy[l], now = getState().diplomacy[l];
      if (was.ally > 0 && now.ally === 0) ai.news.unshift(`${LORDS[l].name} 군과의 동맹이 끝났다.`);
      else if (was.truce > 0 && now.truce === 0 && now.ally === 0) ai.news.unshift(`${LORDS[l].name} 군과의 휴전이 끝났다.`);
    }
    const d = dateOf(getState().turn);
    const end = gameEnd(getState());
    if (end) { this.showEnd(end, ai); return; }
    if (ai.news.length) this.time.delayedCall(900, () => this.showNews(ai));
    const banner = this.add.text(SCREEN.width / 2, 300, d.text, {
      fontFamily: FONT, fontSize: "80px", color: "#f3d98f", stroke: "#1a140e", strokeThickness: 10
    }).setOrigin(0.5).setDepth(30).setAlpha(0);
    this.tweens.add({ targets: banner, alpha: 1, duration: 250, yoyo: true, hold: 600, onComplete: () => banner.destroy() });
    if (d.month === 9) toast("가을 수확! 도시마다 식량이 들어왔다");
    this.refresh();
    if (this.selected) this.select(this.selected);
  }

  /** 이번 달 소식. 내 도시가 공격받았으면 그 전쟁을 볼 수 있다 */
  private showNews(ai: AiResult) {
    const box = el("div", "card news");
    box.append(el("h2", "", `${dateOf(getState().turn).text} 소식`));
    const list = el("ul", "news-list");
    for (const n of ai.news) list.append(el("li", n.includes(LORDS[getState().player].name) || ai.wars.some(w => w.text[0] === n) ? "warn" : "", n));
    box.append(list);
    for (const w of ai.wars) {
      const b = el("button", "btn gold", `${CITIES[w.setup.city].name} 전투 보기`);
      b.type = "button";
      b.addEventListener("click", () => { closePopup(); this.scene.start("war", { setup: w.setup, report: w.report, text: w.text }); });
      box.append(b);
    }
    openPopup(box);
  }

  /** 끝: 천하통일 또는 패배 */
  private showEnd(end: "win" | "lose", ai?: AiResult) {
    const box = el("div", "card result");
    box.append(el("h2", "", end === "win" ? "천하통일!" : "패배"),
      el("p", "", end === "win" ? `${LORDS[getState().player].name}의 깃발 아래 천하가 하나가 되었다. (${dateOf(getState().turn).text})` : "마지막 도시를 잃었다. 다시 일어서자."));
    for (const n of ai?.news ?? []) box.append(el("p", "muted", n));
    // 마지막 전투를 볼 수 있다 (보고 나면 다시 이 창)
    for (const w of ai?.wars ?? []) {
      const b = el("button", "btn gold", `${CITIES[w.setup.city].name} 전투 보기`);
      b.type = "button";
      b.addEventListener("click", () => { closePopup(); this.scene.start("war", { setup: w.setup, report: w.report, text: w.text }); });
      box.append(b);
    }
    openPopup(box, () => this.scene.start("title"));
    box.querySelector(".popup-close")!.textContent = "처음으로";
  }

  private select(id: CityId) {
    this.selected = id;
    this.refresh();
    const s = getState();
    const c = s.cities[id];
    this.sheet?.remove();
    const side = el("div", "side");
    // 머리: 태수 얼굴(누르면 카드) · 도시 이름 · 주인
    const head = el("div", "head");
    const gov = c.governor;
    head.append(gov ? faceEl(gov, c.owner ? hex(LORDS[c.owner].color) : "#b8a888", true) : el("span", "face"));
    const title = el("div", "col");
    const h = el("h3");
    if (c.owner) { const f = el("span", "flag"); f.style.setProperty("--lord", hex(LORDS[c.owner].color)); h.append(f); }
    h.append(CITIES[id].name);
    const ownerName = c.owner ? `${LORDS[c.owner].name} 군${c.owner !== s.player && atPeace(s, c.owner) ? ` · ${relationText(s, c.owner)}` : ""}` : "주인 없는 땅";
    const tags = [c.alert ? `경계 ${c.alert}달` : "", c.confused ? `혼란 ${c.confused}달` : ""].filter(Boolean).join(" · ");
    title.append(h, el("span", "muted", ownerName), el("span", "muted", [gov ? `태수 ${OFFICERS[gov].name}` : "", tags].filter(Boolean).join(" · ")));
    head.append(title);
    // 꼭 필요한 숫자만: 병력 · 금 · 민심
    const stats = el("div", "stats");
    for (const [k, v] of [["병력", c.troops], ["금", c.gold], ["민심", c.heart]] as const) {
      const d = el("div"); d.append(el("span", "", k), el("b", "", String(v))); stats.append(d);
    }
    // 나머지는 「자세히」
    const more = el("button", "more", "자세히 ▾");
    more.type = "button";
    const detail = el("div", "detail");
    detail.hidden = true;
    for (const [k, v] of [["식량", c.food], ["인구", `${c.people}만`], ["농업", c.farm], ["상업", c.trade], ["성벽", c.wall], ["훈련", c.training]] as const) detail.append(el("span", "", k), el("b", "", String(v)));
    more.addEventListener("click", () => { detail.hidden = !detail.hidden; more.textContent = detail.hidden ? "자세히 ▾" : "접기 ▴"; });
    const here = officersIn(s, id);
    const list = el("button", "btn wide", `장수 ${here.length}명 보기`);
    list.type = "button";
    list.disabled = here.length === 0;
    list.addEventListener("click", () => showOfficerList(s, `${CITIES[id].name}의 장수`, here));
    // 명령 6개 (크게)
    const cmds = el("div", "cmds2");
    const mine = c.owner === s.player;
    for (const [name, mark] of COMMANDS) {
      const b = el("button", "cmd");
      b.type = "button";
      b.disabled = !mine;
      b.append(el("i", "", mark), name);
      b.addEventListener("click", () => {
        const after = () => { this.refresh(); this.select(id); };
        if (name === "인사") showPersonnel(id, after);
        else if (name === "계략") showPlots(id, after);
        else if (name === "군사") showMilitary(id, after, (setup, mode) => this.scene.start(mode === "grid" ? "grid" : "war", { setup }));
        else if (name === "내정") showDomestic(id, after);
        else if (name === "이동") showMove(id, after);
        else if (name === "외교") showDiplomacy(id, after);
      });
      cmds.append(b);
    }
    if (!mine) cmds.title = "내 도시에서만 명령할 수 있다";
    side.append(head, stats, more, detail, list, cmds);
    document.getElementById("ui")!.append(side);
    this.sheet = side;
  }
}
