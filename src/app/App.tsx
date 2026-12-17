import { useState } from "react";
import {
  AlertRadiusControl,
  CountyPicker,
  FoodMap,
  PantryDetailCard,
} from "../components";
import { ALERT_RADIUS_DEFAULT_MILES } from "../config/alert-radius";
import { getActiveCounties, getCounty } from "../config/counties";
import type { FoodSource } from "../types/food-source";

/**
 * Wires the four launch controls together.
 * The source list stays empty until a sync store is connected. No sample sites are bundled.
 */
const LOADED_SOURCES: readonly FoodSource[] = [];

export function App() {
  const counties = getActiveCounties();
  const [countyId, setCountyId] = useState(counties[0]?.id ?? "");
  const [radiusMiles, setRadiusMiles] = useState(ALERT_RADIUS_DEFAULT_MILES);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const county = getCounty(countyId);
  const selected = LOADED_SOURCES.find((source) => source.id === selectedSourceId) ?? null;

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
      {county ? (
        <FoodMap
          county={county}
          sources={LOADED_SOURCES}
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
