import Phaser from "phaser";
import { FONT, FONT_PLAIN, SCREEN } from "../data/screen";
import { canFullscreen, enterFullscreen, isFullscreen, toggleFullscreen } from "../fullscreen";
import { hasSave } from "../store";
import { makeButton } from "./button";

/** 시작 화면 (가제) */
export class TitleScene extends Phaser.Scene {
  constructor() { super("title"); }

  create() {
    const { width, height } = SCREEN;
    const cx = width / 2;
    // 먹 번짐 + 붉은 해
    this.add.rectangle(cx, height / 2, width, height, 0x1a140e);
    this.add.circle(cx + 260, 260, 150, 0xa8382a, 0.55);
    for (let i = 0; i < 6; i++) this.add.ellipse(120 + i * 230, 560 + (i % 2) * 30, 520, 220, i % 2 ? 0x241b12 : 0x2c2116);
    this.add.text(cx, 230, "난세 군주전", { fontFamily: FONT, fontSize: "96px", color: "#f3d98f", stroke: "#3a1408", strokeThickness: 10 }).setOrigin(0.5);
    this.add.text(cx, 310, "(가제) · 190년, 천하는 군웅의 손에", { fontFamily: FONT_PLAIN, fontSize: "24px", color: "#c9b994" }).setOrigin(0.5);
    // 누르는 순간 전체 화면도 켠다 (핸드폰 주소창 숨기기)
    makeButton(this, cx, 470, 360, 76, "새로 시작", () => { void enterFullscreen(); this.scene.start("select"); }, 34);
    if (hasSave()) makeButton(this, cx, 566, 360, 76, "이어하기", () => { void enterFullscreen(); this.scene.start("map"); }, 34);
    if (canFullscreen()) makeButton(this, width - 120, 50, 200, 56, "⛶ 전체화면", () => void toggleFullscreen(), 24);
    else if (!isFullscreen()) {
      // 아이폰 등: 전체 화면 버튼이 안 되면 홈 화면에 추가하라고 알려 준다
      this.add.text(cx, height - 40, "전체 화면으로 하려면: 공유 버튼 → 「홈 화면에 추가」 → 추가한 아이콘으로 열기", {
        fontFamily: FONT_PLAIN, fontSize: "20px", color: "#8a7c66"
      }).setOrigin(0.5);
    }
  }
}
