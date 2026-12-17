import { STARK_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const starkFreshAdapter = defineSource({
  id: "starkfresh",
  name: "StarkFresh",
  description: "StarkFresh local food access programs. Stark County only.",
  homepageUrl: null,
  countyIds: [STARK_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: null,
});
