import { feedingAmericaAdapter } from "./feeding-america";
import { ohio211Adapter } from "./ohio-211";
import { ohioLocalFoodProducersAdapter } from "./ohio-local-food-producers";
import { starkCountyHealthMfsoAdapter } from "./stark-county-health-mfso";
import { starkFreshAdapter } from "./starkfresh";
import { starkHungerTaskForceAdapter } from "./stark-hunger-task-force";
import { streetFoodFinderAdapter } from "./street-food-finder";
import { summitCountyPublicHealthMfsoAdapter } from "./summit-county-public-health-mfso";
import type { SourceAdapter } from "./adapter";
import { usdaFnsAdapter } from "./usda-fns";
import { unitedWay211Adapter } from "./united-way-211";
import type { DataSourceId } from "../types/food-source";

export const SOURCE_ADAPTERS: readonly SourceAdapter[] = [
  ohio211Adapter,
  unitedWay211Adapter,
  usdaFnsAdapter,
  feedingAmericaAdapter,
  starkHungerTaskForceAdapter,
  starkFreshAdapter,
  streetFoodFinderAdapter,
  starkCountyHealthMfsoAdapter,
  summitCountyPublicHealthMfsoAdapter,
  ohioLocalFoodProducersAdapter,
];

export function getAdapter(id: DataSourceId): SourceAdapter | undefined {
  return SOURCE_ADAPTERS.find((adapter) => adapter.id === id);
}
