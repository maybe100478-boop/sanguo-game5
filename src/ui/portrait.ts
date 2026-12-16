// HTML 창에 넣는 둥근 얼굴
import { loadArt, facePortrait } from "../cardArt";
import { el } from "./popup";

export function faceEl(id: string, ring = "#d9b048"): HTMLElement {
  const box = el("span", "face");
  void loadArt(id).then(src => box.append(facePortrait(id, src, 160, ring)));
  return box;
}

export function toast(text: string) {
  const root = document.getElementById("ui")!;
  root.querySelectorAll(".toast").forEach(t => t.remove());
  const t = el("div", "toast", text);
  root.append(t);
  setTimeout(() => t.remove(), 1800);
}
