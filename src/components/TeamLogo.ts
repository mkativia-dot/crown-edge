import type { TeamLogo as TeamLogoData } from "../lib/types";
import { createElement } from "../lib/dom";

export function TeamLogo(data: TeamLogoData): HTMLElement {
  const logo = createElement("span", "team-logo", data.label);
  logo.style.setProperty("--team-bg", data.background);
  logo.style.setProperty("--team-fg", data.foreground);
  return logo;
}
