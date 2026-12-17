import { useEffect, useState } from "react";
import {
  AlertRadiusControl,
  CountyPicker,
  FoodMap,
  PantryDetailCard,
} from "../components";
import { ALERT_RADIUS_DEFAULT_MILES } from "../config/alert-radius";
import { getActiveCounties, getCounty } from "../config/counties";
import { loadStoredFoodSources } from "../store/snapshot-file";
import type { FoodSource } from "../types/food-source";

/**
 * Wires the four launch controls together.
 * Pins come from the JSON snapshot written by `npm run sync`.
 */
export function App() {
  const counties = getActiveCounties();
  const [countyId, setCountyId] = useState(counties[0]?.id ?? "");
  const [radiusMiles, setRadiusMiles] = useState(ALERT_RADIUS_DEFAULT_MILES);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [sources, setSources] = useState<readonly FoodSource[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const county = getCounty(countyId);
  const selected = sources.find((source) => source.id === selectedSourceId) ?? null;

  useEffect(() => {
    let cancelled = false;
    loadStoredFoodSources()
      .then((loaded) => {
        if (!cancelled) setSources(loaded);
      })
      .catch(() => {
        if (!cancelled) setLoadError("The saved food source snapshot could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main>
      <h1>Local food map</h1>
      <CountyPicker
        counties={counties}
        selectedCountyId={countyId}
        onSelect={(nextCountyId) => {
          setCountyId(nextCountyId);
          setSelectedSourceId(null);
        }}
      />
      <AlertRadiusControl miles={radiusMiles} onChange={setRadiusMiles} />
      {loadError ? <p>{loadError}</p> : null}
      {county ? (
        <FoodMap
          county={county}
          sources={sources}
          radiusMiles={radiusMiles}
          origin={null}
          selectedSourceId={selectedSourceId}
          onSelectSource={setSelectedSourceId}
        />
      ) : (
        <p>Choose a county to load the map.</p>
      )}
      {selected ? (
        <PantryDetailCard source={selected} onClose={() => setSelectedSourceId(null)} />
      ) : null}
    </main>
  );
}
