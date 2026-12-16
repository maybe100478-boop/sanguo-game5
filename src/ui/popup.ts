// #ui 위에 띄우는 HTML 창 공용 틀. 바깥을 누르거나 닫기를 누르면 닫힌다.
// onClose: 사람이 닫았을 때만 부른다 (다른 창으로 바뀔 때는 부르지 않는다)
export function openPopup(content: HTMLElement, onClose?: () => void): () => void {
  const root = document.getElementById("ui")!;
  closePopup();
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  const close = () => { closePopup(); onClose?.(); };
  overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
  const button = document.createElement("button");
  button.type = "button";
  button.className = "popup-close";
  button.textContent = onClose ? "돌아가기" : "닫기";
  button.addEventListener("click", close);
  content.append(button);
  overlay.append(content);
  root.append(overlay);
  return closePopup;
}

export function closePopup() {
  document.querySelectorAll("#ui .overlay").forEach(el => el.remove());
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
