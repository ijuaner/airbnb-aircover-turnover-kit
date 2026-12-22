import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDemoPhotoBytes, inspectPhotoBytes } from "../lib/exif.mjs";
import {
  calculateClaimDeadline,
  calculateDepreciatedAmountUsd,
  detectFlatFineRisk,
  evaluateClaimItems,
  parseLineItemSpec,
  suggestRemediationRewrite,
} from "../lib/claim.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function runCli(scriptRelPath, args) {
  return spawnSync(process.execPath, [path.join(repoRoot, scriptRelPath), ...args], {
    encoding: "utf8",
  });
}

test("inspectPhotoBytes passes intact original camera JPEG with DateTimeOriginal & device", () => {
  const { bytes, fileName } = buildDemoPhotoBytes("original_camera");
  const res = inspectPhotoBytes(bytes, fileName);
  assert.equal(res.verdict, "pass");
  assert.equal(res.format, "JPEG");
  assert.equal(res.dateTimeOriginal, "2026:12:22 10:42:18");
  assert.equal(res.cameraMake, "Apple");
  assert.equal(res.cameraModel, "iPhone 15 Pro");
  assert.equal(res.hasGpsTag, true);
  assert.equal(res.whatsappSuspected, false);
});

test("inspectPhotoBytes handles JPEG 0xFF 0xFF fill bytes before APP1 and does not flag intact WhatsApp Document photo", () => {
  const { bytes } = buildDemoPhotoBytes("original_camera");
  // Insert extra 0xFF padding byte right after SOI (0xFF 0xD8) before APP1 (0xFF 0xE1)
  const padded = new Uint8Array(bytes.length + 1);
  padded.set(bytes.subarray(0, 2), 0);
  padded[2] = 0xff;
  padded.set(bytes.subarray(2), 3);
  const res = inspectPhotoBytes(padded, "WhatsApp Image 2026-12-22 document.jpg");
  assert.equal(res.verdict, "pass");
  assert.equal(res.dateTimeOriginal, "2026:12:22 10:42:18");
  assert.equal(res.whatsappSuspected, false);
});

test("inspectPhotoBytes fails WhatsApp-stripped JPEG and flags compression risk", () => {
  const { bytes, fileName } = buildDemoPhotoBytes("whatsapp_stripped");
  const res = inspectPhotoBytes(bytes, fileName);
  assert.equal(res.verdict, "fail");
  assert.equal(res.format, "JPEG");
  assert.equal(res.hasExifHeader, false);
  assert.equal(res.dateTimeOriginal, null);
  assert.equal(res.whatsappSuspected, true);
  assert.equal(res.width, 1600);
  assert.equal(res.height, 1200);
});

test("inspectPhotoBytes fails unknown or corrupted files cleanly", () => {
  const res = inspectPhotoBytes(new Uint8Array([0x00, 0x01, 0x02]), "broken.bin");
  assert.equal(res.verdict, "fail");
  assert.equal(res.format, "Unknown");
});

test("inspectPhotoBytes detects PNG screenshot dimensions and fails missing camera timestamp", () => {
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(png.buffer);
  view.setUint32(16, 1170, false);
  view.setUint32(20, 2532, false);
  const res = inspectPhotoBytes(png, "Screenshot_2026-12-22.png");
  assert.equal(res.format, "PNG");
  assert.equal(res.width, 1170);
  assert.equal(res.height, 2532);
  assert.equal(res.verdict, "fail");
  assert.equal(res.whatsappSuspected, true);
});

test("calculateDepreciatedAmountUsd applies ACV depreciation with 20% floor only on replacement items", () => {
  assert.equal(
    calculateDepreciatedAmountUsd({
      category: "replacement",
      quantity: 1,
      unitPriceUsd: 340,
      itemAgeYears: 1.5,
      usefulLifeYears: 5,
    }),
    238
  );
  assert.equal(
    calculateDepreciatedAmountUsd({
      category: "replacement",
      quantity: 1,
      unitPriceUsd: 500,
      itemAgeYears: 12,
      usefulLifeYears: 5,
    }),
    100
  );
  assert.equal(
    calculateDepreciatedAmountUsd({
      category: "remediation",
      quantity: 2,
      unitPriceUsd: 95,
      itemAgeYears: 3,
      usefulLifeYears: 5,
    }),
    190
  );
});

test("detectFlatFineRisk catches punitive fees and suggests compliant remediation wording", () => {
  assert.equal(detectFlatFineRisk("Smoking fee - $250 house rule penalty"), true);
  assert.match(suggestRemediationRewrite("Smoking fee"), /ozone odor remediation/i);
  assert.equal(detectFlatFineRisk("Unauthorized pet fee"), true);
  assert.match(suggestRemediationRewrite("Unauthorized pet fee"), /Enzyme pet urine/i);
  assert.equal(detectFlatFineRisk("Hot-water carpet extraction (living room)"), false);
});

test("calculateClaimDeadline computes exact 14-day cutoff, rejects bad dates/platforms/order", () => {
  const res = calculateClaimDeadline({
    checkoutDate: "2026-12-20",
    nextCheckinDate: "2026-12-20",
    asOfDate: "2026-12-22",
    platform: "VRBO",
  });
  assert.equal(res.platform, "vrbo");
  assert.equal(res.cutoffDate, "2027-01-03");
  assert.equal(res.daysRemaining, 12);
  assert.equal(res.status, "open");
  assert.equal(res.sameDayTurn, true);
  assert.equal(res.hasTightTurnaround, true);
  assert.match(res.attributionWarning, /Same-day turnover/);

  assert.throws(
    () => calculateClaimDeadline({ checkoutDate: "2026-02-29", asOfDate: "2026-03-01" }),
    /Invalid --checkout/
  );
  assert.throws(
    () => calculateClaimDeadline({ checkoutDate: "2026-12-20", platform: "booking.com" }),
    /Invalid --platform/
  );
  assert.throws(
    () =>
      calculateClaimDeadline({
        checkoutDate: "2026-12-20",
        nextCheckinDate: "2026-12-19",
        asOfDate: "2026-12-22",
      }),
    /cannot be earlier/
  );
});

test("parseLineItemSpec validates empty, NaN, negative, zero-life, and extra fields strictly", () => {
  const parsed = [
    parseLineItemSpec("Smoking fine:remediation:1:250"),
    parseLineItemSpec("Rug replacement:replacement:1:300:1:5"),
  ];
  const evalRes = evaluateClaimItems(parsed);
  assert.equal(evalRes.totalUsd, 490);
  assert.equal(evalRes.flatFineRiskCount, 1);

  assert.throws(() => parseLineItemSpec("Rug:replacement::"), /required/);
  assert.throws(() => parseLineItemSpec("Rug:replacement:1:"), /required/);
  assert.throws(() => parseLineItemSpec("Rug:replacement:1:340:abc:5"), /itemAgeYears/);
  assert.throws(() => parseLineItemSpec("Rug:replacement:1:340:-2:5"), /itemAgeYears/);
  assert.throws(() => parseLineItemSpec("Rug:replacement:1:340:1:0"), /usefulLifeYears/);
  assert.throws(() => parseLineItemSpec("Rug:replacement:1:340:1:xyz"), /usefulLifeYears/);
});

test("CLI check-photo-exif supports --demo, --strict exit codes, unknown flag rejection, and clean FS errors", () => {
  const demoOut = execFileSync(
    process.execPath,
    [path.join(repoRoot, "bin/check-photo-exif.mjs"), "--demo", "--json"],
    { encoding: "utf8" }
  );
  const parsed = JSON.parse(demoOut);
  assert.equal(parsed.summary.total, 2);
  assert.equal(parsed.summary.pass, 1);
  assert.equal(parsed.summary.fail, 1);

  const strictFail = runCli("bin/check-photo-exif.mjs", ["--demo", "--strict"]);
  assert.equal(strictFail.status, 1);

  const unknownOpt = runCli("bin/check-photo-exif.mjs", ["--demo", "--strcit"]);
  assert.equal(unknownOpt.status, 1);
  assert.match(unknownOpt.stderr, /^Error: Unknown option/);
  assert.doesNotMatch(unknownOpt.stderr, /\bat\s+/);

  const helpWins = runCli("bin/check-photo-exif.mjs", ["--demo", "--help"]);
  assert.equal(helpWins.status, 0);
  assert.match(helpWins.stdout, /Usage:/);

  const missingPath = runCli("bin/check-photo-exif.mjs", ["/nonexistent/turnseal/path.jpg"]);
  assert.equal(missingPath.status, 1);
  assert.match(missingPath.stderr, /^Error: Path not found:/);
  assert.doesNotMatch(missingPath.stderr, /\bat\s+/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aircover-exif-test-"));
  try {
    const cam = buildDemoPhotoBytes("original_camera");
    fs.writeFileSync(path.join(tmpDir, cam.fileName), cam.bytes);
    const dirOut = execFileSync(
      process.execPath,
      [path.join(repoRoot, "bin/check-photo-exif.mjs"), tmpDir, "--json", "--strict"],
      { encoding: "utf8" }
    );
    const dirParsed = JSON.parse(dirOut);
    assert.equal(dirParsed.summary.pass, 1);
    assert.equal(dirParsed.summary.fail, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("CLI calc-aircover-claim handles valid JSON and exits cleanly without stack traces on bad flags/items", () => {
  const out = execFileSync(
    process.execPath,
    [
      path.join(repoRoot, "bin/calc-aircover-claim.mjs"),
      "--checkout",
      "2026-12-20",
      "--as-of",
      "2026-12-22",
      "--platform",
      "booking",
      "--item",
      "Vanity mirror replacement:replacement:1:200:1:5",
      "--json",
    ],
    { encoding: "utf8" }
  );
  const parsed = JSON.parse(out);
  assert.equal(parsed.deadline.platform, "booking");
  assert.equal(parsed.deadline.cutoffDate, "2027-01-03");
  assert.equal(parsed.valuation.totalUsd, 160);

  const badCases = [
    ["--checkout", "2026-12-20", "--item", "bad"],
    ["--checkout", "2026-12-20", "--item"],
    ["--checkout", "2026-12-20", "--next-checkin"],
    ["--checkout", "2026-12-20", "--as-of"],
    ["--checkout", "2026-12-20", "--platform", "--json"],
    ["--checkout", "2026-12-20", "--platform", "unknown"],
    ["--checkout", "2026-12-20", "--item", "Rug:replacement:1:340:abc:xyz"],
    ["--checkout", "2026-12-20", "--bogus"],
  ];
  for (const args of badCases) {
    const res = runCli("bin/calc-aircover-claim.mjs", args);
    assert.equal(res.status, 1, `Expected exit 1 for args: ${args.join(" ")}`);
    assert.match(res.stderr, /^Error:/, `Expected clean Error: prefix for ${args.join(" ")}`);
    assert.doesNotMatch(res.stderr, /\bat\s+/, `Unexpected stack trace for ${args.join(" ")}`);
  }
});
