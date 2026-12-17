import Phaser from "phaser";
import { CITIES, type CityId } from "../data/cities";
import { LORDS } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { FONT, FONT_PLAIN, SCREEN, TOP_BAR } from "../data/screen";
import { dateOf, endMonth, lordTotals, officersIn } from "../rules/state";
import { canFullscreen, toggleFullscreen } from "../fullscreen";
import { getState, setState } from "../store";
import { showOfficerList } from "../ui/officers";
import { showPersonnel } from "../ui/personnel";
import { showDomestic, showMove } from "../ui/domestic";
import { showMilitary } from "../ui/military";
import { showPlots } from "../ui/plots";
import { closePopup, el } from "../ui/popup";
import { faceEl, toast } from "../ui/portrait";
import { makeButton } from "./button";
import { makeCities, paintCities, type CityView } from "./cityLayer";
import { drawMap } from "./mapArt";

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
/** 명령 분야 (다음 단계부터 하나씩 채운다) */
const COMMANDS = ["내정", "군사", "인사", "계략", "외교", "이동"];

/** 천하 지도: 도시를 누르면 아래에 도시 정보, 위에는 날짜·세력 합계·다음 달 */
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
    const mine = s.cities[LORDS[s.player].capital].owner === s.player ? LORDS[s.player].capital : (Object.keys(s.cities) as CityId[]).find(c => s.cities[c].owner === s.player);
    this.select(this.focus ?? mine ?? LORDS[s.player].capital);
  }

  private refresh() {
    const s = getState();
    const d = dateOf(s.turn);
    this.dateText.setText(`${d.text} · ${d.season}`);
    const t = lordTotals(s, s.player);
    this.top.setText(`도시 ${t.cities} · 장수 ${t.officers} · 금 ${t.gold} · 식량 ${t.food} · 병력 ${t.troops}`);
    paintCities(this.views, c => s.cities[c].owner);
    for (const [id, v] of this.views) v.ring.setVisible(id === this.selected);
  }

  private nextMonth() {
    const before = getState();
    setState(endMonth(before));
    const d = dateOf(getState().turn);
    const banner = this.add.text(SCREEN.width / 2, 300, d.text, {
      fontFamily: FONT, fontSize: "80px", color: "#f3d98f", stroke: "#1a140e", strokeThickness: 10
    }).setOrigin(0.5).setDepth(30).setAlpha(0);
    this.tweens.add({ targets: banner, alpha: 1, duration: 250, yoyo: true, hold: 600, onComplete: () => banner.destroy() });
    if (d.month === 9) toast("가을 수확! 도시마다 식량이 들어왔다");
    this.refresh();
    if (this.selected) this.select(this.selected);
  }

  private select(id: CityId) {
    this.selected = id;
    this.refresh();
    const s = getState();
    const c = s.cities[id];
    this.sheet?.remove();
    const sheet = el("div", "sheet");
    const ownerName = c.owner ? `${LORDS[c.owner].name} 군` : "주인 없는 땅";
    const gov = c.governor;
    sheet.append(gov ? faceEl(gov, c.owner ? hex(LORDS[c.owner].color) : "#b8a888", true) : el("span", "face"));
    const info = el("div", "col");
    const h = el("h3");
    if (c.owner) { const f = el("span", "flag"); f.style.setProperty("--lord", hex(LORDS[c.owner].color)); h.append(f); }
    h.append(CITIES[id].name);
    const tags = [c.alert ? `경계 ${c.alert}달` : "", c.confused ? `혼란 ${c.confused}달` : ""].filter(Boolean).join(" · ");
    info.append(h, el("p", "muted", `${ownerName}${gov ? ` · 태수 ${OFFICERS[gov].name}` : ""}${tags ? ` · ${tags}` : ""}`));
    const here = officersIn(s, id);
    const list = el("button", "btn", `장수 ${here.length}명`);
    list.type = "button";
    list.disabled = here.length === 0;
    list.addEventListener("click", () => showOfficerList(s, `${CITIES[id].name}의 장수`, here));
    info.append(list);
    const grid = el("div", "grid grow");
    const stat = (k: string, v: string | number) => grid.append(el("span", "", k), el("b", "", String(v)));
    stat("금", c.gold); stat("식량", c.food); stat("인구", `${c.people}만`); stat("민심", c.heart);
    stat("농업", c.farm); stat("상업", c.trade); stat("성벽", c.wall); stat("병력", c.troops);
    stat("훈련", c.training);
    const cmds = el("div", "cmds");
    const mine = c.owner === s.player;
    for (const name of COMMANDS) {
      const b = el("button", "btn", name);
      b.type = "button";
      b.disabled = !mine;
      b.addEventListener("click", () => {
        const after = () => { this.refresh(); this.select(id); };
        if (name === "인사") showPersonnel(id, after);
        else if (name === "계략") showPlots(id, after);
        else if (name === "군사") showMilitary(id, after, setup => this.scene.start("war", { setup }));
        else if (name === "내정") showDomestic(id, after);
        else if (name === "이동") showMove(id, after);
        else toast(`「${name}」 명령은 다음 단계에서 만든다`);
      });
      cmds.append(b);
    }
    sheet.append(info, grid, cmds);
    document.getElementById("ui")!.append(sheet);
    this.sheet = sheet;
  }
}
