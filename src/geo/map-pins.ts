import type { FoodSource, GeoPoint } from "../types/food-source";
import { isMappedFoodSourceKind } from "../types/food-source";
import { sourcesWithinRadius } from "./radius";

/** Statute miles to meters, for drawing the alert-radius circle on the map. */
export const METERS_PER_MILE = 1609.344;

/** Pantries, food banks, and mobile vendors stored for one county. */
export function mappedSourcesForCounty(
  countyId: string,
  sources: readonly FoodSource[],
): FoodSource[] {
  return sources.filter(
    (source) => source.countyId === countyId && isMappedFoodSourceKind(source.kind),
  );
}

/** Ids of listings at or inside the alert radius. Empty when no origin is set. */
export function nearbySourceIds(
  origin: GeoPoint | null,
  sources: readonly FoodSource[],
  radiusMiles: number,
): Set<string> {
  if (!origin) return new Set();
  return new Set(sourcesWithinRadius(origin, sources, radiusMiles).map((hit) => hit.source.id));
}

export function radiusMeters(radiusMiles: number): number {
  return radiusMiles * METERS_PER_MILE;
}
