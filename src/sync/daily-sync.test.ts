import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getActiveCounties, STARK_COUNTY_ID, type County } from "../config/counties";
import { defineSource, type SourceAdapter } from "../sources/adapter";
import { SOURCE_ADAPTERS } from "../sources/registry";
import type { FoodSourceSnapshot, FoodSourceStore } from "../store/food-source-store";
import {
  foodSourceId,
  unknownRequirements,
  type FoodSource,
} from "../types/food-source";
import { runDailySync } from "./daily-sync";

function memoryStore(): FoodSourceStore & { snapshots: FoodSourceSnapshot[] } {
  const snapshots: FoodSourceSnapshot[] = [];
  return {
    snapshots,
    async replaceSnapshot(snapshot) {
      snapshots.push(snapshot);
    },
  };
}

function fixture(overrides: Partial<FoodSource> = {}): FoodSource {
  const sourceRecordId = overrides.sourceRecordId ?? "fixture-1";
  const sourceId = overrides.sourceId ?? "ohio-211";
  return {
    name: "Fixture pantry",
    kind: "pantry",
    countyId: STARK_COUNTY_ID,
    location: { latitude: 40.8, longitude: -81.37 },
    address: null,
    phone: "(330) 555-0100",
    schedule: [
      {
        date: null,
        daysOfWeek: [3],
        opensAt: "10:00",
        closesAt: "13:00",
        label: null,
      },
    ],
    requirements: {
      ...unknownRequirements(),
      residency: "Stark County residents",
      zipCodes: ["44702"],
    },
    appointmentUrl: "https://example.org/schedule",
    websiteUrl: null,
    sourceId,
    sourceRecordId,
    lastSyncedAt: "2020-01-01T00:00:00.000Z",
    ...overrides,
    id: overrides.id ?? foodSourceId(sourceId, sourceRecordId),
  };
}

const LIVE_SOURCE_IDS = new Set(["feeding-america", "starkfresh", "street-food-finder"]);

describe("runDailySync", () => {
  it("does not write snapshots for adapters that are still stubs", async () => {
    const store = memoryStore();
    const counties = getActiveCounties().map((county) => ({
      ...county,
      sourceIds: county.sourceIds.filter((sourceId) => !LIVE_SOURCE_IDS.has(sourceId)),
    }));
    const result = await runDailySync({
      counties,
      adapters: SOURCE_ADAPTERS.filter((adapter) => !LIVE_SOURCE_IDS.has(adapter.id)),
      store,
      env: {},
      now: new Date("2026-12-17T12:00:00.000Z"),
    });

    assert.equal(store.snapshots.length, 0);
    assert.equal(result.startedAt, "2026-12-17T12:00:00.000Z");
    const statuses = result.counties.flatMap((county) => county.sources.map((source) => source.status));
    assert.ok(statuses.length > 0);
    assert.ok(statuses.every((status) => status === "not_implemented"));
  });

  it("skips an inactive county without calling its sources", async () => {
    const store = memoryStore();
    const inactive: County = {
      ...getActiveCounties()[0]!,
      id: "39999",
      status: "inactive",
      sourceIds: ["ohio-211"],
    };
    const result = await runDailySync({
      counties: [inactive],
      adapters: SOURCE_ADAPTERS,
      store,
      env: {},
    });
    assert.equal(result.counties[0]?.status, "skipped");
    assert.equal(store.snapshots.length, 0);
  });

  it("stores a valid batch and stamps the sync time", async () => {
    const store = memoryStore();
    const county = getActiveCounties()[0]!;
    const adapter: SourceAdapter = {
      ...defineSource({
        id: "ohio-211",
        name: "Test Ohio 211",
        description: "Test double.",
        homepageUrl: null,
        countyIds: [county.id],
        kinds: ["pantry"],
        endpointEnvVar: null,
      }),
      fetch: async () => [fixture()],
    };

    const result = await runDailySync({
      counties: [{ ...county, sourceIds: ["ohio-211"] }],
      adapters: [adapter],
      store,
      env: {},
      now: new Date("2026-12-17T15:00:00.000Z"),
    });

    assert.equal(result.counties[0]?.sources[0]?.status, "updated");
    assert.equal(result.counties[0]?.sources[0]?.written, 1);
    assert.equal(store.snapshots.length, 1);
    assert.equal(store.snapshots[0]?.records[0]?.lastSyncedAt, "2026-12-17T15:00:00.000Z");
    assert.equal(store.snapshots[0]?.records[0]?.phone, "(330) 555-0100");
  });

  it("stores an empty snapshot when a live adapter finds no rows", async () => {
    const store = memoryStore();
    const county = getActiveCounties()[0]!;
    const adapter: SourceAdapter = {
      ...defineSource({
        id: "ohio-211",
        name: "Test Ohio 211",
        description: "Test double.",
        homepageUrl: null,
        countyIds: [county.id],
        kinds: ["pantry"],
        endpointEnvVar: null,
      }),
      fetch: async () => [],
    };

    const result = await runDailySync({
      counties: [{ ...county, sourceIds: ["ohio-211"] }],
      adapters: [adapter],
      store,
      env: {},
    });

    assert.equal(result.counties[0]?.sources[0]?.status, "updated");
    assert.equal(result.counties[0]?.sources[0]?.written, 0);
    assert.equal(store.snapshots.length, 1);
    assert.deepEqual(store.snapshots[0]?.records, []);
  });

  it("refuses a record for the wrong county and leaves the store unchanged", async () => {
    const store = memoryStore();
    const county = getActiveCounties()[0]!;
    const adapter: SourceAdapter = {
      ...defineSource({
        id: "ohio-211",
        name: "Test Ohio 211",
        description: "Test double.",
        homepageUrl: null,
        countyIds: [county.id],
        kinds: ["pantry"],
        endpointEnvVar: null,
      }),
      fetch: async () => [fixture({ countyId: "39153" })],
    };

    const result = await runDailySync({
      counties: [{ ...county, sourceIds: ["ohio-211"] }],
      adapters: [adapter],
      store,
      env: {},
    });

    assert.equal(result.counties[0]?.sources[0]?.status, "failed");
    assert.equal(store.snapshots.length, 0);
    assert.match(result.counties[0]?.sources[0]?.message ?? "", /39153/);
  });
});
