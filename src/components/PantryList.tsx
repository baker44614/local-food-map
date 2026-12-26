import { useMemo, useState } from "react";
import { formatAlertRadius } from "../config/alert-radius";
import { isHttpUrl } from "../format/contact";
import {
  filterListingsByDate,
  localIsoDate,
  type DateFilterPreset,
  type ListSort,
} from "../format/list-schedule";
import { upcomingHoursSummary } from "../format/upcoming-hours";
import { distanceMiles } from "../geo/distance";
import { nearbySourceIds } from "../geo/map-pins";
import { formatDistanceMiles, sortListingsForScan } from "../geo/visible-listings";
import type { FoodSource, GeoPoint } from "../types/food-source";

export interface PantryListProps {
  title: string;
  sources: readonly FoodSource[];
  radiusMiles: number;
  origin: GeoPoint | null;
  selectedSourceId: string | null;
  onSelectSource: (sourceId: string) => void;
}

function placeLine(source: FoodSource): string {
  const city = source.address?.city?.trim();
  const street = source.address?.street?.trim();
  if (street && city) return `${street}, ${city}`;
  if (city) return city;
  if (street) return street;
  return "Address not published";
}

const DATE_PRESETS: { id: DateFilterPreset; label: string }[] = [
  { id: "any", label: "Any date" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
];

/** Scan-friendly pantry rows for the selected county filter and alert radius. */
export function PantryList({
  title,
  sources,
  radiusMiles,
  origin,
  selectedSourceId,
  onSelectSource,
}: PantryListProps) {
  const [datePreset, setDatePreset] = useState<DateFilterPreset>("any");
  const [specificDate, setSpecificDate] = useState(localIsoDate());
  const [sort, setSort] = useState<ListSort>("soonest");

  const datedSources = useMemo(
    () => filterListingsByDate(sources, datePreset, specificDate),
    [sources, datePreset, specificDate],
  );
  const nearbyIds = nearbySourceIds(origin, datedSources, radiusMiles);
  const effectiveSort: ListSort = sort === "closest" && !origin ? "name" : sort;
  const rows = sortListingsForScan(datedSources, origin, effectiveSort);
  const nearbyCount = origin ? nearbyIds.size : 0;

  return (
    <section className="pantry-list-view" aria-label={`${title} pantry list`}>
      <div className="food-map-header">
        <h2>{title}</h2>
        <p>
          {sources.length === 0
            ? "No pantries, food banks, or mobile vendors match this view yet."
            : origin
              ? `${nearbyCount} of ${datedSources.length} shown listings ${nearbyCount === 1 ? "is" : "are"} within ${formatAlertRadius(radiusMiles)}. Nearby pantries stay available across county lines.`
              : `${datedSources.length} of ${sources.length} listings. Share a location or tap the map to sort by distance.`}
        </p>
      </div>
      <div className="list-toolbar">
        <div className="date-presets" role="group" aria-label="Filter by date">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={datePreset === preset.id ? "active" : undefined}
              aria-pressed={datePreset === preset.id}
              onClick={() => setDatePreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <label className="date-picker">
          Date
          <input
            type="date"
            value={specificDate}
            onChange={(event) => {
              setSpecificDate(event.currentTarget.value);
              setDatePreset("date");
            }}
          />
        </label>
        <label className="list-sort">
          Sort
          <select
            value={sort}
            onChange={(event) => setSort(event.currentTarget.value as ListSort)}
          >
            <option value="soonest">Soonest</option>
            <option value="closest">Closest to me</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </label>
      </div>
      {sort === "closest" && !origin ? (
        <p className="list-hint">Share your location or tap the map to sort by distance. Showing names A–Z until then.</p>
      ) : null}
      {rows.length === 0 ? (
        <p className="list-hint">No pantries match that date in this view.</p>
      ) : (
        <ul className="pantry-list">
          {rows.map((source) => {
            const nearby = origin ? nearbyIds.has(source.id) : false;
            const booking = Boolean(source.appointmentUrl && isHttpUrl(source.appointmentUrl));
            const website = source.websiteUrl && isHttpUrl(source.websiteUrl) ? source.websiteUrl : null;
            const distance = origin ? distanceMiles(origin, source.location) : null;
            return (
              <li key={source.id}>
                <div
                  className={`pantry-row${nearby ? " nearby" : ""}${source.id === selectedSourceId ? " selected" : ""}`}
                >
                  <button
                    type="button"
                    className="pantry-row-main"
                    aria-pressed={source.id === selectedSourceId}
                    onClick={() => onSelectSource(source.id)}
                  >
                    <span className="pantry-row-top">
                      <span className="pantry-row-name">{source.name}</span>
                      <span className="pantry-row-badges">
                        {nearby ? <span className="badge nearby">Nearby</span> : null}
                        {booking ? <span className="badge booking">Book online</span> : null}
                      </span>
                    </span>
                    <span className="pantry-row-meta">{placeLine(source)}</span>
                    <span className="pantry-row-meta">{upcomingHoursSummary(source.schedule)}</span>
                    {distance !== null ? (
                      <span className="pantry-row-distance">{formatDistanceMiles(distance)}</span>
                    ) : null}
                  </button>
                  {website ? (
                    <a
                      className="pantry-row-website"
                      href={website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Website
                    </a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
