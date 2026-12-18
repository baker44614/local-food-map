import { getCounty, STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import type { DataSourceId } from "../types/food-source";
import { readMailbox } from "./mailbox";
import type { FeedbackAuthority } from "./types";

/**
 * Overseers for private issue reports.
 * Mailboxes are read from the named environment variables at delivery time.
 */
const AKRON_CANTON_REGIONAL_FOODBANK: FeedbackAuthority = {
  id: "akron-canton-regional-foodbank",
  name: "Akron-Canton Regional Foodbank",
  role: "Feeding America partner network for Stark and Summit counties",
  emailEnvVar: "FEEDBACK_EMAIL_ACRFB",
};

const STARKFRESH: FeedbackAuthority = {
  id: "starkfresh",
  name: "StarkFresh",
  role: "Oversees StarkFresh listings",
  emailEnvVar: "FEEDBACK_EMAIL_STARKFRESH",
};

const STARK_COUNTY_HEALTH_DEPARTMENT: FeedbackAuthority = {
  id: "stark-county-health-department",
  name: "Stark County Health Department",
  role: "Licenses Stark County mobile food service operations",
  emailEnvVar: "FEEDBACK_EMAIL_STARK_HEALTH",
};

const SUMMIT_COUNTY_PUBLIC_HEALTH: FeedbackAuthority = {
  id: "summit-county-public-health",
  name: "Summit County Public Health",
  role: "Licenses Summit County mobile food service operations",
  emailEnvVar: "FEEDBACK_EMAIL_SUMMIT_HEALTH",
};

const OHIO_211: FeedbackAuthority = {
  id: "ohio-211",
  name: "211",
  role: "Oversees Ohio 211 and United Way 211 listings",
  emailEnvVar: "FEEDBACK_EMAIL_211",
};

const STARK_COUNTY_HUNGER_TASK_FORCE: FeedbackAuthority = {
  id: "stark-county-hunger-task-force",
  name: "Stark County Hunger Task Force",
  role: "Oversees Stark County Hunger Task Force listings",
  emailEnvVar: "FEEDBACK_EMAIL_STARK_HUNGER_TASK_FORCE",
};

/**
 * Listings with no narrower overseer. The operator points
 * `FEEDBACK_EMAIL_DEFAULT` at the regional food bank or another authority.
 */
const COUNTY_FOOD_BANK_FALLBACK: FeedbackAuthority = {
  id: "county-food-bank-fallback",
  name: "County food bank",
  role: "Fallback for listings with no narrower overseer. In Stark and Summit counties this mailbox should reach the Akron-Canton Regional Foodbank or the authority that should fix the listing.",
  emailEnvVar: "FEEDBACK_EMAIL_DEFAULT",
};

export interface AuthorityRoute {
  sourceId: DataSourceId;
  /** Null covers every county whose source list includes `sourceId`. */
  countyId: string | null;
  authority: FeedbackAuthority;
}

/**
 * One route per data source. A county-specific row wins over a null county row.
 * Health departments receive MFSO registry listings only.
 */
export const AUTHORITY_ROUTES: readonly AuthorityRoute[] = [
  { sourceId: "feeding-america", countyId: null, authority: AKRON_CANTON_REGIONAL_FOODBANK },
  { sourceId: "starkfresh", countyId: STARK_COUNTY_ID, authority: STARKFRESH },
  {
    sourceId: "stark-county-health-mfso",
    countyId: STARK_COUNTY_ID,
    authority: STARK_COUNTY_HEALTH_DEPARTMENT,
  },
  {
    sourceId: "summit-county-public-health-mfso",
    countyId: SUMMIT_COUNTY_ID,
    authority: SUMMIT_COUNTY_PUBLIC_HEALTH,
  },
  { sourceId: "ohio-211", countyId: null, authority: OHIO_211 },
  { sourceId: "united-way-211", countyId: null, authority: OHIO_211 },
  {
    sourceId: "stark-hunger-task-force",
    countyId: STARK_COUNTY_ID,
    authority: STARK_COUNTY_HUNGER_TASK_FORCE,
  },
  { sourceId: "usda-fns", countyId: null, authority: COUNTY_FOOD_BANK_FALLBACK },
  { sourceId: "street-food-finder", countyId: null, authority: COUNTY_FOOD_BANK_FALLBACK },
  { sourceId: "ohio-local-food-producers", countyId: null, authority: COUNTY_FOOD_BANK_FALLBACK },
];

export function resolveFeedbackAuthority(input: {
  sourceId: DataSourceId;
  countyId: string;
}): FeedbackAuthority | null {
  const county = getCounty(input.countyId);
  if (!county || !county.sourceIds.includes(input.sourceId)) return null;

  const routes = AUTHORITY_ROUTES.filter((route) => route.sourceId === input.sourceId);
  const specific = routes.find((route) => route.countyId === input.countyId);
  if (specific) return specific.authority;
  const wildcard = routes.find((route) => route.countyId === null);
  return wildcard?.authority ?? null;
}

/**
 * Read the authority's mailbox from the environment.
 * A different variable, including `FEEDBACK_EMAIL_DEFAULT`, is not a substitute
 * unless this authority's own variable is `FEEDBACK_EMAIL_DEFAULT`.
 */
export function resolveRecipientAddress(
  authority: FeedbackAuthority,
  env: Readonly<Record<string, string | undefined>>,
): string | null {
  return readMailbox(env[authority.emailEnvVar]);
}
