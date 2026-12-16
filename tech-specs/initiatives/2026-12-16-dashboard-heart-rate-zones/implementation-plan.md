# Dashboard heart rate zones Implementation Plan

> **For agentic workers:** Use the plan task by task and verify each task before continuing.

**Goal:** Show athletes their profile-specific Z1 to Z5 heart rate ranges and explain the Karvonen calculation in the dashboard Overview tab.

**Architecture:** Render a presentation-only card from the existing `useRunProgress` result alongside the running summary in Overview. Place it after the goals and summary, keep it visible when the selected range has no runs, and reserve its space in the loading state.

**Tech Stack:** TypeScript, React, existing shared HR-zone constants, Vitest via `pnpm test`.

**Spec:** [tech-specs/initiatives/2026-12-16-dashboard-heart-rate-zones/tech-spec.md](tech-spec.md)

## Global Constraints

- Reuse `zoneBoundsBpm` and the existing `HR_ZONES` definitions. Do not duplicate thresholds or compute bounds in the UI.
- Follow the dashboard's existing card and Settings-link patterns.
- Keep the dashboard-progress core spec current.
- UI copy and identifiers are in English.
- Locate test elements by `data-testid` only, and run tests through `pnpm test`.

## Review Focus

- Bounds are inclusive and use the exact profile-specific rounded floors, including Z1 below Z2 and open-ended Z5. Test all five ranges using max HR 190 and resting HR 50.
- Missing or invalid profile HR values must not produce misleading ranges. Test the Settings guidance when `zoneBounds` is `null`.
- The reference is independent of the selected range's run count. Test the section in Overview when the range has no runs.
- The new card must not shift into place after loading. Test its loading placeholder in the Overview loading view.

---

### Task 1: Create the heart rate zones reference card

**Files:**

- Create: `apps/web/src/modules/dashboard/progress/heart-rate-zones-card.tsx`
- Create: `apps/web/src/modules/dashboard/progress/__tests__/heart-rate-zones-card.test.tsx`

**Interfaces:**

- Consumes: `HrZoneBounds[] | null` and `HR_ZONES` from `@roxcoach/bff/core/constants/hr-zones.constants`.
- Produces: `HeartRateZonesCard({ zoneBounds }: Props)` and `HeartRateZonesCardLoading()`.

- [x] **Step 1: Write focused card tests**

Test that the card renders five named zones and their exact inclusive ranges for max HR 190 and resting HR 50: Z1 `0-133 bpm`, Z2 `134-147 bpm`, Z3 `148-161 bpm`, Z4 `162-175 bpm`, and Z5 `176+ bpm`. Assert the method explanation describes the heart rate reserve, fixed floors, rounding, Z1, and Z5. Also test that `null` bounds show a Settings link instead of zone rows.

- [x] **Step 2: Run the card tests and confirm they fail**

Run: `pnpm test apps/web/src/modules/dashboard/progress/__tests__/heart-rate-zones-card.test.tsx`

Expected: FAIL because the card does not exist.

- [x] **Step 3: Implement the card and its loading placeholder**

Render the shared zone names and supplied bounds, format the upper-unbounded zone as `<floor>+ bpm`, and use the existing Settings guidance when bounds are `null`. Keep the method explanation visible while loading.

- [x] **Step 4: Run the card tests**

Run: `pnpm test apps/web/src/modules/dashboard/progress/__tests__/heart-rate-zones-card.test.tsx`

Expected: PASS.

### Task 2: Add the reference to the Overview tab and update its specs

**Files:**

- Modify: `apps/web/src/modules/dashboard/triathlon/overview-tab.tsx`
- Modify: `apps/web/src/modules/dashboard/triathlon/__tests__/triathlon-dashboard.test.tsx`
- Modify: `apps/web/src/modules/dashboard/progress/run-progress-view.tsx`
- Delete: `apps/web/src/modules/dashboard/progress/run-summary.tsx`
- Modify: `apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx`
- Modify: `tech-specs/core/dashboard-progress.md`
- Modify: `tech-specs/initiatives/2026-12-15-triathlon-dashboard/tech-spec.md`
- Modify: `tech-specs/README.md`

**Interfaces:**

- Consumes: `HeartRateZonesCard` and `HeartRateZonesCardLoading` from Task 1.
- Produces: An Overview tab that renders the card after the goals and running summary from the same progress query.

- [x] **Step 1: Add Run view tests**

Assert the card follows the running summary in Overview, remains visible when `kpis.runs` is zero, is absent from Run, and has a loading placeholder in `OverviewTabLoading`.

- [x] **Step 2: Integrate the card in populated, empty-range, and loading views**

Move ownership of `useRunProgress(range)` into `OverviewTab`, then pass the same result to `RunSummaryCard` and `HeartRateZonesCard`. Do not add a second progress query. Remove the card from `RunProgressView` and its loading view.

- [x] **Step 3: Update the dashboard progress spec and initiative index**

Document the Overview placement, algorithm explanation, no-runs behavior, and Settings fallback in the core dashboard and Triathlon specs. Add this initiative to `tech-specs/README.md`.

- [x] **Step 4: Run the focused dashboard tests**

Run: `pnpm test apps/web/src/modules/dashboard/progress/__tests__/heart-rate-zones-card.test.tsx apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx apps/web/src/modules/dashboard/progress/__tests__/zone-effort-utils.test.ts apps/web/src/modules/dashboard/triathlon/__tests__/triathlon-dashboard.test.tsx`

Expected: PASS.

- [x] **Step 5: Run lint and type checks**

Run: `pnpm check`

Expected: PASS.

- [x] **Step 6: Check unused exports and dependencies**

Run: `pnpm knip`

Expected: PASS.
