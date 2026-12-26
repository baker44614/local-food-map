import { withPantryWebsite } from "../sources/pantry-websites";
import type { FoodSourceSnapshot } from "./food-source-store";
import type { FoodSource } from "../types/food-source";

export interface SnapshotDocument {
  snapshots: FoodSourceSnapshot[];
}

/** Loads the snapshot the dev server publishes from public/data/snapshots.json. */
export async function loadStoredFoodSources(url = "/data/snapshots.json"): Promise<FoodSource[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Snapshot request failed with HTTP ${response.status}.`);
  }
  return foodSourcesFromSnapshotDocument(await response.json());
}

export function foodSourcesFromSnapshotDocument(document: unknown): FoodSource[] {
  if (!document || typeof document !== "object" || !Array.isArray((document as SnapshotDocument).snapshots)) {
    throw new Error("Snapshot file is missing a snapshots list.");
  }
  const records: FoodSource[] = [];
  for (const snapshot of (document as SnapshotDocument).snapshots) {
    if (!snapshot || !Array.isArray(snapshot.records)) {
      throw new Error("Snapshot file has an entry without records.");
    }
    records.push(
      ...snapshot.records.map((record) =>
        withPantryWebsite({
          ...record,
          websiteUrl: record.websiteUrl ?? null,
        }),
      ),
    );
  }
  return records;
}
