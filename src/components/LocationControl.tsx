export type LocationStatus = "idle" | "locating" | "ready" | "denied" | "unavailable";

export interface LocationControlProps {
  status: LocationStatus;
  hasOrigin: boolean;
  originKind: "device" | "map" | null;
  onRequestLocation: () => void;
  onClearOrigin: () => void;
}

function statusMessage(
  status: LocationStatus,
  hasOrigin: boolean,
  originKind: "device" | "map" | null,
): string {
  if (status === "locating") return "Looking up your location…";
  if (status === "denied") {
    return "Location permission was denied. You can still browse every listing, or tap the map to set a reference point.";
  }
  if (status === "unavailable") {
    return "Location is unavailable on this device. You can still browse every listing, or tap the map to set a reference point.";
  }
  if (hasOrigin && originKind === "device") {
    return "Showing the alert radius around your location. Listings outside the radius stay in this view.";
  }
  if (hasOrigin && originKind === "map") {
    return "Showing the alert radius around the map point you chose. Listings outside the radius stay in this view.";
  }
  return "Share your location, or tap the map, to draw the alert radius. Every listing in the selected county stays visible.";
}

/** Asks the browser for a location and explains a denial or a missing sensor. */
export function LocationControl({
  status,
  hasOrigin,
  originKind,
  onRequestLocation,
  onClearOrigin,
}: LocationControlProps) {
  return (
    <div className="location-control">
      <div className="location-actions">
        <button type="button" onClick={onRequestLocation} disabled={status === "locating"}>
          {status === "locating" ? "Finding location…" : "Use my location"}
        </button>
        {hasOrigin ? (
          <button type="button" className="secondary" onClick={onClearOrigin}>
            Clear location
          </button>
        ) : null}
      </div>
      <p className="location-status" role="status">
        {statusMessage(status, hasOrigin, originKind)}
      </p>
    </div>
  );
}
