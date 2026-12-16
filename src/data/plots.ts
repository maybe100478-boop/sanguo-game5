// 계략 숫자 (임시). 성공률 = base + (내 지력 − 상대 도시 최고 지력) × perInt − 경계 중이면 alertPenalty (+ 계략마다 더하는 값)
export const PLOT = {
  gold: 50,
  perInt: 0.012,
  alertPenalty: 0.25,
  /** 들키면 상대 도시가 경계하는 달 수 */
  alertMonths: 2,
  /** 실패했을 때 들킬 확률 */
  caughtChance: 0.5,
  /** 상대 도시에 장수가 없을 때 지력 */
  emptyInt: 30,
  minChance: 0.03,
  maxChance: 0.92
};

export type PlotId = "rift" | "incite" | "arson" | "rumor" | "betray";

export const PLOTS: Record<PlotId, { name: string; desc: string; base: number; needsOfficer: boolean }> = {
  rift:   { name: "이간",   desc: "적 장수의 충성을 떨어뜨린다 (빼 오기 전에)", base: 0.5, needsOfficer: true },
  incite: { name: "선동",   desc: "적 도시 민심을 떨어뜨린다. 너무 낮으면 반란", base: 0.5, needsOfficer: false },
  arson:  { name: "방화",   desc: "적 도시의 식량과 금을 태운다", base: 0.45, needsOfficer: false },
  rumor:  { name: "헛소문", desc: "적 도시가 한 달 혼란에 빠지고 훈련이 떨어진다", base: 0.4, needsOfficer: false },
  betray: { name: "내통",   desc: "적 장수와 몰래 약속한다. 전쟁 때 우리 편으로 돌아선다", base: 0.3, needsOfficer: true }
};

/** 효과 크기 */
export const PLOT_EFFECT = {
  rift: { min: 10, max: 22 },          // 충성 하락
  incite: { min: 12, max: 25, revoltBelow: 25, revoltTroopLoss: 0.15, revoltHeartBack: 10 },
  arson: { foodMin: 0.15, foodMax: 0.3, goldRate: 0.1 },
  rumor: { months: 1, training: 10 },
  betray: { perLoyalty: 0.005, perDuty: 0.04 } // 충성·의리가 높을수록 어렵다
};
