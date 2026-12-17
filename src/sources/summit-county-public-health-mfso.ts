import { SUMMIT_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const summitCountyPublicHealthMfsoAdapter = defineSource({
  id: "summit-county-public-health-mfso",
  name: "Summit County Public Health MFSO registry",
  description:
    "Summit County Public Health Mobile Food Service Operation licenses. Summit County only. Hours stay empty when the registry does not publish them.",
  homepageUrl: "https://www.scph.org/",
  countyIds: [SUMMIT_COUNTY_ID],
  kinds: ["mobile_vendor", "street_cart"],
  endpointEnvVar: null,
});
