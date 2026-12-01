# Run Time In Zones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the Time in zones section on run detail pages, from the run's heart rate histogram.

**Architecture:** `getActivity` reads `hr_histogram` for runs (new `selectHrHistogram`) and returns it with the profile zone bounds; the frontend turns bins into zone times and reuses `HrZones`, which now takes computed zone times.

**Tech Stack:** tRPC, Effect v4, Supabase, React, vite-plus tests.

**Spec:** `docs/tech-specs/initiatives/2026-11-28-free-activity-heart-rate/tech-spec.md` ("Addendum: time in zones on runs").

## Global Constraints

Same as `docs/tech-specs/initiatives/2026-11-28-free-activity-heart-rate/implementation-plan.md`: English, no em-dash, `@/` imports, types at the top, `selectColumns` and a `user_id` filter on every query, tests by `data-testid` only, errors only as toasts.

## Review Focus

- A run with `hr_histogram` null (not backfilled): no zones section, no error. Pinned in Task 3.
- A run whose histogram has no bins (no heart rate): no zones section and no profile read. Pinned in Tasks 1 and 3.
- A Zepp run (no series, histogram present): zones shown. Covered by the histogram source in Task 1.

---

### Task 1: Backend

**Files:** `src/_bff/modules/training/repositories/activities.repository.ts`, `src/_bff/lib/error-codes.ts`, `src/_bff/modules/training/services/get-activity.service.ts`; tests `repositories/__tests__/hr-series.repository.test.ts` (add `selectHrHistogram`), `services/__tests__/get-activity.service.test.ts`.

**Produces:** `selectHrHistogram(supabase, userId, id): Effect<HrHistogram | null, ActivityQueryError>` (codes `TRAINING_HR_HISTOGRAM_SELECT`, `_ERR`); `getActivity` result gains `hrHistogram: HrHistogram | null`.

- [ ] Tests: a run with bins returns `hrHistogram` and `hrZoneBounds`; a run with empty bins returns the histogram, null bounds, no profile read; an `other` activity returns `hrHistogram: null`; `withHeartRate: false` reads neither. Repository: filters, malformed reads as null, error tags.
- [ ] Run them, see them fail. Implement. Run `pnpm test src/_bff/modules/training`, see them pass. Commit.

### Task 2: Zone time from a histogram and the shared HrZones

**Files:** `src/modules/activity/hr-utils.ts`, `src/modules/activity/hr-zones.tsx`, `src/modules/activity/free-activity-heart-rate.tsx`; tests `hr-utils.test.ts`, `hr-zones.test.tsx`.

**Produces:** `timeInZonesFromHistogram(histogram: HrHistogram, bounds: HrZoneBounds[]): ZoneTime[]`; `HrZones({ zoneTimes }: { zoneTimes: ZoneTime[] | null })`.

- [ ] Tests: bins `[[120, 60, 0], [150, 120, 0], [200, 60, 0]]` with the 190/50 bounds give Z1 60 s 0.25, Z3 120 s 0.5, Z5 60 s 0.25; HrZones tests pass `zoneTimes` (null shows `hr-zones-empty`).
- [ ] Run, fail, implement, pass (`pnpm test src/modules/activity`), commit.

### Task 3: Run page

**Files:** `src/modules/activity/activity-view.tsx`, `src/modules/activity/activity-detail.tsx`, `docs/tech-specs/core/ux-design.md`; test `src/modules/activity/__tests__/run-time-in-zones.test.tsx`.

- [ ] Tests: a run with a histogram with bins and bounds shows `hr-zones` with `hr-zone-3-time`; null bounds shows `hr-zones-empty`; null histogram or empty bins shows no `hr-zones`; a hyrox activity with a histogram shows no `hr-zones`; `ActivityDetail` passes `hrHistogram` through.
- [ ] Run, fail, implement, pass, update ux-design.md, run `pnpm test`, commit.
