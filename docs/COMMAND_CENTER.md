# Kambal · Winter Crisis Command Center

Open [Command Center](http://localhost:5173/command-center) in the local app as Root, Sunita or Meera. The menu is available to system admins, shelter coordinators and collection admins. Volunteer accounts return to Home.

Use the sidebar to switch between Delhi and Hyderabad. The map, briefing, activity, weather, queues, coverage and inventory follow the selected city. In Hyderabad use Fatima for Sahara Night Home, Kiran for Sneha Shelter or Ananya for Begumpet Point. Open **Live Delivery** to monitor active trips. See the [rerouting walkthrough](../PROJECT_OVERVIEW.md#try-a-live-reroute-in-hyderabad).

## Map and timeline

- **Shortages** shows the concentration of reported open items. Nearby shelters contribute to a shared gradient. Dark red means at least 45 weighted open items in the immediate area. The layer uses the selected category, urgency and Cold Night filters. Select a shelter for its exact counts and links to matching stock.
- **Pins only** keeps the current selection and removes the gradient.
- **Temperature** shows forecast lows across reporting shelters. Choose a dated button to change the day. Between shelters, the map estimates temperatures from nearby readings. Open **Forecast by shelter** to read the individual values. Future dates only change the map. Current urgency and dispatch priorities stay tied to today's reports.
- The local fixture mode shows a labelled five-day demo forecast. In live mode the weather refresh job requests five days of local minima for each shelter from Open-Meteo. Run `npm.cmd run weather` with `WEATHER_MODE=live` in a configured environment to update the records. Missing days stay blank. A manual override affects today's reading.

## Dispatch and stock

**Unassigned critical requests** lists open high-urgency requests with positive unmet demand, no reserved quantity and no volunteer attached to a valid claimed or in-transit bundle. Partially reserved requests remain in Priority shelters. Stock links lead to the regular pickup workflow.

**Shelters at risk** uses counts recorded by a shelter's assigned coordinator or a system admin. Follow **Report at …** or open a shelter and expand **Report shelter stock**. Choose an item, enter its current on-hand count and how many were issued over the last seven days, then save. This updates a separate shelter count on the location record. It leaves requests, bundle reservations and collection point quantities unchanged.

The estimate assumes no new deliveries and a steady issue rate. Divide the reported stock by the seven-day average daily issues, convert to hours and subtract time since the count. A fresh report of zero stock takes priority. With positive stock and zero issues, there is no depletion estimate. Counts 24 hours old or older require a recount. Update counts after deliveries and whenever distribution changes materially.

For a demonstration in an isolated test environment, six blankets on hand and 28 issued last week gives about 36 hours of cover. This falls inside the 48-hour warning window. An empty reporting panel means there are no fresh counts to assess.
