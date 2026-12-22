/**
 * Zero-dependency AirCover / VRBO / Booking.com claim deadline,
 * Actual Cash Value (ACV) depreciation, and flat-fine denial-risk calculator.
 */

const FLAT_FINE_REGEX =
  /\b(fine|fines|penalty|penalties|punitive|violation fee|rule break|smoking fee|pet fee|house rule fee)\b/i;

const VALID_CATEGORIES = new Set(["remediation", "replacement", "extra_cleaning", "repair"]);
const VALID_PLATFORMS = new Set(["airbnb", "vrbo", "booking"]);

export function detectFlatFineRisk(description) {
  return FLAT_FINE_REGEX.test(String(description || ""));
}

export function suggestRemediationRewrite(description) {
  const text = String(description || "");
  if (/smok/i.test(text)) {
    return "Professional ozone odor remediation & soft-surface smoke deodorizing";
  }
  if (/pet|dog|cat/i.test(text)) {
    return "Enzyme pet urine extraction & allergen deep cleaning";
  }
  return "Itemized extraordinary remediation & restoration labor";
}

export function calculateDepreciatedAmountUsd(item) {
  const qty = Math.max(0, Number(item.quantity) || 0);
  const unitPrice = Math.max(0, Number(item.unitPriceUsd) || 0);
  const gross = qty * unitPrice;
  if (item.category !== "replacement") {
    return Math.round(gross * 100) / 100;
  }
  const rawLife =
    item.usefulLifeYears === undefined || item.usefulLifeYears === null
      ? 5
      : Number(item.usefulLifeYears);
  const life = Number.isFinite(rawLife) && rawLife > 0 ? rawLife : 5;
  const rawAge =
    item.itemAgeYears === undefined || item.itemAgeYears === null ? 0 : Number(item.itemAgeYears);
  const age = Number.isFinite(rawAge) && rawAge >= 0 ? rawAge : 0;
  const remainingRatio = Math.max(0.2, Math.min(1, (life - age) / life));
  return Math.round(gross * remainingRatio * 100) / 100;
}

function parseIsoDateUtc(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || "").trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt;
}

function formatIsoDateUtc(dt) {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function calculateClaimDeadline({
  checkoutDate,
  nextCheckinDate = null,
  asOfDate = null,
  platform = "airbnb",
}) {
  const co = parseIsoDateUtc(checkoutDate);
  if (!co) {
    throw new Error(`Invalid --checkout date "${checkoutDate}". Use YYYY-MM-DD.`);
  }
  const today = asOfDate
    ? parseIsoDateUtc(asOfDate)
    : parseIsoDateUtc(new Date().toISOString().slice(0, 10));
  if (!today) {
    throw new Error(`Invalid --as-of date "${asOfDate}". Use YYYY-MM-DD.`);
  }

  const normalizedPlatform = String(platform || "airbnb").trim().toLowerCase();
  if (!VALID_PLATFORMS.has(normalizedPlatform)) {
    throw new Error(
      `Invalid --platform "${platform}". Expected airbnb, vrbo, or booking.`
    );
  }
  const cutoff = new Date(co.getTime() + 14 * 24 * 60 * 60 * 1000);
  const daysRemaining = Math.round((cutoff.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));

  let nextCi = null;
  if (nextCheckinDate) {
    nextCi = parseIsoDateUtc(nextCheckinDate);
    if (!nextCi) {
      throw new Error(`Invalid --next-checkin date "${nextCheckinDate}". Use YYYY-MM-DD.`);
    }
    if (nextCi.getTime() < co.getTime()) {
      throw new Error(
        `Invalid --next-checkin date "${nextCheckinDate}": cannot be earlier than --checkout date "${checkoutDate}".`
      );
    }
  }

  const hasTightTurnaround = Boolean(
    nextCi && nextCi.getTime() >= co.getTime() && nextCi.getTime() <= cutoff.getTime()
  );
  const sameDayTurn = Boolean(nextCi && nextCi.getTime() === co.getTime());

  let status = "open";
  if (daysRemaining < 0) status = "expired";
  else if (daysRemaining <= 3) status = "urgent";

  return {
    platform: normalizedPlatform,
    checkoutDate: formatIsoDateUtc(co),
    cutoffDate: formatIsoDateUtc(cutoff),
    asOfDate: formatIsoDateUtc(today),
    daysRemaining,
    status,
    nextCheckinDate: nextCi ? formatIsoDateUtc(nextCi) : null,
    hasTightTurnaround,
    sameDayTurn,
    attributionWarning: sameDayTurn
      ? "Same-day turnover: seal timestamped damage photos BEFORE the next guest checks in."
      : hasTightTurnaround
        ? `Next guest checks in on ${formatIsoDateUtc(nextCi)} (before the 14-day cutoff): document and seal damage photos before arrival to avoid attribution disputes.`
        : null,
  };
}

/**
 * Parses a CLI line item spec: "description:category:qty:unitPrice[:ageYears:lifeYears]"
 */
export function parseLineItemSpec(spec) {
  const parts = String(spec ?? "").split(":");
  if (parts.length < 4 || parts.length > 6) {
    throw new Error(
      `Invalid --item "${spec}". Expected "description:category:qty:unitPrice[:ageYears:lifeYears]".`
    );
  }
  const description = parts[0].trim();
  const category = parts[1].trim().toLowerCase();
  const qtyStr = parts[2].trim();
  const priceStr = parts[3].trim();
  const ageStr = parts[4] !== undefined ? parts[4].trim() : "";
  const lifeStr = parts[5] !== undefined ? parts[5].trim() : "";

  if (!description) throw new Error(`Missing item description in "${spec}".`);
  if (!VALID_CATEGORIES.has(category)) {
    throw new Error(
      `Invalid category "${category}" in "${spec}". Use remediation, replacement, extra_cleaning, or repair.`
    );
  }
  if (!qtyStr || !priceStr) {
    throw new Error(`Quantity and unitPrice are required in "${spec}".`);
  }
  const quantity = Number(qtyStr);
  const unitPriceUsd = Number(priceStr);
  if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(unitPriceUsd) || unitPriceUsd < 0) {
    throw new Error(`Quantity and unitPrice must be non-negative numbers in "${spec}".`);
  }

  let itemAgeYears;
  if (ageStr !== "") {
    itemAgeYears = Number(ageStr);
    if (!Number.isFinite(itemAgeYears) || itemAgeYears < 0) {
      throw new Error(`itemAgeYears must be a non-negative number in "${spec}".`);
    }
  }

  let usefulLifeYears;
  if (lifeStr !== "") {
    usefulLifeYears = Number(lifeStr);
    if (!Number.isFinite(usefulLifeYears) || usefulLifeYears <= 0) {
      throw new Error(`usefulLifeYears must be a positive number in "${spec}".`);
    }
  }

  return {
    description,
    category,
    quantity,
    unitPriceUsd,
    itemAgeYears,
    usefulLifeYears,
  };
}

export function evaluateClaimItems(items) {
  const rows = items.map((item) => {
    const netUsd = calculateDepreciatedAmountUsd(item);
    const hasFlatFineRisk = detectFlatFineRisk(item.description);
    return {
      ...item,
      netUsd,
      hasFlatFineRisk,
      suggestedRewrite: hasFlatFineRisk ? suggestRemediationRewrite(item.description) : null,
    };
  });
  const totalUsd = Math.round(rows.reduce((sum, r) => sum + r.netUsd, 0) * 100) / 100;
  const flatFineRiskCount = rows.filter((r) => r.hasFlatFineRisk).length;
  return { rows, totalUsd, flatFineRiskCount };
}
