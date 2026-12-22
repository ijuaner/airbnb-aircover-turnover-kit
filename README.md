# Airbnb AirCover Claim & Bilingual Turnover Checklist Kit (Free Open-Source Templates)

[![Live Free Tool](https://img.shields.io/badge/Free_Tool-AirCover_Claim_PDF_Generator-10b981?style=for-the-badge)](https://turnseal.newideas.cc/tools/aircover-packet?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)
[![Reimbursement Builder](https://img.shields.io/badge/Free_Tool-Itemized_Invoice_%26_Depreciation-059669?style=for-the-badge)](https://turnseal.newideas.cc/tools/aircover-reimbursement-calculator?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)
[![14-Day Calculator](https://img.shields.io/badge/Free_Tool-14--Day_Deadline_Calculator-0284c7?style=for-the-badge)](https://turnseal.newideas.cc/tools/aircover-deadline-calculator?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)
[![EXIF Checker](https://img.shields.io/badge/Free_Tool-Photo_Timestamp_Checker-6366f1?style=for-the-badge)](https://turnseal.newideas.cc/tools/photo-exif-checker?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)
[![Bilingual Demo](https://img.shields.io/badge/Demo-EN%2FES_Cleaner_Magic_Link-0f172a?style=for-the-badge)](https://turnseal.newideas.cc/c/demo-oceanview-2b2b?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)

Open-source operational templates and **zero-dependency offline Node.js CLIs** for **Airbnb, VRBO, and Booking.com hosts, co-hosts, and independent short-term rental (STR) cleaning teams** who want to stop losing damage claims over missing pre-check-in photos, stripped WhatsApp EXIF timestamps, flat-fine denials, or English/Spanish communication gaps.

Maintained by [TurnSeal](https://turnseal.newideas.cc/?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) (free Starter tier, **$12 one-time Single Claim Pass**, or flat monthly plans for up to 10–30 units).

---

## What's Inside This Kit

| File | What It Solves | Interactive Web Version |
| --- | --- | --- |
| [`templates/bilingual-turnover-checklist-en-es.md`](templates/bilingual-turnover-checklist-en-es.md) | Room-by-room **English & Español** turnover checklist with mandatory photo checkpoints | [Printable Guide + No-App Cleaner Link](https://turnseal.newideas.cc/guides/spanish-airbnb-cleaning-checklist?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) |
| [`templates/aircover-senior-escalation-appeal.md`](templates/aircover-senior-escalation-appeal.md) | Copy-paste **Round-1 Denial Escalation Script** for requesting a Senior Case Manager review | [7 Reasons AirCover Denies Claims](https://turnseal.newideas.cc/guides/aircover-claim-denied-checklist?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) |
| [`templates/itemized-damage-invoice-template.md`](templates/itemized-damage-invoice-template.md) | Clean itemized damage & replacement invoice format (no round-number guesses) | [Free AirCover Invoice & Depreciation Builder](https://turnseal.newideas.cc/tools/aircover-reimbursement-calculator?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) |
| [`templates/smoke-odor-remediation-claim-script.md`](templates/smoke-odor-remediation-claim-script.md) | Exact physical proof checklist & Resolution Center wording for **indoor smoke odor** claims | [Smoke Damage Proof Guide](https://turnseal.newideas.cc/guides/airbnb-guest-smoke-damage-claim?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) |
| [`templates/pet-damage-aircover-claim-script.md`](templates/pet-damage-aircover-claim-script.md) | Physical evidence checklist, enzymatic extraction invoice & appeal script for **pet damage / undisclosed pets** | [Pet Damage AirCover Guide](https://turnseal.newideas.cc/guides/airbnb-pet-damage-aircover-claim?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) |
| [`templates/extra-cleaning-fee-claim-template.md`](templates/extra-cleaning-fee-claim-template.md) | Incremental extraordinary-cleaning invoice format that avoids **flat-fine & double-billing denials** | [Excessive Mess & Extra Cleaning Guide](https://turnseal.newideas.cc/guides/airbnb-extra-cleaning-fee-aircover-claim?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) |
| [`templates/booking-com-damage-claim-evidence-checklist.md`](templates/booking-com-damage-claim-evidence-checklist.md) | **Booking.com Damage Program & deposit** 14-day Extranet checklist, invoice format & message script | [Booking.com Damage Claim Guide](https://turnseal.newideas.cc/guides/booking-com-damage-claim-evidence?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) |

---

## Offline Zero-Dependency CLI Tools (Node.js 18+)

Audit turnover photos and compute claim cutoffs/depreciation locally on your own machine—no external packages, no network calls, and no photo uploads:

```bash
# 1. Inspect a photo or folder of cleaner photos for stripped WhatsApp EXIF timestamps
node bin/check-photo-exif.mjs ./turnover-photos --strict
node bin/check-photo-exif.mjs --demo --json

# 2. Calculate 14-day AirCover / VRBO / Booking.com cutoff, ACV depreciation, and flat-fine risk
node bin/calc-aircover-claim.mjs \
  --checkout 2026-12-20 \
  --next-checkin 2026-12-21 \
  --platform airbnb \
  --item "Ozone odor remediation:remediation:1:195" \
  --item "Wool area rug replacement:replacement:1:340:1.5:5"

# Run the built-in unit test suite
npm test
```

---

## Free Interactive Web Tools (No Login Required)

1. **[15-Second AirCover / VRBO Claim PDF Generator](https://turnseal.newideas.cc/tools/aircover-packet?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)** — Upload Before/After photos + an English or Spanish cleaner note to build a tamper-proof, timestamped evidence packet PDF.
2. **[AirCover Itemized Invoice, Depreciation & Appeal Builder](https://turnseal.newideas.cc/tools/aircover-reimbursement-calculator?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)** — Calculate Actual Cash Value replacement depreciation, catch flat-fine denial triggers, and copy clean Resolution Center claim text.
3. **[Photo Timestamp & WhatsApp EXIF Strip Checker (100% Browser-Local)](https://turnseal.newideas.cc/tools/photo-exif-checker?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)** — Inspect JPEG/HEIC/PNG cleaner photos directly in your browser (zero upload) to verify whether WhatsApp or SMS stripped the original camera date before you file.
4. **[AirCover & VRBO 14-Day Claim Deadline Calculator](https://turnseal.newideas.cc/tools/aircover-deadline-calculator?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)** — Check your exact 14-day cutoff date, next-guest attribution overlap risk, and 0–100 evidence readiness score.
5. **[Live No-App Bilingual Cleaner Demo (EN / Español)](https://turnseal.newideas.cc/c/demo-oceanview-2b2b?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)** — Test the mobile browser link cleaners use with zero App Store download.

---

## Deep-Dive Host Guides & Comparisons

- **Evidence & Claim Playbooks**: [7 Reasons AirCover Claims Get Denied](https://turnseal.newideas.cc/guides/aircover-claim-denied-checklist?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [Booking.com Damage Claim Checklist](https://turnseal.newideas.cc/guides/booking-com-damage-claim-evidence?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [Excessive Mess & Extra Cleaning Claims](https://turnseal.newideas.cc/guides/airbnb-extra-cleaning-fee-aircover-claim?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [Pet Damage & Unauthorized Pet Claims](https://turnseal.newideas.cc/guides/airbnb-pet-damage-aircover-claim?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [Airbnb Smoke Damage Claim Proof](https://turnseal.newideas.cc/guides/airbnb-guest-smoke-damage-claim?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [VRBO Damage Deposit Evidence Checklist](https://turnseal.newideas.cc/guides/vrbo-damage-claim-evidence?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [Why WhatsApp Strips EXIF Timestamps](https://turnseal.newideas.cc/guides/whatsapp-exif-airbnb-claims?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)
- **Cleaner Workflow & Alternatives**: [Best Airbnb Cleaner Photo App (No Download)](https://turnseal.newideas.cc/guides/airbnb-cleaner-photo-app-no-download?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [TurnSeal vs Turno (Flat Pricing vs Per-Property)](https://turnseal.newideas.cc/compare/turno-alternative?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [TurnSeal vs Properly (No Cleaner App & Flat Pricing)](https://turnseal.newideas.cc/compare/properly-alternative?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit) · [TurnSeal vs Breezeway](https://turnseal.newideas.cc/compare/breezeway-alternative?utm_source=github&utm_medium=readme&utm_campaign=aircover_kit)

## License

MIT — free to copy, print, adapt, and share with your hosting or cleaning team.
