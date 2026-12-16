// 브라우저 저장소에 게임 1칸
import type { LordId } from "./data/lords";
import { clearSave, loadGame, saveGame, type Storage } from "./rules/save";
import { newGame, type GameState } from "./rules/state";

const storage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };
let current: GameState | null = null;

export const hasSave = () => { const s = storage(); return !!s && loadGame(s) !== null; };
export function getState(): GameState {
  if (!current) { const s = storage(); current = s && loadGame(s); }
  if (!current) throw new Error("게임이 없다");
  return current;
}
export function setState(next: GameState) { current = next; const s = storage(); if (s) saveGame(s, next); }
export function startGame(lord: LordId) { const s = storage(); if (s) clearSave(s); setState(newGame(lord, Date.now())); }
