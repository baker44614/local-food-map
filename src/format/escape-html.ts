/** Escape text before it is handed to an HTML sink such as a Leaflet tooltip. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Leaflet tooltip node whose text cannot be parsed as HTML. */
export function tooltipTextNode(value: string): HTMLSpanElement {
  const node = document.createElement("span");
  node.textContent = value;
  return node;
}
