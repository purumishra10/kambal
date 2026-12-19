# Kambal — project overview

Kambal connects donation hubs, volunteers and night shelters across Delhi and Hyderabad. The Winter Hacks 2026 project helps an NGO answer three questions during a cold night. Where are supplies available? Which shelters still need them? Who has taken responsibility for each delivery?

The app tracks blankets, jackets, sweaters, socks and woollen caps. A **bundle** is one packed quantity of one item at a hub. A **request** is a shelter's target quantity for an item. Volunteers claim a bundle, reserve it against a request and record the trip. Shelter staff confirm what actually arrived.

[Run locally](README.md) · [Command Center guide](docs/COMMAND_CENTER.md) · [Design decisions](docs/DECISIONS.md)

## Where to start

- **Looking for the heatmap?** On [Home](http://localhost:5173/), scroll below the item cards to **Live Winter Neighborhood Map**. **Shortage heatmap** is on by default. The switch and scale sit below the map. Choose **Full Map** for interactive exploration. The hub-only view has no shelter shading. If there are no open items, the map explains why there is no gradient.
- **Coordinating a shift?** Choose **Root**, **Sunita** or **Meera** in the local account selector and open [Command Center](http://localhost:5173/command-center). Volunteers can still see the Home and Live Map heatmaps. The operational dashboard is restricted to staff.
- **Making a delivery?** Select **Priya**, open [Pickup Board](http://localhost:5173/pickups) and claim an available bundle. Continue in **My Deliveries**. The citywide total on Home includes other volunteers' trips.

## Who can do what

In development, use the account selector at the foot of the sidebar. Expand the sidebar via the profile icon when it is collapsed. On narrow screens open the navigation menu to reach the same pages. In Cognito mode the signed-in account determines access.

| Demo accounts | Role | Command Center | Actions |
| --- | --- | --- | --- |
| Priya, Aarav, Kabir | `VOLUNTEER` | No | Claim available bundles and manage their own trips |
| Meera, Dev, Ananya | `COLLECTION_ADMIN` | Yes | Log, review and cancel available donations at Karol Bagh, Saket and Begumpet respectively |
| Sunita, Imran, Fatima, Kiran | `SHELTER_COORD` | Yes | Manage needs, report stock and confirm receipts at Asha, Roshni, Sahara Night Home and Sneha respectively |
| Root | `ADMIN` | Yes | Manage every location, claim as Root, run checks and override today's weather |

All four roles can browse hubs, shelters, available bundles, the Live Map and the Impact Wall. Staff can see citywide shortages even when their editing rights cover only one location. A volunteer opening `/command-center` returns to Home. This page assembles existing API reads in the browser. The API checks permissions separately for changes to records. Only the claimant manages a trip in **My Deliveries**.

## Page and control directory

| Destination | What to look for | When it appears or changes |
| --- | --- | --- |
| **Home** `/` | Stock by category, active deliveries, urgent needs, neighborhood map and Live Dispatch Feed | Category cards open filtered pickups. The active deliveries card links staff to Command Center and volunteers to their own trips. A reroute prompts the claimant to act. |
| **Collection Points** `/collection-points` | Browse hubs, available quantities and **View Hubs on Map** | Select a hub to open its details. |
| **Hub details** `/collection-points/:id` | Contact details, bundle list and **View pickups at this hub** | Assigned staff can **Log Donation Bundle** (1–200 items), cancel available bundles or open **Snap & Sort Intake**. Review the suggested categories and quantities before confirming. |
| **Pickup Board** `/pickups` | Available bundles filtered by category and hub | Only volunteers and Root can claim. A competing claim can make a visible bundle unavailable. [Example filtered board](http://localhost:5173/pickups?category=BLANKET&hub=cp-karol-bagh). |
| **My Deliveries** `/my` | Choose a shelter, mark pickup, mark delivery or release an active bundle | Actions depend on ownership, destination and trip status. A displaced delivery shows **Choose New Shelter**. |
| **Live Delivery** `/live` | Choose an active trip or preview available stock. The map shows the hub, shelter and simulated van alongside the dispatch record and event timeline. | Claimants can choose a destination, record pickup, reroute and record delivery. Staff can monitor active trips in their selected city and follow links to manage assigned shelters. |
| **Shelters** `/shelters` | Browse needs and weather status, or choose **View Shelters on Map** | Open a shelter to see individual requests and operational controls. |
| **Shelter details** `/shelters/:id` | Request status, stock reporting and receipt history | Assigned staff can **Post Shelter Need** (1–500 items), edit quantity or urgency, cancel a need and **Report shelter stock**. **Confirm Receipt** appears for deliveries awaiting verification. |
| **Live Map** `/map` | Explore pins and the location directory, open details and toggle shortages | Filter by hubs, shelters or urgent locations. Use the directory buttons and links with a keyboard. [Shelter view](http://localhost:5173/map?view=SHELTER) · [Pins only](http://localhost:5173/map?layer=pins). |
| **Command Center** `/command-center` | Operational summary, dispatch queues, heatmap, forecast, coverage estimates and citywide inventory | Available to the three staff roles. See the panel guide below. |
| **Impact Wall** `/impact` | Delivered items by category, completed runs, shelters served, volunteers who delivered, confirmation ratio and recent deliveries | Delivery creates the initial record. Receipt confirmation can adjust the quantity. A new seed has no completed runs. |

The **notification bell** in the header shows the current user's alerts, including reroutes, expired claims and receipts. Open it to mark individual alerts read. **Escape** closes the panel and returns focus to the bell.

At the bottom of Home, expand **Demo & dispatch controls**. Root can run a claim sweep, verify stock invariants, trigger a 4°C surge and clear the override. **Reset Demo Seed** erases the configured data and loads built-in fixtures. Every dev account has this reset permission. Outside dev mode it is admin-only. See the [reset guidance](README.md#data-and-resets) before using it.

## Winter Crisis Command Center

| Operational question | Where to look | How to read it |
| --- | --- | --- |
| What needs attention first? | Opening summary and **Review top need** | A rule-based briefing uses current reports and stock. Check the IST update time, partial-data warning and **Refresh** control. |
| Where is demand concentrated? | **Explore needs** → **Shortages** and **Priority shelters** | Filter by item, urgency or Cold Night. Nearby open quantities contribute to a shared gradient. Select a shelter for exact counts and matching hubs. |
| How cold will it get? | **Temperature** → dated forecast controls → **Forecast by shelter** | The map estimates values between reporting shelters. A future day changes the display only. Today's urgency stays in effect. |
| Which critical requests have no coverage? | **Unassigned critical requests** | High effective urgency, positive open quantity, no reservation and no valid assigned active volunteer. Partially covered needs remain visible in the priority list. |
| Which shelters may run out? | **Shelters at risk** → **Report at …** | Estimates use a separate physical count and the last seven days of issues. The warning window is 48 hours. A count at least 24 hours old needs updating. Missing reports mean coverage is unknown. |
| Can available stock cover demand? | **Supply and demand** for the selected city | Compare available items with open need for each category. Check reserved and in-transit quantities alongside the bars. **Explore** filters the needs view. |
| Who is moving supplies? | **Dispatch exceptions** and **Recent activity** | Count volunteers with active bundles, see reroutes and trips awaiting a destination, and review recent events. Activity comes from recorded actions. The app does not track GPS positions. |
| What arrived? | **Items delivered to date** → **Impact Wall** | The dashboard shows the cumulative total. Open Impact Wall for category totals and receipt confirmation. |

**Try a stock report.** As Sunita, open [Asha stock reporting](http://localhost:5173/shelters/sh-asha?stock=1). Record six blankets on hand and 28 issued in seven days. At four per day that gives about 36 hours of cover. Refresh Command Center and check **Shelters at risk**. Positive stock with zero issues has no depletion estimate. Update physical counts after deliveries. Recording a count leaves requests and reservations unchanged.

## City boundaries

Choose a city in the left sidebar or mobile drawer. Delhi is the default. Browser settings remember the selection, light or dark appearance and sidebar preference. The [city registry](packages/shared/src/cities.ts) defines supported names and map centers. The API validates an optional `city` parameter on `/locations`, `/inventory-summary`, `/bundles`, `/requests`, `/surge`, `/impact` and `/activity`. Omitting it keeps compatibility with network-wide reads. City selection is a view preference. Role and location checks still govern writes.

A bundle inherits its city from its collection point and a request from its shelter. Historical records with no city belong to Delhi. The matching API always uses the bundle's origin, even when its volunteer is browsing another city. Assignment verifies both locations and the request before reserving stock. City feeds apply their limit after selecting matching events. Personal notifications and trips span all cities, as does the existing limit on active claims.

To add another city, extend the registry with a center, supply globally unique location IDs and scoped demo users, and include the new dataset in the seed and reset loaders. The [Hyderabad scenario](data/hyderabad.json) adds three hubs, four shelters, three staff accounts, nine bundles and eight needs. These are fictional demonstration sites near real neighborhoods.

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

- Bundles move from `AVAILABLE` to `CLAIMED` to `IN_TRANSIT` to `DELIVERED`. A conditional write lets one volunteer win a simultaneous claim. Claiming removes the whole bundle from available stock. Choosing a destination reserves it against a matching request. Suggestions consider effective urgency, remaining demand and straight-line distance from the hub.
- **Open need** is the outstanding target after delivery and reservations, floored at zero. **Citywide gap** is open need minus available stock, floored at zero per category. Reserved items may also be in transit. Adding those columns would double-count some stock.
- Releasing an active bundle returns it to availability and removes its reservation. The sweep releases expired claims after 180 minutes by default. In-transit trips do not expire. Reducing a request can displace the newest assignments first.
- Delivery uses the packed quantity until a coordinator confirms the actual count (0–200). A discrepancy changes delivered totals and can reopen unmet demand. Shelter stock reports measure what is physically on hand after distribution.
- The default Cold Night threshold is 8°C or lower, which raises needs to high urgency. Above 8°C through 11°C, Watch raises urgency one level. The banner, matching and operational views use the current effective urgency.

## System and verification scope

React, TypeScript, Tailwind and Leaflet render the web app. TanStack Query polls the API, with Command Center queries refreshing every 10–30 seconds. A manual refresh reads stored data. Forecast collection and claim expiry run as separate jobs. The local Express server uses the Lambda API router, shared Zod schemas and seven DynamoDB tables. See the [README](README.md) for commands and deployment configuration.

The browser uploads JPEG or PNG data directly for review. Local suggestions use a mock classifier and local temperatures use a fixture forecast. The optional S3 upload URL and analysis by object key are API capabilities. Cognito user provisioning, scheduled jobs and cloud service configuration are outside the navigation menu.

The local access review covered the original ten route patterns and Live Delivery, mobile navigation, staff and volunteer visibility, scoped editing, intake, claim and release, direct delivery, rerouting, receipt corrections, notifications and impact totals. It also checked keyboard entry from the map directory and form labels. This was a targeted browser review. Full screen-reader and WCAG conformance testing, deployed Cognito, SNS, Bedrock, S3 and live forecast delivery remain unverified.
