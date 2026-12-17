// 도시 24곳. x, y = 데이터 좌표 (x 250~1180, y 56~700, 북쪽이 위). 화면에서는 mapX·mapY 로 지도 칸에 맞춘다.
// roads = 길로 이어진 이웃 도시 (양쪽에 다 적는다). 처음 수치는 임시.
export type CityId =
  | "beiping" | "nanpi" | "ye" | "pingyuan" | "beihai" | "chenliu" | "xiapi" | "luoyang" | "changan"
  | "wuwei" | "tianshui" | "hanzhong" | "chengdu"
  | "xuchang" | "wan" | "runan" | "shouchun" | "xiangyang" | "jiangling" | "jiangxia" | "changsha"
  | "jianye" | "wu" | "kuaiji";

export type CityInfo = {
  name: string;
  x: number;
  y: number;
  roads: CityId[];
  /** 처음 수치 */
  start: { gold: number; food: number; people: number; farm: number; trade: number; heart: number; wall: number; troops: number };
};

const s = (gold: number, food: number, people: number, farm: number, trade: number, heart: number, wall: number, troops: number) =>
  ({ gold, food, people, farm, trade, heart, wall, troops });

export const CITIES: Record<CityId, CityInfo> = {
  // 하북
  beiping:   { name: "북평", x: 930,  y: 120, roads: ["nanpi"], start: s(400, 6000, 26, 35, 30, 55, 50, 9000) },
  nanpi:     { name: "남피", x: 890,  y: 215, roads: ["beiping", "ye", "pingyuan"], start: s(600, 8000, 40, 55, 45, 60, 50, 14000) },
  ye:        { name: "업",   x: 780,  y: 255, roads: ["nanpi", "chenliu"], start: s(700, 9000, 45, 60, 55, 60, 60, 16000) },
  pingyuan:  { name: "평원", x: 975,  y: 285, roads: ["nanpi", "beihai", "chenliu"], start: s(250, 3500, 26, 45, 35, 55, 35, 3000) },
  beihai:    { name: "북해", x: 1070, y: 320, roads: ["pingyuan", "xiapi"], start: s(250, 3500, 28, 45, 40, 60, 40, 3500) },
  // 중원
  chenliu:   { name: "진류", x: 860,  y: 355, roads: ["ye", "xuchang", "xiapi", "pingyuan"], start: s(400, 5000, 30, 45, 45, 65, 40, 8000) },
  xiapi:     { name: "하비", x: 1010, y: 410, roads: ["chenliu", "shouchun", "beihai"], start: s(300, 4000, 28, 40, 40, 70, 45, 5000) },
  luoyang:   { name: "낙양", x: 640,  y: 320, roads: ["changan", "xuchang", "wan"], start: s(900, 9000, 50, 50, 70, 30, 80, 20000) },
  changan:   { name: "장안", x: 470,  y: 300, roads: ["luoyang", "tianshui", "hanzhong"], start: s(800, 10000, 48, 55, 60, 30, 90, 18000) },
  xuchang:   { name: "허창", x: 760,  y: 420, roads: ["luoyang", "chenliu", "wan", "shouchun", "runan"], start: s(250, 3000, 30, 45, 40, 55, 40, 3000) },
  wan:       { name: "완",   x: 640,  y: 450, roads: ["luoyang", "xuchang", "xiangyang"], start: s(400, 5000, 32, 50, 40, 50, 45, 9000) },
  runan:     { name: "여남", x: 840,  y: 490, roads: ["xuchang", "shouchun", "jiangxia"], start: s(350, 5000, 32, 50, 40, 50, 40, 7000) },
  shouchun:  { name: "수춘", x: 945,  y: 495, roads: ["xiapi", "xuchang", "jianye", "runan"], start: s(300, 4000, 34, 50, 45, 55, 50, 4000) },
  // 서쪽
  wuwei:     { name: "무위", x: 280,  y: 170, roads: ["tianshui"], start: s(350, 5000, 20, 35, 30, 65, 45, 11000) },
  tianshui:  { name: "천수", x: 330,  y: 290, roads: ["wuwei", "changan", "hanzhong"], start: s(250, 3500, 22, 40, 30, 55, 40, 3000) },
  hanzhong:  { name: "한중", x: 430,  y: 430, roads: ["tianshui", "changan", "chengdu"], start: s(350, 6000, 30, 55, 40, 60, 60, 7000) },
  chengdu:   { name: "성도", x: 320,  y: 600, roads: ["hanzhong", "jiangling"], start: s(700, 10000, 50, 70, 55, 65, 70, 14000) },
  // 형주·강동
  xiangyang: { name: "양양", x: 615,  y: 555, roads: ["wan", "jiangling", "jiangxia"], start: s(600, 8000, 40, 60, 55, 70, 70, 12000) },
  jiangling: { name: "강릉", x: 545,  y: 665, roads: ["xiangyang", "changsha", "chengdu", "jiangxia"], start: s(450, 7000, 34, 60, 45, 65, 60, 8000) },
  jiangxia:  { name: "강하", x: 765,  y: 590, roads: ["xiangyang", "jiangling", "runan", "changsha", "jianye"], start: s(300, 4500, 28, 50, 40, 55, 50, 3500) },
  changsha:  { name: "장사", x: 740,  y: 690, roads: ["jiangling", "jiangxia"], start: s(400, 5000, 30, 50, 40, 70, 45, 9000) },
  jianye:    { name: "건업", x: 1060, y: 565, roads: ["shouchun", "jiangxia", "wu"], start: s(300, 4500, 32, 50, 50, 55, 50, 3000) },
  wu:        { name: "오",   x: 1040, y: 650, roads: ["jianye", "kuaiji"], start: s(300, 4500, 30, 55, 50, 55, 45, 3000) },
  kuaiji:    { name: "회계", x: 960,  y: 700, roads: ["wu"], start: s(250, 4000, 26, 50, 40, 60, 40, 2500) }
};

export const CITY_IDS = Object.keys(CITIES) as CityId[];
