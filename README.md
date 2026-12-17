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

The picker offers every county with `status: "active"`. At launch that is Stark County and Summit County. Choosing a county clears the open detail card and limits the map to that county's snapshot.

### Daily-updated map

Pins are food pantries, food banks, street carts, and mobile food vendors. Producer points from the Ohio Local Food Producers feed are stored as `local_producer` and stay off this map until a producer layer exists.

The basemap is not connected yet. `FoodMap` renders one button per pin so a click still opens the detail card. A tile library can replace the list later without changing `FoodSource`.

### Alert radius

A person chooses an integer radius from **1 to 20 miles**. The default is **5 miles**.

The radius is applied when the map is read, against the device location, using great-circle miles. Changing it does not refetch the directories. Until a location is shared, the control still shows the selected radius and the map waits.

### Pantry detail card

Clicking a pin opens a card for that place:

- **Date and hours.** A weekly pantry shows weekdays and a clock span. A cart or a one-day distribution shows the calendar date and time. If the source only published wording such as "until food runs out", that wording is shown. If the source published no hours, the card says so.
- **Requirements.** Residency, ZIP code limits, whether church-service attendance is required, identification notes, and letter-of-proxy notes. Each line appears only when that source published it.
- **Phone.** The published number is a `tel:` link so a phone can dial it. When the source published no number, the card says so.
- **Appointment.** A "Book an appointment" link is rendered only when the record has an `http` or `https` scheduling URL. Sites that do not offer online self-scheduling get no button.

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

In development, `http://localhost:5173/?reportPreview=1` opens one labeled preview listing so the form can be tried before a sync store is connected. That listing is not a published food source, and production builds omit it.

## Approved data sources

Each source has an adapter under `src/sources/`. Adapters in this scaffold refuse to return records. They name the feed and, where a future implementation will need a base URL, the environment variable that will hold it. No URL values or credentials are stored in the repo.

| Source | What it contributes | Counties | Adapter |
| --- | --- | --- | --- |
| Ohio 211 Database | Statewide 211 human-services listings, filtered to the county being synced | Stark, Summit | `ohio-211` |
| United Way 211 (Summit & Medina / Greater Stark County) | Regional 211 records in Open Referral / HSDS shape. Medina rows stay out until Medina is added as a county | Stark, Summit | `united-way-211` |
| USDA Food Pantry Locator / Food & Nutrition Service directories | Federal pantry and nutrition-site directories | Stark, Summit | `usda-fns` |
| Feeding America local partner lists | Partners anchored by the Akron-Canton Regional Foodbank (600+ partner pantries and meal sites) | Stark, Summit | `feeding-america` |
| Stark County Hunger Task Force | Stark County hunger-relief sites | Stark | `stark-hunger-task-force` |
| StarkFresh | Stark County local food access programs | Stark | `starkfresh` |
| StreetFoodFinder | Canton and other Ohio mobile food vendor schedules, with dated stops | Stark, Summit | `street-food-finder` |
| Stark County Health Department MFSO registry | Licensed mobile food service operations | Stark | `stark-county-health-mfso` |
| Summit County Public Health MFSO registry | Licensed mobile food service operations | Summit | `summit-county-public-health-mfso` |
| Ohio Local Food Producers ArcGIS FeatureServer | Producer points, stored as `local_producer` | Stark, Summit | `ohio-local-food-producers` |

Public pages linked from the adapters today: [211](https://www.211.org/), [Open Referral](https://openreferral.org/), [USDA FNS](https://www.fns.usda.gov/), [Feeding America](https://www.feedingamerica.org/), [StreetFoodFinder](https://streetfoodfinder.com/), and [Summit County Public Health](https://www.scph.org/). Other organizations are named on their adapters and still need a pinned public URL when that feed is wired.

Environment variable names, still unset:

| Variable | Adapter |
| --- | --- |
| `OHIO_211_API_BASE_URL` | Ohio 211 |
| `UNITED_WAY_211_HSDS_BASE_URL` | United Way 211 HSDS |
| `USDA_FNS_API_BASE_URL` | USDA FNS |
| `FEEDING_AMERICA_PARTNER_FEED_URL` | Feeding America partners |
| `STREET_FOOD_FINDER_BASE_URL` | StreetFoodFinder |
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
    FoodMap.tsx                 Pin list for the selected county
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
  geo/                          Miles between points, and the radius filter
  sources/                      One adapter stub per approved feed, plus the registry
  store/                        Snapshot store interface the sync writes through
  sync/                         Daily pipeline and record checks
  types/food-source.ts          FoodSource, kinds, and source ids
```

## Scripts

```bash
npm install
npm run typecheck
npm test
npm run dev
```

Node.js 22 or newer. `npm test` runs the unit tests for counties, the radius, record validation, the sync's refusal to invent rows, private-issue routing, and the feedback handler's refusal to keep a public report. `npm run dev` opens the shell: the county picker, the radius slider, and an empty map. Add `?reportPreview=1` to open the private issue form against the development-only listing.

## Scaffold limits

This repository is the typed starter. It contains no pantry dataset and no credentials. Mailbox addresses and SMTP settings stay in the environment. `App` passes an empty source list until a `FoodSourceStore` is connected. `FoodMap` has no tile provider and does not request device location yet. Private issue reports are delivered through the configured transport and are not stored. Wiring the map tiles, device location, and each adapter against its public feed is the next layer on top of this model.
