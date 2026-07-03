import type { ProviderResult, ProviderStatusItem } from "../lib/types";
import { getAiScores } from "./providers/aiScores";
import { getBallparkFactors } from "./providers/ballparkFactors";
import { getBatterAnalytics } from "./providers/batterAnalytics";
import { getGames, localDateString } from "./providers/games";
import { getPitcherAnalytics } from "./providers/pitcherAnalytics";
import { getSportsbookOdds } from "./providers/sportsbookOdds";
import { getWeather } from "./providers/weather";

function statusFor(provider: ProviderResult<unknown>): ProviderStatusItem["status"] {
  if (provider.status === "connected" || provider.status === "live") {
    return "Connected";
  }
  if (provider.status === "partial-live") {
    return "Partial";
  }
  if (provider.status === "api-key-required") {
    return "API Key Required";
  }
  return "Unavailable";
}

export async function getProviderStatusItems(date = localDateString()): Promise<ProviderStatusItem[]> {
  const schedule = await getGames(date);
  const weather = await getWeather(schedule.data);
  const ballparks = getBallparkFactors();
  const pitchers = await getPitcherAnalytics(schedule.data, date);
  const batters = await getBatterAnalytics(schedule.data, date);
  const odds = await getSportsbookOdds(date);
  const ai = getAiScores({
    games: schedule.data,
    batters: batters.data,
    pitchers: pitchers.data,
    weather: weather.data,
    ballparks: ballparks.data,
    odds: odds.data
  });

  return [
    { label: "Schedule", status: statusFor(schedule) },
    { label: "Weather", status: statusFor(weather) },
    { label: "Odds", status: statusFor(odds) },
    { label: "Pitchers", status: statusFor(pitchers) },
    { label: "Batter Analytics", status: statusFor(batters) },
    { label: "AI Score", status: statusFor(ai) }
  ];
}
