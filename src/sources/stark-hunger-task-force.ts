import { STARK_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const starkHungerTaskForceAdapter = defineSource({
  id: "stark-hunger-task-force",
  name: "Stark County Hunger Task Force",
  description:
    "Stark County Hunger Task Force site list. Stark County only.",
  homepageUrl: null,
  countyIds: [STARK_COUNTY_ID],
  kinds: ["pantry", "food_bank"],
  endpointEnvVar: null,
});
