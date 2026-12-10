import { runUnitTests } from './unit.test.mjs';
import { runIntegrationTests } from './integration.test.mjs';

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

async function main() {
  const unitRes = await runUnitTests();
  const intRes = await runIntegrationTests();

  const totalPassed = unitRes.passed + intRes.passed;
  const totalFailed = unitRes.failed + intRes.failed;
  const total = unitRes.total + intRes.total;

  console.log(`${BOLD}============================================================${RESET}`);
  console.log(
    `${BOLD}  OVERALL SUMMARY: ${GREEN}${totalPassed} PASSED${RESET} | ${
      totalFailed > 0 ? RED : GREEN
    }${totalFailed} FAILED${RESET} | Total: ${total}${RESET}`
  );
  console.log(`${BOLD}============================================================${RESET}\n`);

  process.exit(totalFailed > 0 ? 1 : 0);
}

main();

