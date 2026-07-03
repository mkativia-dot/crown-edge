import type { Game } from "../lib/types";

export function byId<T extends Record<string, unknown>>(items: T[], key: keyof T): Map<string, T> {
  return new Map(items.map((item) => [String(item[key]), item]));
}

export function matchupLabel(game: Game): string {
  return `${game.awayAbbr} at ${game.homeAbbr}`;
}

export function normalized(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((left, right) => left.localeCompare(right));
}
