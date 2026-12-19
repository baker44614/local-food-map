import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatAlertRadius } from "../config/alert-radius";
import type { County } from "../config/counties";
import { countyLabel } from "../config/counties";
import { mappedSourcesForCounty, nearbySourceIds, radiusMeters } from "../geo/map-pins";
import type { FoodSource, GeoPoint } from "../types/food-source";

export interface FoodMapProps {
  county: County;
  sources: readonly FoodSource[];
  radiusMiles: number;
  /** Device location or a map-chosen reference point. Null until one is set. */
  origin: GeoPoint | null;
  originKind: "device" | "map" | null;
  selectedSourceId: string | null;
  onSelectSource: (sourceId: string) => void;
  onSetReferencePoint: (point: GeoPoint) => void;
  /** Incremented when the user shares a location so the map can pan to it. */
  locateRequestId: number;
}

type PinTone = "default" | "nearby" | "outside" | "selected";

function pinIcon(tone: PinTone): L.DivIcon {
  return L.divIcon({
    className: `map-pin map-pin-${tone}`,
    html: `<span class="map-pin-dot" aria-hidden="true"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function countyBounds(county: County): L.LatLngBoundsExpression {
  return [
    [county.bounds.south, county.bounds.west],
    [county.bounds.north, county.bounds.east],
  ];
}

function fitCounty(map: L.Map, county: County, pins: readonly FoodSource[]): void {
  if (pins.length === 0) {
    map.fitBounds(countyBounds(county), { padding: [28, 28], maxZoom: 12 });
    return;
  }
  const bounds = L.latLngBounds(
    pins.map((pin) => [pin.location.latitude, pin.location.longitude] as [number, number]),
  );
  map.fitBounds(bounds.pad(0.08), { padding: [28, 28], maxZoom: 13 });
}

/**
 * Interactive OpenStreetMap view of the selected county's listings.
 * Markers open the existing detail card. The alert radius highlights nearby
 * listings without hiding the rest of the county.
 */
export function FoodMap({
  county,
  sources,
  radiusMiles,
  origin,
  originKind,
  selectedSourceId,
  onSelectSource,
  onSetReferencePoint,
  locateRequestId,
}: FoodMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectSourceRef = useRef(onSelectSource);
  const onSetReferencePointRef = useRef(onSetReferencePoint);
  const fittedCountyRef = useRef<string | null>(null);
  const lastLocateRequestRef = useRef(0);

  onSelectSourceRef.current = onSelectSource;
  onSetReferencePointRef.current = onSetReferencePoint;

  const pins = useMemo(
    () => mappedSourcesForCounty(county.id, sources),
    [county.id, sources],
  );
  const nearbyIds = useMemo(
    () => nearbySourceIds(origin, pins, radiusMiles),
    [origin, pins, radiusMiles],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      scrollWheelZoom: true,
      zoomControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const markers = L.layerGroup().addTo(map);
    const radiusLayer = L.layerGroup().addTo(map);
    map.on("click", (event: L.LeafletMouseEvent) => {
      onSetReferencePointRef.current({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
      });
    });

    mapRef.current = map;
    markersRef.current = markers;
    radiusLayerRef.current = radiusLayer;
    map.setView([county.center.latitude, county.center.longitude], 10);

    const resize = () => {
      map.invalidateSize();
    };
    window.addEventListener("resize", resize);
    const frame = window.requestAnimationFrame(resize);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
      radiusLayerRef.current = null;
      fittedCountyRef.current = null;
    };
    // Keep one map instance. County changes fit the existing view.
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const markers = markersRef.current;
    if (!map || !markers) return;

    markers.clearLayers();
    for (const pin of pins) {
      const nearby = origin ? nearbyIds.has(pin.id) : false;
      const tone: PinTone =
        pin.id === selectedSourceId
          ? "selected"
          : origin
            ? nearby
              ? "nearby"
              : "outside"
            : "default";
      const marker = L.marker([pin.location.latitude, pin.location.longitude], {
        icon: pinIcon(tone),
        title: pin.name,
        keyboard: true,
        riseOnHover: true,
        zIndexOffset: pin.id === selectedSourceId ? 600 : nearby ? 200 : 0,
      });
      marker.bindTooltip(pin.name, { direction: "top", offset: [0, -10] });
      marker.on("click", (event) => {
        L.DomEvent.stopPropagation(event);
        onSelectSourceRef.current(pin.id);
      });
      marker.addTo(markers);
    }
  }, [pins, nearbyIds, origin, selectedSourceId]);

  useEffect(() => {
    const map = mapRef.current;
    const radiusLayer = radiusLayerRef.current;
    if (!map || !radiusLayer) return;

    radiusLayer.clearLayers();
    if (!origin) return;

    L.circle([origin.latitude, origin.longitude], {
      radius: radiusMeters(radiusMiles),
      color: "#1d4ed8",
      weight: 2,
      fillColor: "#60a5fa",
      fillOpacity: 0.16,
    }).addTo(radiusLayer);

    L.circleMarker([origin.latitude, origin.longitude], {
      radius: 8,
      color: "#1e3a8a",
      weight: 2,
      fillColor: originKind === "device" ? "#2563eb" : "#0f766e",
      fillOpacity: 1,
    })
      .bindTooltip(originKind === "device" ? "Your location" : "Reference point", {
        direction: "top",
      })
      .addTo(radiusLayer);
  }, [origin, originKind, radiusMiles]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const fitKey = `${county.id}:${pins.length}`;
    if (fittedCountyRef.current === fitKey) return;
    fittedCountyRef.current = fitKey;
    fitCounty(map, county, pins);
  }, [county, pins]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !origin || locateRequestId === 0) return;
    if (lastLocateRequestRef.current === locateRequestId) return;
    lastLocateRequestRef.current = locateRequestId;
    map.setView([origin.latitude, origin.longitude], Math.max(map.getZoom(), 12), {
      animate: true,
    });
  }, [locateRequestId, origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedSourceId) return;
    const selected = pins.find((pin) => pin.id === selectedSourceId);
    if (!selected) return;
    map.panTo([selected.location.latitude, selected.location.longitude], { animate: true });
  }, [pins, selectedSourceId]);

  const nearbyCount = origin ? nearbyIds.size : 0;

  return (
    <section className="food-map" aria-label={`${countyLabel(county)} food map`}>
      <div className="food-map-header">
        <h2>{countyLabel(county)}</h2>
        <p>
          {pins.length === 0
            ? "No pantries, food banks, or mobile vendors are loaded for this county yet."
            : origin
              ? `${nearbyCount} of ${pins.length} listings ${nearbyCount === 1 ? "is" : "are"} within ${formatAlertRadius(radiusMiles)}. Every listing in this county stays on the map.`
              : `${pins.length} listings. Alert radius is ${formatAlertRadius(radiusMiles)} and applies after you share a location or tap the map.`}
        </p>
      </div>
      <div ref={containerRef} className="food-map-canvas" role="application" aria-label="Interactive pantry map" />
      {pins.length > 0 ? (
        <details className="listing-browser">
          <summary>Browse {pins.length} listings by name</summary>
          <ul>
            {pins.map((source) => {
              const nearby = origin ? nearbyIds.has(source.id) : false;
              return (
                <li key={source.id}>
                  <button
                    type="button"
                    aria-pressed={source.id === selectedSourceId}
                    className={nearby ? "nearby" : undefined}
                    onClick={() => onSelectSource(source.id)}
                  >
                    {source.name}
                    {nearby ? " · nearby" : ""}
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
