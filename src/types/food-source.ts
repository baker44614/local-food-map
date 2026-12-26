/**
 * Shared records for the map, the daily sync, and the pantry card.
 * Counties and sources are ids on these records so a new county is another
 * config entry, not a new shape.
 */

export const FOOD_SOURCE_KINDS = [
  "pantry",
  "food_bank",
  "street_cart",
  "mobile_vendor",
  "local_producer",
] as const;

export type FoodSourceKind = (typeof FOOD_SOURCE_KINDS)[number];

/** Kinds drawn on the launch map. Producer points stay in the store for a later layer. */
export const MAPPED_FOOD_SOURCE_KINDS = [
  "pantry",
  "food_bank",
  "street_cart",
  "mobile_vendor",
] as const satisfies readonly FoodSourceKind[];

export type MappedFoodSourceKind = (typeof MAPPED_FOOD_SOURCE_KINDS)[number];

export const DATA_SOURCE_IDS = [
  "ohio-211",
  "united-way-211",
  "usda-fns",
  "feeding-america",
  "stark-hunger-task-force",
  "starkfresh",
  "street-food-finder",
  "stark-county-health-mfso",
  "summit-county-public-health-mfso",
  "ohio-local-food-producers",
] as const;

export type DataSourceId = (typeof DATA_SOURCE_IDS)[number];

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** Rectangle used to clip an upstream query. County assignment lives on the record. */
export interface GeoBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface PostalAddress {
  street: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
}

/**
 * One published service window in the county's local time.
 * A dated stop (a cart on a specific day) sets `date` and leaves `daysOfWeek` empty.
 * A weekly pantry sets `daysOfWeek` and leaves `date` null.
 */
export interface HoursWindow {
  date: string | null;
  /** 0 = Sunday … 6 = Saturday. */
  daysOfWeek: readonly number[];
  /** 24-hour HH:MM. Null when the source only published a label. */
  opensAt: string | null;
  closesAt: string | null;
  /** Source wording such as "by appointment" or "until food runs out". */
  label: string | null;
}

/** Facts the detail card shows. Null and empty mean the source did not publish that rule. */
export interface AccessRequirements {
  residency: string | null;
  zipCodes: readonly string[];
  requiresChurchService: boolean | null;
  idNotes: string | null;
  letterOfProxyNotes: string | null;
  otherNotes: string | null;
}

export function unknownRequirements(): AccessRequirements {
  return {
    residency: null,
    zipCodes: [],
    requiresChurchService: null,
    idNotes: null,
    letterOfProxyNotes: null,
    otherNotes: null,
  };
}

export interface FoodSource {
  /**
   * Stable id for this snapshot. Adapters set `${sourceId}:${sourceRecordId}`
   * so two feeds cannot collide on the map.
   */
  id: string;
  name: string;
  kind: FoodSourceKind;
  /** County FIPS, matching `County.id`. */
  countyId: string;
  location: GeoPoint;
  address: PostalAddress | null;
  /** Published phone text. The card turns it into a tel: link. */
  phone: string | null;
  schedule: readonly HoursWindow[];
  requirements: AccessRequirements;
  /** Set only when the site publishes an online self-scheduling page. */
  appointmentUrl: string | null;
  /**
   * Official pantry or host-organization website.
   * Distinct from `appointmentUrl`, which is only an online booking page.
   */
  websiteUrl: string | null;
  sourceId: DataSourceId;
  sourceRecordId: string;
  /** ISO-8601 timestamp written by the sync that stored this row. */
  lastSyncedAt: string;
}

export function isMappedFoodSourceKind(kind: FoodSourceKind): kind is MappedFoodSourceKind {
  return (MAPPED_FOOD_SOURCE_KINDS as readonly string[]).includes(kind);
}

export function foodSourceId(sourceId: DataSourceId, sourceRecordId: string): string {
  return `${sourceId}:${sourceRecordId}`;
}
