import Phaser from "phaser";
import { FONT } from "../data/screen";

export type Button = { box: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; destroy(): void };

/**
 * 누르기: 그 물체 위에서 눌렀다가 그 위에서 뗄 때만 부른다.
 * (HTML 창의 닫기를 누를 때 손을 떼는 신호가 밑의 게임 버튼까지 가서 잘못 눌리던 문제 막기)
 */
export function onTap(obj: Phaser.GameObjects.GameObject, onClick: () => void) {
  let pressed = false;
  obj.setInteractive({ useHandCursor: true })
    .on("pointerdown", () => { pressed = true; })
    .on("pointerout", () => { pressed = false; })
    .on("pointerup", () => {
      if (!pressed) return;
      pressed = false;
      if (document.querySelector("#ui .overlay")) return; // 창이 떠 있으면 무시
      onClick();
    });
  return obj;
}

/** 네모 버튼 하나 (임시 모양) */
export function makeButton(scene: Phaser.Scene, x: number, y: number, w: number, h: number, text: string, onClick: () => void, size = 36): Button {
  const box = scene.add.rectangle(x, y, w, h, 0x5a2a1a).setStrokeStyle(4, 0xc99a4a);
  const label = scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color: "#f1e4c8" }).setOrigin(0.5);
  onTap(box, onClick)
    .on("pointerover", () => box.setFillStyle(0x7a3a22))
    .on("pointerout", () => box.setFillStyle(0x5a2a1a));
  return { box, label, destroy() { box.destroy(); label.destroy(); } };
}
