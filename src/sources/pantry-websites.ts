import { isHttpUrl } from "../format/contact";
import type { FoodSource } from "../types/food-source";

/**
 * Verified official websites for Stark and Summit pantries whose upstream
 * finder records omit a site. Each URL was checked against a live page that
 * names the organization. Pantries without a confirmed official site stay off this list.
 *
 * The Remedy Church in Akron is https://www.theremedynation.org/.
 * remedychurch.org is a different congregation and is not used.
 */
export const VERIFIED_PANTRY_WEBSITES: Readonly<Record<string, string>> = {
  "feeding-america:1232": "https://www.louisvillecommunitycupboard.org/",
  "feeding-america:1585": "https://graceucccanton.com/",
  "feeding-america:1875": "https://www.salvationarmyusa.org/oh/massillon/",
  "feeding-america:1943": "https://northcantonchurch.org/",
  "feeding-america:3461": "https://www.ccdoy.org/locations/catholic-charities-serving-portage-stark-counties/",
  "feeding-america:402": "https://www.laketownshipfish.org/",
  "feeding-america:5134": "https://allsaintstemple.org/",
  "feeding-america:5135": "https://perryhelpingperry.com/",
  "feeding-america:577": "https://alliancecommunitypantry.org/",
  "feeding-america:608": "https://www.salvationarmyusa.org/oh/alliance/west-main-street-corps/hunger/",
  "feeding-america:614": "https://www.starkhunger.org/",
  "feeding-america:6401": "https://totallivingcenter.org/",
  "feeding-america:7333": "https://www.akroncantonfoodbank.org/foodbank-food-pantries",
  "feeding-america:854": "https://www.salvationarmyusa.org/oh/canton/market-avenue-south-corps/hunger/",
  "feeding-america:8929": "https://cantonforallpeople.org/",
  "feeding-america:8105": "https://www.theremedynation.org/",
  "feeding-america:1119": "https://bacm.org/",
  "feeding-america:1460": "https://www.firstbaptistakron.org/",
  "feeding-america:1475": "https://www.hudsoncsa.org/",
  "feeding-america:1501": "https://www.salvationarmyusa.org/oh/barberton/",
  "feeding-america:1502": "https://www.salvationarmyusa.org/oh/barberton/",
  "feeding-america:3700": "https://www.dlmakron.org/",
  "feeding-america:520": "https://heart4thecity.org/",
  "feeding-america:4230": "https://heart4thecity.org/",
  "feeding-america:503": "https://sarahshouseakron1.org/",
  "feeding-america:5095": "https://www.goodsamaritanhungercenter.org/",
  "feeding-america:5455": "https://www.goodsamaritanhungercenter.org/",
  "feeding-america:5253": "https://www.spanministries.org/",
  "feeding-america:5507": "https://copleyoutreach.org/",
  "feeding-america:5595": "https://greengoodneighbors.org/",
  "feeding-america:594": "https://teacenter.org/",
  "feeding-america:2517": "https://northfieldbaptist.org/resources/food-pantry",
  "feeding-america:627": "https://cfgoodneighbors.org/",
  "feeding-america:630": "https://www.openm.org/food",
  "feeding-america:631": "https://www.openm.org/food",
  "feeding-america:6330": "https://asiaohio.org/",
  "feeding-america:1433": "https://www.good-neighbors.org/",
  "feeding-america:843": "https://www.salvationarmyusa.org/oh/akron/",
  "feeding-america:846": "https://www.salvationarmyusa.org/oh/akron/",
  "feeding-america:9021": "https://www.akroncantonfoodbank.org/foodbank-food-pantries",
  "feeding-america:9917": "https://www.akroncantonfoodbank.org/find-help",
  "feeding-america:2444": "https://ourcommunityhungercenter.org/",
};

const NOTE_URL_PATTERN =
  /(?:https?:\/\/|www\.)[^\s|,)]+|(?:visit|website:?)\s+([a-z0-9.-]+\.(?:org|com|net)(?:\/[^\s|,)]*)?)/gi;

function normalizeWebsite(value: string): string | null {
  const trimmed = value.trim().replace(/[.,;]+$/, "");
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/\//, "")}`;
  if (!isHttpUrl(withProtocol)) return null;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Pull a website the finder printed in its notes, such as "Website: www.example.org". */
export function websiteFromPublishedNotes(notes: readonly (string | null | undefined)[]): string | null {
  for (const note of notes) {
    if (!note) continue;
    NOTE_URL_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = NOTE_URL_PATTERN.exec(note))) {
      const candidate = match[1] ?? match[0];
      if (/freshtrak\.com/i.test(candidate)) continue;
      const normalized = normalizeWebsite(candidate);
      if (normalized) return normalized;
    }
  }
  return null;
}

export function verifiedWebsiteFor(record: Pick<FoodSource, "id" | "sourceId" | "sourceRecordId">): string | null {
  return VERIFIED_PANTRY_WEBSITES[record.id] ?? VERIFIED_PANTRY_WEBSITES[`${record.sourceId}:${record.sourceRecordId}`] ?? null;
}

/** Prefer a verified official site, then a URL the source itself published. */
export function withPantryWebsite(record: FoodSource): FoodSource {
  const published =
    (record.websiteUrl && isHttpUrl(record.websiteUrl) ? record.websiteUrl : null) ??
    websiteFromPublishedNotes(record.schedule.map((window) => window.label));
  const verified = verifiedWebsiteFor(record);
  return {
    ...record,
    websiteUrl: verified ?? published,
  };
}
