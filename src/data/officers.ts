// 장수 (첫 버전 50명). 능력치는 1~100. 역사 기록을 바탕으로 우리가 정한 값이다 (다른 게임의 수치를 옮겨 오지 않는다).
// lead 통솔 · war 무력 · int 지력 · pol 정치 · cha 매력 (능력치 5개, 사용자 12-17) · duty 의리(1~5, 높을수록 잘 안 넘어간다, 화면에 안 보임)
// lord = 처음 섬기는 군주 (null 이면 재야), city = 처음 있는 도시
import type { CityId } from "./cities";
import type { LordId } from "./lords";

export type OfficerInfo = {
  id: string;
  name: string;
  lead: number;
  war: number;
  int: number;
  pol: number;
  cha: number;
  duty: number;
  lord: LordId | null;
  city: CityId;
  /** 인연: 이 군주와는 등용·충성이 쉽다 */
  bond?: LordId;
};

type Row = [id: string, name: string, lead: number, war: number, int: number, pol: number, cha: number, duty: number, lord: LordId | null, city: CityId, bond?: LordId];

const ROWS: Row[] = [
  // 동탁군
  ["dongzhuo", "동탁", 80, 84, 62, 28, 40, 3, "dongzhuo", "luoyang"],
  ["lubu", "여포", 88, 100, 28, 14, 42, 1, "dongzhuo", "luoyang"],
  ["liru", "이유", 40, 28, 91, 74, 38, 4, "dongzhuo", "luoyang"],
  ["huaxiong", "화웅", 78, 88, 42, 28, 36, 3, "dongzhuo", "changan"],
  ["zhangliao", "장료", 93, 92, 78, 58, 76, 4, "dongzhuo", "changan"],
  ["jiaxu", "가후", 76, 42, 96, 82, 56, 2, "dongzhuo", "changan"],
  ["niufu", "우보", 62, 70, 30, 28, 30, 3, "dongzhuo", "changan"],
  // 원소군
  ["yuanshao", "원소", 82, 70, 74, 70, 92, 3, "yuanshao", "nanpi"],
  ["yanliang", "안량", 80, 92, 32, 30, 42, 4, "yuanshao", "nanpi"],
  ["wenchou", "문추", 78, 91, 30, 26, 40, 4, "yuanshao", "ye"],
  ["tianfeng", "전풍", 70, 38, 93, 86, 60, 5, "yuanshao", "nanpi"],
  ["jushou", "저수", 78, 44, 91, 82, 64, 5, "yuanshao", "ye"],
  ["shenpei", "심배", 72, 56, 80, 76, 52, 5, "yuanshao", "ye"],
  ["zhanghe", "장합", 88, 88, 70, 56, 62, 3, "yuanshao", "nanpi"],
  // 조조군
  ["caocao", "조조", 96, 76, 95, 93, 96, 3, "caocao", "chenliu"],
  ["xiahoudun", "하후돈", 88, 90, 60, 66, 82, 5, "caocao", "chenliu", "caocao"],
  ["xiahouyuan", "하후연", 86, 89, 56, 50, 72, 5, "caocao", "chenliu", "caocao"],
  ["caoren", "조인", 88, 85, 64, 60, 72, 5, "caocao", "chenliu", "caocao"],
  ["caohong", "조홍", 74, 81, 44, 40, 56, 5, "caocao", "chenliu", "caocao"],
  ["yuejin", "악진", 76, 80, 50, 42, 56, 4, "caocao", "chenliu"],
  ["xunyu", "순욱", 52, 30, 95, 97, 90, 4, "caocao", "chenliu"],
  // 손견군
  ["sunjian", "손견", 92, 92, 72, 70, 90, 4, "sunjian", "changsha"],
  ["sunce", "손책", 91, 93, 70, 66, 95, 4, "sunjian", "changsha", "sunjian"],
  ["huanggai", "황개", 80, 82, 68, 60, 72, 5, "sunjian", "changsha", "sunjian"],
  ["chengpu", "정보", 84, 78, 72, 70, 76, 5, "sunjian", "changsha", "sunjian"],
  ["handang", "한당", 76, 80, 50, 46, 56, 5, "sunjian", "changsha", "sunjian"],
  ["sunquan", "손권", 80, 64, 80, 88, 95, 4, "sunjian", "changsha", "sunjian"],
  // 유비군
  ["liubei", "유비", 76, 73, 72, 76, 99, 5, "liubei", "xiapi"],
  ["guanyu", "관우", 95, 97, 76, 62, 92, 5, "liubei", "xiapi", "liubei"],
  ["zhangfei", "장비", 86, 98, 34, 24, 46, 5, "liubei", "xiapi", "liubei"],
  ["jianyong", "간옹", 28, 32, 70, 66, 80, 4, "liubei", "xiapi", "liubei"],
  // 재야 (숨어 있다가 「탐색」으로 찾는다)
  ["zhaoyun", "조운", 90, 96, 76, 66, 86, 5, null, "beiping", "liubei"],
  ["taishici", "태사자", 82, 93, 66, 50, 76, 4, null, "beiping", "sunjian"],
  ["xuhuang", "서황", 88, 89, 72, 60, 66, 4, null, "luoyang", "caocao"],
  ["xuchu", "허저", 68, 96, 36, 20, 42, 5, null, "xuchang", "caocao"],
  ["guojia", "곽가", 60, 26, 97, 86, 80, 3, null, "xuchang", "caocao"],
  ["dianwei", "전위", 62, 96, 32, 20, 52, 5, null, "chenliu", "caocao"],
  ["chengyu", "정욱", 76, 46, 90, 80, 58, 4, null, "chenliu", "caocao"],
  ["xushu", "서서", 82, 70, 92, 82, 86, 5, null, "wan", "liubei"],
  ["zhugeliang", "제갈량", 92, 38, 100, 96, 94, 5, null, "xiangyang", "liubei"],
  ["pangtong", "방통", 80, 34, 97, 88, 70, 4, null, "xiangyang", "liubei"],
  ["weiyan", "위연", 84, 90, 64, 50, 40, 2, null, "xiangyang"],
  ["huangzhong", "황충", 86, 93, 60, 56, 70, 4, null, "jiangling", "liubei"],
  ["ganning", "감녕", 84, 93, 70, 40, 52, 3, null, "jiangling", "sunjian"],
  ["zhouyu", "주유", 96, 76, 97, 88, 95, 4, null, "shouchun", "sunjian"],
  ["lusu", "노숙", 80, 50, 92, 90, 88, 4, null, "jianye", "sunjian"],
  ["zhoutai", "주태", 78, 90, 46, 40, 60, 5, null, "jianye", "sunjian"],
  ["machao", "마초", 88, 97, 42, 30, 72, 3, null, "changan"],
  ["menghuo", "맹획", 76, 86, 40, 36, 60, 3, null, "changsha"],
  ["mizhu", "미축", 30, 34, 52, 86, 82, 5, null, "xiapi", "liubei"],
  ["sunqian", "손건", 40, 38, 76, 82, 84, 5, null, "xiapi", "liubei"],
  ["liaohua", "요화", 70, 76, 58, 50, 56, 5, null, "wan", "liubei"]
];

export const OFFICERS: Record<string, OfficerInfo> = Object.fromEntries(
  ROWS.map(([id, name, lead, war, int, pol, cha, duty, lord, city, bond]) => [id, { id, name, lead, war, int, pol, cha, duty, lord, city, bond }])
);

export const OFFICER_IDS = ROWS.map(r => r[0]);
