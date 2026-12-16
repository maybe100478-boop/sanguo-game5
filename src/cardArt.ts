// 장수 그림 불러오기 (브라우저 전용). 파일이 있으면 파일, 없으면 코드로 그린 그림. 한 번 만든 건 기억한다.
import { CARDS, cardPath } from "./assets";
import { drawOfficerArt, GEN_FACE } from "./genArt";

const cache = new Map<string, Promise<HTMLImageElement | HTMLCanvasElement>>();

export function loadArt(id: string): Promise<HTMLImageElement | HTMLCanvasElement> {
  let p = cache.get(id);
  if (!p) {
    p = new Promise(resolve => {
      const path = cardPath(id);
      if (!path) { resolve(drawOfficerArt(id)); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(drawOfficerArt(id));
      img.src = path;
    });
    cache.set(id, p);
  }
  return p;
}

/** 얼굴만 둥글게 자른 초상 (캔버스) */
export function facePortrait(id: string, src: HTMLImageElement | HTMLCanvasElement, size: number, ring: string): HTMLCanvasElement {
  const face = CARDS[id]?.face ?? GEN_FACE;
  const W = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const H = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const crop = face.size * W, border = Math.max(3, Math.round(size * 0.05)), r = size / 2;
  c.imageSmoothingQuality = "high";
  c.save(); c.beginPath(); c.arc(r, r, r - border, 0, Math.PI * 2); c.clip();
  c.drawImage(src, face.x * W - crop / 2, face.y * H - crop / 2, crop, crop, border, border, size - border * 2, size - border * 2);
  c.restore();
  c.lineWidth = border; c.strokeStyle = ring; c.beginPath(); c.arc(r, r, r - border / 2, 0, Math.PI * 2); c.stroke();
  return canvas;
}
