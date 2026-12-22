#!/usr/bin/env node
import {
  calculateClaimDeadline,
  evaluateClaimItems,
  parseLineItemSpec,
} from "../lib/claim.mjs";

function printUsage() {
  console.log(`Usage:
  node bin/calc-aircover-claim.mjs --checkout YYYY-MM-DD [options]

Options:
  --checkout YYYY-MM-DD            Guest checkout date (required unless --demo)
  --next-checkin YYYY-MM-DD        Optional next guest arrival date (overlap check)
  --as-of YYYY-MM-DD               Override reference date (defaults to today UTC)
  --platform airbnb|vrbo|booking   Platform rules (default: airbnb)
  --item SPEC                      Repeatable: "desc:category:qty:price[:ageYrs:lifeYrs]"
                                   Categories: remediation | replacement | extra_cleaning | repair
  --demo                           Run built-in smoke + rug replacement claim example
  --json                           Output structured JSON
  --help                           Show this help message

Free browser calculators (no login):
  Reimbursement & ACV Builder: https://turnseal.newideas.cc/tools/aircover-reimbursement-calculator
  14-Day Cutoff Calculator:    https://turnseal.newideas.cc/tools/aircover-deadline-calculator`);
}

function readFlagValue(args, idx, flagName) {
  const val = args[idx + 1];
  if (val === undefined || val === "" || val.startsWith("--")) {
    throw new Error(`Missing value for ${flagName}.`);
  }
  return val;
}

try {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(0);
  }
  if (args.length === 0) {
    printUsage();
    process.exit(1);
  }

  let wantJson = false;
  let demo = false;
  let checkoutDate = null;
  let nextCheckinDate = null;
  let asOfDate = null;
  let platform = "airbnb";
  const itemSpecs = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--json") {
      wantJson = true;
    } else if (a === "--demo") {
      demo = true;
    } else if (a === "--checkout") {
      checkoutDate = readFlagValue(args, i, a);
      i += 1;
    } else if (a === "--next-checkin") {
      nextCheckinDate = readFlagValue(args, i, a);
      i += 1;
    } else if (a === "--as-of") {
      asOfDate = readFlagValue(args, i, a);
      i += 1;
    } else if (a === "--platform") {
      platform = readFlagValue(args, i, a);
      i += 1;
    } else if (a === "--item") {
      itemSpecs.push(readFlagValue(args, i, a));
      i += 1;
    } else {
      throw new Error(`Unknown argument "${a}". Run with --help for usage.`);
    }
  }

  let items;
  if (demo) {
    checkoutDate = checkoutDate || "2026-12-20";
    nextCheckinDate = nextCheckinDate || "2026-12-21";
    asOfDate = asOfDate || "2026-12-22";
    items =
      itemSpecs.length > 0
        ? itemSpecs.map(parseLineItemSpec)
        : [
            {
              description: "Ozone odor remediation (24-hr commercial unit)",
              category: "remediation",
              quantity: 1,
              unitPriceUsd: 195,
            },
            {
              description: "8x10 wool area rug replacement (like-for-like)",
              category: "replacement",
              quantity: 1,
              unitPriceUsd: 340,
              itemAgeYears: 1.5,
              usefulLifeYears: 5,
            },
            {
              description: "Extraordinary deep cleaning labor (hrs)",
              category: "extra_cleaning",
              quantity: 3,
              unitPriceUsd: 50,
            },
          ];
  } else {
    if (!checkoutDate) {
      throw new Error("--checkout YYYY-MM-DD is required (or pass --demo).");
    }
    items = itemSpecs.map(parseLineItemSpec);
  }

  const deadline = calculateClaimDeadline({
    checkoutDate,
    nextCheckinDate,
    asOfDate,
    platform,
  });
  const valuation = evaluateClaimItems(items);

  if (wantJson) {
    console.log(JSON.stringify({ deadline, valuation }, null, 2));
  } else {
    console.log(`Platform:   ${deadline.platform.toUpperCase()}`);
    console.log(
      `Checkout:   ${deadline.checkoutDate}\n14d Cutoff: ${deadline.cutoffDate} (${deadline.daysRemaining}d remaining — ${deadline.status.toUpperCase()})`
    );
    if (deadline.attributionWarning) {
      console.log(`WARNING:    ${deadline.attributionWarning}`);
    }
    if (valuation.rows.length > 0) {
      console.log("\nItemized Claim Breakdown:");
      valuation.rows.forEach((row, idx) => {
        const dep =
          row.category === "replacement"
            ? ` [ACV ${row.itemAgeYears ?? 0}yr/${row.usefulLifeYears ?? 5}yr]`
            : "";
        const risk = row.hasFlatFineRisk
          ? `  <-- FLAT-FINE RISK (suggest: "${row.suggestedRewrite}")`
          : "";
        console.log(`  ${idx + 1}. ${row.description}${dep}: $${row.netUsd.toFixed(2)}${risk}`);
      });
      console.log(`\nTotal Claimable Estimate: $${valuation.totalUsd.toFixed(2)} USD`);
      if (valuation.flatFineRiskCount > 0) {
        console.log(
          `ALERT: ${valuation.flatFineRiskCount} line(s) contain flat fine/penalty wording that adjusters commonly deny.`
        );
      }
    }
    console.log(
      "\nFree browser builder: https://turnseal.newideas.cc/tools/aircover-reimbursement-calculator"
    );
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
