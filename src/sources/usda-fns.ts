import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const usdaFnsAdapter = defineSource({
  id: "usda-fns",
  name: "USDA Food Pantry Locator / Food & Nutrition Service",
  description:
    "USDA Food and Nutrition Service pantry and nutrition-site directories. When implemented, filter to the county in context.",
  homepageUrl: "https://www.fns.usda.gov/",
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: "USDA_FNS_API_BASE_URL",
});
