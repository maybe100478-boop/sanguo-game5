// 자동 저장 1칸. version 은 저장 형식 번호.
import { CITY_IDS } from "../data/cities";
import { LORD_IDS } from "../data/lords";
import { OFFICER_IDS } from "../data/officers";
import { newRelations, type GameState } from "./state";

export const SAVE_KEY = "nanse5-save";
export const SAVE_VERSION = 5; // 2: 장수 행동(acted) · 3: 계략(경계·혼란·내통) · 4: 포로 · 5: 외교

export type Storage = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };

export function isGameState(v: unknown): v is GameState {
  if (!v || typeof v !== "object") return false;
  const s = v as Partial<GameState>;
  return typeof s.turn === "number" && LORD_IDS.includes(s.player as never) && !!s.diplomacy && LORD_IDS.every(l => typeof s.diplomacy![l]?.trust === "number") &&
    !!s.cities && CITY_IDS.every(c => !!s.cities![c] && typeof s.cities![c].gold === "number" && typeof s.cities![c].alert === "number") &&
    !!s.officers && OFFICER_IDS.every(id => !!s.officers![id] && typeof s.officers![id].loyalty === "number" && typeof s.officers![id].acted === "boolean" && s.officers![id].captiveOf !== undefined);
}

export function saveGame(st: Storage, s: GameState) {
  try { st.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: s })); return true; } catch { return false; }
}

export function loadGame(st: Storage): GameState | null {
  let raw: unknown;
  try { raw = JSON.parse(st.getItem(SAVE_KEY) ?? "null"); } catch { return null; }
  if (!raw || typeof raw !== "object") return null;
  const { version, state } = raw as { version?: unknown; state?: unknown };
  // 4판 저장: 외교가 없던 때 → 처음 관계를 붙인다
  if (version === 4 && state && typeof state === "object") {
    const next = { ...(state as object), diplomacy: newRelations() };
    return isGameState(next) ? next : null;
  }
  return version === SAVE_VERSION && isGameState(state) ? state : null;
}

export function clearSave(st: Storage) { try { st.removeItem(SAVE_KEY); } catch { /* 괜찮다 */ } }
