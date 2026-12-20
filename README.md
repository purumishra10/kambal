# Kambal

**Every donation, to the right door.**

- **Live Demo:** https://main.d2jq2rxlpwggyd.amplifyapp.com/
- **Video Demo:** https://youtu.be/OPI2lfbOwnY

Kambal is a Winter Hacks 2026 project for winter relief in Delhi and Hyderabad. Donation hubs log supplies, volunteers claim bundles, and shelters confirm the quantities they receive. The Winter Crisis Command Center helps NGO staff find uncovered needs, compare supply with demand and see where stock may run out.

[Project overview and feature directory](PROJECT_OVERVIEW.md) · [Command Center guide](docs/COMMAND_CENTER.md) · [Design decisions](docs/DECISIONS.md)

## Winter Hacks walkthrough

All five features work locally without API keys. Run `npm ci` after updating dependencies and restart the API and frontend. Existing seeded tables can stay in place.

1. Sign in as **Root** and open the [Cold Wave Simulator](http://localhost:5173/command-center?tool=cold). Move the low to 4°C and vary the horizon, growth, volunteers and carrying capacity. Scenario mode cannot publish trips.
2. Choose [Optimize dispatch](http://localhost:5173/command-center?tool=dispatch) to compare nearest-first routes with the prioritized plan based on current records. **Review & approve dispatch** opens a confirmation. Approving sends volunteer alerts using the configured notifier. For demos, use `NOTIFIER_MODE=inapp`.
3. Open **Ask Saathi** in the top bar (sparkle on mobile). Try “Which shelters need blankets most urgently?”, “Plan dispatch with 3 volunteers” and “What happens at 4°C?”. Staff can jump to planning. A volunteer sees actions they can perform.
4. Follow the [QR walkthrough](PROJECT_OVERVIEW.md#qr-handoffs) with two browser tabs. Camera access requires localhost or HTTPS. An uploaded QR image or pasted code works too.
5. Open [Impact Replay](http://localhost:5173/impact?replay=1). Play, pause, restart, change speed or scrub through recorded milestones. A fresh city needs trip activity first.

Saathi defaults to local, rule-based tools. To enable optional Bedrock assistance, set `SAATHI_MODE=bedrock` and `BEDROCK_MODEL_ID` in the API process environment and configure an AWS profile or workload role with `bedrock:InvokeModel` in the selected region. SAM accepts `SaathiMode` and `BedrockModelId`. Keep AWS credentials out of frontend variables and source control. The local API reads process variables directly. Restart it after changes.

## Run locally

Use Node.js 20 or later, npm and Docker with Compose. Start Docker first. The default demo runs without AWS credentials. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

```sh
git clone https://github.com/purumishra10/kambal.git
cd kambal
npm install
npm run db:up
npm run db:create
npm run db:seed
npm run dev
```

Run the create and seed steps against a **fresh local database**. If the database is already populated, skip both. For an existing Delhi-only local demo, run `npm run db:hyderabad` once to add Hyderabad without clearing the Delhi tables. If table creation fails immediately after Docker starts, wait for DynamoDB Local on port 8000 and retry `npm run db:create`.

Open [Kambal](http://localhost:5173/) and check [API health](http://localhost:3001/health). The web app runs on port 5173, the API on 3001 and DynamoDB Local on 8000. The [Compose configuration](docker-compose.yml) stores data in memory. Restarting the database container loses the local records.

## Choose a city and a view

The sidebar holds the city, navigation, appearance and account controls. Collapse it with the chevron or use the menu on small screens. The first visit follows the system theme. Kambal remembers theme, city and sidebar width locally. The browser sends the selected city with operational queries. **My Deliveries** and the notification bell remain personal across cities.

[Live Delivery](http://localhost:5173/live) previews real available bundles, shows claimed trips and lets the claimant record pickup and handoff. Playback is a local simulation. The van, illustrated path, distance and countdown are independent of the server record. **Play**, **Pause**, **Restart** and speed changes never write to the API. See the [Hyderabad reroute walkthrough](PROJECT_OVERVIEW.md#try-a-live-reroute-in-hyderabad).

## Try the Delhi demo

Select **Delhi** in the sidebar.

1. On **Home**, scroll to **Live Winter Neighborhood Map**. The **Shortage heatmap** switch is under the map. Choose [Full Map](http://localhost:5173/map) to explore shelter pins and the location directory.
2. Use the sidebar account selector to choose **Root**. Open [Command Center](http://localhost:5173/command-center) for the generated briefing, critical requests, active volunteers and inventory. Choose **Temperature** and a forecast day.
3. As **Sunita**, [report stock at Asha](http://localhost:5173/shelters/sh-asha?stock=1). Enter 6 blankets on hand and 28 issued in seven days. Refresh Command Center to see about 36 hours of cover under **Shelters at risk**.
4. As **Priya**, [claim the 12 blankets at Karol Bagh](http://localhost:5173/pickups?category=BLANKET&hub=cp-karol-bagh). Open [My Deliveries](http://localhost:5173/my), choose Asha, mark pickup and then delivery. As **Sunita**, [confirm receipt at Asha](http://localhost:5173/shelters/sh-asha) and check the [Impact Wall](http://localhost:5173/impact).

For photo intake, a mid-route change and a quantity correction, follow the [shipment walkthrough](PROJECT_OVERVIEW.md#follow-a-shipment) on a fresh demo.

### Local accounts

| Name and ID | Role | Scope |
| --- | --- | --- |
| Priya `priya`, Aarav `aarav`, Kabir `kabir` | `VOLUNTEER` | Claim pickups and manage their own deliveries |
| Meera `meera` | `COLLECTION_ADMIN` | Karol Bagh Point (`cp-karol-bagh`) |
| Dev `dev` | `COLLECTION_ADMIN` | Saket Point (`cp-saket`) |
| Sunita `sunita` | `SHELTER_COORD` | Asha (`sh-asha`) |
| Imran `imran` | `SHELTER_COORD` | Roshni (`sh-roshni`) |
| Ananya `hyd-ananya` | `COLLECTION_ADMIN` | Begumpet (`cp-begumpet`) |
| Fatima `hyd-fatima` | `SHELTER_COORD` | Sahara Night Home (`sh-sahara-hyd`) |
| Kiran `hyd-kiran` | `SHELTER_COORD` | Sneha Shelter (`sh-sneha`) |
| Root `root` | `ADMIN` | All locations, volunteer actions and dispatch tools |

Volunteers have eight navigation links. Staff have a ninth, **Command Center**. For a concurrent claim demo, select Priya in one tab and Aarav in another. The dev switcher gives `sessionStorage` priority for `blanketrun_dev_user`. Only one claim on the same bundle will succeed.

## Data and resets

Check `DYNAMODB_ENDPOINT` and `TABLE_PREFIX` before running data commands. **Resets and integration tests clear records in the tables they target.** Keep them away from shared deployments and active demos.

| Action | Effect |
| --- | --- |
| `npm run db:create` | Ensure the seven tables and their indexes exist |
| `npm run db:seed` | Load [Delhi](data/seed.json) and [Hyderabad](data/hyderabad.json), refresh weather and verify stock. Repeating this adds more bundles and requests. |
| `npm run db:hyderabad` | Add just the Hyderabad demo. Refuses existing Hyderabad locations, colliding location IDs or demo account IDs. |
| `npm run demo:reset` | Erase the configured data and reload both city seeds. Falls back to built-in fixtures if the seed files are missing. |
| `npm run db:fixtures` or **Home → Demo & dispatch controls → Reset Demo Seed** | Erase the configured data and load [built-in fixtures](backend/src/lib/demo-fixtures.ts). This includes both cities. The Delhi fixtures differ from the seed file. |
| `npm run invariants` | Check stock and reservation consistency |
| `npm run sweep` | Release expired claims. In-transit trips remain active. |
| `npm run weather` | Refresh forecasts and Cold Night status using the configured weather provider |
| `npm run db:down` | Stop the in-memory database and discard its contents |

The local dev runner starts the web and API processes. Run the sweep and weather commands manually when needed. The SAM configuration schedules them in AWS.

## Development checks

Start DynamoDB Local with `npm run db:up`. Run the following from the repository root.

```sh
npm run typecheck
npm run lint
npm --prefix frontend run build
```

For `npm test`, give Vitest a separate local table prefix. In PowerShell, use a fresh terminal and close it after the test run so these settings stay separate from the demo.

```powershell
$env:DYNAMODB_ENDPOINT = 'http://localhost:8000'
$env:TABLE_PREFIX = 'blanketrun-test-' + [guid]::NewGuid().ToString('N') + '-'
$env:AUTH_MODE = 'dev'
$env:WEATHER_MODE = 'fixture'
$env:CLASSIFIER_MODE = 'mock'
$env:NOTIFIER_MODE = 'inapp'
npm.cmd test
```

Or use a POSIX shell with command-scoped variables.

```sh
DYNAMODB_ENDPOINT=http://localhost:8000 TABLE_PREFIX="blanketrun-test-$$-" \
  AUTH_MODE=dev WEATHER_MODE=fixture CLASSIFIER_MODE=mock NOTIFIER_MODE=inapp npm test
```

The tests cover shared validation, concurrent claims, reservations, rerouting, expiry, receipts, impact, weather, stock risk, dashboard calculations, city isolation and simulated routes. The production web build is written to `frontend/dist`.

## Configuration

[.env.example](.env.example) lists the available variables. The [API configuration](backend/src/lib/config.ts) reads the process environment. The root dev runner does not load a root `.env` file. Export backend variables before starting the process. For the frontend, set `VITE_*` variables in the environment or in `frontend/.env.local` and restart Vite. Keep credentials out of `VITE_*` variables.

| Setting | Local behavior |
| --- | --- |
| `DYNAMODB_ENDPOINT`, `TABLE_PREFIX` | Outside Lambda, an unset endpoint defaults to `http://localhost:8000`. An explicitly empty endpoint selects AWS. The default prefix is `blanketrun-dev-`. |
| `AUTH_MODE=dev`, `VITE_AUTH_MODE=dev` | The account selector sends `x-dev-user`. Use dev auth only in a trusted local environment. |
| `VITE_DEFAULT_CITY=Delhi` | Initial city before a user has saved a preference. Supported values are `Delhi` and `Hyderabad`. |
| `PORT`, `VITE_API_URL` | API port 3001 and web client target `http://localhost:3001` |
| `CLAIM_TTL_MINUTES=180`, `COLD_THRESHOLD_C=8` | Claim expiry window and Cold Night threshold |
| `WEATHER_MODE=fixture` | Five-day demo forecast. Use `live` with the weather job for Open-Meteo readings. |
| `CLASSIFIER_MODE=mock` | Snap & Sort returns sample suggestions. The optional Bedrock classifier requires a model and service access. |
| `NOTIFIER_MODE=inapp` | The bell shows in-app notifications. SNS mode also uses `SNS_TOPIC_ARN`. |

## Repository map

| Path | Contents |
| --- | --- |
| [frontend/src](frontend/src) | React 18, Vite, Tailwind, React Leaflet and TanStack Query. [Routes](frontend/src/App.tsx) and [dashboard calculations](frontend/src/lib/commandCenter.ts). |
| [backend/src](backend/src) | Local Express adapter, Lambda handlers, API routes, authorization, DynamoDB operations and service providers |
| [packages/shared](packages/shared) | Zod schemas, TypeScript types and item categories |
| [backend/scripts](backend/scripts) | Table creation, seed data, stock checks, jobs and user provisioning |
| [infra/template.yaml](infra/template.yaml) | AWS SAM resources and configuration |

DynamoDB stores `Users`, `Locations`, `Bundles`, `Requests`, `Notifications`, `Activity` and `Weather`. Shelter stock reports live on location records. Legacy rows without a city belong to Delhi. Existing package names, AWS resource identifiers and authentication storage keys retain their original spelling. See [city boundaries](PROJECT_OVERVIEW.md#city-boundaries) for API details.

## AWS deployment notes

The [SAM template](infra/template.yaml) defines an HTTP API, an API Lambda, a 15-minute claim sweep, a three-hour weather job, DynamoDB, Cognito, SNS and an intake bucket. Its defaults select Cognito, live weather, SNS and Bedrock. Review the target account, region, service access, table prefix and mode parameters before deploying.

```sh
sam build -t infra/template.yaml
sam deploy --guided
```

- Set `CorsOrigin` to the frontend origin and `WebCallbackUrl` to that origin with a trailing slash. Configure a Cognito hosted sign-in domain separately. The template creates the pool and app client.
- To provision staff, review [create-user.ts](backend/scripts/create-user.ts). Set `USER_POOL_ID`, `AWS_REGION` and `TABLE_PREFIX` for the intended stack and configure the AWS DynamoDB endpoint as described above. The `npm --workspace @blanket-run/api run user:create --` command takes `--email`, `--name`, `--role`, `--password` and optional comma-separated `--locations`. It sets a permanent password, assigns group membership and writes a user record. Keep passwords out of shared logs and shell history.
- Build the frontend with `VITE_API_URL`, `VITE_AUTH_MODE=cognito`, `VITE_COGNITO_DOMAIN` and `VITE_COGNITO_CLIENT_ID`. Publish `frontend/dist` on a static host such as Amplify Hosting. Rewrite client-side routes to `/index.html` so direct links and refreshes work.
- Verify sign-in, location permissions, notification delivery, forecast collection and photo analysis in an isolated deployment. Local testing uses the demo providers.
