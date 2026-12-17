import type { AccessRequirements } from "../types/food-source";

export interface RequirementLine {
  label: string;
  value: string;
}

export function toTelHref(phone: string): string | null {
  const compact = phone.trim().replace(/[^\d+]/g, "");
  const digits = compact.startsWith("+")
    ? `+${compact.slice(1).replace(/\+/g, "")}`
    : compact.replace(/\+/g, "");
  if (!/\d/.test(digits)) return null;
  return `tel:${digits}`;
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/** Rows the detail card renders. Unpublished rules are omitted. */
export function requirementLines(requirements: AccessRequirements): RequirementLine[] {
  const lines: RequirementLine[] = [];
  if (requirements.residency) {
    lines.push({ label: "Residency", value: requirements.residency });
  }
  if (requirements.zipCodes.length > 0) {
    lines.push({ label: "ZIP codes", value: requirements.zipCodes.join(", ") });
  }
  if (requirements.requiresChurchService === true) {
    lines.push({ label: "Church service", value: "Attendance is required." });
  } else if (requirements.requiresChurchService === false) {
    lines.push({ label: "Church service", value: "Attendance is not required." });
  }
  if (requirements.idNotes) {
    lines.push({ label: "Identification", value: requirements.idNotes });
  }
  if (requirements.letterOfProxyNotes) {
    lines.push({ label: "Letter of proxy", value: requirements.letterOfProxyNotes });
  }
  if (requirements.otherNotes) {
    lines.push({ label: "Other", value: requirements.otherNotes });
  }
  return lines;
}
