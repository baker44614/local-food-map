import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const streetFoodFinderAdapter = defineSource({
  id: "street-food-finder",
  name: "StreetFoodFinder",
  description:
    "StreetFoodFinder schedules for Canton and other Ohio mobile food vendors. When implemented, keep stops in the county in context and store dated hours on each record.",
  homepageUrl: "https://streetfoodfinder.com/",
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["street_cart", "mobile_vendor"],
  endpointEnvVar: "STREET_FOOD_FINDER_BASE_URL",
});
