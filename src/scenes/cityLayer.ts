// 지도 위 도시 표시들 (성 그림 + 이름). 선택 장면과 지도 장면이 같이 쓴다.
import Phaser from "phaser";
import { CITIES, CITY_IDS, type CityId } from "../data/cities";
import { LORDS, type LordId } from "../data/lords";
import { FONT, mapX, mapY } from "../data/screen";
import { onTap } from "./button";
import { drawCity } from "./mapArt";

export type CityView = { g: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; ring: Phaser.GameObjects.Arc };

export function makeCities(scene: Phaser.Scene, onPick: (c: CityId) => void): Map<CityId, CityView> {
  const views = new Map<CityId, CityView>();
  for (const id of CITY_IDS) {
    const c = { ...CITIES[id], x: mapX(CITIES[id].x), y: mapY(CITIES[id].y) };
    const ring = scene.add.circle(c.x, c.y, 34).setStrokeStyle(4, 0xffe080).setVisible(false).setDepth(4);
    scene.tweens.add({ targets: ring, scale: 1.25, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
    const g = scene.add.graphics({ x: c.x, y: c.y }).setDepth(5);
    const label = scene.add.text(c.x, c.y + 22, c.name, {
      fontFamily: FONT, fontSize: "28px", color: "#2a1a0e", stroke: "#f4ecd8", strokeThickness: 6
    }).setOrigin(0.5, 0).setDepth(6);
    const zone = scene.add.zone(c.x, c.y + 8, 80, 70);
    onTap(zone, () => onPick(id));
    views.set(id, { g, label, ring });
  }
  return views;
}

/** 도시 색을 주인에 맞춰 다시 그린다 */
export function paintCities(views: Map<CityId, CityView>, owner: (c: CityId) => LordId | null) {
  for (const [id, v] of views) {
    const lord = owner(id);
    drawCity(v.g, lord ? LORDS[lord].color : null, !!lord && LORDS[lord].capital === id);
  }
}
