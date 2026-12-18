import boundaries from "../config/county-boundaries.json" with { type: "json" };
import type { GeoPoint } from "../types/food-source";

/**
 * Outer rings from the U.S. Census Bureau TIGERweb State_County layer
 * (GEOID 39151 Stark and 39153 Summit), WGS84, retrieved 2026-12-17.
 * Longitude is the first number of each pair.
 */
const COUNTY_RINGS = boundaries as unknown as Record<string, readonly (readonly [number, number])[]>;

export function ringContains(
  ring: readonly (readonly [number, number])[],
  longitude: number,
  latitude: number,
): boolean {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const current = ring[index];
    const prior = ring[previous];
    if (!current || !prior) continue;
    const xi = current[0];
    const yi = current[1];
    const xj = prior[0];
    const yj = prior[1];
    const crosses = (yi > latitude) !== (yj > latitude);
    if (crosses && longitude < ((xj - xi) * (latitude - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** True when the point falls in that county's Census outline. */
export function countyContains(countyId: string, point: GeoPoint): boolean {
  const ring = COUNTY_RINGS[countyId];
  if (!ring) return false;
  return ringContains(ring, point.longitude, point.latitude);
}
