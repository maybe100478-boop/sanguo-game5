// 군주 10명 (190년 무렵). color = 세력 색. 나머지 도시는 주인 없는 땅(공백지).
// 유비의 하비, 원술의 여남 등은 놀이를 위한 시작점이다 (역사와 꼭 같지는 않다).
import type { CityId } from "./cities";

export type LordId = "dongzhuo" | "yuanshao" | "caocao" | "sunjian" | "liubei" | "gongsunzan" | "liubiao" | "yuanshu" | "madeng" | "liuzhang";

export const LORDS: Record<LordId, { name: string; color: number; officer: string; capital: CityId; cities: CityId[]; desc: string }> = {
  dongzhuo:   { name: "동탁", color: 0x5a4a7a, officer: "dongzhuo", capital: "luoyang", cities: ["luoyang", "changan"], desc: "낙양과 장안을 쥔 최강 세력. 그러나 민심이 바닥이다." },
  yuanshao:   { name: "원소", color: 0xc0a030, officer: "yuanshao", capital: "nanpi", cities: ["nanpi", "ye"], desc: "명문가의 맹주. 인재와 땅이 넉넉하다." },
  caocao:     { name: "조조", color: 0x3a62a8, officer: "caocao", capital: "chenliu", cities: ["chenliu"], desc: "작은 진류에서 일어선 난세의 간웅." },
  sunjian:    { name: "손견", color: 0xb83a2e, officer: "sunjian", capital: "changsha", cities: ["changsha"], desc: "강동의 호랑이. 용맹한 장수들이 따른다." },
  liubei:     { name: "유비", color: 0x3f8a4f, officer: "liubei", capital: "xiapi", cities: ["xiapi"], desc: "땅은 작아도 관우·장비와 의리로 맺어졌다." },
  gongsunzan: { name: "공손찬", color: 0xd08a3a, officer: "gongsunzan", capital: "beiping", cities: ["beiping"], desc: "흰 말의 기병을 거느린 북방의 강자." },
  liubiao:    { name: "유표", color: 0x2a8a8a, officer: "liubiao", capital: "xiangyang", cities: ["xiangyang", "jiangling"], desc: "풍요로운 형주를 지키는 학자 군주." },
  yuanshu:    { name: "원술", color: 0xb0407a, officer: "yuanshu", capital: "wan", cities: ["wan", "runan"], desc: "원소의 아우. 황제의 꿈을 품었다." },
  madeng:     { name: "마등", color: 0x8a6a3a, officer: "madeng", capital: "wuwei", cities: ["wuwei"], desc: "서량의 기병을 거느린 변방의 장수." },
  liuzhang:   { name: "유장", color: 0x6a8a3a, officer: "liuzhang", capital: "chengdu", cities: ["chengdu", "hanzhong"], desc: "험한 산에 둘러싸인 익주의 주인." }
};

export const LORD_IDS = Object.keys(LORDS) as LordId[];
