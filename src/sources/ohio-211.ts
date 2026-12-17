import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const ohio211Adapter = defineSource({
  id: "ohio-211",
  name: "Ohio 211 Database",
  description:
    "Ohio 211 human-services listings. When implemented, request records for the county in context and drop the rest.",
  homepageUrl: "https://www.211.org/",
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: "OHIO_211_API_BASE_URL",
});
