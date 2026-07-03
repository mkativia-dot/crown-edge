import type { Game, ProviderResult, WeatherSnapshot } from "../../lib/types";
import { createProviderCache } from "./providerCache";

type StadiumWeatherProfile = {
  latitude: number;
  longitude: number;
  centerFieldBearing: number;
  roof: "open-air" | "fixed-closed" | "retractable";
};

type OpenMeteoResponse = {
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    relative_humidity_2m?: number[];
    precipitation_probability?: number[];
    wind_speed_10m?: number[];
    wind_direction_10m?: number[];
  };
};

const stadiumProfiles: Record<string, StadiumWeatherProfile> = {
  "mlb-venue-1": { latitude: 33.8003, longitude: -117.8827, centerFieldBearing: 45, roof: "open-air" },
  "mlb-venue-2": { latitude: 39.2839, longitude: -76.6217, centerFieldBearing: 31, roof: "open-air" },
  "mlb-venue-3": { latitude: 42.3467, longitude: -71.0972, centerFieldBearing: 45, roof: "open-air" },
  "mlb-venue-4": { latitude: 41.83, longitude: -87.6338, centerFieldBearing: 135, roof: "open-air" },
  "mlb-venue-5": { latitude: 41.9484, longitude: -87.6553, centerFieldBearing: 55, roof: "open-air" },
  "mlb-venue-14": { latitude: 43.6414, longitude: -79.3894, centerFieldBearing: 20, roof: "retractable" },
  "mlb-venue-15": { latitude: 33.4455, longitude: -112.0667, centerFieldBearing: 20, roof: "retractable" },
  "mlb-venue-19": { latitude: 39.7562, longitude: -104.9942, centerFieldBearing: 20, roof: "open-air" },
  "mlb-venue-22": { latitude: 34.0739, longitude: -118.24, centerFieldBearing: 40, roof: "open-air" },
  "mlb-venue-31": { latitude: 40.4469, longitude: -80.0057, centerFieldBearing: 60, roof: "open-air" },
  "mlb-venue-680": { latitude: 47.5914, longitude: -122.3325, centerFieldBearing: 45, roof: "retractable" },
  "mlb-venue-2392": { latitude: 38.6226, longitude: -90.1928, centerFieldBearing: 62, roof: "open-air" },
  "mlb-venue-2394": { latitude: 42.339, longitude: -83.0485, centerFieldBearing: 150, roof: "open-air" },
  "mlb-venue-2395": { latitude: 37.7786, longitude: -122.3893, centerFieldBearing: 90, roof: "open-air" },
  "mlb-venue-2502": { latitude: 39.9061, longitude: -75.1665, centerFieldBearing: 65, roof: "open-air" },
  "mlb-venue-2529": { latitude: 38.5804, longitude: -121.5139, centerFieldBearing: 65, roof: "open-air" },
  "mlb-venue-2602": { latitude: 29.7573, longitude: -95.3555, centerFieldBearing: 45, roof: "retractable" },
  "mlb-venue-2603": { latitude: 39.0979, longitude: -84.5082, centerFieldBearing: 125, roof: "open-air" },
  "mlb-venue-2680": { latitude: 37.7516, longitude: -97.0827, centerFieldBearing: 100, roof: "open-air" },
  "mlb-venue-2681": { latitude: 39.9061, longitude: -75.1665, centerFieldBearing: 65, roof: "open-air" },
  "mlb-venue-2889": { latitude: 44.9817, longitude: -93.2776, centerFieldBearing: 105, roof: "open-air" },
  "mlb-venue-3289": { latitude: 40.7571, longitude: -73.8458, centerFieldBearing: 20, roof: "open-air" },
  "mlb-venue-3312": { latitude: 40.8296, longitude: -73.9262, centerFieldBearing: 75, roof: "open-air" },
  "mlb-venue-3313": { latitude: 40.8296, longitude: -73.9262, centerFieldBearing: 75, roof: "open-air" },
  "mlb-venue-3314": { latitude: 41.4962, longitude: -81.6852, centerFieldBearing: 95, roof: "open-air" },
  "mlb-venue-4169": { latitude: 25.7781, longitude: -80.2197, centerFieldBearing: 70, roof: "retractable" },
  "mlb-venue-5325": { latitude: 32.7473, longitude: -97.0842, centerFieldBearing: 45, roof: "retractable" },
  "mlb-venue-5326": { latitude: 27.7682, longitude: -82.6534, centerFieldBearing: 55, roof: "fixed-closed" }
};
const getCachedWeather = createProviderCache<WeatherSnapshot[]>();

function unavailable(game: Game): WeatherSnapshot {
  return {
    gameId: game.id,
    temperatureF: 0,
    humidityPct: 0,
    windMph: 0,
    windDirection: "Weather unavailable",
    precipitationChancePct: 0,
    roofStatus: "Weather unavailable",
    weatherLastUpdated: "Weather unavailable",
    isAvailable: false,
    carryRating: 0,
    summary: "Weather unavailable"
  };
}

function nearestHourIndex(times: string[]): number {
  const now = Date.now();
  return times.reduce((bestIndex, value, index) => {
    const bestDistance = Math.abs(Date.parse(times[bestIndex]) - now);
    const distance = Math.abs(Date.parse(value) - now);
    return distance < bestDistance ? index : bestIndex;
  }, 0);
}

function relativeWindDirection(windFromDegrees: number, centerFieldBearing: number): "in" | "out" | "left" | "right" {
  const windTo = (windFromDegrees + 180) % 360;
  const relative = (windTo - centerFieldBearing + 360) % 360;

  if (relative <= 45 || relative >= 315) {
    return "out";
  }
  if (relative >= 135 && relative <= 225) {
    return "in";
  }
  if (relative > 45 && relative < 135) {
    return "right";
  }
  return "left";
}

function roofStatus(profile: StadiumWeatherProfile): string {
  if (profile.roof === "fixed-closed") {
    return "closed";
  }
  if (profile.roof === "retractable") {
    return "roof status unavailable";
  }
  return "open";
}

async function fetchWeather(game: Game): Promise<WeatherSnapshot> {
  const profile = stadiumProfiles[game.venueId];
  if (!profile) {
    return unavailable(game);
  }

  const params = new URLSearchParams({
    latitude: `${profile.latitude}`,
    longitude: `${profile.longitude}`,
    hourly: "temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m,wind_direction_10m",
    temperature_unit: "fahrenheit",
    wind_speed_unit: "mph",
    timezone: "auto",
    forecast_days: "2"
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);

  if (!response.ok) {
    return unavailable(game);
  }

  const payload = (await response.json()) as OpenMeteoResponse;
  const times = payload.hourly?.time ?? [];
  if (!times.length) {
    return unavailable(game);
  }

  const index = nearestHourIndex(times);
  const temperatureF = Math.round(payload.hourly?.temperature_2m?.[index] ?? 0);
  const humidityPct = Math.round(payload.hourly?.relative_humidity_2m?.[index] ?? 0);
  const precipitationChancePct = Math.round(payload.hourly?.precipitation_probability?.[index] ?? 0);
  const windMph = Math.round(payload.hourly?.wind_speed_10m?.[index] ?? 0);
  const windDegrees = payload.hourly?.wind_direction_10m?.[index] ?? 0;
  const direction = relativeWindDirection(windDegrees, profile.centerFieldBearing);

  return {
    gameId: game.id,
    temperatureF,
    humidityPct,
    windMph,
    windDirection: direction,
    precipitationChancePct,
    roofStatus: roofStatus(profile),
    weatherLastUpdated: new Date().toISOString(),
    isAvailable: true,
    carryRating: Math.max(0, Math.min(100, 50 + Math.round((temperatureF - 70) * 0.8) - precipitationChancePct / 4)),
    summary: `${temperatureF}°F, ${humidityPct}% humidity, ${windMph} mph ${direction}, ${precipitationChancePct}% precipitation chance.`
  };
}

function slateCacheKey(games: Game[]): string {
  return games.map((game) => game.sourceGameId).join("|") || "empty-slate";
}

async function loadWeather(games: Game[]): Promise<ProviderResult<WeatherSnapshot[]>> {
  try {
    const data = await Promise.all(games.map(fetchWeather));
    const hasLiveWeather = data.some((item) => item.isAvailable);

    return {
      status: hasLiveWeather ? "connected" : "stale",
      source: "open-meteo stadium forecast",
      updatedAt: new Date().toISOString(),
      data
    };
  } catch {
    return {
      status: "stale",
      source: "open-meteo unavailable",
      updatedAt: new Date().toISOString(),
      data: games.map(unavailable)
    };
  }
}

export async function getWeather(games: Game[]): Promise<ProviderResult<WeatherSnapshot[]>> {
  return getCachedWeather(slateCacheKey(games), () => loadWeather(games));
}
