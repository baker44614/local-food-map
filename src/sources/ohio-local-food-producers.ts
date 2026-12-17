import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { defineSource } from "./adapter";

export const ohioLocalFoodProducersAdapter = defineSource({
  id: "ohio-local-food-producers",
  name: "Ohio Local Food Producers",
  description:
    "Ohio Local Food Producers ArcGIS FeatureServer. Records use kind local_producer and stay off the pantry and cart map until a producer layer is added.",
  homepageUrl: null,
  countyIds: [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
  kinds: ["local_producer"],
  endpointEnvVar: "OHIO_LOCAL_FOOD_PRODUCERS_FEATURESERVER_URL",
});
