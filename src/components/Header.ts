import { createElement, mountChildren } from "../lib/dom";

export function Header(): HTMLElement {
  const header = createElement("header", "site-header");
  const brand = createElement("a", "brand", "Crown Edge");
  brand.href = "#";

  const nav = createElement("nav", "nav-links");
  [
    ["Dashboard", "dashboard"],
    ["Today's Games", "games"],
    ["Research", "research"],
    ["Integrations", "integrations"],
    ["Featured", "featured"],
    ["AI Picks", "signals"],
    ["Ballparks", "parks"],
    ["News", "news"]
  ].forEach(([item, target]) => {
    const link = createElement("a", "", item);
    link.href = `#${target}`;
    nav.appendChild(link);
  });

  const action = createElement("a", "button button-primary", "Open Slate");
  action.href = "#games";

  return mountChildren(header, [brand, nav, action]);
}
