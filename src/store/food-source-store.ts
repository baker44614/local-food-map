import type { DataSourceId, FoodSource } from "../types/food-source";

/** One county plus one source, replaced as a unit by a successful sync. */
export interface FoodSourceSnapshot {
  countyId: string;
  sourceId: DataSourceId;
  syncedAt: string;
  records: readonly FoodSource[];
}

export interface FoodSourceStore {
  /**
   * Replace the previous snapshot for this county and source.
   * Other counties and sources stay as they are.
   * The sync calls this only after every record in the batch validates.
   */
  replaceSnapshot(snapshot: FoodSourceSnapshot): Promise<void>;
}
