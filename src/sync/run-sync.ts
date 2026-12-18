import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { countyLabel, COUNTIES, getCounty } from "../config/counties";
import { feedingAmericaAdapter } from "../sources/feeding-america";
import { starkFreshAdapter } from "../sources/starkfresh";
import { streetFoodFinderAdapter } from "../sources/street-food-finder";
import { SOURCE_ADAPTERS } from "../sources/registry";
import { JsonFoodSourceStore } from "../store/json-food-source-store";
import { runDailySync } from "./daily-sync";

const snapshotPath = join(dirname(fileURLToPath(import.meta.url)), "../../public/data/snapshots.json");

const notedAdapters = [feedingAmericaAdapter, starkFreshAdapter, streetFoodFinderAdapter];
for (const adapter of notedAdapters) {
  adapter.fetchNotes.length = 0;
}

const store = new JsonFoodSourceStore(snapshotPath);
const result = await runDailySync({
  counties: COUNTIES,
  adapters: SOURCE_ADAPTERS,
  store,
  env: process.env,
});

console.log(`Daily sync started ${result.startedAt}`);
for (const county of result.counties) {
  const config = getCounty(county.countyId);
  const label = config ? countyLabel(config) : county.countyId;
  console.log(`${label} (${county.countyId}) ${county.status}: ${county.message}`);
  for (const source of county.sources) {
    console.log(
      `  ${source.sourceId}\t${source.status}\twritten ${source.written}\trejected ${source.rejected}\t${source.message}`,
    );
  }
}
for (const adapter of notedAdapters) {
  for (const note of adapter.fetchNotes) {
    console.log(`  note [${adapter.id}] ${note}`);
  }
}
console.log(`Finished ${result.finishedAt}`);
console.log(`Snapshot file ${snapshotPath}`);
