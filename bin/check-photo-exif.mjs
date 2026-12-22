#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { buildDemoPhotoBytes, inspectPhotoBytes } from "../lib/exif.mjs";

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"]);
const KNOWN_FLAGS = new Set(["--demo", "--json", "--strict", "--help", "-h"]);

function printUsage() {
  console.log(`Usage:
  node bin/check-photo-exif.mjs <photo-or-folder> [more-paths...] [--json] [--strict]
  node bin/check-photo-exif.mjs --demo [--json]

Options:
  --demo    Run built-in WhatsApp-stripped vs original-camera fixture demo
  --json    Output structured JSON report
  --strict  Exit with code 1 if any photo fails timestamp verification
  --help    Show this help message

Interactive browser version (zero upload):
  https://turnseal.newideas.cc/tools/photo-exif-checker`);
}

function collectFiles(targetPath) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];
  if (!stat.isDirectory()) return [];
  const entries = fs.readdirSync(targetPath, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(targetPath, entry.name);
    if (!IMAGE_EXTS.has(path.extname(entry.name).toLowerCase())) continue;
    if (entry.isFile()) {
      files.push(full);
    } else if (entry.isSymbolicLink()) {
      try {
        if (fs.statSync(full).isFile()) files.push(full);
      } catch {
        // Ignore broken symlinks during directory scan
      }
    }
  }
  return files.sort();
}

try {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  let wantJson = false;
  let strict = false;
  let demo = false;
  const targets = [];

  for (const arg of args) {
    if (arg.startsWith("-")) {
      if (!KNOWN_FLAGS.has(arg)) {
        throw new Error(`Unknown option "${arg}". Run with --help for usage.`);
      }
      if (arg === "--json") wantJson = true;
      else if (arg === "--strict") strict = true;
      else if (arg === "--demo") demo = true;
    } else {
      targets.push(arg);
    }
  }

  if (!demo && targets.length === 0) {
    printUsage();
    process.exit(1);
  }

  const results = [];

  if (demo) {
    for (const kind of ["original_camera", "whatsapp_stripped"]) {
      const sample = buildDemoPhotoBytes(kind);
      results.push(inspectPhotoBytes(sample.bytes, sample.fileName));
    }
  } else {
    const files = [];
    for (const target of targets) {
      if (!fs.existsSync(target)) {
        throw new Error(`Path not found: ${target}`);
      }
      files.push(...collectFiles(target));
    }
    if (files.length === 0) {
      throw new Error("No JPEG, HEIC, PNG, or WebP files found in target path(s).");
    }
    for (const filePath of files) {
      const buf = fs.readFileSync(filePath);
      results.push(inspectPhotoBytes(buf, path.basename(filePath)));
    }
  }

  const summary = {
    total: results.length,
    pass: results.filter((r) => r.verdict === "pass").length,
    warning: results.filter((r) => r.verdict === "warning").length,
    fail: results.filter((r) => r.verdict === "fail").length,
  };

  if (wantJson) {
    console.log(JSON.stringify({ summary, results }, null, 2));
  } else {
    for (const r of results) {
      const badge = r.verdict === "pass" ? "PASS" : r.verdict === "warning" ? "WARN" : "FAIL";
      const dims = r.width && r.height ? `${r.width}x${r.height}` : "unknown-dims";
      const device = [r.cameraMake, r.cameraModel].filter(Boolean).join(" ") || "missing";
      console.log(`[${badge}] ${r.fileName} (${r.format}, ${dims})`);
      console.log(`  Verdict:   ${r.verdictTitle}`);
      console.log(`  Timestamp: ${r.dateTimeOriginal || r.dateTimeDigitized || "MISSING"}`);
      console.log(`  Camera:    ${device}`);
      console.log(`  WhatsApp?: ${r.whatsappSuspected ? "LIKELY STRIPPED" : "no"}`);
      for (const reason of r.reasons) {
        console.log(`  - ${reason}`);
      }
    }
    console.log(
      `\nSummary: ${summary.total} photo(s) inspected — ${summary.pass} pass, ${summary.warning} warning, ${summary.fail} fail.`
    );
    console.log("Browser tool (zero upload): https://turnseal.newideas.cc/tools/photo-exif-checker");
  }

  if (strict && summary.fail > 0) {
    process.exit(1);
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
