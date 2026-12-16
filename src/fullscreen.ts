// 전체 화면 (브라우저 주소창·버튼 줄 숨기기) + 가로 고정.
// 안드로이드 크롬 등은 버튼을 누른 순간에만 전체 화면을 켤 수 있다. 아이폰은 「홈 화면에 추가」로 연다.
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

export const canFullscreen = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
export const isFullscreen = () => !!document.fullscreenElement || window.matchMedia("(display-mode: fullscreen)").matches || window.matchMedia("(display-mode: standalone)").matches;

/** 전체 화면 켜기 (이미 켜져 있으면 그대로). 버튼 누를 때 부른다 */
export async function enterFullscreen() {
  if (!canFullscreen() || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as LockableOrientation).lock?.("landscape").catch(() => {});
  } catch { /* 안 되는 기기면 그대로 */ }
}

export async function toggleFullscreen() {
  if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* 괜찮다 */ } }
  else await enterFullscreen();
}
