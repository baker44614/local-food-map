import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const unitedWay211Adapter = defineSource({
  id: "united-way-211",
  name: "United Way 211 (Summit & Medina / Greater Stark County)",
  description:
    "Regional 211 feed in Open Referral Human Services Data Specification (HSDS) shape. When implemented, keep the county in context. Medina stays out until that county is added to the county config.",
  homepageUrl: "https://openreferral.org/",
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: "UNITED_WAY_211_HSDS_BASE_URL",
});
