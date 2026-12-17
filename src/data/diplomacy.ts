// 외교 숫자 (임시). 확률은 0~1.
export const DIPLO = {
  /** 선물: 금 → 신뢰 */
  gift: { gold: 200, trust: 15 },
  /** 휴전·동맹: 기간(달), 확률 = base + 매력 × perCha + 신뢰 × perTrust − 상대가 더 강할 때 penalty, 금(예물) */
  truce: { months: 6, base: 0.15, gold: 100 },
  ally: { months: 12, base: -0.05, gold: 300 },
  perCha: 0.004,
  perTrust: 0.006,
  /** 상대 병력 / 내 병력 이 이만큼 넘으면 1 넘는 만큼 확률을 뺀다 */
  strongerPenalty: 0.25,
  /** 공격적인 군주(공격 배수 1.5 미만)는 동맹을 덜 받아 준다 */
  aggressivePenalty: 0.15,
  /** 실패하면 신뢰가 조금 오른다 (성의는 전해진다) */
  failTrust: 3,
  /** 파기하면 신뢰 하락 */
  breakTrust: 40,
  minChance: 0.03,
  maxChance: 0.9
};
