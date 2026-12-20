# Kambal — project overview

**Kambal coordinates winter donations from collection to confirmed receipt.** The Winter Hacks 2026 project connects donation hubs, volunteers and night shelters in Delhi and Hyderabad. It helps an NGO find uncovered needs, decide which supplies to send, and redirect a trip when a shelter’s needs change.

Kambal tracks **blankets, jackets, sweaters, pairs of socks and woollen caps**. A *bundle* is a packed quantity of one category at one hub. A *request* is a shelter’s target for one category. A volunteer claims a whole bundle and chooses a matching request. The shelter confirms how many items arrived.

[Run locally](README.md) · [Command Center guide](docs/COMMAND_CENTER.md) · [Design decisions](docs/DECISIONS.md)

## Where to start

The app links below open a local instance at `http://localhost:5173`. In development, select **Root** at the bottom of the sidebar for the full feature tour. Select **Priya** to see the volunteer experience.

| I want to… | Start here |
| --- | --- |
| Find donation stock or see the shortage heatmap | [Home](http://localhost:5173/) → **Live Winter Neighborhood Map** or [Live Map](http://localhost:5173/map) |
| See Hyderabad destinations | [Switch city](#city-boundaries) → **Hyderabad** → [All locations](http://localhost:5173/map) |
| Coordinate a shift or find shelters running low | [Winter Crisis Command Center](#winter-crisis-command-center) |
| Model a colder night without editing records | [Cold Wave Simulator](#cold-wave-simulator) |
| Compare trips and invite volunteers | [Smart Dispatch Optimizer](#smart-dispatch-optimizer) |
| Ask about stock, weather or deliveries | [Kambal Saathi](#kambal-saathi) in the top bar |
| Log a photo donation or post a shelter need | [Intake and shelter requests](#intake-and-shelter-requests) |
| Take a trip and change its destination | [Delivery and rerouting](#delivery-and-rerouting) |
| Verify a pickup or receipt | [QR handoffs](#qr-handoffs) |
| Review deliveries and corrections | [Impact Wall and replay](#impact-wall-and-replay) |
| Run a demo with several roles | [Delhi shipment](#follow-a-shipment) or [Hyderabad reroute](#try-a-live-reroute-in-hyderabad) |
| Check operational settings and test coverage | [System and verification scope](#system-and-verification-scope) |

## Who can do what

| Role | Local accounts and assignments | Permissions |
| --- | --- | --- |
| Volunteer · `VOLUNTEER` | Priya, Aarav, Kabir | Claim stock, choose destinations and manage their own trips, releases and handoffs. |
| Hub staff · `COLLECTION_ADMIN` | Meera at Karol Bagh, Dev at Saket, Ananya at Begumpet | Log and review donations, cancel available bundles and show pickup codes at assigned hubs. |
| Shelter staff · `SHELTER_COORD` | Sunita at Asha, Imran at Roshni, Fatima at Sahara Night Home, Kiran at Sneha | Post and edit needs, report stock and confirm receipts at assigned shelters. |
| Administrator · `ADMIN` | Root | Manage every location, claim and deliver as Root, override weather, run claim sweeps and check inventory consistency. |

Everyone can browse hubs, shelters, pickups, maps and impact, and ask Saathi questions. The three staff roles can also open the Command Center, preview citywide plans, approve suggested trips and monitor dispatches. A volunteer opening `/command-center` returns to Home. A coordinator’s citywide view does not grant editing rights at other locations. The API checks permissions on writes.

### Navigation, appearance and account controls

- **Sidebar.** Expand it for icons and labels or collapse it for icons with tooltips. The selected page stays highlighted. The profile initial expands account controls. Small screens use a drawer, with city, theme, Saathi and notifications accessible in the header.
- **Accounts.** The local switcher lets you try multiple roles. Two tabs can keep different development users, which is useful for handoffs. With Cognito enabled, sign-in determines identity and access. The development switcher is unavailable.
- **Theme.** First visit follows the system setting. Light mode uses pale winter backgrounds and pine accents. Dark mode uses near-black panels, golden sidebar text and controls, illuminated homes and moonlit scenes. The browser remembers theme, city and sidebar width preference.
- **Visual and accessibility features.** The folded-blanket logo and favicon, page-specific titles, festive lights, snowfall, illustrated hubs, shelters and delivery van carry through the app. Keyboard users can skip to content, navigate the map directory and use labelled controls. Reduced-motion preferences limit animation and automatic playback.
- **Notifications.** The bell shows personal alerts across cities, including reroutes, expired claims, receipt confirmations, Cold Night alerts and dispatch invitations. Open the bell to mark alerts read individually. Escape closes the panel and returns focus. Short messages also report successful actions and conflicts.

## City boundaries

Choose a city in the sidebar or mobile drawer. Delhi is the default unless configured otherwise. The selected city changes Home totals, available bundles, hubs, requests, map positions and pins, weather, planning, activity and impact. The following are demonstration locations near real neighborhoods.

| Seed data | Delhi | Hyderabad |
| --- | --- | --- |
| Collection points | Karol Bagh Point, Lajpat Nagar Point, Saket Point, Connaught Place Point | Begumpet Point, Abids Winter Hub, Mehdipatnam Point |
| Shelters | Asha Night Shelter, Roshni Basera, Sahara Rain Basera, Umeed Shelter, Naya Savera Home | Sahara Night Home, Sneha Shelter, Noor Night Shelter, Aasra Family Home |
| Starting inventory | 14 bundles and 8 requests | 9 bundles and 8 requests |
| Source | [Delhi seed](data/seed.json) | [Hyderabad seed](data/hyderabad.json) |

**My Deliveries and notifications follow the person across cities.** Switching to Delhi mid-trip leaves a Hyderabad claim accessible. Its matches still come from Hyderabad. The API checks the bundle, origin hub, request and shelter before reserving inventory. Historical rows without a city belong to Delhi.

**If pins seem to be missing**, check the selected city and choose **All Locations** on Live Map. A fresh Hyderabad seed shows seven locations, including four shelters. An older Delhi-only local database can receive the Hyderabad dataset with `npm run db:hyderabad`. The command refuses duplicate demo locations. Avoid resetting a populated database to add a city.

## Page and control directory

| Page | What you can do |
| --- | --- |
| [Home](http://localhost:5173/) | Review city statistics, jump to available stock by category, open assigned locations, resume personal trips, respond to reroute prompts and read the Live Dispatch Feed. |
| [Pickup Board](http://localhost:5173/pickups) | Filter available bundles by category and hub. Compare quantity, notes, opening hours and time listed. Claim a bundle or review a staff suggestion. [Example filtered board](http://localhost:5173/pickups?category=BLANKET&hub=cp-karol-bagh). |
| [My Deliveries](http://localhost:5173/my) | See active and completed trips across cities, claim time remaining, illustrated progress, pickup and destination details, reassignment prompts and digital receipts. |
| [Live Delivery](http://localhost:5173/live) | Preview a bundle or follow a selected trip on a map. Compare the animated route to the recorded dispatch status and milestone timeline. |
| [Collection Points](http://localhost:5173/collection-points) | Browse hubs and stock or choose **View Hubs on Map**. Open a hub at `/collection-points/:id` for contacts, hours, category counts, bundle history, filtered pickups and intake controls. |
| [Shelters](http://localhost:5173/shelters) | Compare needs, weather badges, hours and contacts or choose **View Shelters on Map**. Open `/shelters/:id` for request progress, stock reports and receipts. |
| [Live Map](http://localhost:5173/map) | Filter hubs, night shelters or urgent shelters, switch heatmap shading on or off, focus a location from its directory card and open its details. |
| [Command Center](http://localhost:5173/command-center) | Staff can assess shortages, forecast risk, compare supply and demand, plan dispatches and review exceptions. |
| [Impact Wall](http://localhost:5173/impact) | Review delivered items, completed runs, shelters reached, volunteer participation, confirmed receipts and a replay of recent trips. |

### Reading Home and the maps

Home counts **Available Items** in unclaimed bundles and **Open Shelter Needs** in individual items. **Citywide Active Deliveries** counts claimed and in-transit bundles. **Urgent Requests** counts high-priority requests with remaining demand. One shelter can have several requests. The separate personal trip card covers the signed-in user’s work across cities.

Find **Live Winter Neighborhood Map** below the category cards. The **Shortage heatmap** switch and scale sit beneath the map. Heat is on by default. Nearby open quantities contribute to a shared gradient from 0 to 45+ items. For exact counts, choose **Full Map** and inspect a shelter. The preview preserves the chosen heatmap setting when opening the full view.

Pine gift pins identify hubs. House pins identify shelters, with urgent cases highlighted. Use [Night Shelters](http://localhost:5173/map?view=SHELTER), [Urgent Shelters](http://localhost:5173/map?view=URGENT) or [Pins only](http://localhost:5173/map?layer=pins) for a narrower view. The [collection point view](http://localhost:5173/map?view=COLLECTION_POINT) omits shelter shading. The map distinguishes no open needs from loading, unavailable data and last-known results.

## Intake and shelter requests

### Log donations at a hub

Assigned hub staff can **Log Donation Bundle** with a category, 1–200 items and an optional note. The new bundle becomes available on the Pickup Board. Staff can cancel a bundle while it is still available.

**Snap & Sort Intake** accepts a JPEG or PNG up to 4 MB or a sample donation image. The API suggests categories and quantities. Review confidence percentages and notes, adjust quantities or categories, and add or remove rows before selecting **Confirm & Create**. Each accepted row creates a separate bundle. If submission stops partway through, check the hub list before retrying.

Local photo analysis uses a mock classifier. Bedrock image classification is optional and configured separately from Saathi. The API also supports pre-signed S3 uploads and analysis by object key. The current browser flow sends image data directly to the intake API.

### Manage needs at a shelter

Assigned shelter staff can **Post Shelter Need** with a category, target of 1–500 items, urgency and optional note. Request cards show delivered, reserved and open quantities. A coordinator can edit the target or urgency, or cancel a need. A revised target cannot fall below the quantity already delivered. Cancellation preserves delivered items and can displace active reservations.

**Report shelter stock** records the physical count remaining and items issued in the last seven days for a category. Staff can see the previous report. A stale edit is rejected if someone has already updated that count. Stock reports inform coverage estimates independently of posted requests and reservations.

## Delivery and rerouting

| Stage | What happens |
| --- | --- |
| Available | A hub logs a bundle. Volunteers and Root can claim it. The board refreshes about every five seconds. |
| Claimed | A conditional write allows one winner if two people claim at once. The entire bundle leaves available stock. The API checks a soft limit of five active claims per person across cities. |
| Destination selected | **Choose Shelter Destination** reserves the whole bundle against an open request. Its status remains `CLAIMED` until pickup. A published dispatch suggestion also offers **Reserve for** after claiming. |
| In transit | The claimant marks pickup manually or verifies a hub QR. The bundle becomes `IN_TRANSIT`. It can still be redirected. |
| Reroute required | A reduced or cancelled requirement can displace the newest reservations first. The previous destination is removed, the volunteer receives an alert and delivery is blocked until **Choose New Shelter** succeeds. |
| Delivered | **Mark as Delivered** transfers the quantity from reserved to delivered. A covered request can become fulfilled. The Impact Wall initially uses the packed amount. |
| Receipt confirmed | Shelter staff verify the count manually or by QR. A difference adjusts totals, records a discrepancy and can reopen an unmet request. The claimant receives a notification. |

**How matching works.** For one bundle, the API ranks up to five open requests of the same category in its origin city. Each result shows shelter, remaining need, weather-adjusted urgency, straight-line distance from the hub and score. The [matching function](backend/src/lib/operations.ts) uses `30 × urgency weight + 0.5 × min(open items, 40) − 3 × distance in km`. Low, medium and high weigh 1, 2 and 3. A nearer shelter wins a score tie. If a request fills before assignment, the volunteer can choose again.

**Release and expiry.** Releasing a claimed or in-transit bundle restores availability and removes its reservation. The claim sweep releases expired, uncollected claims after a configurable hold of 180 minutes by default. In-transit trips do not expire automatically.

### Live Delivery

Select a trip or available bundle in **Live Delivery**. An available-bundle preview shows a provisional match. Volunteers can claim a bundle, select a destination, record pickup, reroute and record delivery. Staff can monitor active city trips and use **Manage shelter needs** for locations they manage.

The map shows a hub, destination, illustrated route, moving van, travelled distance, progress and playback ETA. **Play**, **Pause**, **Restart** and speeds from 0.5× to 8× control playback. After pickup, the camera follows the van. A reroute pauses movement until the volunteer chooses another shelter. The revised route continues from the simulated position.

**The dispatch record reflects backend actions.** Playback uses generated paths and a compressed clock. It provides no GPS positions, road directions or real arrival predictions. Simulated arrival leaves the delivery pending until the claimant records the handoff. Each tab stores playback progress for its viewer and claim. Two viewers can see different animation positions for the same recorded trip.

## QR handoffs

QR verification is optional. The existing manual pickup and receipt controls remain available. Use separate browser tabs or devices for the person showing the code and the person verifying it.

| Handoff | Who shows the code | Who verifies it | Recorded result |
| --- | --- | --- | --- |
| Pickup | After destination selection, Meera opens [Karol Bagh Point](http://localhost:5173/collection-points/cp-karol-bagh) and selects **Show pickup QR** on the assigned bundle. | Priya opens **Scan pickup QR** in My Deliveries or Live Delivery and selects **Verify pickup**. | The trip moves into transit and records a QR pickup timestamp. |
| Receipt | After Priya marks delivery, she selects **Show receipt QR** on the completed trip. | Sunita opens [Asha Night Shelter](http://localhost:5173/shelters/sh-asha) → **Awaiting Receipt Confirmation** → **Scan receipt QR**, checks the actual quantity and verifies it. | The receipt records the verified quantity, applies any correction and notifies Priya. |

Use the camera on HTTPS or localhost, load a QR image, or paste the copied code. The browser decodes images locally. A code lasts five minutes, works once and is tied to one bundle version and handoff stage. Generating another code replaces the previous one. The server checks the user’s authority and consumes the code with the status update. A QR exchange does not establish physical location.

Open **My Deliveries → Completed Deliveries → Digital receipt** to see the bundle ID, hub, destination, packed and received quantities, handoff times, verification method and matching history from the latest 100 city events. Shelter staff can also review **Verified Receipts** on their shelter page.

## Winter Crisis Command Center

Open the [staff dashboard](http://localhost:5173/command-center) for the selected city. Its opening briefing is generated from current records using rules. It works independently of the optional AI provider.

| Panel | How to use it |
| --- | --- |
| **Briefing** | Check urgent shelters, items needed, available items and items in transit. **Review top need** focuses the leading shelter. The timestamp is in IST. Watch for partial or stale data and use **Refresh** to reread reports. |
| **Plan tonight’s runs** | Open the simulator to test assumptions or the optimizer to review current dispatch options. Both are described below. |
| **Explore needs** | Filter by category, **Urgent only** or **Cold Night only**. Toggle weather badges or clear the filters. Switch between shortages, pins and temperature. |
| **Priority shelters** | Review remaining items and matching hubs. The list groups requests by shelter and sorts by highest effective urgency, weather severity, total need and oldest request. A selected pin focuses the corresponding record. |
| **Heatmap & forecast** | Select a forecast day and expand **Forecast by shelter** for exact readings. Temperatures between sites are interpolated. Viewing tomorrow leaves today’s dispatch priorities unchanged. |
| **Unassigned critical requests** | Find high-priority needs with open quantity, no reservation and no valid assigned volunteer. Follow the matching hub or pickup link. Partially covered needs stay in the priority list. |
| **Shelters at risk** | Compare remaining stock, reported usage, report age and estimated time to depletion. Follow the reporting link to submit a fresh count where authorized. |
| **Supply and demand** | Compare available stock against open demand for each category. Review gaps, reservations and in-transit quantities. **Explore** filters the needs view to that category. |
| **Dispatch exceptions** | Check volunteers with active bundles, trips waiting for a destination and reroutes that need action. Follow the hub or shelter links. |
| **Recent activity** and **Items delivered to date** | Review recorded actions and cumulative deliveries. Open Impact Wall for category totals, receipts and replay. |

### Weather and Cold-Night Surge

Kambal uses shelter-level daily lows. Local fixtures supply demonstration forecasts. Optional live weather uses Open-Meteo, requesting five forecast days. A forecast’s source can also identify an administrator override. The header banner and Pickup Board highlight affected shelters.

| Default low | Effect on today’s priority |
| --- | --- |
| Above 11°C | Keep the posted urgency. |
| Above 8°C through 11°C | **Watch** raises urgency by one level, capped at high. |
| 8°C or lower | **Cold Night** raises all affected needs to high. Entering this level can trigger a volunteer alert. |

The cold threshold is configurable. The Watch band extends 3°C above it. Matching and priority views use the adjusted urgency while the shelter’s original entry stays intact.

### Estimate stock coverage

The dashboard estimates hours of coverage from the last count and the past week’s issue rate, subtracting time since the report. It assumes no incoming deliveries. A fresh report with 48 hours or less remaining is at risk. A count at least 24 hours old needs a recount. Missing reports mean unknown coverage. Zero stock is shown separately from positive stock with no recorded use.

**Example.** As Sunita, open [Asha stock reporting](http://localhost:5173/shelters/sh-asha?stock=1). Enter six blankets on hand and 28 issued in seven days. At four blankets per day, the starting estimate is 36 hours. Refresh the Command Center and check **Shelters at risk**.

## Winter planning and replay

| Feature | Data used | Effect on shared records |
| --- | --- | --- |
| Cold Wave Simulator | Current city records plus hypothetical conditions | Read-only. |
| Smart Dispatch Optimizer | Current city records and the chosen fleet limits | Preview is read-only. Approval publishes suggestions and invites volunteers. |
| Kambal Saathi | Selected city and role-appropriate data tools | Read-only. Links take users to actions they perform themselves. |
| Live Delivery | Recorded trip status plus local playback | Playback is local. Claim, assignment, pickup and delivery actions update records. |
| Impact Replay | Recorded events and bundle details | Read-only playback of recent history. |

### Cold Wave Simulator

Open [Cold Wave Simulator](http://localhost:5173/command-center?tool=cold) below the briefing. Adjust the simulated low from −20°C to 30°C, select 6, 12, 24 or 48 hours, set daily demand growth from 0% to 100%, and vary volunteer count and carrying capacity.

The map highlights urgent demand with red rings and adds a snow effect at the cold threshold. Compare projected items needed, inventory shortfall, urgent shelters, category gaps and demand left after planned trips.

Temperature changes **priority**. The growth slider changes **quantity**. For each open request the simulator adds `ceil(target × daily growth fraction × hours ÷ 24)` to remaining demand. With a target of 20, 12 still open and 25% daily growth, a 24-hour scenario shows 17 open. These are user-defined assumptions. Simulation cannot change weather, reserve inventory or invite volunteers.

### Smart Dispatch Optimizer

1. Open [Optimize dispatch](http://localhost:5173/command-center?tool=dispatch) to use current city data. Set **1–30 volunteers** and **1–200 items per trip**. Defaults are six volunteers and 30 items. These are planning inputs, independent of who is signed in.
2. Compare **Nearest first** with **Optimized**. Switch plans to see routes, useful items, fully covered high-priority requests, estimated kilometres and trip counts. Each route lists its hub, shelter, category, quantity, priority, low-stock warning where applicable and any extra packed items.
3. Choose **Review & approve dispatch** on the optimized live plan. Check the city and trip count, then **Approve & invite volunteers**. The API recomputes the plan and rejects stale proposals. Successful approval records an activity and sends invitations through the configured notifier. A warning indicates if notification delivery failed.
4. Volunteers see **Suggested** destinations on eligible Pickup Board cards. After claiming, they can choose **Reserve for** or select another eligible shelter. Suggestions come from the latest approved plan in the most recent 100 city events and last up to three hours. A competing claim or a changed need can still block a reservation.

The [planner](packages/shared/src/planning.ts) considers one whole bundle per volunteer slot and excludes packs over the carrying limit. It compares nearest-first with approaches that favor coverage, urgency or completing requests. It prefers more fully covered high-priority requests, then scores useful quantities, urgency, shelter reach, low stock, surplus and distance. A plan can travel farther to cover more urgent needs. Distances are straight-line estimates and the heuristic does not guarantee a global optimum.

**Inventory shortfall** counts missing stock by category. **Unmet after trips** also reflects volunteer limits, carrying capacity and whole bundles. Approving a plan keeps the stock available until someone claims it. Existing reservations stay in place.

## Kambal Saathi

Select **Ask Saathi** in the header or the sparkle icon on mobile. Use a suggested question or type up to 400 characters. Answers show the selected city, the tool mode and links to relevant pages. The conversation resets when the city or account changes.

| Try asking | What the assistant checks |
| --- | --- |
| “Give me tonight’s briefing.” | High-priority requests, leading shelter and category balances. |
| “Which shelters need blankets most urgently?” | Open blanket requests ranked by effective urgency and quantity. |
| “How many jackets are available?” | Available stock, remaining requests and shortfall for that category. |
| “Which shelters are running low?” | Recent physical counts with positive reported usage and estimated cover. |
| “What happens at 4°C?” | Priority changes with demand held constant. Staff can open the matching scenario. |
| “Plan dispatch with 3 volunteers.” | Staff receive proposed trips and a link to the city planner. Volunteers get pickup and delivery links. |
| “Which trips need rerouting?” | Citywide active trip counts for staff or the volunteer’s own selected-city trips. |
| “What changed in the last hour?” | Recent city activity, with a link to replay. |
| “How many items were delivered?” | Recorded handoffs and confirmed quantities for the selected city. |

Local mode recognizes supported questions and computes answers from backend data. With Bedrock enabled, the API sends the question to AWS to choose a permitted read tool. For supported reports it may also send the computed answer and action labels to generate a separate **AI suggestion**. Activity and impact answers skip this second call. The API supplies the figures and links. If the provider fails, local responses remain available.

## Impact Wall and replay

The [Impact Wall](http://localhost:5173/impact) shows cumulative city totals, an illustrated shelter scene, delivered quantities by category and up to 12 recent delivery cards. **Active Volunteers** here counts distinct people who completed deliveries. The Command Center counts people with current active bundles.

A delivered bundle initially contributes its packed quantity. Once verified, the actual received quantity replaces it. **Confirmation ratio** is the share of delivered bundles with a receipt. A confirmed count of 11 from a 12-item delivery counts as one verified receipt and 11 items.

Select [Replay recent trips](http://localhost:5173/impact?replay=1) to reconstruct trip milestones from the latest 100 city activity records. The map highlights hubs, animates a van at pickup, marks withdrawn routes in red and lights up delivered destinations. Counters track items, completed trips, shelters reached and reroute alerts. Receipt corrections take effect at the corresponding event.

Use **Pause**, **Play**, **Restart**, the milestone slider and 0.5×–4× speeds. Event times are in IST and playback compresses the gaps. A fresh city needs recorded trip activity first. The replay can contain partial trips when older events fall outside its window, so its totals can differ from the cumulative wall.

## Try a live reroute in Hyderabad

Use disposable data for this walkthrough. Claiming, assigning, editing needs, recording pickup and marking delivery change the shared database.

1. In **Hyderabad**, select **Priya**. Open [Live Delivery](http://localhost:5173/live) and select the **10 blankets** at Begumpet. Claim the bundle, choose **Sahara Night Home** and click **Mark as Picked Up**. The top suggestion on a preview is provisional until assigned.
2. Try **Pause**, **Restart** and speed changes. The clock and distance describe the illustrated route. The app stores playback checkpoints in this tab for each viewer and claim. Another viewer can see the same dispatch events with their own playback position.
3. Open a second tab, choose **Hyderabad** and sign in as **Fatima**. Open **Live Delivery**, select Priya's run and follow **Manage shelter needs**. Cancel Sahara's blanket request, or reduce the target enough to displace the reservation.
4. In Priya's tab the next poll displays **Reroute required** and stops the van. Use **Choose New Shelter** to open the existing ranked matches. Select **Sneha Shelter**. The new path continues from the last simulated position.
5. The animation stops at simulated arrival. Only **Mark as Delivered** records a handoff. As **Kiran**, confirm the quantity at Sneha. Check Hyderabad's **Impact Wall**, then switch to Delhi to see the separate totals.

These animations use generated curves and a compressed playback clock. They provide no road directions, driver tracking or real arrival predictions. With reduced motion enabled, press **Play** to start movement. A change to the selected city keeps the volunteer's active trips available through **My Deliveries**.

## Follow a shipment

Use the [Delhi seed](data/seed.json) in an isolated demo. It starts with four hubs, five shelters, eight accounts, fourteen available bundles and eight open requests.

1. As **Meera**, open **Collection Points → Karol Bagh Point**. Review the existing 12-blanket bundle. To demonstrate intake, add a separate donation manually or use **Snap & Sort Intake → Try sample donation pile** and confirm the reviewed rows.
2. As **Priya**, [filter pickups to Karol Bagh blankets](http://localhost:5173/pickups?category=BLANKET&hub=cp-karol-bagh). Claim 12 blankets, continue to **My Deliveries**, choose **Asha** and mark the bundle picked up.
3. As **Sunita**, open **Shelters → Asha Night Shelter**. Cancel the blanket need to simulate a change while Priya is travelling. This affects other assignments to the same request, so use disposable data.
4. Return to **Priya → My Deliveries**. Choose **Roshni** as the new shelter and mark the delivery complete. The app detects a displaced trip and blocks the old destination. The volunteer chooses the replacement.
5. As **Imran**, open Roshni and confirm that **11** blankets arrived. Check **Verified Receipts**. Return to Priya's bell and open **Impact Wall**. With this single delivery the wall shows 11 items, one run and 100% of receipts confirmed. That percentage counts verified runs, even when the quantity differs.

For a direct handoff, skip the cancellation, deliver to Asha and confirm there as Sunita.

## How the counts stay consistent

| Measure | Meaning |
| --- | --- |
| Available | Items in `AVAILABLE` bundles at collection points. A claim removes the whole pack, even before destination selection. |
| Reserved | Items assigned to a request and still claimed or in transit. A claimed pack awaiting selection has no reservation. |
| In transit | Items already picked up and awaiting recorded delivery. These can overlap reserved stock. Adding both totals would double-count items. |
| Delivered | Packed quantity until the shelter confirms the actual amount, which can be 0–200. A receipt is recorded once. |
| Open need | The stored balance is `requested − delivered − reserved`. A whole bundle may exceed the remaining need. The UI floors each displayed need at zero. |
| Citywide shortfall | For each category, subtract available stock from open need and floor the result at zero. Extra socks cannot cover missing blankets. |
| On hand | The most recent physical count supplied by shelter staff. Deliveries and reservations do not update this field automatically. |

For example, a shelter requests 25 blankets. Priya claims 12. Hub availability falls by 12, but the shelter still needs 25 until she assigns the bundle. Assignment leaves 13 open. Pickup moves 12 into transit while they remain reserved. Delivery records 12 delivered and clears the reservation. If the shelter confirms 11, open need rises to 14.

## Administration and demo controls

Open **Home → Demo & dispatch controls** near the bottom of the page.

| Control | Access and effect |
| --- | --- |
| **Run Claim Sweep** | Root releases expired uncollected claims and associated reservations. The affected volunteers receive alerts. |
| **Verify Stock Invariants** | Root checks for invalid ownership and assignment states, inconsistent request balances and mismatches between reserved quantities and active assigned bundles. This is a diagnostic check. |
| **Trigger 4°C Surge** / **Clear 4°C Surge** | Root sets or removes a stored temperature override at the named shelter. This affects real priorities and can send alerts. Use the Cold Wave Simulator for a private what-if exercise. |
| **Reset Demo Seed** | Every development account can reset the demo. Outside development mode this requires administrator access. **Reset clears the configured data and reloads demo fixtures across both cities.** |

See [Data and resets](README.md#data-and-resets) for the differences between initial seeding, adding Hyderabad, loading fixtures and resetting. A local database restart can also lose records when using the in-memory Compose configuration.

## System and verification scope

### Application and data flow

| Layer | Implementation |
| --- | --- |
| Web app | [React routes](frontend/src/App.tsx), TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Leaflet and OpenStreetMap tiles. QR display and decoding use `qrcode.react` and `jsqr`. |
| API | The [web client](frontend/src/api.ts) uses [shared Zod schemas](packages/shared/src) and sends development identity or a Cognito bearer token. The local Express adapter and AWS Lambda share the [API router](backend/src/handlers/api.ts). |
| Storage | Seven DynamoDB tables hold users, locations, bundles, requests, notifications, activity and weather. Location records include physical stock reports. Bundle records include verification timestamps. Approved plans are activity events. |
| Refresh | The client polls stored records. Active Live Delivery queries run about every 2.5–3.5 seconds, the Pickup Board about every five seconds and Command Center sources about every 10–30 seconds. The dashboard flags paused or stale operational data. Refreshing a page does not run the forecast job or sweep. |
| Infrastructure | The [SAM template](infra/template.yaml) defines the HTTP API, Lambda handlers, a 15-minute claim sweep, a three-hour weather refresh, DynamoDB, Cognito, SNS and S3 intake storage. Local weather and sweep scripts can be run independently. |

### Backend feature directory

The [API routes](backend/src/routes) implement the following operations. The [city registry](packages/shared/src/cities.ts) defines supported names and map centers. List and summary endpoints accept a city where applicable. Omitting it supports network-wide reads such as personal trip history. To extend coverage, add a city center, unique location IDs, staff assignments and city data to both seed and fixture loaders.

| Capability | API entry points |
| --- | --- |
| Service and identity | `GET /health`, `GET /me` |
| Directory and inventory | `GET /locations`, `GET /locations/:id`, `POST /locations/:id/stock`, `GET /inventory-summary` |
| Intake and bundles | `POST /intake/analyze`, `POST /intake/upload-url`, `GET` and `POST /bundles`, `GET /bundles/:id` |
| Matching and delivery | `GET /bundles/:id/matches`. POST actions under `/bundles/:id/` include `claim`, `assign`, `pickup`, `deliver`, `release`, `cancel`, `pass` and `confirm-receipt`. |
| Shelter needs | `GET` and `POST /requests`, `PATCH /requests/:id` |
| Planning and assistance | `GET /dispatch/settings`, `POST /dispatch/approve`, `POST /saathi` |
| Activity and impact | `GET /activity`, `GET /impact`, `GET /notifications`, `POST /notifications/:id/read` |
| Weather and administration | `GET /surge`, `POST /admin/surge/override`, `POST /admin/sweep`, `GET /admin/invariants`, `POST /admin/reset-demo` |

### Local and cloud integrations

The local demo runs without API keys using development accounts, fixture weather, in-app notifications, mock photo classification and local Saathi tools. Map tiles and hosted fonts still require network access. Optional integrations include Cognito sign-in, Open-Meteo weather, SNS alerts, S3 intake storage and Bedrock. `CLASSIFIER_MODE` controls photo analysis and `SAATHI_MODE` controls assistant processing. Both Bedrock integrations use `BEDROCK_MODEL_ID`. See [configuration](README.md#configuration), [.env.example](.env.example) and [AWS deployment notes](README.md#aws-deployment-notes).

### Verification and limits

The most recent local implementation check passed **42 tests across 11 suites**, typechecking, lint and the production build. The [relief tests](backend/test/relief.test.ts) cover planning, permission checks, stale approvals, invitations, assistant fallback and QR handoffs. The [replay test](frontend/test/replay.test.ts) checks city isolation, reroutes and receipt corrections. Follow the [isolated database test instructions](README.md#development-checks) because integration tests clear the tables they target.

Browser walkthroughs covered desktop and mobile layouts, role switching, both themes, seven Hyderabad map markers, planning, volunteer acceptance, local Saathi answers, QR image decoding, pasted receipt codes and corrected replay totals. Physical camera scanning, live Bedrock calls, deployed Cognito, SNS, S3, live forecast delivery and full accessibility conformance remain unverified.
