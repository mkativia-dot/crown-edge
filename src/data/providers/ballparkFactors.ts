import type { BallparkFactor, ProviderResult } from "../../lib/types";

export function getBallparkFactors(): ProviderResult<BallparkFactor[]> {
  return {
    status: "stale",
    source: "Live ballpark factor provider unavailable",
    updatedAt: new Date().toISOString(),
    data: []
  };
}
