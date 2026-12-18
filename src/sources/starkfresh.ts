import { STARK_COUNTY_ID } from "../config/counties";
import type { SourceAdapter, SyncContext } from "./adapter";
import { PUBLIC_FETCH_HEADERS } from "./public-fetch";
import type { FoodSource } from "../types/food-source";

/**
 * Public StarkFresh pages checked on each sync.
 * As of 2026-12-17 these URLs answer with redirects off starkfresh.org, or HTTP 526 on the apex host.
 * Wayback's last capture of the real grocery page before that takeover (2024-05-09) listed
 * Canton Grocery Store at 321 Cherry Ave NE, Canton, OH 44702 and Alliance Grocery Store at
 * 405 S Linden Ave, Alliance, OH 44601, without coordinates. The organization announced it would
 * cease operations by 2025-09-01. Those closed stores are not written as current rows.
 */
export const STARKFRESH_PAGES = [
  "https://www.starkfresh.org/",
  "https://www.starkfresh.org/grocery-store",
  "https://www.starkfresh.org/grocery-store-1",
  "https://www.starkfresh.org/calendar",
  "https://www.starkfresh.org/mobile-grocery",
  "https://starkfresh.org/",
] as const;

export interface StarkFreshListing {
  name: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  kind: "pantry" | "food_bank" | null;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\\\//g, "/");
}

/**
 * Read store titles and street addresses from a StarkFresh Squarespace page.
 * Grocery listings are returned with kind null: this adapter only stores a row
 * when the page itself calls the place a pantry or a food bank.
 */
export function listingsFromStarkFreshHtml(html: string): StarkFreshListing[] {
  const decoded = decodeEntities(html);
  const listings: StarkFreshListing[] = [];
  const titles = decoded.matchAll(/"title"\s*:\s*"([^"]+)"/g);
  for (const title of titles) {
    const name = title[1]?.trim() ?? "";
    if (!name) continue;
    const window = decoded.slice(title.index ?? 0, (title.index ?? 0) + 900);
    const address = /(\d{1,6}\s+[^,<]{2,80}?),\s*([A-Za-z .'-]+),\s*OH\s*(\d{5})/.exec(window);
    if (!address) continue;
    const street = address[1]?.trim() ?? "";
    const city = address[2]?.trim() ?? "";
    const postalCode = address[3] ?? "";
    if (!street || !city || !postalCode) continue;
    const kind = /food\s*bank/i.test(name) ? "food_bank" : /\bpantry\b/i.test(name) ? "pantry" : null;
    listings.push({ name, street, city, state: "OH", postalCode, kind });
  }
  return listings;
}

interface PageProbe {
  url: string;
  status: number;
  location: string | null;
  body: string;
}

function hostIsStarkFresh(value: string | null): boolean {
  if (!value) return false;
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === "starkfresh.org" || host === "www.starkfresh.org";
  } catch {
    return false;
  }
}

async function probePage(url: string): Promise<PageProbe> {
  const response = await fetch(url, {
    headers: PUBLIC_FETCH_HEADERS,
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
  });
  const location = response.headers.get("location");
  const body = response.status >= 200 && response.status < 300 ? await response.text() : "";
  return { url, status: response.status, location, body };
}

export const starkFreshAdapter: SourceAdapter & { fetchNotes: string[] } = {
  fetchNotes: [],
  id: "starkfresh",
  name: "StarkFresh",
  description:
    "StarkFresh food-access pages. The live host is requested on each sync. Rows are stored only when a page that stays on starkfresh.org publishes a pantry or food bank with coordinates or a full street address classified as one of those kinds. Grocery-store titles are not relabeled as pantries.",
  homepageUrl: "https://www.starkfresh.org/",
  countyIds: [STARK_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: null,
  async fetch(context: SyncContext): Promise<readonly FoodSource[]> {
    const probes: PageProbe[] = [];
    for (const url of STARKFRESH_PAGES) {
      probes.push(await probePage(url));
    }
    const onHost = probes.filter((probe) => probe.status >= 200 && probe.status < 300 && probe.body.length > 0);
    const listings = onHost.flatMap((probe) => listingsFromStarkFreshHtml(probe.body));
    const storable = listings.filter((listing) => listing.kind !== null);
    const findings = probes.map((probe) => {
      if (probe.location && !hostIsStarkFresh(probe.location)) {
        return `${probe.url} -> HTTP ${probe.status} ${probe.location}`;
      }
      if (probe.location && hostIsStarkFresh(probe.location)) {
        return `${probe.url} -> HTTP ${probe.status} ${probe.location}`;
      }
      return `${probe.url} -> HTTP ${probe.status}`;
    });
    if (storable.length === 0) {
      const groceryNames = listings.filter((listing) => listing.kind === null).map((listing) => listing.name);
      const groceryNote =
        groceryNames.length > 0
          ? ` On-host HTML named ${groceryNames.join(", ")} but did not classify them as a pantry or food bank and did not publish coordinates, so they were not stored.`
          : "";
      starkFreshAdapter.fetchNotes.push(
        `${context.county.name} County: no current StarkFresh pantry rows. ${findings.join("; ")}.${groceryNote}`,
      );
      return [];
    }
    starkFreshAdapter.fetchNotes.push(
      `${context.county.name} County: StarkFresh HTML named ${storable.length} pantry or food-bank listings without a coordinate feed, so none were stored.`,
    );
    return [];
  },
};
