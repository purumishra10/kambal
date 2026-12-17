import { handler as sweepHandler } from '../src/handlers/sweeper.js';

async function main() {
  const result = await sweepHandler();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('Sweep failed:', err);
  process.exit(1);
});
