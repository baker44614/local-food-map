import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const feedingAmericaAdapter = defineSource({
  id: "feeding-america",
  name: "Feeding America local partner lists",
  description:
    "Feeding America partner lists anchored by the Akron-Canton Regional Foodbank, whose published network includes 600+ partner pantries and meal sites. When implemented, keep partners in the county in context.",
  homepageUrl: "https://www.feedingamerica.org/",
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: "FEEDING_AMERICA_PARTNER_FEED_URL",
});
