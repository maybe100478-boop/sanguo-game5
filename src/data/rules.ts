// 매달 계산 숫자 (임시). 여기서만 고친다.
export const ECON = {
  /** 매달 금 = 상업 × goldPerTrade */
  goldPerTrade: 1,
  /** 가을(9월) 식량 = 농업 × 인구(만) × foodPerFarm */
  foodPerFarm: 2,
  harvestMonth: 9,
  /** 매달 병사 100명당 식량 */
  foodPer100Troops: 1,
  /** 식량이 바닥나면 병사가 이만큼 도망간다 */
  starveLoss: 0.1
};

/** 게임 시작 날짜 */
export const CALENDAR = { startYear: 190, startMonth: 1 };
export const SEASONS = ["겨울", "봄", "봄", "봄", "여름", "여름", "여름", "가을", "가을", "가을", "겨울", "겨울"] as const;
