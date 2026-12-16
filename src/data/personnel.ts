// 인사 숫자 (임시). 확률은 0~1.
export const PERSONNEL = {
  /** 탐색: 숨은 재야를 찾을 확률 = base + (지력 + 매력) × perStat */
  search: { base: 0.15, perStat: 0.0035, goldChance: 0.25, goldMin: 30, goldMax: 120 },
  /** 등용: 확률 = base + 매력 × perCha + 군주 매력 × perLordCha + 인연 보너스 */
  recruit: { base: 0.05, perCha: 0.004, perLordCha: 0.002, bond: 0.35, joinLoyalty: 70 },
  /** 빼 오기: 확률 = base + 매력 × perCha − 상대 충성 × perLoyalty − 의리 × perDuty + 인연 + 선물 */
  poach: { base: 0.25, perCha: 0.004, perLoyalty: 0.005, perDuty: 0.05, bond: 0.25, gift: 200, giftBonus: 0.1, joinLoyalty: 60, failLoyalty: 5 },
  /** 포상: 금을 주고 충성을 올린다 */
  reward: { gold: 100, loyalty: 10 },
  minChance: 0.02,
  maxChance: 0.95
};
