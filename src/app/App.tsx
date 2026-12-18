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
 * Wires the launch controls together.
 * Pins come from the JSON snapshot written by `npm run sync`.
 * `?reportPreview=1` in development loads one labeled preview listing so the private
 * issue form can be opened. Production builds leave that branch out.
 * The preview listing is not a published food source.
 */
function reportPreviewRequested(): boolean {
  return (
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("reportPreview") === "1"
  );
}

export function App() {
  const previewRequested = reportPreviewRequested();
  const counties = getActiveCounties();
  const [countyId, setCountyId] = useState(counties[0]?.id ?? "");
  const [radiusMiles, setRadiusMiles] = useState(ALERT_RADIUS_DEFAULT_MILES);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [storedSources, setStoredSources] = useState<readonly FoodSource[]>([]);
  const [previewSources, setPreviewSources] = useState<readonly FoodSource[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const county = getCounty(countyId);
  const sources = previewRequested ? previewSources : storedSources;
  const selected = sources.find((source) => source.id === selectedSourceId) ?? null;

  useEffect(() => {
    if (previewRequested) {
      let cancelled = false;
      void import("../dev/report-preview").then((mod) => {
        if (!cancelled) setPreviewSources([mod.REPORT_PREVIEW_SOURCE]);
      });
      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;
    loadStoredFoodSources()
      .then((loaded) => {
        if (!cancelled) setStoredSources(loaded);
      })
      .catch(() => {
        if (!cancelled) setLoadError("The saved food source snapshot could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [previewRequested]);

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
      {previewRequested ? (
        <p>Development preview only. This listing is not a published food source.</p>
      ) : null}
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
