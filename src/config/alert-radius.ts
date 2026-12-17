/** Nearby-alert radius, in statute miles. The control offers every integer in this range. */
export const ALERT_RADIUS_MIN_MILES = 1;
export const ALERT_RADIUS_MAX_MILES = 20;
export const ALERT_RADIUS_DEFAULT_MILES = 5;
export const ALERT_RADIUS_STEP_MILES = 1;

export function isValidAlertRadiusMiles(miles: number): boolean {
  return (
    Number.isInteger(miles) &&
    miles >= ALERT_RADIUS_MIN_MILES &&
    miles <= ALERT_RADIUS_MAX_MILES
  );
}

export function assertValidAlertRadiusMiles(miles: number): void {
  if (!isValidAlertRadiusMiles(miles)) {
    throw new RangeError(
      `Alert radius must be an integer from ${ALERT_RADIUS_MIN_MILES} to ${ALERT_RADIUS_MAX_MILES} miles.`,
    );
  }
}

export function formatAlertRadius(miles: number): string {
  return `${miles} ${miles === 1 ? "mile" : "miles"}`;
}
