import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getConfig } from '../src/lib/config.js';
import { loadDemoFixtures } from '../src/lib/demo-fixtures.js';
import { wipeAllTables } from '../src/lib/repos.js';
import { ensureTables } from '../src/lib/tables.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  await ensureTables();
  const friendSeedScript = resolve(__dirname, 'seed.ts');
  const friendSeedData = resolve(__dirname, '../../data/seed.json');

  if (existsSync(friendSeedScript) && existsSync(friendSeedData)) {
    await wipeAllTables({ preserveUsersTable: getConfig().authMode === 'cognito' });
    const tsxCli = resolve(__dirname, '../../node_modules/tsx/dist/cli.mjs');
    const res = spawnSync(process.execPath, [tsxCli, friendSeedScript], {
      stdio: 'inherit',
      env: process.env,
    });
    if (res.status !== 0) {
      process.exit(res.status ?? 1);
    }
    return;
  }

  const counts = await loadDemoFixtures({ wipeFirst: true });
  console.log('Demo reset complete (built-in fixtures):', counts);
}

main().catch((err) => {
  console.error('Demo reset failed:', err);
  process.exit(1);
});
