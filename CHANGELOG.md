# Changelog

All notable changes to the State Real-Estate AI Disclosure Tracker.

## [0.1] — 2026-05-29

### Added

- Initial draft event schema (`schema/disclosure-event.schema.json`).
- 10-state lifecycle taxonomy: `proposed` → `in-committee` → `passed-one-chamber` → `enacted-awaiting-effective` → `effective` → `amended` → `superseded` → `sunset` → `vetoed` → `withdrawn`.
- 10-activity scope taxonomy (AI mortgage underwriting, pricing engine, AVM, appraisal bias screening, tenant screening, property management, marketing, listing recommendation, customer-service chatbot, document extraction).
- 12-actor scope taxonomy (depository institution, non-depository mortgage lender, mortgage broker, real estate broker / salesperson, appraiser, AMC, property manager, tenant screening company, title insurer, settlement agent, AVM vendor).
- 13-doctrine `obligation_kinds` taxonomy.
- Conditional schema requirements: `effective_date` required when lifecycle_state = `effective`; `sunset_date` required when `sunset`; `supersedes_event_id` required when `amended` / `superseded`.
- Node verifier (`src/verify.mjs`) enforcing schema (exit 1) + state-machine transitions (exit 2) + supersedes-reference validity (exit 3).
- Seed coverage for **US-CA** (SB 942, effective 2026-01-01), **US-CO** (SB 24-205, effective 2026-02-01), **US-IL** (HB 3773 / PA 104-0049, effective 2026-01-01), **US-NY** (S 1169 / A 768, in-committee), **US-TX** (HB 1709 TRAIGA, passed Texas House).
- CI workflow.

### Not yet

- Remaining 45 states + DC + PR + VI (added per PR as bills are filed / signed).
- Effective-date-as-of query helper (planned: `node src/effective-as-of.mjs US-CA 2026-02-15`).
- Cross-state obligation_kinds diff (planned).
- Federal-floor overlay (CFPB, DOJ, HUD, FTC) — federal floor lives in `respa-readiness-evidence-bundle` for now.
