import type { DataSourceId, GeoBounds, GeoPoint } from "../types/food-source";

/**
 * Launch counties, plus the shape used when a later county is added.
 * `id` is the 5-digit county FIPS code. Append a record and point source
 * adapters at that id. Leave `status` as "inactive" until those adapters
 * should run and the picker should offer the county.
 */
export const STARK_COUNTY_ID = "39151";
export const SUMMIT_COUNTY_ID = "39153";
/** Optional browse filter that shows every active county. */
export const ALL_COUNTIES_ID = "all";

export type CountyStatus = "active" | "inactive";

export interface County {
  id: string;
  name: string;
  stateCode: string;
  stateName: string;
  fips: string;
  timeZone: string;
  /** U.S. Census Bureau 2026 Gazetteer internal point. Frames the map before a person shares a location. */
  center: GeoPoint;
  /** U.S. Census Bureau TIGER/Line 2024 bounding box of county edges. Adapters clip queries with it. */
  bounds: GeoBounds;
  sourceIds: readonly DataSourceId[];
  status: CountyStatus;
}

const STARK_BOUNDS: GeoBounds = {
  south: 40.634525,
  west: -81.650045,
  north: 40.988717,
  east: -81.086312,
};

const SUMMIT_BOUNDS: GeoBounds = {
  south: 40.906502,
  west: -81.688491,
  north: 41.351168,
  east: -81.391532,
};

export const COUNTIES: readonly County[] = [
  {
    id: STARK_COUNTY_ID,
    name: "Stark",
    stateCode: "OH",
    stateName: "Ohio",
    fips: STARK_COUNTY_ID,
    timeZone: "America/New_York",
    center: { latitude: 40.814131, longitude: -81.365667 },
    bounds: STARK_BOUNDS,
    status: "active",
    sourceIds: [
      "ohio-211",
      "united-way-211",
      "usda-fns",
      "feeding-america",
      "stark-hunger-task-force",
      "starkfresh",
      "street-food-finder",
      "stark-county-health-mfso",
      "ohio-local-food-producers",
    ],
  },
  {
    id: SUMMIT_COUNTY_ID,
    name: "Summit",
    stateCode: "OH",
    stateName: "Ohio",
    fips: SUMMIT_COUNTY_ID,
    timeZone: "America/New_York",
    center: { latitude: 41.121847, longitude: -81.534928 },
    bounds: SUMMIT_BOUNDS,
    status: "active",
    sourceIds: [
      "ohio-211",
      "united-way-211",
      "usda-fns",
      "feeding-america",
      "street-food-finder",
      "summit-county-public-health-mfso",
      "ohio-local-food-producers",
    ],
  },
];

export function countyLabel(county: County): string {
  return `${county.name} County, ${county.stateName}`;
}

export function getCounty(id: string): County | undefined {
  return COUNTIES.find((county) => county.id === id);
}

export function getActiveCounties(): readonly County[] {
  return COUNTIES.filter((county) => county.status === "active");
}

export function pointInsideBounds(point: GeoPoint, bounds: GeoBounds): boolean {
  return (
    point.latitude >= bounds.south &&
    point.latitude <= bounds.north &&
    point.longitude >= bounds.west &&
    point.longitude <= bounds.east
  );
}
