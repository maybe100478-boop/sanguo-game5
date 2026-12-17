import Phaser from "phaser";
import { facePortrait, loadArt } from "../cardArt";
import { CITIES } from "../data/cities";
import { GRID, TERRAIN, type Terrain } from "../data/grid";
import { LORDS } from "../data/lords";
import { FONT, FONT_PLAIN, SCREEN } from "../data/screen";
import {
  aiTurn, alive, attack, canFire, cellOf, createBattle, endTurn, fire, fireChance, fireTargets, guard, meleeTargets, moveUnit, reachable, retreat, toReport,
  unitAt, unitOf, type Battle, type GridEvent, type GridUnit
} from "../rules/grid";
import { makeRandom, newSeed } from "../rules/random";
import { attackHead } from "../rules/ai";
import { eulreul } from "../rules/josa";
import { applyWar, stat, unitName, type Side, type WarSetup } from "../rules/war";
import { month } from "../monthFlow";
import { getState, setState } from "../store";
import { showPrisoners } from "../ui/military";
import { closePopup, el, openPopup } from "../ui/popup";
import { makeButton, type Button } from "./button";

const T = 78; // 칸 크기
const X0 = 16, Y0 = 70;
const PANEL = 968;
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const cx = (x: number) => X0 + x * T + T / 2;
const cy = (y: number) => Y0 + y * T + T / 2;

const TILE_COLOR: Record<Terrain, number> = {
  plain: 0x86a356, forest: 0x5d7f3c, hill: 0xa39a62, rock: 0x7d776c, wall: 0x8f8574, gate: 0x7a5a3a, yard: 0xc4b48c, keep: 0xc4b48c
};

type Sprite = { box: Phaser.GameObjects.Container; bar: Phaser.GameObjects.Rectangle; num: Phaser.GameObjects.Text; shield: Phaser.GameObjects.Text };

/**
 * 칸 지도 턴제 전투. 내가 공격하는 쪽이다.
 * 우리 부대를 누르면 갈 수 있는 칸(파랑)·칠 수 있는 적(빨강)이 보인다. 칸을 누르면 움직이고, 적을 누르면 친다.
 * 결과는 자동 전투와 같은 WarReport 로 바꿔 applyWar 로 반영한다.
 */
export class GridWarScene extends Phaser.Scene {
  private b!: Battle;
  private seed = 0;
  private sprites = new Map<string, Sprite>();
  private marks!: Phaser.GameObjects.Graphics;
  private sel: GridUnit | null = null;
  private fireMode = false;
  private busy = false;
  private done = false;
  private top!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;
  private infoName!: Phaser.GameObjects.Text;
  private logText!: Phaser.GameObjects.Text;
  private lines: string[] = [];
  private btn: Record<"fire" | "guard" | "end" | "retreat", Button> = {} as never;
  private retreatAsk = false;

  constructor() { super("grid"); }

  /** 내가 어느 쪽인가 (공격 / 내 도시를 지킴) */
  private me: Side = "atk";

  init(data: { setup: WarSetup; defend?: boolean }) {
    this.me = data.defend ? "def" : "atk";
    this.seed = newSeed();
    this.b = createBattle(data.setup, makeRandom(this.seed));
    this.sprites.clear();
    this.sel = null; this.fireMode = false; this.busy = false; this.done = false; this.lines = []; this.retreatAsk = false;
  }

  create() {
    const { width, height } = SCREEN;
    const setup = this.b.setup;
    this.add.rectangle(width / 2, height / 2, width, height, 0x2a2016);
    this.drawField();
    this.marks = this.add.graphics().setDepth(3);
    for (const u of this.b.units) this.sprites.set(u.key, this.makeSprite(u));

    // 위 막대
    this.add.rectangle(width / 2, 30, width, 60, 0x1a140e, 0.95);
    this.add.text(X0, 30, `${CITIES[setup.city].name} ${this.me === "def" ? "수비전" : "공략전"}`, { fontFamily: FONT, fontSize: "30px", color: "#f3d98f" }).setOrigin(0, 0.5);
    this.top = this.add.text(X0 + 250, 30, "", { fontFamily: FONT_PLAIN, fontSize: "24px", color: "#e8dcc0" }).setOrigin(0, 0.5);

    // 오른쪽 판
    this.add.rectangle(PANEL, Y0, width - PANEL - 12, height - Y0 - 12, 0x1a140e, 0.95).setOrigin(0, 0).setStrokeStyle(3, 0x6a5232);
    this.infoName = this.add.text(PANEL + 16, Y0 + 14, "", { fontFamily: FONT, fontSize: "28px", color: "#f3d98f" });
    this.info = this.add.text(PANEL + 16, Y0 + 54, "", { fontFamily: FONT_PLAIN, fontSize: "20px", color: "#e8dcc0", lineSpacing: 6, wordWrap: { width: 270 } });
    const bx = PANEL + (width - PANEL - 12) / 2;
    this.btn.fire = makeButton(this, bx, 330, 270, 56, "화계", () => this.toggleFire(), 26);
    this.btn.guard = makeButton(this, bx, 396, 270, 56, "대기 (덜 다침)", () => this.doGuard(), 26);
    this.add.rectangle(PANEL + 12, 432, width - PANEL - 36, 140, 0x0e0b08, 0.8).setOrigin(0, 0);
    this.logText = this.add.text(PANEL + 20, 440, "", { fontFamily: FONT_PLAIN, fontSize: "18px", color: "#d8ccb0", lineSpacing: 4, wordWrap: { width: 262 } });
    this.btn.end = makeButton(this, bx, 612, 270, 60, "차례 끝 ▶", () => void this.endMyTurn(), 28);
    this.btn.retreat = makeButton(this, bx, 676, 270, 44, "퇴각", () => this.askRetreat(), 22);

    // 판 누르기
    const zone = this.add.rectangle(X0, Y0, GRID.cols * T, GRID.rows * T, 0, 0).setOrigin(0, 0).setDepth(8);
    let pressed = false;
    zone.setInteractive()
      .on("pointerdown", () => { pressed = true; })
      .on("pointerout", () => { pressed = false; })
      .on("pointerup", (p: Phaser.Input.Pointer) => {
        if (!pressed) return;
        pressed = false;
        if (document.querySelector("#ui .overlay")) return;
        const x = Math.floor((p.x - X0) / T), y = Math.floor((p.y - Y0) / T);
        if (x >= 0 && y >= 0 && x < GRID.cols && y < GRID.rows) void this.tapCell(x, y);
      });
    this.events.once("shutdown", () => closePopup());
    this.say(this.me === "atk" ? "우리 부대를 누르면 갈 수 있는 칸이 보인다. 본성(깃발)에 들어가면 함락!" : "적이 먼저 움직인다. 본성(깃발)을 빼앗기지 말고 20일을 버티시오!");
    for (const e of this.b.log) if (e.kind === "betray") this.say(`${unitName(unitOf(this.b, e.unit))} 부대가 돌아섰다!`);
    this.refresh();
    // 지키는 쪽이면 적(공격 쪽)이 먼저 움직인다
    if (this.me === "def") { this.busy = true; this.refresh(); void this.enemyPhase(); }
  }

  /* ---------- 그리기 ---------- */

  private drawField() {
    const g = this.add.graphics();
    const rnd = makeRandom(this.seed + 7);
    for (let y = 0; y < GRID.rows; y++) for (let x = 0; x < GRID.cols; x++) {
      const t = this.b.map[y][x], px = X0 + x * T, py = Y0 + y * T;
      g.fillStyle(TILE_COLOR[t]).fillRect(px, py, T, T);
      g.lineStyle(1, 0x000000, 0.15).strokeRect(px, py, T, T);
      if (t === "forest") for (let i = 0; i < 3; i++) {
        const tx = px + 18 + i * 21 + rnd() * 6, ty = py + 26 + (i % 2) * 22;
        g.fillStyle(0x2f5424).fillTriangle(tx, ty - 20, tx - 13, ty + 10, tx + 13, ty + 10);
      }
      if (t === "hill") { g.fillStyle(0x8a7f4a).fillEllipse(px + T / 2, py + T * 0.62, T * 0.8, T * 0.5); }
      if (t === "rock") { g.fillStyle(0x5a554c).fillTriangle(px + 10, py + T - 10, px + T / 2, py + 10, px + T - 10, py + T - 10); g.fillStyle(0xe8e4dc).fillTriangle(px + T / 2 - 9, py + 26, px + T / 2, py + 10, px + T / 2 + 9, py + 26); }
      if (t === "wall") {
        g.fillStyle(0x6e6556).fillRect(px + 6, py, T - 12, T);
        for (let i = 0; i < 3; i++) g.fillStyle(0x8f8574).fillRect(px + 2, py + 6 + i * 26, 12, 14);
      }
      if (t === "gate") { g.fillStyle(0x4a3220).fillRoundedRect(px + 14, py + 10, T - 28, T - 20, 10); g.lineStyle(3, 0x2a1a10).lineBetween(px + T / 2, py + 12, px + T / 2, py + T - 10); }
    }
    // 본성
    const [kx, ky] = GRID.keep;
    const color = this.b.setup.defender ? LORDS[this.b.setup.defender].color : 0x8a7a60;
    g.fillStyle(0x7a2a1a).fillRect(X0 + kx * T + 10, Y0 + ky * T + 30, T - 20, T - 36);
    g.fillStyle(0x3a2a1a).fillTriangle(X0 + kx * T + 4, Y0 + ky * T + 32, X0 + kx * T + T / 2, Y0 + ky * T + 8, X0 + kx * T + T - 4, Y0 + ky * T + 32);
    g.lineStyle(3, 0x2a1a10).lineBetween(X0 + kx * T + T - 12, Y0 + ky * T + 4, X0 + kx * T + T - 12, Y0 + ky * T - 26);
    g.fillStyle(color).fillTriangle(X0 + kx * T + T - 12, Y0 + ky * T - 26, X0 + kx * T + T + 14, Y0 + ky * T - 18, X0 + kx * T + T - 12, Y0 + ky * T - 10);
    this.add.text(cx(kx), Y0 + ky * T + T - 4, "본성", { fontFamily: FONT, fontSize: "16px", color: "#fff3c4", stroke: "#000", strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(1);
  }

  private lordColor(u: GridUnit) {
    const lord = u.side === "atk" ? this.b.setup.attacker : this.b.setup.defender;
    return lord ? LORDS[lord].color : 0x8a7a60;
  }

  private makeSprite(u: GridUnit): Sprite {
    const color = this.lordColor(u);
    const box = this.add.container(cx(u.x), cy(u.y)).setDepth(5);
    box.add(this.add.circle(0, -8, 27, color).setStrokeStyle(3, u.side === this.me ? 0xfff3c4 : 0x1a140e));
    if (u.officer) {
      const k = `grid-face-${u.officer}-${color}`;
      const put = () => { if (box.scene) box.addAt(this.add.image(0, -8, k).setDisplaySize(50, 50), 1); };
      if (this.textures.exists(k)) put();
      else void loadArt(u.officer).then(src => { if (!this.textures.exists(k)) this.textures.addCanvas(k, facePortrait(u.officer!, src, 112, hex(color))); put(); });
    } else box.add(this.add.text(0, -8, "兵", { fontFamily: FONT, fontSize: "30px", color: "#fff" }).setOrigin(0.5));
    box.add(this.add.rectangle(-32, 26, 64, 14, 0x3a1a10).setOrigin(0, 0.5));
    const bar = this.add.rectangle(-32, 26, 64, 14, 0x6ac26a).setOrigin(0, 0.5);
    const num = this.add.text(0, 26, String(u.troops), { fontFamily: FONT_PLAIN, fontSize: "13px", color: "#fff", stroke: "#000", strokeThickness: 3 }).setOrigin(0.5);
    const shield = this.add.text(18, -38, "盾", { fontFamily: FONT, fontSize: "18px", color: "#fff", backgroundColor: "#3a5a8a", padding: { x: 2, y: 0 } }).setVisible(false);
    box.add([bar, num, shield]);
    const s = { box, bar, num, shield };
    this.paintSprite(u, s);
    return s;
  }

  private paintSprite(u: GridUnit, s = this.sprites.get(u.key)!) {
    const rate = Math.max(0, u.troops / u.start);
    s.bar.width = 64 * rate;
    s.bar.setFillStyle(rate > 0.5 ? 0x6ac26a : rate > 0.25 ? 0xe0b84a : 0xd9553a);
    s.num.setText(String(u.troops));
    s.shield.setVisible(u.guard);
    if (u.out) s.box.setVisible(false);
    else s.box.setAlpha(u.side === this.me && this.b.turn === this.me && u.acted ? 0.55 : 1);
  }

  private refresh() {
    const b = this.b;
    for (const u of b.units) this.paintSprite(u);
    const food = Math.max(0, Math.floor(b.food));
    const left = GRID.maxDays - b.day + 1;
    this.top.setText(`${b.day}일째 (남은 날 ${left}) · 군량 ${food} · ${b.turn === this.me ? "우리 차례" : "적 차례"}`);
    // 표시
    const g = this.marks.clear();
    const u = this.sel;
    if (u && !u.out) {
      g.lineStyle(4, 0xffe080).strokeRect(X0 + u.x * T + 2, Y0 + u.y * T + 2, T - 4, T - 4);
      if (this.fireMode) {
        for (const f of fireTargets(b, u)) g.fillStyle(0xff8a30, 0.45).fillRect(X0 + f.x * T, Y0 + f.y * T, T, T);
      } else {
        if (!u.moved && !u.acted) for (const [k] of reachable(b, u)) {
          const [x, y] = cellOf(k);
          if (x === u.x && y === u.y) continue;
          g.fillStyle(0x4a8ad9, 0.35).fillRect(X0 + x * T + 1, Y0 + y * T + 1, T - 2, T - 2);
        }
        if (!u.acted) for (const f of this.attackable(u)) g.lineStyle(5, 0xff4a3a).strokeRect(X0 + f.x * T + 3, Y0 + f.y * T + 3, T - 6, T - 6);
      }
    }
    // 오른쪽 판
    if (u && !u.out) {
      const o = stat(u);
      const t = TERRAIN[b.map[u.y][u.x]];
      this.infoName.setText(`${unitName(u)} 부대`);
      const state = u.acted ? "행동 끝" : u.moved ? "움직임 끝 · 행동 남음" : "명령 기다림";
      this.info.setText([
        `병력 ${u.troops} / ${u.start}`,
        `통솔 ${o.lead} · 무력 ${o.war} · 지력 ${o.int}`,
        `땅: ${t.name}${t.desc ? ` (${t.desc})` : ""}`,
        state
      ]);
    } else {
      this.infoName.setText("부대를 고르시오");
      const foe: Side = this.me === "atk" ? "def" : "atk";
      const sum = (side: Side) => alive(b, side).reduce((n, x) => n + x.troops, 0);
      this.info.setText([`우리 ${alive(b, this.me).length}부대 · ${sum(this.me)}명`, `적 ${alive(b, foe).length}부대 · ${sum(foe)}명`,
        this.me === "atk" ? "본성에 들어가거나 적을 모두 무너뜨리면 승리" : `본성을 지키며 ${GRID.maxDays}일을 버티거나 적을 모두 무너뜨리면 승리`]);
    }
    const mine = !!u && u.side === this.me && b.turn === this.me && !u.acted && !u.out;
    const canF = mine && canFire(u!) && fireTargets(b, u!).length > 0;
    this.setBtn(this.btn.fire, canF, this.fireMode ? "화계 취소" : u && canFire(u) ? `화계 (${u.fires}번 남음)` : u && u.fires <= 0 ? "화계 (다 씀)" : "화계 (지력 60↑)");
    this.setBtn(this.btn.guard, mine, "대기 (덜 다침)");
    this.setBtn(this.btn.end, b.turn === this.me && !b.winner && !this.busy, "차례 끝 ▶");
    this.setBtn(this.btn.retreat, this.me === "atk" && b.turn === "atk" && !b.winner && !this.busy, this.retreatAsk ? "정말 퇴각? (한 번 더)" : "퇴각");
    this.btn.retreat.box.setVisible(this.me === "atk"); this.btn.retreat.label.setVisible(this.me === "atk");
  }

  private setBtn(btn: Button, on: boolean, text: string) {
    btn.label.setText(text);
    btn.box.setAlpha(on ? 1 : 0.4); btn.label.setAlpha(on ? 1 : 0.4);
    if (on) btn.box.setInteractive(); else btn.box.disableInteractive();
  }

  /** 지금 칠 수 있는 적: 붙어 있거나, 아직 안 움직였으면 걸어가서 칠 수 있는 적 */
  private attackable(u: GridUnit): GridUnit[] {
    const now = meleeTargets(this.b, u);
    if (u.moved) return now;
    const set = new Set(now);
    for (const [k] of reachable(this.b, u)) { const [x, y] = cellOf(k); for (const f of meleeTargets(this.b, u, x, y)) set.add(f); }
    return [...set];
  }

  /* ---------- 누르기 ---------- */

  private async tapCell(x: number, y: number) {
    if (this.busy || this.b.winner || this.b.turn !== this.me) return;
    this.retreatAsk = false;
    const b = this.b, u = this.sel;
    const there = unitAt(b, x, y);
    // 화계 고르기
    if (this.fireMode && u) {
      if (there && fireTargets(b, u).includes(there)) { this.fireMode = false; await this.run(fire(b, u, there)); this.after(); }
      else { this.fireMode = false; this.refresh(); }
      return;
    }
    if (there && there.side === this.me) { this.sel = there; this.refresh(); return; }
    if (there) {
      if (u && u.side === this.me && !u.acted && this.attackable(u).includes(there)) {
        if (!meleeTargets(b, u).includes(there)) {
          // 걸어가서 친다: 적 옆 칸 중 이동력이 가장 적게 드는 곳 (땅이 좋으면 먼저)
          const reach = reachable(b, u);
          let best: [number, number] | null = null, bestCost = Infinity;
          for (const [k, c] of reach) {
            const [cx2, cy2] = cellOf(k);
            if (Math.abs(cx2 - there.x) + Math.abs(cy2 - there.y) !== 1) continue;
            const score = c - (TERRAIN[b.map[cy2][cx2]].taken < 1 ? 0.5 : 0);
            if (score < bestCost) { bestCost = score; best = [cx2, cy2]; }
          }
          if (!best) return;
          await this.run(moveUnit(b, u, best[0], best[1]));
          if (b.winner) { this.after(); return; }
        }
        await this.run(attack(b, u, there));
        this.after();
      } else { this.sel = there; this.refresh(); }
      return;
    }
    // 빈 칸: 움직이기
    if (u && u.side === this.me && !u.moved && !u.acted && reachable(b, u).has(y * GRID.cols + x)) {
      await this.run(moveUnit(b, u, x, y));
      this.after();
      return;
    }
    this.sel = null;
    this.refresh();
  }

  private toggleFire() {
    if (this.busy || !this.sel) return;
    this.fireMode = !this.fireMode;
    if (this.fireMode) {
      const u = this.sel;
      const best = fireTargets(this.b, u).map(f => `${unitName(f)} ${Math.round(fireChance(u, f) * 100)}%`).join(", ");
      this.say(`화계를 놓을 적을 누르시오 (성공: ${best})`);
    }
    this.refresh();
  }

  private doGuard() {
    if (this.busy || !this.sel) return;
    void this.run(guard(this.b, this.sel)).then(() => this.after());
  }

  private askRetreat() {
    if (this.busy) return;
    if (!this.retreatAsk) { this.retreatAsk = true; this.refresh(); this.time.delayedCall(3000, () => { this.retreatAsk = false; if (!this.busy) this.refresh(); }); return; }
    void this.run(retreat(this.b)).then(() => this.after());
  }

  /** 행동 뒤: 끝났나, 다음 부대 고르기 */
  private after() {
    if (this.b.winner) { this.finish(); return; }
    if (this.sel?.acted || this.sel?.out) {
      const next = alive(this.b, this.me).find(u => !u.acted);
      this.sel = next ?? null;
    }
    this.refresh();
  }

  private async endMyTurn() {
    if (this.busy || this.b.turn !== this.me || this.b.winner) return;
    this.sel = null; this.fireMode = false; this.retreatAsk = false;
    this.busy = true;
    this.refresh();
    await this.run(endTurn(this.b)); // → 적 차례 (지키는 쪽이면 다음 날)
    await this.enemyPhase();
  }

  /** 적 차례: 컴퓨터가 두고, 다시 내 차례로 */
  private async enemyPhase() {
    this.busy = true;
    if (!this.b.winner) {
      await this.banner("적의 차례", 700);
      await this.run(aiTurn(this.b));
      if (!this.b.winner) await this.run(endTurn(this.b));
    }
    this.busy = false;
    if (this.b.winner) { this.finish(); return; }
    this.sel = alive(this.b, this.me).find(u => !u.acted) ?? null;
    this.refresh();
  }

  /* ---------- 보여 주기 ---------- */

  private wait(ms: number) { return new Promise<void>(r => this.time.delayedCall(ms, () => r())); }

  private say(line: string) {
    this.lines.push(line);
    this.logText.setText(this.lines.slice(-5));
  }

  private name(k: string) { return unitName(unitOf(this.b, k)); }

  private async run(events: GridEvent[]) {
    const was = this.busy;
    this.busy = true;
    for (const e of events) await this.show(e);
    this.busy = was;
    this.refresh();
  }

  private async show(e: GridEvent) {
    switch (e.kind) {
      case "move": {
        const s = this.sprites.get(e.unit)!;
        for (const [x, y] of e.path) await new Promise<void>(r => this.tweens.add({ targets: s.box, x: cx(x), y: cy(y), duration: 90, onComplete: () => r() }));
        return;
      }
      case "hit": {
        const from = this.sprites.get(e.from)!, to = this.sprites.get(e.to)!;
        const dx = Math.sign(to.box.x - from.box.x) * 14, dy = Math.sign(to.box.y - from.box.y) * 14;
        await new Promise<void>(r => this.tweens.add({ targets: from.box, x: from.box.x + dx, y: from.box.y + dy, duration: 100, yoyo: true, onComplete: () => r() }));
        const u = unitOf(this.b, e.to);
        this.showTroops(u, e.troops);
        this.float(to, `-${e.damage}`, "#ff8a6a");
        this.say(`${this.name(e.from)} → ${this.name(e.to)} -${e.damage}`);
        await this.wait(180);
        return;
      }
      case "fire": {
        const to = this.sprites.get(e.to)!;
        const burst = this.add.circle(to.box.x, to.box.y, 30, 0xff8030, 0.85).setDepth(9);
        this.tweens.add({ targets: burst, scale: 2.2, alpha: 0, duration: 550, onComplete: () => burst.destroy() });
        this.showTroops(unitOf(this.b, e.to), e.troops);
        this.float(to, `불 -${e.damage}`, "#ffb050");
        this.say(e.ok ? `${this.name(e.from)}의 화계! ${this.name(e.to)} -${e.damage}` : `${this.name(e.from)}의 화계가 거꾸로 번졌다 (-${e.damage})`);
        await this.wait(550);
        return;
      }
      case "duel": {
        const a = this.name(e.a), bn = this.name(e.b), w = this.name(e.winner);
        await this.banner(`일기토! ${a} 대 ${bn}`, 900);
        await this.banner(`${w} 승리!${e.captured ? " 사로잡았다" : ""}`, 900);
        for (const k of [e.a, e.b]) this.showTroops(unitOf(this.b, k), unitOf(this.b, k).troops);
        this.say(`일기토: ${w}의 승리${e.captured ? " (포로)" : ""}`);
        return;
      }
      case "betray": {
        await this.banner(`내통! ${this.name(e.unit)} 부대가 돌아섰다`, 1000);
        const u = unitOf(this.b, e.unit);
        this.sprites.get(e.unit)!.box.destroy();
        this.sprites.set(e.unit, this.makeSprite(u));
        this.say(`${this.name(e.unit)} 부대가 우리 편이 되었다!`);
        return;
      }
      case "rout": {
        const s = this.sprites.get(e.unit)!;
        this.say(`${this.name(e.unit)} 부대가 무너졌다.`);
        await new Promise<void>(r => this.tweens.add({ targets: s.box, alpha: 0, scale: 0.6, duration: 350, onComplete: () => r() }));
        s.box.setVisible(false);
        return;
      }
      case "day": this.refresh(); await this.banner(`${e.day}일째`, 600); return;
      case "hungry": await this.banner("군량이 떨어졌다!", 1000); return;
      case "phase": case "guard": case "end": this.refresh(); return;
    }
  }

  private showTroops(u: GridUnit, troops: number) {
    const s = this.sprites.get(u.key)!;
    const rate = Math.max(0, troops / u.start);
    s.bar.width = 64 * rate;
    s.bar.setFillStyle(rate > 0.5 ? 0x6ac26a : rate > 0.25 ? 0xe0b84a : 0xd9553a);
    s.num.setText(String(troops));
  }

  private float(s: Sprite, text: string, color: string) {
    const t = this.add.text(s.box.x, s.box.y - 30, text, { fontFamily: FONT_PLAIN, fontSize: "24px", color, stroke: "#000", strokeThickness: 4 }).setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: t, y: t.y - 36, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  private async banner(text: string, ms: number) {
    const b = this.add.text(X0 + (GRID.cols * T) / 2, Y0 + (GRID.rows * T) / 2, text, {
      fontFamily: FONT, fontSize: "48px", color: "#fff3c4", stroke: "#3a1408", strokeThickness: 8, backgroundColor: "#1a140ecc", padding: { x: 24, y: 10 }
    }).setOrigin(0.5).setDepth(20);
    await this.wait(ms);
    b.destroy();
  }

  /* ---------- 끝 ---------- */

  private finish() {
    if (this.done) return;
    this.done = true;
    this.refresh();
    const setup = this.b.setup;
    const report = toReport(this.b);
    const win = report.winner === this.me;
    const title = this.me === "def" ? (win ? "막아 냈다" : "함락") : win ? "승리" : this.b.retreated ? "퇴각" : "패배";
    this.add.text(X0 + (GRID.cols * T) / 2, Y0 + (GRID.rows * T) / 2, title, {
      fontFamily: FONT, fontSize: "120px", color: win ? "#ffd75a" : "#ff6a5a", stroke: "#000", strokeThickness: 10
    }).setOrigin(0.5).setDepth(30);
    const res = applyWar(getState(), setup, report, makeRandom(this.seed + 1));
    setState(res.state);
    // 지키는 싸움: 첫 줄(공격 쪽에서 본 말)을 바꾸고, 이번 달 소식에 넣는다
    const city = CITIES[setup.city].name;
    const lines = this.me === "def" ? [win ? `${eulreul(city)} 지켜 냈다! ${LORDS[setup.attacker].name} 군이 물러났다.` : `${eulreul(city)} 빼앗겼다.`, ...res.text.slice(1)] : res.text;
    if (this.me === "def") month.ai?.news.push(attackHead(setup, res.captured));
    const mine = res.prisoners.filter(id => getState().officers[id].captiveOf === getState().player);
    this.time.delayedCall(900, () => {
      const box = el("div", "card result");
      box.append(el("h2", "", title));
      for (const t of lines) box.append(el("p", "", t));
      const focus = this.me === "def" || res.captured ? setup.city : setup.from;
      const toMap = () => this.scene.start("map", { focus, resume: this.me === "def" });
      openPopup(box, () => (mine.length ? showPrisoners(() => {}, toMap) : toMap()));
      box.querySelector(".popup-close")!.textContent = mine.length ? "포로 처리하기" : "지도로";
    });
  }
}
