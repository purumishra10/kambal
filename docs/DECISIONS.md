# Decisions

- Monorepo root `dev` script uses a tiny Node `child_process` runner (`scripts/dev.mjs`) to start API and Web concurrently without adding extra third-party runner packages.
- Local DynamoDB uses `-sharedDb -inMemory` on `:8000` so SDK clients across scripts, dev server, and tests share the same local namespace cleanly.
- `rollup` is overridden to `@rollup/wasm-node` and CLI binaries are invoked via `node ./node_modules/...` so scripts work reliably on Windows with Smart App Control and `&` in parent folder paths.
- When `DYNAMODB_ENDPOINT` is unset outside AWS Lambda (`!AWS_LAMBDA_FUNCTION_NAME`), `db.ts` defaults to `http://localhost:8000` so local commands work without requiring `.env`, while deployed Lambda functions connect directly to AWS DynamoDB.
- In `dev` auth mode, `getUser(event)` loads the caller from `Users` by `x-dev-user` and auto-creates a least-privilege `VOLUNTEER` row on first call if absent (matching Cognito mode behavior).
- Web dev auth persists the selected user ID in `blanketrun_dev_user` across both `sessionStorage` (per-tab priority) and `localStorage` so two side-by-side browser windows can act as two different volunteers simultaneously without clobbering each other.
