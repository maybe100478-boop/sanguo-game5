// 군주 5명 (190년, 첫 버전). color = 세력 색. 나머지 도시는 주인 없는 땅(공백지).
// 유비의 하비는 첫 버전 놀이를 위한 가상 시작점이다 (역사와 다름).
import type { CityId } from "./cities";

export type LordId = "dongzhuo" | "yuanshao" | "caocao" | "sunjian" | "liubei";

export const LORDS: Record<LordId, { name: string; color: number; officer: string; capital: CityId; cities: CityId[]; desc: string }> = {
  dongzhuo: { name: "동탁", color: 0x5a4a7a, officer: "dongzhuo", capital: "luoyang", cities: ["luoyang", "changan"], desc: "낙양과 장안을 쥔 최강 세력. 그러나 민심이 바닥이다." },
  yuanshao: { name: "원소", color: 0xc0a030, officer: "yuanshao", capital: "nanpi", cities: ["nanpi", "ye"], desc: "명문가의 맹주. 인재와 땅이 넉넉하다." },
  caocao:   { name: "조조", color: 0x3a62a8, officer: "caocao", capital: "chenliu", cities: ["chenliu"], desc: "작은 진류에서 일어선 난세의 간웅." },
  sunjian:  { name: "손견", color: 0xb83a2e, officer: "sunjian", capital: "changsha", cities: ["changsha"], desc: "강동의 호랑이. 용맹한 장수들이 따른다." },
  liubei:   { name: "유비", color: 0x3f8a4f, officer: "liubei", capital: "xiapi", cities: ["xiapi"], desc: "땅은 작아도 관우·장비와 의리로 맺어졌다." }
};

export const LORD_IDS = Object.keys(LORDS) as LordId[];
