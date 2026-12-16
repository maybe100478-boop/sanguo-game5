// 한국어 조사: 앞 글자에 받침이 있으면 앞의 것, 없으면 뒤의 것 (관우가 / 하후돈이)
const hasFinal = (word: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
};
export const iga = (w: string) => w + (hasFinal(w) ? "이" : "가");
export const eunneun = (w: string) => w + (hasFinal(w) ? "은" : "는");
export const eulreul = (w: string) => w + (hasFinal(w) ? "을" : "를");
