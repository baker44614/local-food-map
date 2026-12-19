import { useEffect, useState } from "react";
import {
  AlertRadiusControl,
  CountyPicker,
  FoodMap,
  LocationControl,
  PantryDetailCard,
  type LocationStatus,
} from "../components";
import { ALERT_RADIUS_DEFAULT_MILES } from "../config/alert-radius";
import { getActiveCounties, getCounty } from "../config/counties";
import { loadStoredFoodSources } from "../store/snapshot-file";
import type { FoodSource, GeoPoint } from "../types/food-source";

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
  const [origin, setOrigin] = useState<GeoPoint | null>(null);
  const [originKind, setOriginKind] = useState<"device" | "map" | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle");
  const [locateRequestId, setLocateRequestId] = useState(0);
  const county = getCounty(countyId);
  const sources = previewRequested ? previewSources : storedSources;
  const selected = sources.find((source) => source.id === selectedSourceId) ?? null;

  useEffect(() => {
    if (!selectedSourceId) return;
    document.getElementById("pantry-detail")?.focus();
  }, [selectedSourceId]);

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

  function requestLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus("unavailable");
      return;
    }
    setLocationStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setOriginKind("device");
        setLocationStatus("ready");
        setLocateRequestId((current) => current + 1);
      },
      (error) => {
        setLocationStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>Local food map</h1>
        <p>Pantries in Stark County and Summit County, Ohio.</p>
      </header>
      <div className="app-controls">
        <CountyPicker
          counties={counties}
          selectedCountyId={countyId}
          onSelect={(nextCountyId) => {
            setCountyId(nextCountyId);
            setSelectedSourceId(null);
          }}
        />
        <AlertRadiusControl miles={radiusMiles} onChange={setRadiusMiles} />
        <LocationControl
          status={locationStatus}
          hasOrigin={origin !== null}
          originKind={originKind}
          onRequestLocation={requestLocation}
          onClearOrigin={() => {
            setOrigin(null);
            setOriginKind(null);
            setLocationStatus("idle");
          }}
        />
      </div>
      {previewRequested ? (
        <p className="banner">Development preview only. This listing is not a published food source.</p>
      ) : null}
      {loadError ? <p className="banner error">{loadError}</p> : null}
      <div className={`app-body${selected ? " has-detail" : ""}`}>
        {county ? (
          <FoodMap
            county={county}
            sources={sources}
            radiusMiles={radiusMiles}
            origin={origin}
            originKind={originKind}
            selectedSourceId={selectedSourceId}
            onSelectSource={setSelectedSourceId}
            onSetReferencePoint={(point) => {
              setOrigin(point);
              setOriginKind("map");
              if (locationStatus !== "ready") setLocationStatus("idle");
            }}
            locateRequestId={locateRequestId}
          />
        ) : (
          <p>Choose a county to load the map.</p>
        )}
        {selected ? (
          <PantryDetailCard source={selected} onClose={() => setSelectedSourceId(null)} />
        ) : null}
      </div>
    </main>
  );
}
