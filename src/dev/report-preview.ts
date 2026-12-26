import { STARK_COUNTY_ID } from "../config/counties";
import { foodSourceId, unknownRequirements, type FoodSource } from "../types/food-source";

/**
 * A development-only listing so the private issue form can be opened
 * before a sync store is connected. It is not a published food source.
 */
export const REPORT_PREVIEW_SOURCE: FoodSource = {
  id: foodSourceId("feeding-america", "dev-preview"),
  name: "Preview pantry (development only)",
  kind: "pantry",
  countyId: STARK_COUNTY_ID,
  location: { latitude: 40.814131, longitude: -81.365667 },
  address: null,
  phone: null,
  schedule: [],
  requirements: unknownRequirements(),
  appointmentUrl: null,
    websiteUrl: null,
  sourceId: "feeding-america",
  sourceRecordId: "dev-preview",
  lastSyncedAt: "2026-12-17T00:00:00.000Z",
};
