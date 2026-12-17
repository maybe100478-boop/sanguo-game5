import Phaser from "phaser";
import { facePortrait, loadArt } from "../cardArt";
import { CITIES } from "../data/cities";
import { LORDS } from "../data/lords";
import { FONT, FONT_PLAIN, SCREEN } from "../data/screen";
import { TACTICS } from "../data/war";
import { makeRandom, newSeed } from "../rules/random";
import { applyWar, resolveAuto, unitName, type WarEvent, type WarReport, type WarSetup, type WarUnit } from "../rules/war";
import { getState, setState } from "../store";
import { showPrisoners } from "../ui/military";
import { closePopup, el, openPopup } from "../ui/popup";
import { makeButton } from "./button";

const COL = { atk: 250, def: 1030 } as const;
const ROW0 = 150, ROW_GAP = 92, CARD_W = 380, CARD_H = 80;
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

type Card = { unit: WarUnit; box: Phaser.GameObjects.Container; bar: Phaser.GameObjects.Rectangle; num: Phaser.GameObjects.Text; slot: number };

/**
 * 전쟁 화면: 준비(WarSetup)를 계산기에 넣어 나온 결과(WarReport)를 하루씩 보여 준다.
 * 지금 계산기는 자동 전투. 나중에 칸 지도 턴제를 붙이면 그 장면을 따로 만들고, 결과 반영(applyWar)은 같이 쓴다.
 */
export class WarScene extends Phaser.Scene {
  private setup!: WarSetup;
  private report!: WarReport;
  private seed = 0;
  private cards = new Map<string, Card>();
  private dayText!: Phaser.GameObjects.Text;
  private log!: Phaser.GameObjects.Text;
  private lines: string[] = [];
  private speed = 1;
  private skipping = false;
  private done = false;

  constructor() { super("war"); }

  /** 다시 보기: 이미 끝난 전쟁(컴퓨터가 내 도시를 친 것)을 보여 주기만 하고 반영은 안 한다 */
  private replay: { text: string[] } | null = null;

  init(data: { setup: WarSetup; report?: WarReport; text?: string[] }) {
    this.setup = data.setup;
    this.seed = newSeed();
    this.replay = data.report ? { text: data.text ?? [] } : null;
    this.report = data.report ?? resolveAuto(this.setup, makeRandom(this.seed));
    this.cards.clear();
    this.lines = [];
    this.skipping = false;
    this.done = false;
  }

  create() {
    const { width, height } = SCREEN;
    const atkLord = LORDS[this.setup.attacker], defLord = this.setup.defender ? LORDS[this.setup.defender] : null;
    // 들판
    this.add.rectangle(width / 2, height / 2, width, height, 0x5d7a3a);
    for (let i = 0; i < 90; i++) this.add.ellipse(Math.random() * width, 120 + Math.random() * 460, 40 + Math.random() * 90, 14 + Math.random() * 20, 0x4e6a30, 0.5);
    // 성 (오른쪽 뒤)
    this.add.rectangle(1180, 360, 120, 420, 0x8a7a60).setStrokeStyle(4, 0x4a3a28);
    for (let y = 160; y < 570; y += 30) this.add.rectangle(1124, y, 14, 18, 0x6a5a40);
    this.add.rectangle(width / 2, 40, width, 80, 0x1a140e, 0.92);
    this.add.text(width / 2, 26, `${CITIES[this.setup.city].name} 공략전`, { fontFamily: FONT, fontSize: "32px", color: "#f3d98f" }).setOrigin(0.5);
    this.dayText = this.add.text(width / 2, 62, "", { fontFamily: FONT_PLAIN, fontSize: "24px", color: "#e0d0b0" }).setOrigin(0.5);
    this.add.text(COL.atk, 26, `${atkLord.name} 군 (공격)`, { fontFamily: FONT, fontSize: "26px", color: hex(atkLord.color) === "#3f8a4f" ? "#9fd3a8" : "#f1e4c8" }).setOrigin(0.5);
    this.add.text(COL.def, 26, defLord ? `${defLord.name} 군 (수비)` : "수비대", { fontFamily: FONT, fontSize: "26px", color: "#f1e4c8" }).setOrigin(0.5);

    const slots = { atk: 0, def: 0 };
    for (const u of this.report.units) {
      const side = u.key.startsWith("a") ? "atk" : "def";
      this.cards.set(u.key, this.makeCard(u, side, slots[side]++));
    }
    this.add.rectangle(20, 600, width - 300, 110, 0x120f0b, 0.85).setOrigin(0, 0).setStrokeStyle(2, 0x4a3b28);
    this.log = this.add.text(36, 608, "", { fontFamily: FONT_PLAIN, fontSize: "25px", color: "#e8dcc0", lineSpacing: 6 });
    const speedBtn = makeButton(this, width - 200, 625, 120, 48, "x1", () => { this.speed = this.speed === 1 ? 3 : 1; speedBtn.label.setText(`x${this.speed}`); }, 24);
    makeButton(this, width - 140, 685, 240, 48, "건너뛰기 ▶▶", () => this.skip(), 24);
    this.events.once("shutdown", () => closePopup());
    void this.play();
  }

  private makeCard(u: WarUnit, side: "atk" | "def", slot: number): Card {
    const lord = side === "atk" ? this.setup.attacker : this.setup.defender;
    const color = lord ? LORDS[lord].color : 0x8a7a60;
    const box = this.add.container(COL[side], ROW0 + slot * ROW_GAP);
    box.add(this.add.rectangle(0, 0, CARD_W, CARD_H, 0x1a140e, 0.9).setStrokeStyle(3, color));
    const faceX = -CARD_W / 2 + 42;
    box.add(this.add.circle(faceX, 0, 32, color));
    if (u.officer) {
      const key = `war-face-${u.officer}`;
      const put = () => { if (box.scene) box.add(this.add.image(faceX, 0, key).setDisplaySize(64, 64)); };
      if (this.textures.exists(key)) put();
      else void loadArt(u.officer).then(src => { if (!this.textures.exists(key)) this.textures.addCanvas(key, facePortrait(u.officer!, src, 128, hex(color))); put(); });
    }
    box.add(this.add.text(faceX + 44, -26, `${unitName(u)} · ${TACTICS[u.tactic].name}`, { fontFamily: FONT, fontSize: "26px", color: "#f3d98f" }));
    box.add(this.add.rectangle(faceX + 44, 14, 230, 14, 0x3a1a10).setOrigin(0, 0.5));
    const bar = this.add.rectangle(faceX + 44, 14, 230, 14, 0x6ac26a).setOrigin(0, 0.5);
    const num = this.add.text(faceX + 284, 14, String(u.start), { fontFamily: FONT_PLAIN, fontSize: "22px", color: "#ffffff" }).setOrigin(0, 0.5);
    box.add([bar, num]);
    return { unit: { ...u, troops: u.start, out: false }, box, bar, num, slot };
  }

  private setTroops(card: Card, troops: number) {
    card.unit.troops = troops;
    const rate = Math.max(0, troops / card.unit.start);
    card.bar.width = 230 * rate;
    card.bar.setFillStyle(rate > 0.5 ? 0x6ac26a : rate > 0.25 ? 0xe0b84a : 0xd9553a);
    card.num.setText(String(troops));
  }

  private wait(ms: number) { return this.skipping ? Promise.resolve() : new Promise<void>(r => this.time.delayedCall(ms / this.speed, () => r())); }

  private say(line: string) {
    this.lines.push(line);
    this.log.setText(this.lines.slice(-3));
  }

  private async play() {
    for (const e of this.report.events) {
      if (this.skipping) return;
      await this.show(e);
    }
    this.finish();
  }

  private name(key: string) { return unitName(this.cards.get(key)!.unit); }

  private async show(e: WarEvent) {
    switch (e.kind) {
      case "day": {
        this.dayText.setText(`${e.day}일째`);
        if (e.day > 1) {
          const sum = (side: "atk" | "def") => [...this.cards.values()].filter(c => (c.box.x === COL.atk) === (side === "atk") && c.box.alpha > 0.5).reduce((n, c) => n + c.unit.troops, 0);
          this.say(`${e.day - 1}일째 끝 · 우리 ${sum("atk")}명 · 적 ${sum("def")}명`);
        }
        await this.wait(250);
        return;
      }
      case "hit": {
        const from = this.cards.get(e.from)!, to = this.cards.get(e.to)!;
        const dx = from.box.x < to.box.x ? 40 : -40;
        this.tweens.add({ targets: from.box, x: from.box.x + dx, duration: 90 / this.speed, yoyo: true });
        this.setTroops(to, e.troops);
        this.float(to, `-${e.damage}`, "#ff8a6a");
        await this.wait(120);
        return;
      }
      case "fire": {
        const to = this.cards.get(e.to)!;
        this.setTroops(to, e.troops);
        const burst = this.add.circle(to.box.x, to.box.y, 40, 0xff8030, 0.8).setDepth(5);
        this.tweens.add({ targets: burst, scale: 2.5, alpha: 0, duration: 500 / this.speed, onComplete: () => burst.destroy() });
        this.float(to, `화계 -${e.damage}`, "#ffb050");
        this.say(e.ok ? `${this.name(e.from)}의 화계! ${this.name(e.to)} 부대에 불길이 덮쳤다 (-${e.damage})` : `${this.name(e.from)}의 화계가 거꾸로 번졌다! (-${e.damage})`);
        await this.wait(600);
        return;
      }
      case "duel": {
        const a = this.name(e.a), b = this.name(e.b), w = this.name(e.winner);
        await this.banner(`일기토! ${a} vs ${b}`, 900);
        await this.banner(`${w} 승리!${e.captured ? " 상대를 사로잡았다" : ""}`, 900);
        this.say(`일기토: ${a} 대 ${b} — ${w}의 승리${e.captured ? " (포로)" : ""}`);
        return;
      }
      case "betray": {
        const c = this.cards.get(e.unit)!;
        const slot = [...this.cards.values()].filter(x => x.box.x === COL.atk).length;
        await this.banner(`내통! ${this.name(e.unit)} 부대가 돌아섰다`, 1000);
        this.tweens.add({ targets: c.box, x: COL.atk, y: ROW0 + slot * ROW_GAP, duration: 600 / this.speed });
        this.say(`${this.name(e.unit)} 부대가 창을 거꾸로 들었다!`);
        await this.wait(600);
        return;
      }
      case "rout": { const c = this.cards.get(e.unit)!; c.box.setAlpha(0.35); this.say(`${this.name(e.unit)} 부대가 무너졌다.`); await this.wait(250); return; }
      case "hungry": this.say("군량이 떨어졌다! 병사들이 흩어진다."); await this.wait(800); return;
      case "end": return;
    }
  }

  private float(card: Card, text: string, color: string) {
    if (this.skipping) return;
    const t = this.add.text(card.box.x + 120, card.box.y - 10, text, { fontFamily: FONT_PLAIN, fontSize: "24px", color, stroke: "#000", strokeThickness: 4 }).setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: t, y: t.y - 40, alpha: 0, duration: 700 / this.speed, onComplete: () => t.destroy() });
  }

  private async banner(text: string, ms: number) {
    if (this.skipping) return;
    const b = this.add.text(SCREEN.width / 2, 330, text, { fontFamily: FONT, fontSize: "52px", color: "#fff3c4", stroke: "#3a1408", strokeThickness: 8, backgroundColor: "#1a140ecc", padding: { x: 24, y: 10 } }).setOrigin(0.5).setDepth(20);
    await this.wait(ms);
    b.destroy();
  }

  private skip() {
    if (this.done) return;
    this.skipping = true;
    this.tweens.killAll();
    this.time.removeAllEvents();
    for (const u of this.report.units) {
      const c = this.cards.get(u.key)!;
      this.setTroops(c, u.troops);
      c.box.setAlpha(u.out ? 0.35 : 1);
    }
    this.dayText.setText(`${this.report.days}일째`);
    this.finish();
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    // 다시 보기면 나는 지키는 쪽이다
    const win = this.replay ? this.report.winner === "def" : this.report.winner === "atk";
    if (this.replay) {
      this.add.text(SCREEN.width / 2, 330, win ? "막아 냈다" : "함락", { fontFamily: FONT, fontSize: "110px", color: win ? "#ffd75a" : "#ff6a5a", stroke: "#000", strokeThickness: 10 }).setOrigin(0.5).setDepth(30);
      const text = this.replay.text;
      this.time.delayedCall(900, () => {
        const box = el("div", "card result");
        box.append(el("h2", "", win ? "막아 냈다" : "함락"));
        for (const t of text) box.append(el("p", "", t));
        openPopup(box, () => this.scene.start("map", { focus: this.setup.city }));
        box.querySelector(".popup-close")!.textContent = "지도로";
      });
      return;
    }
    this.add.text(SCREEN.width / 2, 330, win ? "승리" : "패배", { fontFamily: FONT, fontSize: "120px", color: win ? "#ffd75a" : "#ff6a5a", stroke: "#000", strokeThickness: 10 }).setOrigin(0.5).setDepth(30);
    const res = applyWar(getState(), this.setup, this.report, makeRandom(this.seed + 1));
    setState(res.state);
    this.time.delayedCall(900, () => {
      const box = el("div", "card result");
      box.append(el("h2", "", win ? "승리" : "패배"));
      for (const t of res.text) box.append(el("p", "", t));
      const toMap = () => this.scene.start("map", { focus: res.captured ? this.setup.city : this.setup.from });
      openPopup(box, () => (res.prisoners.length ? showPrisoners(() => {}, toMap) : toMap()));
      box.querySelector(".popup-close")!.textContent = res.prisoners.length ? "포로 처리하기" : "지도로";
    });
  }
}
