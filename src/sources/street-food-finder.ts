import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import type { SourceAdapter, SyncContext } from "./adapter";
import { PUBLIC_FETCH_HEADERS } from "./public-fetch";
import type { FoodSource } from "../types/food-source";

const CITY_SLUGS = ["akron", "canton"] as const;

export type StreetFoodRead =
  | { kind: "empty"; message: string }
  | { kind: "blocked"; message: string }
  | { kind: "unreadable"; message: string };

function looksLikeCoordinates(body: string): boolean {
  return /"latitude"\s*:\s*-?\d/.test(body) || /"lat"\s*:\s*-?\d/.test(body);
}

/**
 * Classify a StreetFoodFinder response.
 * A Cloudflare challenge, or a page that lists stops without coordinates, does not become rows.
 * The sentence "No vendors match your filters" is the empty state captured from the Canton page
 * on 2026-12-17.
 */
export function readStreetFoodFinderPage(body: string, status: number, url: string): StreetFoodRead {
  const challenge =
    status === 403 ||
    /Just a moment/i.test(body) ||
    /challenge-platform/i.test(body) ||
    /Performing security verification/i.test(body);
  if (challenge) {
    return {
      kind: "blocked",
      message: `StreetFoodFinder blocked the automated request for ${url} with HTTP ${status}. The response is a Cloudflare challenge, so no vendor schedule was read and no rows were invented.`,
    };
  }
  if (status < 200 || status >= 300) {
    return {
      kind: "unreadable",
      message: `StreetFoodFinder request for ${url} returned HTTP ${status}. No vendor rows were stored.`,
    };
  }
  if (/No vendors match your filters/i.test(body) && !looksLikeCoordinates(body)) {
    return {
      kind: "empty",
      message: `StreetFoodFinder reported no matching vendors at ${url}.`,
    };
  }
  if (looksLikeCoordinates(body)) {
    return {
      kind: "unreadable",
      message: `StreetFoodFinder returned HTTP ${status} for ${url} with coordinate fields, but the body is not a documented schedule feed. No rows were invented from it.`,
    };
  }
  return {
    kind: "unreadable",
    message: `StreetFoodFinder returned HTTP ${status} for ${url} without published coordinates. Named stops were not turned into map pins.`,
  };
}

/**
 * Public city schedules: https://streetfoodfinder.com/v3/c/oh/akron and /canton.
 * Direct requests from this environment receive Cloudflare HTTP 403.
 * A reader that cleared the challenge on 2026-12-17 saw "No vendors match your filters" for Canton,
 * and Akron stops in Akron, Cuyahoga Falls, and Hartville with venue names and clock times but no coordinates.
 */
export const streetFoodFinderAdapter: SourceAdapter & { fetchNotes: string[] } = {
  fetchNotes: [],
  id: "street-food-finder",
  name: "StreetFoodFinder",
  description:
    "StreetFoodFinder city schedules for Akron and Canton. A stop is stored only when the response publishes coordinates inside the county. A Cloudflare challenge or a page without coordinates fails the source and leaves any previous snapshot in place.",
  homepageUrl: "https://streetfoodfinder.com/",
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["street_cart", "mobile_vendor"],
  endpointEnvVar: "STREET_FOOD_FINDER_BASE_URL",
  async fetch(context: SyncContext): Promise<readonly FoodSource[]> {
    const base = (context.env.STREET_FOOD_FINDER_BASE_URL ?? "https://streetfoodfinder.com").replace(/\/$/, "");
    const problems: string[] = [];
    const empties: string[] = [];
    for (const city of CITY_SLUGS) {
      const url = `${base}/v3/c/oh/${city}?tab=vendors`;
      let response: Response;
      try {
        response = await fetch(url, {
          headers: PUBLIC_FETCH_HEADERS,
          redirect: "follow",
          signal: AbortSignal.timeout(20_000),
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : "network error";
        problems.push(`StreetFoodFinder request for ${url} failed before a response (${reason}).`);
        continue;
      }
      const body = await response.text();
      const reading = readStreetFoodFinderPage(body, response.status, url);
      if (reading.kind === "empty") empties.push(reading.message);
      else problems.push(reading.message);
    }
    if (problems.length > 0) {
      throw new Error(problems.join(" "));
    }
    streetFoodFinderAdapter.fetchNotes.push(
      `${context.county.name} County: ${empties.join(" ") || "StreetFoodFinder published no vendor coordinates."}`,
    );
    return [];
  },
};
