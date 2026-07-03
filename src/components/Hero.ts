import type { HeroData } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";

export function Hero(data: HeroData): HTMLElement {
  const section = createElement("section", "hero");
  const content = createElement("div", "hero-content");
  const eyebrow = createElement("p", "eyebrow", data.eyebrow);
  const title = createElement("h1", "", data.title);
  const copy = createElement("p", "hero-copy", data.copy);

  const actions = createElement("div", "hero-actions");
  const primary = createElement("a", "button button-primary", data.primaryAction.label);
  primary.href = data.primaryAction.href;
  const secondary = createElement("a", "button button-ghost", data.secondaryAction.label);
  secondary.href = data.secondaryAction.href;
  mountChildren(actions, [primary, secondary]);

  const visual = createElement("div", "hero-visual");
  visual.setAttribute("aria-label", data.visualLabel);
  const slateCard = createElement("div", "hero-data-card hero-data-primary");
  const primaryOverlay = data.overlayCards[0];
  mountChildren(slateCard, [
    createElement("span", "card-meta", primaryOverlay.meta),
    createElement("strong", "", primaryOverlay.value),
    createElement("p", "", primaryOverlay.detail)
  ]);
  const pickCard = createElement("div", "hero-data-card hero-data-secondary");
  const secondaryOverlay = data.overlayCards[1];
  mountChildren(pickCard, [
    createElement("span", "card-meta", secondaryOverlay.meta),
    createElement("strong", "", secondaryOverlay.value),
    createElement("p", "", secondaryOverlay.detail)
  ]);
  mountChildren(visual, [
    createElement("span", "trajectory trajectory-one"),
    createElement("span", "trajectory trajectory-two"),
    createElement("span", "plate"),
    createElement("span", "stadium-line"),
    slateCard,
    pickCard
  ]);

  mountChildren(content, [eyebrow, title, copy, actions]);
  return mountChildren(section, [content, visual]);
}
