import { productionConfigurationIssues } from "../src/lib/deployment-policy.ts";
const issues = productionConfigurationIssues();
console.log(JSON.stringify({ configurationComplete: issues.length === 0, productionVerified: false, missing: issues }));
process.exitCode = issues.length ? 1 : 0;
