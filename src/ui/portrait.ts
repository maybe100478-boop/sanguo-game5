// HTML 창에 넣는 둥근 얼굴
import { loadArt, facePortrait } from "../cardArt";
import { getState } from "../store";
import { showOfficerCard } from "./officers";
import { el } from "./popup";

/** 둥근 얼굴 (얼굴 부분만 잘라서). open 이면 눌렀을 때 장수 카드(전체 그림)를 연다 */
export function faceEl(id: string, ring = "#d9b048", open = false): HTMLElement {
  const box = el("span", open ? "face click" : "face");
  void loadArt(id).then(src => box.append(facePortrait(id, src, 200, ring)));
  if (open) {
    box.title = "눌러서 장수 카드 보기";
    box.addEventListener("click", e => { e.stopPropagation(); showOfficerCard(getState(), id); });
  }
  return box;
}

export function toast(text: string) {
  const root = document.getElementById("ui")!;
  root.querySelectorAll(".toast").forEach(t => t.remove());
  const t = el("div", "toast", text);
  root.append(t);
  setTimeout(() => t.remove(), 1800);
}
