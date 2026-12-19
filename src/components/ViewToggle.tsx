export type ViewMode = "map" | "list";

export interface ViewToggleProps {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
}

/** Switches the pantry results between the interactive map and the scan list. */
export function ViewToggle({ mode, onChange }: ViewToggleProps) {
  return (
    <div className="view-toggle" role="tablist" aria-label="Pantry view">
      <button
        type="button"
        role="tab"
        aria-selected={mode === "map"}
        className={mode === "map" ? "active" : undefined}
        onClick={() => onChange("map")}
      >
        Map
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "list"}
        className={mode === "list" ? "active" : undefined}
        onClick={() => onChange("list")}
      >
        List
      </button>
    </div>
  );
}
