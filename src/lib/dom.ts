export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }
  return element;
}

export function mountChildren(parent: HTMLElement, children: HTMLElement[]): HTMLElement {
  children.forEach((child) => parent.appendChild(child));
  return parent;
}
