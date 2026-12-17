import { loadDemoFixtures } from '../src/lib/demo-fixtures.js';

async function main() {
  const counts = await loadDemoFixtures({ wipeFirst: true });
  console.log('Loaded local demo fixtures:', counts);
}

main().catch((err) => {
  console.error('Failed to load demo fixtures:', err);
  process.exit(1);
});
