import type { County } from "../config/counties";
import { ALL_COUNTIES_ID, countyLabel } from "../config/counties";

export interface CountyPickerProps {
  counties: readonly County[];
  selectedCountyId: string;
  onSelect: (countyId: string) => void;
}

/** Launch counties, and any later county whose status is active. */
export function CountyPicker({ counties, selectedCountyId, onSelect }: CountyPickerProps) {
  const choices = counties.filter((county) => county.status === "active");

  return (
    <fieldset className="county-picker">
      <legend>County</legend>
      <label>
        <input
          type="radio"
          name="county"
          value={ALL_COUNTIES_ID}
          checked={selectedCountyId === ALL_COUNTIES_ID}
          onChange={() => onSelect(ALL_COUNTIES_ID)}
        />
        All counties
      </label>
      {choices.map((county) => (
        <label key={county.id}>
          <input
            type="radio"
            name="county"
            value={county.id}
            checked={county.id === selectedCountyId}
            onChange={() => onSelect(county.id)}
          />
          {countyLabel(county)}
        </label>
      ))}
    </fieldset>
  );
}
