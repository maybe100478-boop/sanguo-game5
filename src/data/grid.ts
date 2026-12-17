// 칸 지도 전투 숫자 (임시). 여기서만 고친다.
export type Terrain = "plain" | "forest" | "hill" | "rock" | "wall" | "gate" | "yard" | "keep";

export const TERRAIN: Record<Terrain, { name: string; cost: number; taken: number; desc: string }> = {
  plain:  { name: "평지", cost: 1, taken: 1, desc: "" },
  forest: { name: "숲", cost: 2, taken: 0.85, desc: "덜 다친다 · 불에 약하다" },
  hill:   { name: "언덕", cost: 2, taken: 0.8, desc: "덜 다친다" },
  rock:   { name: "바위산", cost: 99, taken: 1, desc: "지나갈 수 없다" },
  wall:   { name: "성벽", cost: 3, taken: 1, desc: "지키는 쪽이 크게 덜 다친다 · 오르기 힘들다" },
  gate:   { name: "성문", cost: 1, taken: 1, desc: "지키는 쪽이 덜 다친다" },
  yard:   { name: "성 안", cost: 1, taken: 1, desc: "" },
  keep:   { name: "본성", cost: 1, taken: 1, desc: "공격하는 쪽이 들어가면 함락" }
};

export const GRID = {
  cols: 12, rows: 8,
  /** 이 날까지 본성을 못 빼앗으면 공격 실패 */
  maxDays: 20,
  /** 이동력 (특기 「돌격」·적토마 +1) */
  move: 4,
  /** 한 번 칠 때 피해 = 병력 × hit × 힘 × … */
  hit: 0.2,
  /** 맞은 부대가 맞받아치는 비율 */
  counter: 0.5,
  /** 대기(수비 자세): 다음 차례까지 받는 피해 */
  guard: 0.7,
  /** 협공: 상대 옆에 우리 편이 하나 더 있을 때마다 피해 + (최대 3) */
  surround: 0.15,
  /** 화계: 지력 fire.minInt 이상, 거리 range 칸까지, 한 싸움에 uses 번. 피해 = 병력 × hit × 지력/100 × power (맞받아치기 없음) */
  fire: { minInt: 60, range: 2, uses: 3, base: 0.55, perInt: 0.012, skill: 0.15, power: 1.2, forest: 1.3, backfire: 0.3 },
  /** 일기토: 둘 다 무력 85 이상일 때 칠 때마다 이 확률 */
  duelChance: 0.35,
  /** 성 지형: 지키는 쪽 받는 피해 × (1 − 성벽 × 값) */
  wallTaken: { wall: 0.006, gate: 0.004, yard: 0.002, keep: 0.002, min: 0.4 },
  /** 성벽 줄 (x), 성문 (y), 본성 (x, y) */
  wallX: 8, gates: [2, 5], keep: [10, 4] as [number, number],
  /** 처음 자리 (부대 순서대로) */
  atkStart: [[1, 3], [1, 4], [1, 2], [1, 5], [0, 4]] as [number, number][],
  defStart: [[8, 2], [8, 5], [10, 4], [9, 3], [9, 5]] as [number, number][],
  /** 들판 무작위 지형 (x 2~7) */
  field: { forest: 0.13, hill: 0.07, rock: 0.04 }
};
