// 군사·전쟁 숫자 (임시). 여기서만 고친다.
export const MILITARY = {
  /** 징병: 병사 1000명당 금, 민심 하락 */
  draft: { per: 1000, gold: 100, heart: 2, options: [1000, 3000, 5000] },
  /** 훈련: 오르는 양 = base + 통솔 / perLead (최대 100) */
  train: { base: 4, perLead: 12, max: 100 },
  /** 출진: 부대장 최대 수 */
  maxUnits: 5,
  /** 병사 100명당 하루 식량 (전쟁 중) */
  foodPer100PerDay: 0.5
};

export type TacticId = "charge" | "encircle" | "fire" | "defend";

/** 작전: dealt = 주는 피해 배율, taken = 받는 피해 배율 */
export const TACTICS: Record<TacticId, { name: string; desc: string; dealt: number; taken: number }> = {
  charge:   { name: "돌격", desc: "세게 치지만 많이 다친다", dealt: 1.25, taken: 1.15 },
  encircle: { name: "포위", desc: "우리 병력이 많을수록 세진다", dealt: 1.0, taken: 1.0 },
  fire:     { name: "화계", desc: "가끔 불을 놓아 큰 피해 (지력)", dealt: 0.85, taken: 1.0 },
  defend:   { name: "수비", desc: "덜 다치고 오래 버틴다", dealt: 0.8, taken: 0.7 }
};

export const WAR = {
  maxDays: 30,
  /** 하루 피해 = 병력 × hitRate × 능력 배율 × 작전 × 흔들림 */
  hitRate: 0.1,
  /** 통솔·훈련이 힘에 주는 몫 */
  leadWeight: 0.5, trainWeight: 0.5,
  /** 포위: 병력이 상대보다 많을 때 넘치는 비율만큼 더 (최대) */
  encircleMax: 0.4,
  /** 화계: 하루 불 놓을 확률 = base + (지력 − 상대 지력) × perInt, 성공 피해 = 지력 × perIntDamage */
  fire: { base: 0.25, perInt: 0.01, perIntDamage: 14, backfire: 0.3 },
  /** 성벽: 지키는 쪽이 받는 피해 = × (1 − 성벽 × wallReduce) */
  wallReduce: 0.003,
  /** 헛소문 혼란 중인 도시의 지키는 쪽 힘 */
  confusedPower: 0.85,
  /** 부대는 처음 병력의 이 비율 아래로 떨어지면 무너진다 */
  routAt: 0.1,
  /** 일기토: 둘 다 무력이 이만큼 넘고, 하루에 이 확률 */
  duel: { minWar: 85, chance: 0.08, loserLoss: 0.3, captureChance: 0.4 },
  /** 내통한 장수는 이 날에 돌아선다 */
  betrayDay: 3,
  /** 진 쪽 장수가 잡힐 확률 (도망갈 곳이 있으면) */
  captureChance: 0.4,
  /** 주인 없는 땅의 수비대 능력 */
  militia: { lead: 30, war: 30, int: 30, training: 20 }
};
