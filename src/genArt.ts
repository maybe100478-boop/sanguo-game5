// 그림 파일이 없는 장수의 카드 그림을 코드로 대충 그린다 (임시). 장수 id 로 난수를 정해 늘 같은 얼굴.
import { LORDS } from "./data/lords";
import { OFFICERS } from "./data/officers";
import { makeRandom } from "./rules/random";

export const GEN_SIZE = { w: 654, h: 872 };
export const GEN_FACE = { x: 0.5, y: 0.31, size: 0.34 }; // 얼굴만 (작은 둥근 초상용)

const SKINS = ["#f0c9a0", "#e3b088", "#d39a70", "#c8875e", "#b97a52"];
const HAIR = ["#1a1410", "#2a1d14", "#3a2a1c", "#4a4038"];
const ARMOR = ["#8a6a3a", "#6f7a86", "#3a3632", "#7a2e24", "#4f5d3a", "#5a4a6a"];
const TRIM = ["#d9b048", "#c0c8d0", "#b0503a", "#e8d8a0"];
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

function hashId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
function shade(color: string, amount: number) {
  const n = parseInt(color.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amount * 255)));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

export function drawOfficerArt(id: string): HTMLCanvasElement {
  const o = OFFICERS[id];
  const rand = makeRandom(hashId(id));
  const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)];
  const { w, h } = GEN_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext("2d")!;
  const base = o.lord ? hex(LORDS[o.lord].color) : "#6a6050";
  const scholar = o.int > o.war + 15;
  const cx = w / 2, fy = h * GEN_FACE.y;

  const bg = c.createRadialGradient(cx, fy, 40, cx, h * 0.45, h * 0.75);
  bg.addColorStop(0, shade(base, 0.18)); bg.addColorStop(1, shade(base, -0.32));
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  // 무기 또는 부채
  const side = rand() < 0.5 ? -1 : 1, wx = cx + side * w * 0.36;
  if (scholar) {
    c.fillStyle = "#e8e0cc";
    c.beginPath(); c.moveTo(wx, h * 0.62); c.lineTo(wx - 70, h * 0.42); c.quadraticCurveTo(wx, h * 0.36, wx + 70, h * 0.42); c.closePath(); c.fill();
  } else {
    c.strokeStyle = "#3a2a1a"; c.lineWidth = 16; c.beginPath(); c.moveTo(wx, h * 0.98); c.lineTo(wx, h * 0.12); c.stroke();
    c.fillStyle = "#d8dde2"; c.beginPath(); c.moveTo(wx - 22, h * 0.14); c.lineTo(wx, h * 0.02); c.lineTo(wx + 22, h * 0.14); c.closePath(); c.fill();
  }
  // 몸
  const armor = scholar ? pick(["#e8e2d0", "#3a4a5a", "#5a3a2a"]) : pick(ARMOR), trim = pick(TRIM);
  c.fillStyle = armor;
  c.beginPath(); c.moveTo(cx - 290, h); c.quadraticCurveTo(cx - 280, h * 0.5, cx - 120, h * 0.47); c.lineTo(cx + 120, h * 0.47);
  c.quadraticCurveTo(cx + 280, h * 0.5, cx + 290, h); c.closePath(); c.fill();
  c.strokeStyle = trim; c.lineWidth = 8; c.stroke();
  c.fillStyle = trim; c.beginPath(); c.moveTo(cx - 90, h * 0.47); c.lineTo(cx, h * 0.6); c.lineTo(cx + 90, h * 0.47); c.closePath(); c.fill();
  // 얼굴
  const skin = pick(SKINS), hair = pick(HAIR), rx = 88 + rand() * 14, ry = 112 + rand() * 12;
  c.fillStyle = shade(skin, -0.08); c.fillRect(cx - 40, fy + 60, 80, 90);
  c.fillStyle = skin; c.beginPath(); c.ellipse(cx, fy, rx, ry, 0, 0, Math.PI * 2); c.fill();
  const fierce = (o.war - 50) / 50;
  c.strokeStyle = hair; c.lineWidth = 11; c.lineCap = "round";
  for (const sgn of [-1, 1]) {
    c.beginPath(); c.moveTo(cx + sgn * 22, fy - 28 + fierce * 6); c.lineTo(cx + sgn * 66, fy - 34 - fierce * 12); c.stroke();
    c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(cx + sgn * 42, fy - 6, 17, 9, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#1a1410"; c.beginPath(); c.arc(cx + sgn * 42, fy - 6, 7, 0, Math.PI * 2); c.fill();
  }
  c.strokeStyle = shade(skin, -0.25); c.lineWidth = 5;
  c.beginPath(); c.moveTo(cx - 4, fy + 2); c.lineTo(cx - 10, fy + 34); c.lineTo(cx + 8, fy + 36); c.stroke();
  c.strokeStyle = "#6a2a20"; c.beginPath(); c.moveTo(cx - 24, fy + 62); c.quadraticCurveTo(cx, fy + 62 + (fierce > 0.7 ? -6 : 6), cx + 24, fy + 62); c.stroke();
  // 수염
  const beard = Math.floor(rand() * 4);
  c.fillStyle = hair;
  if (beard === 1) { c.beginPath(); c.moveTo(cx - 50, fy + 50); c.quadraticCurveTo(cx, fy + 130, cx + 50, fy + 50); c.quadraticCurveTo(cx, fy + 84, cx - 50, fy + 50); c.fill(); }
  else if (beard === 2) { c.beginPath(); c.moveTo(cx - 40, fy + 56); c.quadraticCurveTo(cx - 30, fy + 250, cx, fy + 300); c.quadraticCurveTo(cx + 30, fy + 250, cx + 40, fy + 56); c.quadraticCurveTo(cx, fy + 80, cx - 40, fy + 56); c.fill(); }
  else if (beard === 3) { c.beginPath(); c.moveTo(cx - rx, fy + 10); c.quadraticCurveTo(cx - rx + 10, fy + 150, cx, fy + 150); c.quadraticCurveTo(cx + rx - 10, fy + 150, cx + rx, fy + 10); c.quadraticCurveTo(cx, fy + 90, cx - rx, fy + 10); c.fill(); }
  if (beard) { c.beginPath(); c.moveTo(cx - 42, fy + 56); c.quadraticCurveTo(cx, fy + 36, cx + 42, fy + 56); c.quadraticCurveTo(cx, fy + 48, cx - 42, fy + 56); c.fill(); }
  // 머리: 투구 / 관 / 상투
  const hat = scholar ? 1 : rand() < 0.65 ? 0 : 2;
  if (hat === 0) {
    const metal = pick(["#c0c8d0", "#d9b048", "#5a5a60", "#8a4a2a"]);
    c.fillStyle = metal; c.beginPath(); c.ellipse(cx, fy - ry * 0.45, rx + 18, ry * 0.75, 0, Math.PI, Math.PI * 2); c.fill();
    c.fillRect(cx - rx - 18, fy - ry * 0.48, (rx + 18) * 2, 26);
    c.fillStyle = pick(["#c0302a", "#f0f0f0", "#2a2a2a"]);
    c.beginPath(); c.moveTo(cx, fy - ry * 1.18); c.quadraticCurveTo(cx + side * 90, fy - ry * 1.6, cx + side * 30, fy - ry * 1.05); c.closePath(); c.fill();
  } else if (hat === 1) {
    c.fillStyle = hair; c.beginPath(); c.ellipse(cx, fy - ry * 0.5, rx + 4, ry * 0.55, 0, Math.PI, Math.PI * 2); c.fill();
    c.fillStyle = "#2a2a30"; c.fillRect(cx - 50, fy - ry * 1.25, 100, ry * 0.7);
  } else {
    c.fillStyle = hair; c.beginPath(); c.ellipse(cx, fy - ry * 0.45, rx + 10, ry * 0.7, 0, Math.PI, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(cx, fy - ry * 1.1, 30, 0, Math.PI * 2); c.fill();
    c.fillStyle = pick(["#c0302a", "#d9b048", "#3a6ab0"]); c.fillRect(cx - rx - 8, fy - ry * 0.55, (rx + 8) * 2, 22);
  }
  return canvas;
}
