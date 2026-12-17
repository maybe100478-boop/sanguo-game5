// 내정·이동 숫자 (임시)
export type DomesticId = "farm" | "trade" | "wall" | "heart";

/** 오르는 양 = base + 능력치 / per (최대 100). cost = 드는 금 또는 식량 */
export const DOMESTIC: Record<DomesticId, { name: string; desc: string; stat: "pol" | "cha"; base: number; per: number; gold: number; food: number; max: number }> = {
  farm:  { name: "개간",       desc: "농업을 올린다 (가을 수확)",   stat: "pol", base: 2, per: 15, gold: 50, food: 0,   max: 100 },
  trade: { name: "상업",       desc: "상업을 올린다 (매달 금)",     stat: "pol", base: 2, per: 15, gold: 50, food: 0,   max: 100 },
  wall:  { name: "성벽 수리",  desc: "성벽을 올린다 (지킬 때)",     stat: "pol", base: 3, per: 20, gold: 50, food: 0,   max: 100 },
  heart: { name: "민심 달래기", desc: "식량을 풀어 민심을 올린다",   stat: "cha", base: 4, per: 15, gold: 0,  food: 300, max: 100 }
};
