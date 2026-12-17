import { formatAlertRadius } from "../config/alert-radius";
import type { County } from "../config/counties";
import { countyLabel } from "../config/counties";
import { isMappedFoodSourceKind, type FoodSource, type GeoPoint } from "../types/food-source";

export interface FoodMapProps {
  county: County;
  sources: readonly FoodSource[];
  radiusMiles: number;
  /** Device location once the user shares it. Null until then. */
  origin: GeoPoint | null;
  selectedSourceId: string | null;
  onSelectSource: (sourceId: string) => void;
}

/**
 * Placeholder map. Pins are buttons so a pantry can open its card without a tile library.
 * Pass sources already limited to the alert radius when `origin` is known.
 */
export function FoodMap({
  county,
  sources,
  radiusMiles,
  origin,
  selectedSourceId,
  onSelectSource,
}: FoodMapProps) {
  const pins = sources.filter(
    (source) => source.countyId === county.id && isMappedFoodSourceKind(source.kind),
  );

  return (
    <section aria-label={`${countyLabel(county)} food map`}>
      <h2>{countyLabel(county)}</h2>
      <p>
        {origin
          ? `Showing sources within ${formatAlertRadius(radiusMiles)}.`
          : `Alert radius is ${formatAlertRadius(radiusMiles)} and applies after a location is shared.`}
      </p>
      {pins.length === 0 ? (
        <p>No pantries, food banks, or mobile vendors are loaded for this county yet.</p>
      ) : (
        <ul>
          {pins.map((source) => (
            <li key={source.id}>
              <button
                type="button"
                aria-pressed={source.id === selectedSourceId}
                onClick={() => onSelectSource(source.id)}
              >
                {source.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
