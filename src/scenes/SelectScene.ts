import Phaser from "phaser";
import { CITIES, type CityId } from "../data/cities";
import { LORD_IDS, LORDS, type LordId } from "../data/lords";
import { OFFICERS } from "../data/officers";
import { FONT, SCREEN, TOP_BAR } from "../data/screen";
import { closePopup, el } from "../ui/popup";
import { faceEl } from "../ui/portrait";
import { enterFullscreen } from "../fullscreen";
import { startGame } from "../store";
import { makeCities, paintCities, type CityView } from "./cityLayer";
import { drawMap } from "./mapArt";

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** 군주 고르기: 지도 위에서 군주 카드를 누르면 그 세력 도시가 반짝인다 */
export class SelectScene extends Phaser.Scene {
  private views = new Map<CityId, CityView>();
  private chosen: LordId = "caocao";
  private sheet: HTMLElement | null = null;

  constructor() { super("select"); }

  create() {
    this.add.rectangle(SCREEN.width / 2, TOP_BAR / 2, SCREEN.width, TOP_BAR, 0x1a140e);
    this.add.text(24, TOP_BAR / 2, "군주를 고르시오 · 190년", { fontFamily: FONT, fontSize: "28px", color: "#f3d98f" }).setOrigin(0, 0.5);
    drawMap(this);
    const owner = (c: CityId) => LORD_IDS.find(l => LORDS[l].cities.includes(c)) ?? null;
    this.views = makeCities(this, c => { const l = owner(c); if (l) this.pick(l); });
    paintCities(this.views, owner);
    this.events.once("shutdown", () => { this.sheet?.remove(); closePopup(); });
    this.pick(this.chosen);
  }

  private pick(lord: LordId) {
    this.chosen = lord;
    for (const [id, v] of this.views) v.ring.setVisible(LORDS[lord].cities.includes(id));
    this.sheet?.remove();
    const L = LORDS[lord];
    const sheet = el("div", "sheet");
    const lords = el("div", "lords");
    for (const id of LORD_IDS) {
      const b = el("button", id === lord ? "lord on" : "lord");
      b.type = "button";
      b.style.setProperty("--lord", hex(LORDS[id].color));
      b.append(faceEl(LORDS[id].officer, hex(LORDS[id].color)), el("b", "", LORDS[id].name));
      b.addEventListener("click", () => this.pick(id));
      lords.append(b);
    }
    const info = el("div", "col grow");
    const h = el("h3");
    const flag = el("span", "flag"); flag.style.setProperty("--lord", hex(L.color));
    h.append(flag, `${L.name} 군`);
    const people = Object.values(OFFICERS).filter(o => o.lord === lord).map(o => o.name);
    info.append(h, el("p", "", L.desc), el("p", "muted", `도시 ${L.cities.map(c => CITIES[c].name).join(", ")} · 장수 ${people.join(", ")}`));
    const go = el("button", "btn gold", "이 군주로 거병");
    go.type = "button";
    go.addEventListener("click", () => { void enterFullscreen(); startGame(lord); this.scene.start("map"); });
    const side = el("div", "col");
    side.style.justifyContent = "center";
    side.append(go);
    sheet.append(lords, info, side);
    document.getElementById("ui")!.append(sheet);
    this.sheet = sheet;
  }
}
