import { STARK_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const starkCountyHealthMfsoAdapter = defineSource({
  id: "stark-county-health-mfso",
  name: "Stark County Health Department MFSO registry",
  description:
    "Stark County Health Department Mobile Food Service Operation licenses. Stark County only. Hours stay empty when the registry does not publish them.",
  homepageUrl: null,
  countyIds: [STARK_COUNTY_ID],
  kinds: ["mobile_vendor", "street_cart"],
  endpointEnvVar: null,
});
