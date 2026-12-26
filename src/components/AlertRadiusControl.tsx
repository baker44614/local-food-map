import {
  ALERT_RADIUS_MAX_MILES,
  ALERT_RADIUS_MIN_MILES,
  ALERT_RADIUS_STEP_MILES,
  formatAlertRadius,
  isValidAlertRadiusMiles,
} from "../config/alert-radius";

export interface AlertRadiusControlProps {
  miles: number;
  onChange: (miles: number) => void;
}

/** Integer radius from 1 to 20 miles. The default of 5 is the initial value the app passes in. */
export function AlertRadiusControl({ miles, onChange }: AlertRadiusControlProps) {
  return (
    <label className="alert-radius">
      Alert radius
      <input
        type="range"
        min={ALERT_RADIUS_MIN_MILES}
        max={ALERT_RADIUS_MAX_MILES}
        step={ALERT_RADIUS_STEP_MILES}
        value={miles}
        onChange={(event) => {
          const next = Number(event.currentTarget.value);
          if (isValidAlertRadiusMiles(next)) onChange(next);
        }}
      />
      <span>{formatAlertRadius(miles)}</span>
    </label>
  );
}
