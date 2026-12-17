// 천하 지도 그림 (코드로 그린 임시 그림): 양피지 땅, 바다, 황하·장강, 서쪽 산, 도시 사이 길.
import Phaser from "phaser";
import { CITIES, CITY_IDS } from "../data/cities";
import { mapX, mapY, SCREEN, TOP_BAR } from "../data/screen";

const C = { land: 0xe6d6b0, landDark: 0xd4c090, sea: 0x5a7a8a, seaDeep: 0x48687a, river: 0x6a8ea0, mountain: 0xa89470, road: 0x8a6a40, ink: 0x3a2a1a };

const smooth = (pts: number[][]) => new Phaser.Curves.Spline(pts.map(([x, y]) => new Phaser.Math.Vector2(mapX(x), mapY(y)))).getPoints(80);

export function drawMap(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(-10);
  const { width, height } = SCREEN;
  // 땅 + 얼룩
  g.fillStyle(C.land).fillRect(0, TOP_BAR, width, height - TOP_BAR);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) g.fillStyle(C.landDark, 0.35).fillCircle(rnd() * width, TOP_BAR + rnd() * (height - TOP_BAR), 10 + rnd() * 40);
  // 바다 (동쪽, 발해만)
  const coast = [[1280, 56], [1150, 56], [1090, 150], [1020, 175], [990, 215], [1050, 260], [1090, 300], [1125, 400], [1115, 500], [1150, 590], [1110, 660], [1090, 720], [1280, 720]];
  const coastPts = coast.map(([x, y]) => new Phaser.Math.Vector2(x >= 1280 ? 1280 : mapX(x), y >= 720 ? 720 : y <= 56 ? 56 : mapY(y)));
  g.fillStyle(C.sea).fillPoints(coastPts, true);
  g.lineStyle(4, C.seaDeep, 0.6).strokePoints(coastPts.slice(1, -1));
  // 서쪽 산
  for (let i = 0; i < 46; i++) {
    const x = mapX(270 + rnd() * 120) - 60 + rnd() * 40, y = mapY(TOP_BAR + 40 + rnd() * 600), s = 12 + rnd() * 14;
    g.fillStyle(C.mountain).fillTriangle(x - s, y + s * 0.7, x + s, y + s * 0.7, x, y - s * 0.8);
    g.fillStyle(0xf4ecd8, 0.7).fillTriangle(x - s * 0.3, y - s * 0.3, x + s * 0.3, y - s * 0.3, x, y - s * 0.8);
  }
  // 황하 · 장강
  const yellow = smooth([[250, 235], [430, 265], [560, 285], [700, 290], [820, 300], [930, 280], [1010, 230]]);
  const yangtze = smooth([[330, 620], [470, 650], [600, 610], [700, 625], [820, 600], [960, 545], [1060, 530], [1120, 520]]);
  for (const r of [yellow, yangtze]) {
    g.lineStyle(12, C.river, 0.85).strokePoints(r);
    g.lineStyle(4, 0x9ac0d0, 0.6).strokePoints(r);
  }
  // 길 (점선)
  const done = new Set<string>();
  for (const a of CITY_IDS) for (const b of CITIES[a].roads) {
    const key = [a, b].sort().join("-");
    if (done.has(key)) continue;
    done.add(key);
    const A = { x: mapX(CITIES[a].x), y: mapY(CITIES[a].y) }, B = { x: mapX(CITIES[b].x), y: mapY(CITIES[b].y) };
    const len = Math.hypot(B.x - A.x, B.y - A.y), n = Math.floor(len / 14);
    for (let i = 0; i < n; i += 2) {
      const t1 = i / n, t2 = Math.min(1, (i + 1) / n);
      g.lineStyle(4, C.road, 0.8).lineBetween(A.x + (B.x - A.x) * t1, A.y + (B.y - A.y) * t1, A.x + (B.x - A.x) * t2, A.y + (B.y - A.y) * t2);
    }
  }
  return g;
}

/** 도시 표시: 세력 색 성 (주인이 없으면 흙색) */
export function drawCity(g: Phaser.GameObjects.Graphics, color: number | null, capital: boolean) {
  g.clear();
  const wall = color ?? 0xb8a888, dark = Phaser.Display.Color.IntegerToColor(wall).darken(30).color;
  const w = capital ? 46 : 38, h = capital ? 30 : 24;
  g.fillStyle(0x000000, 0.25).fillEllipse(3, h / 2 + 6, w + 14, 14);
  g.fillStyle(dark).fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle(wall).fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
  for (let x = -w / 2; x < w / 2; x += 8) g.fillStyle(dark).fillRect(x, -h / 2 - 6, 5, 6); // 성가퀴
  g.fillStyle(0x2a1a10).fillRect(-5, h / 2 - 12, 10, 12); // 문
  if (capital) {
    g.fillStyle(dark).fillRect(-3, -h / 2 - 30, 3, 26);
    g.fillStyle(wall).fillTriangle(0, -h / 2 - 30, 20, -h / 2 - 24, 0, -h / 2 - 18);
  }
}
