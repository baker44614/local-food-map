import { assertValidAlertRadiusMiles } from "../config/alert-radius";
import type { FoodSource, GeoPoint } from "../types/food-source";
import { distanceMiles } from "./distance";

export interface NearbyFoodSource {
  source: FoodSource;
  distanceMiles: number;
}

/** Food sources at or inside the selected radius, nearest first. */
export function sourcesWithinRadius(
  origin: GeoPoint,
  sources: readonly FoodSource[],
  radiusMiles: number,
): NearbyFoodSource[] {
  assertValidAlertRadiusMiles(radiusMiles);
  return sources
    .map((source) => ({
      source,
      distanceMiles: distanceMiles(origin, source.location),
    }))
    .filter((hit) => hit.distanceMiles <= radiusMiles)
    .sort((left, right) => left.distanceMiles - right.distanceMiles);
}
