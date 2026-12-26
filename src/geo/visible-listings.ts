import { ALL_COUNTIES_ID } from "../config/counties";
import { nextOpeningSortKey, type ListSort } from "../format/list-schedule";
import type { FoodSource, GeoPoint } from "../types/food-source";
import { isMappedFoodSourceKind } from "../types/food-source";
import { distanceMiles } from "./distance";

export interface VisibleListingsInput {
  sources: readonly FoodSource[];
  countyId: string;
  origin: GeoPoint | null;
  radiusMiles: number;
}

function mappedSources(sources: readonly FoodSource[]): FoodSource[] {
  return sources.filter((source) => isMappedFoodSourceKind(source.kind));
}

/**
 * Listings for Map and List. A county choice filters the browse set.
 * When a location or map point is active, pantries inside the radius stay
 * visible even if they sit across a county line.
 */
export function visibleMappedSources({
  sources,
  countyId,
  origin,
  radiusMiles,
}: VisibleListingsInput): FoodSource[] {
  const mapped = mappedSources(sources);
  if (!countyId || countyId === ALL_COUNTIES_ID) return mapped;

  const inCounty = mapped.filter((source) => source.countyId === countyId);
  if (!origin) return inCounty;

  const seen = new Set(inCounty.map((source) => source.id));
  const acrossTheLine = mapped.filter(
    (source) =>
      !seen.has(source.id) && distanceMiles(origin, source.location) <= radiusMiles,
  );
  return [...inCounty, ...acrossTheLine];
}

export function sortListingsForScan(
  sources: readonly FoodSource[],
  origin: GeoPoint | null,
  sort: ListSort = origin ? "closest" : "name",
  now: Date = new Date(),
): FoodSource[] {
  const copy = [...sources];
  if (sort === "closest" && origin) {
    return copy.sort((left, right) => {
      const delta = distanceMiles(origin, left.location) - distanceMiles(origin, right.location);
      if (delta !== 0) return delta;
      return left.name.localeCompare(right.name);
    });
  }
  if (sort === "soonest") {
    return copy.sort((left, right) => {
      const leftKey = nextOpeningSortKey(left, now);
      const rightKey = nextOpeningSortKey(right, now);
      if (leftKey && rightKey && leftKey !== rightKey) return leftKey.localeCompare(rightKey);
      if (leftKey && !rightKey) return -1;
      if (!leftKey && rightKey) return 1;
      return left.name.localeCompare(right.name);
    });
  }
  return copy.sort((left, right) => left.name.localeCompare(right.name));
}

export function formatDistanceMiles(miles: number): string {
  if (miles < 0.1) return "Under 0.1 miles";
  const rounded = miles < 10 ? miles.toFixed(1) : Math.round(miles).toString();
  return `${rounded} ${rounded === "1.0" || rounded === "1" ? "mile" : "miles"}`;
}
