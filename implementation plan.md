# Blanket Run · Winter Crisis Command Center

**Implementation handoff for Neon** · Frontend plan · December 2026

> Add one page to the existing Blanket Run app. In the first ten seconds a Delhi shelter coordinator should be able to see which shelter needs attention, what is missing, and which collection point has matching stock. From there, let them open the existing workflow. Keep the illustrated winter village, the existing accounts and the dispatch rules intact.

## 1. Scope and starting point

Build **Winter Crisis Command Center** at `/command-center`. Use **Command Center** in navigation. Keep Home as the landing page. Live Map remains the place to browse all locations. Impact Wall tells the delivery history. This page connects current needs to available supplies and gives coordinators a clear next step.

**Proposed v1 decisions** (new product choices, isolated for easy revision)

- Give `ADMIN`, `SHELTER_COORD` and `COLLECTION_ADMIN` a citywide read-only view. Both shelter and collection teams need to see the other side of dispatch. Keep the current volunteer navigation. Use a single `canViewCommandCenter(role)` helper for the link and route.
- Use the existing authenticated reads, polling and shared types. Keep writes on their current pages with their current permission checks. No new service, database, schema, notification stream, AI endpoint, UI kit or charting dependency.
- Represent risk through **reported open needs, urgency and forecast conditions**. The current API cannot establish shelter depletion times, people at risk, driver GPS positions, volunteer availability or guaranteed delivery times. Leave those claims out.

### Start from the right version

Give Neon the **current working tree** alongside this file. At handoff, local changes include the account switcher, notification bell, Cognito support and the impact API. A checkout of an older commit can miss these. Include relevant new source files, exclude secrets and local environment files, and preserve unrelated edits. If these imports are missing, reconcile the source snapshot before coding.

1. Follow [local setup](README.md) with Node 20+ and DynamoDB Local. Use `npm.cmd run dev` from the root on Windows. The web app runs on `http://localhost:5173` and the API on `http://localhost:3001`. Preserve existing demo data.
2. Capture **before** screenshots of Home, Pickup Board, Live Map, Shelters and Impact Wall at 1440 and 375 CSS pixels, with the mobile menu open and closed. Check the existing surge banner and account controls. These are the visual references for review.
3. Read [main.tsx](frontend/src/main.tsx), [App.tsx](frontend/src/App.tsx), [Layout.tsx](frontend/src/components/Layout.tsx), [AuthContext.tsx](frontend/src/context/AuthContext.tsx) and [api.ts](frontend/src/api.ts). The stack is Vite, React 18, TypeScript, React Router 6, TanStack Query 5, Tailwind 3 and React Leaflet 4. Use the installed packages.

## 2. Match the current frontend

| Existing reference | Carry forward |
| --- | --- |
| [Layout](frontend/src/components/Layout.tsx) | A fixed snowy landscape sits behind an ivory masthead. The folded blanket logo, line icons, active underline, account switcher, bell and hanging festive lights belong to the shared shell. Keep the surge strip, skip link, keyed page entrance, main and footer exactly once. |
| [Home](frontend/src/pages/HomePage.tsx) and [WinterNeighborhoodScene](frontend/src/components/illustrations/WinterNeighborhoodScene.tsx) | “A little warmth goes a long way.” sits over the full-width animated village. Leave the large scene, moving van, smoke and pointer motion on Home. Borrow the village label, warm windows and hand-drawn silhouettes at a smaller scale. |
| [Impact Wall](frontend/src/pages/ImpactPage.tsx) | Use the dusk sky, snowflake accents, amber light and illustrated houses of `.impact-sky` for a **short** heading band. Use a left-aligned operational headline with a small scene on the right. |
| [Pickup Board](frontend/src/pages/PickupsPage.tsx) | Reuse the six-choice `.selector` interaction, its `--choice` indicator, `aria-pressed` and the pastel fabric colors. Copy its mobile behavior. Use stitched edges and the garment SVGs on the supply rows. |
| [Live Map](frontend/src/pages/MapPage.tsx) and [Shelters](frontend/src/pages/SheltersPage.tsx) | Preserve the rounded Leaflet frame, illustrated pins, place cards, shelter buildings, badge wording, active selection and detail links. Keep paper panels with soft borders and `shadow-storybook`. |

**Style sources** — [Tailwind theme](frontend/tailwind.config.js), [base styles](frontend/src/index.css) and [winter overrides](frontend/src/winter.css), loaded in that order after Leaflet styles. Scope new rules under `.command-center` in `winter.css`. Avoid global changes to `.hero`, `.routes`, `.selector`, `.impact-sky` and Leaflet.

- Use Fraunces / Georgia for headings and Plus Jakarta Sans for labels, body and figures. Match interior headings with `font-display text-2xl sm:text-3xl font-bold`. Use tabular numerals for changing quantities. Preserve the Home-only italic display treatment.
- Reuse midnight `#14283f`, shell ink `#162e46`, ivory `#fff8ed`, pine `#285c4d`, frost `#dcecf5`, cranberry `#b83a46` and amber gold `#e8ae52`. Let pine mean available, cranberry mean urgent or missing, amber mean watch. Pair color with text and symbols.
- Put `data-kind` on each supply row to inherit `--cloth` and `--thread`. In shared category order the pairs are blanket `#f7d6cd / #903849`, jacket `#d0e9dc / #205751`, sweater `#ffe4b9 / #8b4a27`, socks `#d8e8f9 / #335179` and woollen cap `#eadbf0 / #733b63`. Use the variables directly.
- Use existing SVGs from [Winter](frontend/src/components/illustrations/Winter.tsx), [Building](frontend/src/components/illustrations/Building.tsx), [WinterIcons](frontend/src/components/illustrations/WinterIcons.tsx) and [MotionPrimitives](frontend/src/components/illustrations/MotionPrimitives.tsx). Combine a lit `Pine`, one `Building` and `AmbientGlow` in the heading. Keep decorative art hidden from assistive technology. No generated images, emoji icons, second full-page snowfall, dashboard sidebar, dark console or new brand.
- Preserve the interior `max-w-6xl px-3 sm:px-6 py-6` main. Use `space-y-5`, `gap-5` and paper surfaces with `rounded-2xl` or `rounded-3xl` and `p-4 sm:p-5`. Use the existing route transition and reduced-motion conventions. Never replay an entrance or count from zero on a poll.

## 3. Screen design and interaction

### Desktop at 1024 px and up

```text
 Existing surge strip, masthead, navigation, account and lights
 ┌───────────────────────────────────────────────────────────────────┐
 │ ❄ Delhi Night Shelter Network      Updated 8:42 pm IST   Refresh  │
 │ Winter Crisis Command Center                       [lit chalet]   │
 │ {Briefing based on real needs}              Review top need →     │
 └───────────────────────────────────────────────────────────────────┘
 ┌─────────────────── Delhi now · citywide ──────────────────────────┐
 │ Urgent shelters  │ Items needed  │ Available  │ Items in transit  │
 └───────────────────────────────────────────────────────────────────┘
 Explore needs    [All] [Blankets] [Jackets] [Sweaters] [Socks] [Caps]
 [Urgent only] [Cold Night only]   [Show weather]       Clear filters
 ┌─────────── Delhi needs · 7 columns ──────┐ ┌── Priority · 5 ─────┐
 │                                          │ │ Shelter + area      │
 │       Existing Delhi map with rings      │ │ Need, badges, age   │
 │       and collection point pins          │ │ Matching stock      │
 │                                          │ │ View shelter →      │
 │       Legend and attribution             │ │ Next shelter …      │
 └──────────────────────────────────────────┘ └─────────────────────┘
 ┌─────────── Supply and demand · Delhi · all categories ────────────┐
 │ Garment    Available    Open need    Gap    Reserved    In transit│
 │ Five fabric rows with paired bars, exact quantities and links     │
 └───────────────────────────────────────────────────────────────────┘
 ┌──── Dispatch exceptions + active volunteers ────┐ ┌─ Activity ───┐
 └──────────────────────────────────────────────────┘ └──────────────┘
 Delivered to date · {items}                            Impact Wall →
 Existing footer
```

The clock in this sketch is illustrative. Render timestamps and quantities from data only.

### What happens on the page

1. **Briefing.** Keep the heading band around 150–180 px tall on desktop. Generate one or two plain sentences from the top citywide queue entry and the largest positive category gap. Example with test data only — “Asha still needs 9 blankets. Delhi’s collection points have 6 blankets available, leaving a gap of 3.” Use shared quantity formatting. Suppress unavailable clauses. “Review top need” resets local filters, selects the first shelter and focuses its entry. Hide this action if there is no open need.
2. **Citywide strip.** Use one connected paper band with stitched dividers. Count distinct urgent shelters, positive open items, available items and items in transit. Keep these, the briefing, supply rows, activity and impact totals citywide. Label the filter area “Explore needs” so its scope is clear.
3. **Map and priority list.** Start with All, both “only” toggles off and weather visible. Category and urgency filter requests first. Cold Night restricts them to matching shelters. Combine filters with AND. Group by shelter and show the filtered shelter count. Keep collection points with positive available stock in the selected category visible, or any category for All. “Show weather” controls the weather markings on the map only. Keep weather in ranking and list badges. Clear filters returns to defaults.
4. **Shelter entry.** Show `Building`, name, area, `UrgencyChip` with original and effective urgency, `SurgeBadge`, open quantities by category and age of the leading request. Expand the selected entry to show [RequestProgressBar](frontend/src/components/RequestProgressBar.tsx) for each matching request and matching collection points ordered by available quantity, then name. Show up to two per category, with exact stock. Use separate focusable selection buttons and links. Label partial coverage honestly.
5. **Follow through.** “View shelter” opens `/shelters/:id`. A stock match opens `/collection-points/:id`. “See pickups” opens `/pickups?category=BLANKET` with the actual category enum. Each destination owns its actions. Avoid unsupported request, shelter or hub query parameters. Keep `/my` personal to the signed-in user.
6. **Supply and demand.** Always show five rows, each with `CategoryIllustration` and exact counts. Compare available and open with two labelled bars sharing one scale across the five rows. Use `max(1, ...availableValues, ...openValues)` as denominator. Put “Short by N” or “No citywide gap” alongside the values. A row's “Explore” button selects its category, clears both restrictions and focuses the results heading.
7. **Dispatch and activity.** Show reroutes first, then claimed bundles awaiting a destination. List category, quantity and known hub or shelter links. Use plain text for volunteer counts and the latest eight activity summaries with `formatRelativeAge` when `createdAt` is present. End with delivered items to date and a link to `/impact`.

### Mobile and accessibility

Below 1024 px, stack the priority list before the map. At 375 px collapse the heading artwork, wrap the title, use a 2 × 2 strip, keep the category controls readable, and turn each supply row into a labelled stacked card. Show the first three entries and a “Show all” control on small screens. Reveal any selected entry automatically. Use a 280 px map on phones and 420 px on desktop. No page-level horizontal scrolling or fixed-height text clipping.

Keep a keyboard path for every map action through the list and stock links. Use semantic headings, visible focus, 44 px touch targets, pressed states and a single polite status region for manual refresh or a disappearing selection. Respect reduced motion for map pans, bars and counters. Keep polling silent.

## 4. Data contract

Use [shared entities](packages/shared/src/entities.ts), [response types](packages/shared/src/api.ts) and [enums](packages/shared/src/enums.ts) from `@blanket-run/shared`. Follow [HomePage](frontend/src/pages/HomePage.tsx) for the query families. For this page use `scope = authMode === 'dev' ? devUserId : 'cognito:' + user.userId` after auth resolves. Mount the data component only for an eligible user and key it by scope. Keep the global surge query in App.

| Source via `api` | Query key | Interval | Purpose |
| --- | --- | --- | --- |
| `getLocations()` | `['locations', 'ALL', scope]` | On mount, focus and manual refresh | Names, types, area and coordinates |
| `getRequests({ status: 'OPEN' })` | `['requests', 'OPEN', scope]` | 15 s | Open items, reservations and effective urgency |
| `getInventorySummary()` | `['inventory-summary', scope]` | 15 s | Available quantities at each hub |
| `getBundles({ status: 'CLAIMED' })` | `['bundles', 'CLAIMED', scope]` | 15 s | Claims, waiting destinations and reroutes |
| `getBundles({ status: 'IN_TRANSIT' })` | `['bundles', 'IN_TRANSIT', scope]` | 15 s | Moving items, reroutes and volunteer IDs |
| `getActivity(8)` | `['activity', scope]` | 15 s | Latest dispatch events |
| `getImpact()` | `['impact', scope]` | 10 s | Server-calculated delivered total |
| `getSurge()` | `['surge']` | 15 s, already in App | Pass `surgeByShelter` and query loading, error, update time and refetch to the page |

Use independent queries so one failure leaves useful sections standing. Derive all joins in memory. Avoid per-location requests, additional timers and new reads on other pages.

### Calculation rules for the pure view model

| Display | Rule |
| --- | --- |
| Open items | For each `OPEN` request calculate `remaining = Math.max(0, qtyOpen)`. Sum after clamping each row. `qtyOpen` already accounts for delivered and reserved items. Only positive rows enter the queue. |
| Urgent shelters | Count distinct `shelterId` with positive remaining and `(effectiveUrgency ?? urgency) === 'HIGH'`. Show uncovered quantities even on partially reserved requests. A shelter with a weather alert alone contributes no demand. |
| Weather | Join `SurgeInfo.locationId` to `shelterId`. Use `level` and `Math.round(overrideMinC ?? forecastMinC)`. Mark overrides, show source and `fetchedAt` on expansion. Missing weather stays unknown. Never recompute escalation from temperature. |
| Priority | Group positive rows by shelter. Sort groups by highest effective urgency using `URGENCY_WEIGHTS`, then Cold Night, Watch, None, unknown, then more open items, oldest open request and finally shelter ID. Within a group lead with highest urgency, largest remaining, oldest, then request ID. Explain the order in a short list caption. |
| Available and gap | For each `CATEGORIES` entry sum `cp.byCategory[category]?.qty ?? 0` across a successful inventory result. Gap is `max(0, openForCategory - availableForCategory)`. A surplus of socks cannot cover blankets. A match is a stock lead, never a reservation. Break equal gap ties by shared category order. |
| Reserved and moving | Sum `qtyReserved` across **all** open requests, including fully reserved ones. Sum `qty` for `IN_TRANSIT` bundles. A moving bundle may also be reserved. Keep the columns separate and never add them together or subtract either from remaining. |
| Dispatch exceptions | Merge claimed and in-transit by `bundleId`, preferring later `updatedAt` and transit on ties. Count `rerouteNeeded` once. “Awaiting destination” requires `CLAIMED`, no `requestId` and no reroute flag. Use bundle units here. |
| Volunteer activity | Count distinct nonempty `claimedBy` IDs on the merged active bundles. Label “Volunteers with active bundles”. Use `activityId ?? sk` for event keys. No online status or inferred locations. |
| Delivered | Use `ImpactSummary.totalItemsDelivered`. The [impact route](backend/src/routes/impact.ts) accounts for `receivedQty ?? qty`. Its `activeVolunteers` covers historical deliveries and `recentDeliveries` is capped. Keep both out of current counts. |

### Loading, freshness and failure

- Use [shared UI](frontend/src/components/ui.tsx) for `SkeletonList`, `ErrorAlert` and `EmptyState`. Only show zero after a successful response. A missing input makes dependent figures unavailable. Never show a zero gap, “all covered” or “no stock” because a request failed.
- Show the oldest successful `dataUpdatedAt` among current operational inputs in IST, separate from the forecast observation time. Exclude static locations, activity and historical impact from this clock. Flag a failed refresh or operational data older than 45 s as stale. Keep prior values visibly marked. A first-load failure gets a local retry. “Refresh” refetches these page sources and parent surge once, with no concurrent repeat.
- On requests failure with no data, show an unavailable queue and omit shelter pins. On inventory failure omit hub pins and stock comparisons. If weather is absent, disable the Cold Night filter and show the remaining requests with an explanation. If locations or tiles fail, keep the list and links usable with name or ID fallbacks. Distinguish “No outstanding needs reported” from “No matches for these filters” with a clear reset action.

## 5. Implementation order

- [ ] **Route and permissions.** Add `frontend/src/pages/CommandCenterPage.tsx` as a sibling of `/map` under the existing `Layout` in `App.tsx`. While `useAuth().isLoading`, wait. If signed out, use the existing sign-in flow. For an ineligible role redirect home with `replace`, including on account switch. Keep the API's existing authorization. Hiding this view is a UI choice and creates no server-side access boundary.
- [ ] **Navigation.** In `Layout.tsx` place Command Center after Live Map. Today `NAV_ITEMS` and `icons[i]` are parallel lists. Pair the paths with their items **before** filtering, add one matching 24-unit outline icon and use the same visible array for the menu title and links. Verify the heart still belongs to Impact Wall. Preserve Escape, focus return, active underline and menu close. Check the 1320, 1099 and 820 px breakpoints. If cramped, apply the existing wrapped header layout earlier for the eight-link variant only.
- [ ] **Data first.** Add `frontend/src/lib/commandCenter.ts` for pure grouping, ranking, totals, filters and briefing. Write `frontend/test/commandCenter.test.ts` alongside the logic. Keep partial availability explicit. Add `frontend/src/hooks/useCommandCenter.ts` for queries, refetch and memoized derived values. Avoid copying server results to local state.
- [ ] **View.** Compose `Briefing`, `NeedsExplorer`, `SupplyLedger` and `DispatchActivity` under `frontend/src/components/command-center/`. Keep filter state, selected location ID and expanded entries in the page. Use stable IDs across refreshes. Clear a selection that disappears and announce it once. Preserve focus and scroll when order changes.
- [ ] **Map.** Use the lazy [MapPanel](frontend/src/components/map/MapPanel.tsx) with `locations`, `summaryByCp`, `requestsByShelter`, `surgeByShelter`, `selectedLocationId`, `onSelectLocation` and `heightClass`. Pass only matching shelters and stocked hubs. For a category filter, project hub popup totals and category entries to that category without mutating cached data. Keep popup links and OpenStreetMap attribution.
- [ ] **Shortage overlay.** Add an optional `needByShelter?: ReadonlyMap<string, number>` to [DelhiMapCanvas](frontend/src/components/map/DelhiMapCanvas.tsx). Render non-interactive Leaflet `CircleMarker` rings beneath matching pins. Example radii are 18 px for 1–9, 26 px for 10–24 and 34 px for 25+ open items. Include a labelled legend. Use a distinct weather symbol for Watch or Cold Night when enabled. Keep current [marker art](frontend/src/components/map/MapMarkers.ts) and default behavior for Home and Live Map. Do not imply measured conditions between shelters.
- [ ] **Synchronize.** Selecting a shelter pin reveals its entry. Selecting an entry pans via the existing viewport controller. A hub pin shows its stock popup. No automatic jump to the top-ranked shelter every poll. Use the same filtered request set for pins, popups and list. Keep weather toggle changes separate from demand and priority.
- [ ] **Polish and verify.** Finish responsive and reduced-motion styles, compare before and after screenshots, then run the checks below. Deliver the changed-file list, test results, role matrix and screenshots with the implementation.

## 6. Acceptance tests and demo

### Fixed test case for Neon

Use test fixtures only. Give Asha a High request for 20 blankets with 7 delivered, 4 reserved and 9 open. Add a second High request there with zero open and no reservations, a separate overdelivered row elsewhere with negative open and no reservations and 6 available blankets across two hubs. Put the 4 reserved blankets in transit. Add abundant socks.

**Expected** — one urgent shelter, 9 open blankets, 6 available blankets, a gap of 3, 4 reserved and 4 in transit. The extra socks and nonpositive rows leave the blanket gap unchanged. Make the second row positive and confirm Asha still counts once. Test Watch separately and add a Cold Night override of 0°C to catch truthiness bugs. Test ties, escalation, a duplicate bundle crossing polls, one volunteer with two bundles, a reroute without a request, missing responses and an empty successful result.

### Run from the repository root

```powershell
npm.cmd test -- frontend/test/commandCenter.test.ts
npm.cmd run typecheck
npm.cmd run lint
npm.cmd --prefix frontend run build
```

The [Vitest config](vitest.config.ts) already includes `frontend/test/**/*.test.ts` in Node. Keep the model tests free of browser imports. If running the full integration suite, use disposable local DynamoDB tables with a unique `TABLE_PREFIX` and `DYNAMODB_ENDPOINT=http://localhost:8000`. Some tests clear tables. Preserve the demo dataset.

### Browser sign-off

- [ ] In dev mode `root`, `sunita` and `meera` see the page. `priya` sees the original seven links and cannot enter via a pasted URL. Switching from root to Priya clears the view immediately. Check signed-out and Cognito behavior where configured. Confirm Sunita can only manage her assigned shelter and Meera her assigned hub.
- [ ] At 375, 820, 1024, 1100, 1320 and 1440 px verify masthead, bell, switcher, surge banner, long names, controls, map attribution, labels and keyboard navigation. Check zoom and reduced motion. Compare existing pages against the baseline.
- [ ] Confirm Home, Pickup Board, My Deliveries, hub intake, shelter receipts, Live Map, Impact Wall, notifications and the admin surge controls retain their previous behavior. Inspect the network panel for one global surge poll, no redundant per-pin fetches and no Command Center mutations.
- [ ] Fail inventory, weather, locations and map tiles independently. Confirm useful data stays visible, stale values are labelled, retry works and changing filters never changes the citywide strip.

### 60-second Winter Hacks walkthrough

1. Open as Root on isolated demo data. Prepare a positive need at Asha (`sh-asha`) and use the existing 4°C Home surge control for that shelter. Show the override label and the resulting priority on Command Center.
2. Choose “Review top need”. Show the highlighted shelter, its remaining quantity and the matching hub. Explain any category gap using the five supply rows.
3. In a separate volunteer session, use the normal Pickup Board to claim and assign a matching bundle. After the next refresh, show the reservation and reduced open need. Pick it up to show transit without reducing open need twice.
4. Complete the delivery through My Deliveries. Show the activity entry and updated delivered total, then open Impact Wall. Restore the demo override after the walkthrough.

**Done when** a coordinator can explain the top priority, the remaining quantity and the next available action from one screen, and the existing winter village and dispatch workflows still behave as before.
