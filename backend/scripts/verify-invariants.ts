import { verifyInvariants } from '../src/lib/invariants.js';

async function main() {
  const report = await verifyInvariants();
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Invariant check failed:', err);
  process.exit(1);
});
