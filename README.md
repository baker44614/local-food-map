# Local food map

An interactive map of places to get food in **Stark County, Ohio** and **Summit County, Ohio**: food pantries, food banks, and street carts / mobile food vendors. The map is built to refresh from public directories once a day, then answer a simple question from the phone: what is open near me, what do I need to bring, and how do I book a time if the site allows it.

Launch covers those two counties. The data model is a list of counties, not a Stark-and-Summit special case, so a later county is another config record and another set of source ids.

## Launch scope

| County | FIPS | Status |
| --- | --- | --- |
| Stark County, Ohio | 39151 | Active |
| Summit County, Ohio | 39153 | Active |

County centers are U.S. Census Bureau 2026 Gazetteer internal points. Bounding boxes are U.S. Census Bureau TIGER/Line 2024 extents. Both are for map framing and for clipping upstream queries. A record's county is the `countyId` on the record.

Hours are interpreted in `America/New_York`.

To add a county later:

1. Append a `County` in `src/config/counties.ts`. Use the 5-digit county FIPS code as `id`.
2. Set `status` to `"inactive"` until the picker and the daily sync should include it.
3. List the `DataSourceId`s that cover it, and add that FIPS code to each adapter's `countyIds`.
4. Flip `status` to `"active"` when those feeds are ready.

The county picker, map, alert radius, and detail card all read this list. They do not branch on the county name.

## What the app does

### County picker

The picker offers **All counties** plus every county with `status: "active"`. At launch that is Stark County and Summit County. Choosing a county clears the open detail card and limits browsing to that county. **All counties** is the default, and a radius search switches back to it so a pantry across the county line is not hidden.

### Daily-updated map

Pins are food pantries, food banks, street carts, and mobile food vendors. Producer points from the Ohio Local Food Producers feed are stored as `local_producer` and stay off this map until a producer layer exists.

A **Map / List** toggle sits beside the title. `FoodMap` draws an OpenStreetMap basemap with Leaflet and places one clickable marker on each stored pantry, food bank, or mobile vendor in the current view. Choosing a county fits the map to that county's listings. List mode shows the same listings as scan-friendly rows with name, address, upcoming hours, distance when a reference point is set, and a booking badge when online scheduling is published. The list can be filtered by any date, today, this week, or a chosen date, and sorted by soonest opening, closest distance, or name.

### Alert radius

A person chooses an integer radius from **1 to 20 miles**. The default is **5 miles**.

The radius is applied when the map or list is read, against the device location or a point chosen on the map, using great-circle miles. Changing it does not refetch the directories. **Use my location** asks the browser for a position and falls back to a short message if permission is denied or the sensor is missing. The map then draws the radius circle and highlights listings inside it, including pantries across a county line. If a single county is still selected, nearby pantries from the other county stay visible so a border search does not have to be run twice.

### Pantry detail card

Clicking a pin opens a card for that place:

- **Date and hours.** A weekly pantry shows weekdays and a clock span. A cart or a one-day distribution shows the calendar date and time. If the source only published wording such as "until food runs out", that wording is shown. If the source published no hours, the card says so.
- **Requirements.** Residency, ZIP code limits, whether church-service attendance is required, identification notes, and letter-of-proxy notes. Each line appears only when that source published it.
- **Phone.** The published number is a `tel:` link so a phone can dial it. When the source published no number, the card says so.
- **Website.** A "Website" link opens the pantry's verified official site in a new tab when one is known. The Remedy Church link is `https://www.theremedynation.org/`.
- **Appointment.** A "Book an appointment" link is rendered only when the record has an `http` or `https` scheduling URL. Sites that do not offer online self-scheduling get no button.
- **Requirements.** If the finder published no requirements, the card says so and, when a website is known, points the reader to that site for current details.

The card also shows the timestamp of the sync that stored the row.

A discreet **Report an issue** control sits at the bottom of the card. It opens a private form. The card does not show a rating, a review, or a public comment.

### Private issue reports

People can report a problem with one pantry, food bank, or mobile vendor. The report is a private note to the organization that oversees that listing. It is **never shown on the map**, never listed as a review, and never stored in this app. There is no star rating and no public comment thread.

The form asks for:

- **Issue type.** Wrong hours or closed unexpectedly, unlisted requirements, unsafe or poor food quality, an accessibility or logistics problem, or other.
- **Details.** Optional free text.
- **Contact information.** Optional, and labeled as optional. It is included only so the overseer can follow up, and only inside the private message.

The form states that the report is sent privately to the food bank or other authority that oversees the listing and is never posted publicly.

`POST /api/feedback` checks the body, rejects rating and public-comment fields, and chooses an overseer from the listing's `DataSourceId` and county. It builds a private message and hands that message to a `FeedbackDeliveryTransport`. The handler has no read route and no report store. If delivery cannot finish, the report is dropped.

| Listing source | Counties | Overseeing authority | Mailbox variable |
| --- | --- | --- | --- |
| Feeding America partner lists | Stark, Summit | Akron-Canton Regional Foodbank | `FEEDBACK_EMAIL_ACRFB` |
| StarkFresh | Stark | StarkFresh | `FEEDBACK_EMAIL_STARKFRESH` |
| Stark County Health Department MFSO registry | Stark | Stark County Health Department | `FEEDBACK_EMAIL_STARK_HEALTH` |
| Summit County Public Health MFSO registry | Summit | Summit County Public Health | `FEEDBACK_EMAIL_SUMMIT_HEALTH` |
| Ohio 211 and United Way 211 | Stark, Summit | 211 | `FEEDBACK_EMAIL_211` |
| Stark County Hunger Task Force | Stark | Stark County Hunger Task Force | `FEEDBACK_EMAIL_STARK_HUNGER_TASK_FORCE` |
| USDA FNS, StreetFoodFinder, Ohio Local Food Producers | Stark, Summit | County food bank fallback | `FEEDBACK_EMAIL_DEFAULT` |

Mobile food vendors from an MFSO registry go to that county's health department. 211 listings go to 211. Listings with no narrower overseer use the county food bank fallback. For these two counties, point `FEEDBACK_EMAIL_DEFAULT` at the Akron-Canton Regional Foodbank or whichever authority should fix those listings. A more specific mailbox is never replaced by `FEEDBACK_EMAIL_DEFAULT`.

Mailbox addresses are not in the repository. Set them in the environment. A missing or invalid mailbox stops delivery. The report is not saved.

Outbound mail settings, also unset in the repository:

| Variable | Purpose |
| --- | --- |
| `FEEDBACK_FROM_ADDRESS` | From address on the private message |
| `FEEDBACK_SMTP_HOST` | SMTP host |
| `FEEDBACK_SMTP_PORT` | SMTP port |
| `FEEDBACK_SMTP_USER` | SMTP username when the relay requires authentication |
| `FEEDBACK_SMTP_PASSWORD` | SMTP password when the relay requires authentication |

Set both the username and the password, or neither. The dev server reads these variables from the process environment and from a gitignored `.env` file. It does not invent a host or a recipient.

In development, `http://localhost:5173/?reportPreview=1` opens one labeled preview listing so the form can be tried without using a published pantry. That listing is not a published food source, and production builds omit it. Without that query, the map loads `public/data/snapshots.json`.

## Approved data sources

Each source has an adapter under `src/sources/`. The Akron-Canton Regional Foodbank, StarkFresh, and StreetFoodFinder adapters read public pages. The other seven still refuse to return records. No credentials are stored in the repo.

| Source | What it contributes | Counties | Adapter |
| --- | --- | --- | --- |
| Ohio 211 Database | Statewide 211 human-services listings, filtered to the county being synced | Stark, Summit | `ohio-211` |
| United Way 211 (Summit & Medina / Greater Stark County) | Regional 211 records in Open Referral / HSDS shape. Medina rows stay out until Medina is added as a county | Stark, Summit | `united-way-211` |
| USDA Food Pantry Locator / Food & Nutrition Service directories | Federal pantry and nutrition-site directories | Stark, Summit | `usda-fns` |
| Feeding America local partner lists | Akron-Canton Regional Foodbank partner pantries from the public finder at [akroncantonfoodbank.org/find-help](https://www.akroncantonfoodbank.org/find-help). That page calls the FreshTrak agencies feed. Meal events in the same feed are not stored. | Stark, Summit | `feeding-america` |
| Stark County Hunger Task Force | Stark County hunger-relief sites | Stark | `stark-hunger-task-force` |
| StarkFresh | Stark County pages on starkfresh.org. The live host is checked on every sync. See the access note below. | Stark | `starkfresh` |
| StreetFoodFinder | Akron and Canton schedules at streetfoodfinder.com. A stop is stored only when the response publishes coordinates. See the access note below. | Stark, Summit | `street-food-finder` |
| Stark County Health Department MFSO registry | Licensed mobile food service operations | Stark | `stark-county-health-mfso` |
| Summit County Public Health MFSO registry | Licensed mobile food service operations | Summit | `summit-county-public-health-mfso` |
| Ohio Local Food Producers ArcGIS FeatureServer | Producer points, stored as `local_producer` | Stark, Summit | `ohio-local-food-producers` |

Public pages linked from the adapters today: [211](https://www.211.org/), [Open Referral](https://openreferral.org/), [USDA FNS](https://www.fns.usda.gov/), [Feeding America](https://www.feedingamerica.org/), [StreetFoodFinder](https://streetfoodfinder.com/), and [Summit County Public Health](https://www.scph.org/). Other organizations are named on their adapters and still need a pinned public URL when that feed is wired.

Environment variables. Feeding America and StreetFoodFinder have public default URLs in code. Set a variable only to point that adapter at a different feed:

| Variable | Adapter |
| --- | --- |
| `OHIO_211_API_BASE_URL` | Ohio 211 |
| `UNITED_WAY_211_HSDS_BASE_URL` | United Way 211 HSDS |
| `USDA_FNS_API_BASE_URL` | USDA FNS |
| `FEEDING_AMERICA_PARTNER_FEED_URL` | Optional override of the Akron-Canton finder. When unset, sync calls `https://pantry-finder-api-prod.freshtrak.com/api/agencies` with the ZIP searches in `src/sources/feeding-america.ts`. |
| `STREET_FOOD_FINDER_BASE_URL` | Optional override of the StreetFoodFinder origin. When unset, sync uses `https://streetfoodfinder.com`. |
| `OHIO_LOCAL_FOOD_PRODUCERS_FEATURESERVER_URL` | Ohio Local Food Producers FeatureServer |

## Daily sync

`runDailySync` is the pipeline a once-a-day job will call. Scheduling (cron, hosted worker, or CI) is left to deployment.

For each county passed in:

1. Skip the county when its status is `inactive`.
2. For each source id on that county, call the matching adapter with the county, the run timestamp, and the caller's environment.
3. An adapter either returns `FoodSource` records for that county or throws.
4. `AdapterNotImplementedError` is recorded as `not_implemented`. The store is not touched, so a stub cannot wipe a snapshot that a later implementation already saved.
5. Any other thrown error is recorded as `failed` for that source. The remaining sources still run.
6. Returned records are checked before they are saved. A record must use that county, that source, a kind the adapter declares, the id `${sourceId}:${sourceRecordId}`, a name, coordinates, and well-formed hours, phone, ZIP codes, and appointment URL when those fields are present. One invalid record fails the source and the previous snapshot stays.
7. A fully valid batch, including a legitimate empty list, replaces only that county-and-source snapshot.

The alert radius is not part of the sync. The stored snapshot is the full county extract. The radius filters it on the device.

`npm run sync` runs that pipeline for every county in `src/config/counties.ts` and writes `public/data/snapshots.json`. The dev server reads that file. A source that throws, including a Cloudflare block, is logged as `failed` and does not replace a snapshot. A source that returns an empty list does replace its snapshot.

### Source access notes

**Feeding America / Akron-Canton Regional Foodbank.** The finder on the food bank site requests `https://pantry-finder-api-prod.freshtrak.com/api/agencies?zip_code&distance`. "Book Now" is `https://freshtrak.com/register/event/{dateId}/` and is copied only when that date's `accept_reservations` or `accept_interest` flag is set. Coordinates are the feed's latitude and longitude, kept only when they fall inside the Census county outline. Notes become requirements only when the published text states them. A ZIP code that appears only inside a street address is not stored as a service-area ZIP.

**StarkFresh.** On 2026-12-17, `https://www.starkfresh.org/`, `/grocery-store`, `/grocery-store-1`, `/calendar`, and `/mobile-grocery` answered HTTP 301 to `https://www.emililab.org/about`. `https://starkfresh.org/` answered HTTP 526. Those responses are not StarkFresh food-access pages, so the sync stores no rows. The last Wayback capture of the real grocery page before that takeover (2024-05-09) listed Canton Grocery Store, 321 Cherry Ave NE, Canton, OH 44702, and Alliance Grocery Store, 405 S Linden Ave, Alliance, OH 44601, with no coordinates. StarkFresh announced it would cease operations by 2025-09-01. Those closed stores are not written as current pantries, and grocery titles are not relabeled as pantries.

**StreetFoodFinder.** Requests to `https://streetfoodfinder.com/v3/c/oh/akron?tab=vendors` and the Canton page receive a Cloudflare "Just a moment" challenge (HTTP 403, or HTTP 200 with the same challenge page), including from headless Chrome. No schedule JSON is returned, so the sync does not write a snapshot and does not invent vendors. A reader that cleared the challenge on 2026-12-17 saw "No vendors match your filters" on the Canton page. The Akron page listed stops, including Akron, Cuyahoga Falls, and Hartville, with venue names and times but no coordinates. Stops without coordinates are not placed on the map.

Normalized fields the card depends on live on `FoodSource` in `src/types/food-source.ts`: kind, location, schedule, access requirements, phone, and optional appointment URL. Unknown requirements stay `null` or empty. The pipeline does not fill them in.

## Folder structure

```
index.html                      Dev-server page
vite.config.ts                  Vite config, including POST /api/feedback
src/
  main.tsx                      Mounts the app
  app/App.tsx                   Composes the picker, radius, map, and card
  components/
    CountyPicker.tsx            Active counties
    FoodMap.tsx                 Leaflet map of the current county filter
    PantryList.tsx              Scan list with date filters and sort options
    ViewToggle.tsx              Map / List switch
    LocationControl.tsx         Use my location, with a denied/unavailable fallback
    AlertRadiusControl.tsx      1–20 mile slider, caller supplies the default of 5
    PantryDetailCard.tsx        Hours, requirements, phone, appointment, report control
    PrivateIssueReportForm.tsx  Private issue form; submissions are not shown publicly
  dev/
    report-preview.ts           Development-only listing for opening the report form
  feedback/
    types.ts                    PrivateIssueReport, FeedbackAuthority, IssueCategory
    authorities.ts              Source and county to overseeing authority
    validate.ts                 Form checks; public ratings and comments are rejected
    format-message.ts           Private email payload
    transport.ts                FeedbackDeliveryTransport and SMTP settings
    handle-feedback.ts          POST /api/feedback
    submit.ts                   Browser submit helper
  server/
    feedback-api-plugin.ts      Vite middleware for POST /api/feedback
  config/
    counties.ts                 Stark and Summit, plus the shape for the next county
    alert-radius.ts             1–20 miles, default 5
  format/                       Card text for hours, phone links, and requirements
  geo/                          Miles between points, the radius filter, and county outlines
  sources/                      Three live adapters and seven stubs, plus the registry
  store/                        JSON snapshot store
  sync/                         Daily pipeline, record checks, and `npm run sync`
  types/food-source.ts          FoodSource, kinds, and source ids
public/data/snapshots.json      County-and-source snapshots written by sync
```

## Scripts

```bash
npm install
npm run typecheck
npm test
npm run sync
npm run dev
npm run build
```

Node.js 22 or newer. `npm test` runs the unit tests for counties, the radius, record validation, the source parsers, the snapshot store, private-issue routing, and the feedback handler's refusal to keep a public report. Parser tests use recorded fixtures and do not call the live directories. `npm run sync` fetches the live sources, writes `public/data/snapshots.json`, and prints one line per county and source. `npm run dev` loads that snapshot: the county picker, the radius slider, the Map / List toggle, and a private issue report on the detail card. Add `?reportPreview=1` to open the form against the development-only listing. `npm run build` typechecks and writes a production bundle.

Mailbox addresses and SMTP settings stay in the environment. Private issue reports are delivered through the configured transport and are not stored. The other seven source adapters are still stubs.
