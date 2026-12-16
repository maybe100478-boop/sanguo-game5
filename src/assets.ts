// 장수 카드 일러스트 (반실사, 세로 3:4): public/assets/cards/<이름>.jpg
// face = 둥근 초상으로 자를 얼굴 자리 (그림 폭·높이에 대한 비율). 그림이 없는 장수는 genArt.ts 가 그린다.
export type CardArt = { file: string; face: { x: number; y: number; size: number } };
const card = (file: string, face: CardArt["face"]): CardArt => ({ file, face });

export const CARDS: Record<string, CardArt> = {
  guanyu: card("guanyu", { x: 0.43, y: 0.22, size: 0.26 }),
  zhaoyun: card("zhaoyun", { x: 0.59, y: 0.35, size: 0.24 }),
  zhangfei: card("zhangfei", { x: 0.42, y: 0.2, size: 0.26 }),
  caocao: card("caocao", { x: 0.58, y: 0.335, size: 0.24 }),
  xiahoudun: card("xiahoudun", { x: 0.345, y: 0.24, size: 0.28 }),
  xiahouyuan: card("xiahouyuan", { x: 0.545, y: 0.35, size: 0.28 })
};

export const cardPath = (id: string) => (CARDS[id] ? `assets/cards/${CARDS[id].file}.jpg` : null);
