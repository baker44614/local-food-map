import { useEffect, useState } from "react";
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
 * Wires the launch controls together.
 * The source list stays empty until a sync store is connected. No sample sites are bundled.
 * `?reportPreview=1` in development loads one labeled preview listing so the private
 * issue form can be opened. Production builds leave that branch out.
 */
const LOADED_SOURCES: readonly FoodSource[] = [];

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
  const [previewSources, setPreviewSources] = useState<readonly FoodSource[]>([]);
  const county = getCounty(countyId);
  const sources = previewRequested ? previewSources : LOADED_SOURCES;
  const selected = sources.find((source) => source.id === selectedSourceId) ?? null;

  useEffect(() => {
    if (!previewRequested) return undefined;
    let cancelled = false;
    void import("../dev/report-preview").then((mod) => {
      if (!cancelled) setPreviewSources([mod.REPORT_PREVIEW_SOURCE]);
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
