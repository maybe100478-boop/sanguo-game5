// 컴퓨터 군주 성격과 숫자 (임시)
import type { LordId } from "./lords";

export type Personality = {
  /** 이웃을 칠 때 필요한 병력 배수 (낮을수록 대담) */
  attackRatio: number;
  /** 한 달에 계략을 쓸 확률 */
  plotChance: number;
  /** 한 달에 빼 오기를 해 볼 확률 */
  poachChance: number;
  desc: string;
};

export const PERSONALITY: Record<LordId, Personality> = {
  dongzhuo: { attackRatio: 1.4, plotChance: 0.15, poachChance: 0.1, desc: "공격적" },
  yuanshao: { attackRatio: 1.7, plotChance: 0.2, poachChance: 0.2, desc: "균형" },
  caocao:   { attackRatio: 1.6, plotChance: 0.45, poachChance: 0.3, desc: "계략" },
  sunjian:  { attackRatio: 1.4, plotChance: 0.15, poachChance: 0.1, desc: "공격적" },
  liubei:   { attackRatio: 2.0, plotChance: 0.15, poachChance: 0.25, desc: "인재·내정" },
  gongsunzan: { attackRatio: 1.5, plotChance: 0.1, poachChance: 0.1, desc: "공격적" },
  liubiao:  { attackRatio: 2.4, plotChance: 0.15, poachChance: 0.15, desc: "지키기" },
  yuanshu:  { attackRatio: 1.6, plotChance: 0.2, poachChance: 0.25, desc: "욕심" },
  madeng:   { attackRatio: 1.4, plotChance: 0.1, poachChance: 0.1, desc: "공격적" },
  liuzhang: { attackRatio: 2.4, plotChance: 0.15, poachChance: 0.1, desc: "지키기" }
};

export const AI = {
  /** 처음 이 달 수 동안은 플레이어를 공격하지 않는다 (준비 시간) */
  peaceMonths: 6,
  /** 출진하려면 도시 병력이 이만큼은 있어야 */
  minAttackTroops: 3000,
  /** 출진 때 보내는 병력 비율 */
  sendRate: 0.7,
  /** 도시 병력이 이것보다 적으면 징병 */
  wantTroops: 6000,
  /** 금이 이만큼 넘으면 maxTroops 까지 더 모은다 */
  richGold: 900,
  maxTroops: 15000,
  /** 훈련을 이만큼까지 올린다 */
  wantTraining: 70,
  /** 농업·상업을 이만큼까지 올린다 */
  wantDev: 80,
  /** 충성이 이것보다 낮으면 포상 */
  rewardBelow: 70
};
