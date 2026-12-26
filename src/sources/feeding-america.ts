import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import type { SourceAdapter, SyncContext } from "./adapter";
import { parseFreshTrakPayloads } from "./freshtrak";
import { withPantryWebsite } from "./pantry-websites";
import { PUBLIC_FETCH_HEADERS } from "./public-fetch";
import type { FoodSource } from "../types/food-source";

/**
 * ZIP codes and radii the food bank's own finder accepts.
 * They are search origins only. A returned pantry is kept only when its
 * published coordinates fall inside the county being synced.
 */
const STARK_SEARCHES = [
  { zip: "44702", distance: 20 },
  { zip: "44601", distance: 18 },
  { zip: "44646", distance: 18 },
  { zip: "44632", distance: 15 },
  { zip: "44614", distance: 15 },
] as const;

const SUMMIT_SEARCHES = [
  { zip: "44308", distance: 25 },
  { zip: "44221", distance: 15 },
  { zip: "44236", distance: 15 },
  { zip: "44203", distance: 15 },
  { zip: "44087", distance: 15 },
] as const;

/**
 * Both counties use the combined ZIP list. A pantry just inside one county can be
 * returned only by a search centered in the other county. The county outline filter
 * drops everything else.
 */
export const FRESHTRAK_SEARCHES: Record<string, readonly { zip: string; distance: number }[]> = {
  [STARK_COUNTY_ID]: [...STARK_SEARCHES, ...SUMMIT_SEARCHES],
  [SUMMIT_COUNTY_ID]: [...STARK_SEARCHES, ...SUMMIT_SEARCHES],
};

const FRESHTRAK_AGENCIES_URL = "https://pantry-finder-api-prod.freshtrak.com/api/agencies";

/**
 * Akron-Canton Regional Foodbank publishes its partner pantry finder on
 * https://www.akroncantonfoodbank.org/find-help. That page requests
 * `pantry-finder-api-prod.freshtrak.com/api/agencies?zip_code&distance`
 * and links "Book Now" to `https://freshtrak.com/register/event/{id}/`
 * when a date accepts reservations or interest. Meal events are not stored:
 * this adapter's kinds are pantry and food bank, and the feed names pantries "Pantry".
 */
export const feedingAmericaAdapter: SourceAdapter & { fetchNotes: string[] } = {
  fetchNotes: [],
  id: "feeding-america",
  name: "Feeding America local partner lists",
  description:
    "Akron-Canton Regional Foodbank partner pantries from the public finder on akroncantonfoodbank.org/find-help, which reads the FreshTrak agencies feed. Meal-only events are left out. Pantries are kept only when the feed's coordinates fall inside the county.",
  homepageUrl: "https://www.akroncantonfoodbank.org/find-help",
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: "FEEDING_AMERICA_PARTNER_FEED_URL",
  async fetch(context: SyncContext): Promise<readonly FoodSource[]> {
    const payloads = await loadFreshTrakPayloads(context);
    const parsed = parseFreshTrakPayloads(payloads, context.county, context.syncedAt);
    const records = parsed.records.map((record) => withPantryWebsite(record));
    feedingAmericaAdapter.fetchNotes.push(
      `${context.county.name} County: stored ${records.length} pantry records from the Akron-Canton Regional Foodbank finder. Skipped ${parsed.skippedOutsideCounty} pantries outside the county outline and ${parsed.skippedMeals} meal events.`,
    );
    return records;
  },
};

async function loadFreshTrakPayloads(context: SyncContext): Promise<unknown[]> {
  const override = context.env.FEEDING_AMERICA_PARTNER_FEED_URL;
  const urls = override
    ? [override]
    : (FRESHTRAK_SEARCHES[context.county.id] ?? []).map((search) => {
        const url = new URL(FRESHTRAK_AGENCIES_URL);
        url.searchParams.set("zip_code", search.zip);
        url.searchParams.set("distance", String(search.distance));
        return url.toString();
      });
  if (urls.length === 0) {
    throw new Error(`No Akron-Canton Regional Foodbank finder search is configured for ${context.county.name} County.`);
  }
  const payloads: unknown[] = [];
  for (const url of urls) {
    const response = await fetch(url, {
      headers: PUBLIC_FETCH_HEADERS,
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      throw new Error(`Akron-Canton Regional Foodbank finder ${url} returned HTTP ${response.status}.`);
    }
    payloads.push(await response.json());
  }
  return payloads;
}
