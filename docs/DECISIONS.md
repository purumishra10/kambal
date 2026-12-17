# Decisions

- Monorepo root `dev` script uses a tiny Node `child_process` runner (`scripts/dev.mjs`) to start API and Web concurrently without adding extra third-party runner packages.
- Local DynamoDB uses `-sharedDb -inMemory` on `:8000` so SDK clients across scripts, dev server, and tests share the same local namespace cleanly.
- `rollup` is overridden to `@rollup/wasm-node` and CLI binaries are invoked via `node ./node_modules/...` so scripts work reliably on Windows with Smart App Control and `&` in parent folder paths.
