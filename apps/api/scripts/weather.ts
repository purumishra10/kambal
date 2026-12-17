import { handler as weatherHandler } from '../src/handlers/weather.js';

async function main() {
  const result = await weatherHandler();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('Weather update failed:', err);
  process.exit(1);
});
