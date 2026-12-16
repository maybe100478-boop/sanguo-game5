// 도시 14곳 (첫 버전). x, y = 지도 위 자리 (1280×720 화면 좌표, 북쪽이 위).
// roads = 길로 이어진 이웃 도시 (양쪽에 다 적는다). 처음 수치는 임시.
export type CityId =
  | "beiping" | "nanpi" | "ye" | "chenliu" | "xiapi" | "luoyang" | "changan"
  | "xuchang" | "wan" | "shouchun" | "xiangyang" | "jiangling" | "changsha" | "jianye";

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
  beiping:   { name: "북평", x: 930,  y: 120, roads: ["nanpi"], start: s(300, 4000, 22, 30, 25, 50, 40, 6000) },
  nanpi:     { name: "남피", x: 900,  y: 225, roads: ["beiping", "ye"], start: s(600, 8000, 40, 55, 45, 60, 50, 14000) },
  ye:        { name: "업",   x: 790,  y: 255, roads: ["nanpi", "chenliu"], start: s(700, 9000, 45, 60, 55, 60, 60, 16000) },
  chenliu:   { name: "진류", x: 850,  y: 345, roads: ["ye", "xuchang", "xiapi"], start: s(400, 5000, 30, 45, 45, 65, 40, 8000) },
  xiapi:     { name: "하비", x: 1010, y: 370, roads: ["chenliu", "shouchun"], start: s(300, 4000, 28, 40, 40, 70, 45, 5000) },
  luoyang:   { name: "낙양", x: 640,  y: 320, roads: ["changan", "xuchang", "wan"], start: s(900, 9000, 50, 50, 70, 30, 80, 20000) },
  changan:   { name: "장안", x: 430,  y: 305, roads: ["luoyang"], start: s(800, 10000, 48, 55, 60, 30, 90, 18000) },
  xuchang:   { name: "허창", x: 760,  y: 410, roads: ["luoyang", "chenliu", "wan", "shouchun"], start: s(250, 3000, 30, 45, 40, 55, 40, 3000) },
  wan:       { name: "완",   x: 640,  y: 440, roads: ["luoyang", "xuchang", "xiangyang"], start: s(250, 3500, 30, 45, 35, 55, 40, 3000) },
  shouchun:  { name: "수춘", x: 930,  y: 480, roads: ["xiapi", "xuchang", "jianye"], start: s(300, 4000, 34, 50, 45, 55, 50, 4000) },
  xiangyang: { name: "양양", x: 615,  y: 545, roads: ["wan", "jiangling"], start: s(350, 4500, 38, 55, 50, 60, 70, 4000) },
  jiangling: { name: "강릉", x: 560,  y: 670, roads: ["xiangyang", "changsha", "jianye"], start: s(300, 5000, 34, 60, 40, 55, 60, 3000) },
  changsha:  { name: "장사", x: 760,  y: 680, roads: ["jiangling"], start: s(400, 5000, 30, 50, 40, 70, 45, 9000) },
  jianye:    { name: "건업", x: 1060, y: 565, roads: ["shouchun", "jiangling"], start: s(300, 4500, 32, 50, 50, 55, 50, 3000) }
};

export const CITY_IDS = Object.keys(CITIES) as CityId[];
