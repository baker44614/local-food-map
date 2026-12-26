import type { County } from "../config/counties";
import { AdapterNotImplementedError, type SourceAdapter } from "../sources/adapter";
import type { FoodSourceStore } from "../store/food-source-store";
import { withPantryWebsite } from "../sources/pantry-websites";
import type { DataSourceId, FoodSource } from "../types/food-source";
import { validateFoodSourceBatch } from "./validate";

export type SourceSyncStatus = "updated" | "not_implemented" | "failed";

export interface SourceSyncResult {
  sourceId: DataSourceId;
  status: SourceSyncStatus;
  written: number;
  rejected: number;
  message: string;
}

export interface CountySyncResult {
  countyId: string;
  status: "synced" | "skipped";
  message: string;
  sources: SourceSyncResult[];
}

export interface SyncRunResult {
  startedAt: string;
  finishedAt: string;
  counties: CountySyncResult[];
}

export interface DailySyncInput {
  counties: readonly County[];
  adapters: readonly SourceAdapter[];
  store: FoodSourceStore;
  env: Readonly<Record<string, string | undefined>>;
  now?: Date;
}

function failure(sourceId: DataSourceId, message: string, rejected = 0): SourceSyncResult {
  return { sourceId, status: "failed", written: 0, rejected, message };
}

async function syncSource(
  county: County,
  adapter: SourceAdapter,
  input: DailySyncInput,
  syncedAt: string,
): Promise<SourceSyncResult> {
  if (!adapter.countyIds.includes(county.id)) {
    return failure(adapter.id, `${adapter.name} is not enabled for ${county.name} County.`);
  }

  let records: readonly FoodSource[];
  try {
    records = (await adapter.fetch({ county, syncedAt, env: input.env })).map((record) =>
      withPantryWebsite({ ...record, websiteUrl: record.websiteUrl ?? null }),
    );
  } catch (error) {
    if (error instanceof AdapterNotImplementedError) {
      return {
        sourceId: adapter.id,
        status: "not_implemented",
        written: 0,
        rejected: 0,
        message: error.message,
      };
    }
    const message = error instanceof Error ? error.message : "The source request failed.";
    return failure(adapter.id, message);
  }

  if (!Array.isArray(records)) {
    return failure(adapter.id, "The adapter returned a value that is not a list.");
  }

  const batch = validateFoodSourceBatch(county, adapter, records, syncedAt);
  if (batch.errors.length > 0) {
    const first = batch.errors[0] ?? "A record failed validation.";
    return failure(
      adapter.id,
      `Refused to replace the saved snapshot. ${first}`,
      batch.errors.length,
    );
  }

  await input.store.replaceSnapshot({
    countyId: county.id,
    sourceId: adapter.id,
    syncedAt,
    records: batch.accepted,
  });

  return {
    sourceId: adapter.id,
    status: "updated",
    written: batch.accepted.length,
    rejected: 0,
    message: `Stored ${batch.accepted.length} records.`,
  };
}

/**
 * Refresh every active county from its configured sources.
 * An unimplemented or invalid source does not clear that source's previous snapshot
 * and does not stop the other sources.
 */
export async function runDailySync(input: DailySyncInput): Promise<SyncRunResult> {
  const startedAt = (input.now ?? new Date()).toISOString();
  const counties: CountySyncResult[] = [];

  for (const county of input.counties) {
    if (county.status !== "active") {
      counties.push({
        countyId: county.id,
        status: "skipped",
        message: "County is inactive.",
        sources: [],
      });
      continue;
    }

    const sources: SourceSyncResult[] = [];
    for (const sourceId of county.sourceIds) {
      const adapter = input.adapters.find((candidate) => candidate.id === sourceId);
      if (!adapter) {
        sources.push(failure(sourceId, `No adapter is registered for ${sourceId}.`));
        continue;
      }
      sources.push(await syncSource(county, adapter, input, startedAt));
    }

    counties.push({
      countyId: county.id,
      status: "synced",
      message: "Finished the sources configured for this county.",
      sources,
    });
  }

  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    counties,
  };
}
