import { ensureTables } from '../src/lib/tables.js';

async function main() {
  const tables = await ensureTables();
  console.log(`Ready (${tables.length} tables): ${tables.join(', ')}`);
}

main().catch((err) => {
  console.error('Failed to create tables:', err);
  process.exit(1);
});
