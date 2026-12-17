// 화면 크기 (가로). 모든 장면은 이 좌표로 그린다.
export const SCREEN = { width: 1280, height: 720, background: "#1a140e" } as const;
/** 위쪽 막대 높이 (날짜·자원·다음 달) */
export const TOP_BAR = 56;
export const FONT = '"Noto Serif KR", "Nanum Myeongjo", "Batang", serif';
export const FONT_PLAIN = '"Noto Sans KR", "Malgun Gothic", sans-serif';

/** 지도는 위 막대 아래, 오른쪽 도시 판의 왼쪽까지 쓴다 (판이 도시를 가리지 않게) */
export const MAP_AREA = { top: 80, bottom: 650, left: 20, right: 900 };
/** 오른쪽 도시 판의 왼쪽 끝 (게임 좌표) */
export const SIDE_LEFT = 920;
/** 데이터 좌표(x 250~1180, y 56~700 기준)를 지도 칸 안으로 옮긴다 */
export const mapY = (y: number) => MAP_AREA.top + ((y - 56) / (700 - 56)) * (MAP_AREA.bottom - MAP_AREA.top);
export const mapX = (x: number) => MAP_AREA.left + ((x - 250) / (1180 - 250)) * (MAP_AREA.right - MAP_AREA.left);
