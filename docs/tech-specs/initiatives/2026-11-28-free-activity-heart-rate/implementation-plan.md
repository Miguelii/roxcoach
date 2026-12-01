# Free Activity Heart Rate Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give category `other` activities a detail page built around heart rate: a heart rate over time chart with zone bands, time in each zone, and only the metrics that mean something.

**Architecture:** Every uploaded file stores a downsampled heart rate series (`activities.hr_series`, 5 s buckets) built in the same pass as the histograms, and the backfill tool fills old rows from the stored files. `training.getActivity` returns the series and the profile zone bounds for `other` activities only. The activity view renders a new SVG `HrTimeChart` and a time-in-zones section for that category.

**Tech Stack:** Next.js (read `node_modules/next/dist/docs/` before touching routing), tRPC, Effect v4, Supabase (`roxcoach` schema), zod, PGlite migration tests, vite-plus tests (`pnpm test`), Tailwind with semantic tokens.

**Spec:** `docs/tech-specs/initiatives/2026-11-28-free-activity-heart-rate/tech-spec.md` (read it first; also `docs/tech-specs/core/manual-upload.md`, `docs/tech-specs/core/dashboard-progress.md` "Heart rate zones", `docs/tech-specs/core/architecture.md`).

## Global Constraints

- English everywhere (code, copy, comments). Never an em-dash, anywhere.
- `@/` imports only, never relative. Types at the top of the file. Props as a named `type Props`.
- `HR_SERIES_STEP_S = 5`. Gaps longer than `MAX_SAMPLE_GAP_S` (10 s) break the line. Valid bpm is `MIN_HR_BPM..MAX_HR_BPM` (30..250). Movement never filters a series sample.
- Stored shape: `{ "v": 1, "step_s": 5, "points": [[offset_s, bpm], ...] }`, offsets from `started_at`, multiples of `step_s`, bpm the rounded bucket mean. Null = not computed, empty `points` = no usable heart rate.
- Series and zone bounds are returned only for category `other`. Every other category gets `null`.
- Every select goes through `selectColumns(DbTables.ACTIVITIES, [...])`. Every query filters by `user_id`.
- Errors are toasts only; a section without data renders nothing. Tests locate by `data-testid` only.
- Semantic color tokens only, merged with `cn()`. No comment that restates the code.
- `pnpm db:types` in the same change as the migration. Each commit passes `pnpm fmt`, `pnpm check`, `pnpm knip`; run `pnpm test` before committing.
- Do not start a dev server. Do not push. Do not apply the migration to Supabase or run the backfill: the owner does both.

## Review Focus

- A file with no heart rate at all (`points: []`): no chart, no zones section, no error, metrics still shown. Pinned in Task 3 and Task 6.
- A pause or lost contact longer than 10 s: the line and area split into pieces instead of bridging the gap with a straight segment. Pinned in Task 4 (`splitAtGaps`) and Task 5.
- A profile without `max_hr` or `resting_hr`: zones section shows the Settings empty state, chart renders without bands. Pinned in Task 5 and Task 6.
- A session longer than one hour: axis ticks and tooltip read `h:mm:ss`, not minutes above 59. Pinned in Task 5.
- An old activity the backfill has not reached (`hr_series` null) with one lap: metrics only, the single lap table stays hidden. Pinned in Task 6.

---

### Task 1: Heart rate series helper

**Files:**

- Create: `src/_bff/modules/training/helpers/build-hr-series.helper.ts`
- Modify: `src/_bff/modules/training/types/progress.ts` (add types next to `HrHistogram`)
- Modify: `src/_bff/core/constants/progress.constants.ts` (add `HR_SERIES_STEP_S = 5`)
- Test: `src/_bff/modules/training/helpers/__tests__/build-hr-series.helper.test.ts`

**Interfaces:**

- Produces:
    - `type HrSeriesPoint = [offsetS: number, bpm: number]`
    - `type HrSeries = { v: 1; step_s: number; points: HrSeriesPoint[] }` (stored shape)
    - `type HrSeriesDTO = { stepS: number; points: HrSeriesPoint[] }` (wire shape)
    - `buildHrSeries(samples: HrSample[], startedAt: string): HrSeries`
    - `parseHrSeries(value: unknown): HrSeries | null` (zod, `v: 1` only; same oxlint disable comment as `parseHrHistogram`)

- [ ] **Step 1: Write the failing tests**

`startedAt = '2026-11-28T10:00:00.000Z'`, `t0 = Date.parse(startedAt)`, samples with `distanceM: null, speedMps: null`:

- `buckets samples into 5 s means`: hr 100 at t0, 104 at t0+2s, 110 at t0+5s, 111 at t0+9s gives `{ v: 1, step_s: 5, points: [[0, 102], [5, 111]] }` (110.5 rounds to 111).
- `keeps stationary samples`: samples without distance or speed are counted (the histogram drops them).
- `drops bpm outside 30..250 and null hr`: hr 20, 260 and null produce no point; a bucket with only those has no point.
- `ignores samples before the start`: a sample at t0-3s is not in the output.
- `leaves empty buckets out`: samples at t0 and t0+30s give offsets `[0, 30]` only.
- `returns empty points for no samples`: `buildHrSeries([], startedAt)` is `{ v: 1, step_s: 5, points: [] }`.
- `parseHrSeries` returns the value for a valid series, `null` for `{ v: 2, ... }`, for a point with three numbers, and for `null`.

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm test src/_bff/modules/training/helpers/__tests__/build-hr-series.helper.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement the types, the constant and both functions**

Bucket index `Math.floor((t - start) / 1000 / HR_SERIES_STEP_S)`, offset `index * HR_SERIES_STEP_S`, sorted ascending.

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm test src/_bff/modules/training/helpers/__tests__/build-hr-series.helper.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/_bff/modules/training/helpers/build-hr-series.helper.ts src/_bff/modules/training/helpers/__tests__/build-hr-series.helper.test.ts src/_bff/modules/training/types/progress.ts src/_bff/core/constants/progress.constants.ts
git commit -m "feat(training): build a 5 s heart rate series from track points"
```

---

### Task 2: Store the series on upload and in the backfill

**Files:**

- Create: `db/migrations/0027_activity_hr_series.sql` (same shape as `0016_race_readiness.sql`: `begin`, `alter table roxcoach.activities add column hr_series jsonb`, `comment on column`, the `schema_migrations` insert, `commit`)
- Modify: `src/_bff/core/db/database.types.ts` (generated with `pnpm db:types`, never by hand)
- Modify: `src/_bff/modules/training/types/index.ts:107-126` (`ParsedActivity.hrSeries: HrSeries`)
- Modify: `src/_bff/modules/training/helpers/parse-fit.helper.ts`, `parse-tcx.helper.ts`, `parse-gpx.helper.ts` (build `hrSeries` from the same samples as `hrHistogram`, with the parsed `startedAt`)
- Modify: `src/_bff/modules/training/services/upload-activity.service.ts:156` (write `hr_series: parsed.hrSeries`)
- Modify: `src/_bff/modules/training/repositories/activities.repository.ts:227-277` (`selectBackfillTargets` filter, `updateHistograms`)
- Modify: `src/_bff/modules/training/services/backfill-histograms.service.ts`
- Modify specs: `docs/tech-specs/core/database.md` (column row and migration table row for `0027`), `docs/tech-specs/core/manual-upload.md` (Storage section and Backfill), `docs/tech-specs/core/dashboard-progress.md` (backfill paragraph)
- Test: `db/tests/schema.test.ts`, `src/_bff/modules/training/helpers/__tests__/parse-activity-file.helper.test.ts`, `src/_bff/modules/training/services/__tests__/upload-activity.service.test.ts`, `src/_bff/modules/training/services/__tests__/backfill-histograms.service.test.ts`, `src/_bff/modules/training/repositories/__tests__/` (the file that covers `selectBackfillTargets`)

**Interfaces:**

- Consumes: `buildHrSeries`, `HrSeries` (Task 1).
- Produces:
    - `ParsedActivity.hrSeries: HrSeries`
    - `updateHistograms(supabase, userId, activityId, values: { hrHistogram: HrHistogram | null; paceHistogram: PaceHistogram | null; hrSeries: HrSeries | null })`: writes only the keys that are not null.
    - `selectBackfillTargets` returns `{ activityId, storagePath, missing: { hrHistogram: boolean; paceHistogram: boolean; hrSeries: boolean } }[]`, filter `.or('hr_histogram.is.null,pace_histogram.is.null,hr_series.is.null')`, `hr_histogram, pace_histogram, hr_series` read through `selectColumns` to compute `missing` (the embed stays as it is).

- [ ] **Step 1: Write the failing tests**
    - `schema.test.ts`: `adds a nullable hr_series jsonb to activities`, the same pattern as the `pace_histogram` test, writing `{"v":1,"step_s":5,"points":[]}`.
    - Parser test: the existing FIT, TCX and GPX fixtures with heart rate return `hrSeries.v === 1`, `step_s === 5` and `points.length > 0`; the first offset is `>= 0`.
    - Upload service test: the inserted row carries `hr_series` equal to `parsed.hrSeries`.
    - Backfill service test: `fills only hr_series when both histograms exist`: the update payload has `hr_series` and has no `hr_histogram` or `pace_histogram` key.
    - Repository test: a row with both histograms and `hr_series` null is selected with `missing.hrSeries === true` and the others false.

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm test db/tests/schema.test.ts src/_bff/modules/training`
Expected: FAIL on the new cases only.

- [ ] **Step 3: Add the migration and run `pnpm db:types`**

Expected: `database.types.ts` gains `hr_series: Json | null` on `activities` Row, Insert and Update; `db/tests/database-types.test.ts` passes.

- [ ] **Step 4: Implement the parser, upload, repository and backfill changes**

The backfill passes `null` for every key that is not missing, so it never overwrites a stored histogram. Update the service's top comment to name the series too.

- [ ] **Step 5: Update the three specs**

manual-upload.md "Track points are not stored" paragraph gains the series as the third derived value, with its shape and that it is read by the free activity page. The Backfill sections say the same command also fills `hr_series` after `0027`.

- [ ] **Step 6: Run to verify they pass**

Run: `pnpm test db/tests src/_bff/modules/training tools/__tests__/backfill-histograms.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add db/migrations/0027_activity_hr_series.sql db/tests/schema.test.ts src/_bff docs/tech-specs/core/database.md docs/tech-specs/core/manual-upload.md docs/tech-specs/core/dashboard-progress.md
git commit -m "feat(training): store a heart rate series for every uploaded activity"
```

---

### Task 3: Return the series and zone bounds from getActivity

**Files:**

- Modify: `src/_bff/modules/training/repositories/activities.repository.ts` (new `selectHrSeries`)
- Modify: `src/_bff/lib/error-codes.ts` (`TRAINING_HR_SERIES_SELECT`, `TRAINING_HR_SERIES_SELECT_ERR`, fresh 8 character codes)
- Modify: `src/_bff/modules/training/services/get-activity.service.ts`
- Modify: `src/_bff/modules/training/controllers/get-activity.controller.ts` (map `ProfileQueryError` to `INTERNAL_SERVER_ERROR`, as `get-run-progress.controller.ts` does)
- Modify: `src/_bff/modules/coach/tools/coach-tools.ts:16` (pass `withHeartRate: false`)
- Test: `src/_bff/modules/training/services/__tests__/get-activity.service.test.ts`, `src/_bff/modules/training/controllers/__tests__/get-activity.controller.test.ts`, the activities repository test for `selectHrSeries`

**Interfaces:**

- Consumes: `parseHrSeries`, `HrSeriesDTO` (Task 1); `getProfile` from `@/_bff/modules/athlete/services/get-profile.service`; `zoneBoundsBpm` and `HrZoneBounds` from `@/_bff/core/constants/hr-zones.constants`.
- Produces:
    - `selectHrSeries(supabase: TrainingClient, userId: string, id: string): Effect<HrSeries | null, ActivityQueryError>` (filters `user_id` and `deleted_at is null`, `maybeSingle`, invalid JSON reads as null).
    - `getActivity(user, id, options?: { withComparisons?: boolean; withHeartRate?: boolean }, deps?: GetActivityDeps)` returns `{ activity, laps, strengthSets, strengthComparisons, hrSeries: HrSeriesDTO | null, hrZoneBounds: HrZoneBounds[] | null }`.
    - `type GetActivityDeps = { getProfile: (user: User) => Effect<ProfileDTO, ProfileQueryError | CreateSbClientError> }`, default `{ getProfile }`, mirroring `RunProgressDeps`.

- [ ] **Step 1: Write the failing tests** (fake db and fake `getProfile`, existing `DB_ROW` with `category` overridden)
    - `returns the series and zone bounds for an other activity`: row `other`, stored series with 2 points, profile `{ maxHr: 190, restingHr: 50 }`: `hrSeries` is `{ stepS: 5, points }` and `hrZoneBounds` equals `zoneBoundsBpm({ maxHr: 190, restingHr: 50 })`.
    - `returns null bounds when the profile lacks heart rates`: profile `maxHr: null`: series set, bounds null.
    - `does not read the profile for an empty series`: `points: []` gives `hrSeries.points` empty, `hrZoneBounds` null, and the fake `getProfile` was not called.
    - `returns nulls for a run`: row `run` with a stored series: both null, profile not read.
    - `skips heart rate when withHeartRate is false`: row `other`: both null, profile not read.
    - `fails with ProfileQueryError when the profile read fails`: `failureTag` is `ProfileQueryError`.
    - Controller test: a `ProfileQueryError` maps to `INTERNAL_SERVER_ERROR`.

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm test src/_bff/modules/training/services/__tests__/get-activity.service.test.ts src/_bff/modules/training/controllers/__tests__/get-activity.controller.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

`selectHrSeries` joins the existing `Effect.all` (concurrency 4) only when `withHeartRate !== false`. The profile is read after the activity is known, only for `other` with at least one point.

- [ ] **Step 4: Run to verify they pass**

Run: same command as Step 2, plus `pnpm test src/_bff/modules/coach`.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/_bff
git commit -m "feat(training): return the heart rate series and zones for free activities"
```

---

### Task 4: Heart rate utils and shared zone styles

**Files:**

- Create: `src/modules/activity/hr-utils.ts`
- Modify: `src/lib/constants.ts` (receives `ZONE_STYLES`, `SeriesStyle`, `SeriesMarkerKind` from `src/modules/dashboard/progress/series-styles.ts`)
- Modify: every importer of those three names (`zone-pace-chart.tsx`, `series-marker.tsx`, `run-progress-view.tsx`, and any other `rg ZONE_STYLES\|SeriesMarkerKind` finds), and `src/modules/dashboard/progress/__tests__/series-styles.test.ts` (move the zone assertions to `src/lib/__tests__/constants.test.ts` or wherever lib tests live)
- Test: `src/modules/activity/__tests__/hr-utils.test.ts`

**Interfaces:**

- Consumes: `HrSeriesDTO`, `HrSeriesPoint` (Task 1); `HrZoneBounds`, `ZoneNumber`, `zoneOfHeartRate`, `HR_ZONES` from `hr-zones.constants`; `MAX_SAMPLE_GAP_S`.
- Produces:
    - `type ZoneTime = { zone: ZoneNumber; timeS: number; share: number }`
    - `timeInZones(series: HrSeriesDTO, bounds: HrZoneBounds[]): ZoneTime[]`: Z1..Z5 in order, each point adds `series.stepS` seconds to `zoneOfHeartRate(bpm)`, `share` in 0..1, all 0 when there are no points.
    - `splitAtGaps(points: HrSeriesPoint[], maxGapS: number): HrSeriesPoint[][]`: a new piece starts when the offset difference is greater than `maxGapS`.
    - `hrChartLabel(durationS: number, avgBpm: number, peakBpm: number): string`, for example `Heart rate over 16 minutes, average 140 bpm, peak 158 bpm` (minutes rounded; `1 hour 5 minutes` style past an hour).

- [ ] **Step 1: Write the failing tests**
    - `timeInZones` with bounds from `zoneBoundsBpm({ maxHr: 190, restingHr: 50 })` (Z2 from 134, Z3 148, Z4 162, Z5 176) and points `[[0,120],[5,150],[10,150],[15,200]]`, step 5: Z1 5 s 0.25, Z3 10 s 0.5, Z5 5 s 0.25 (200 above max lands in Z5), Z2 and Z4 0.
    - `timeInZones` with no points: five entries, all `timeS: 0, share: 0`.
    - `splitAtGaps([[0,1],[5,1],[10,1],[30,1],[35,1]], 10)` is `[[[0,1],[5,1],[10,1]], [[30,1],[35,1]]]`; a gap of exactly 10 does not split.
    - `hrChartLabel(1017, 140, 158)` is `Heart rate over 17 minutes, average 140 bpm, peak 158 bpm`; `hrChartLabel(3900, 150, 170)` contains `1 hour 5 minutes`.
    - The moved `ZONE_STYLES` assertions still pass from their new place.

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm test src/modules/activity/__tests__/hr-utils.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `hr-utils.ts` and move the zone styles**

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm test src/modules/activity src/modules/dashboard src/lib && pnpm knip`
Expected: PASS, no unused exports.

- [ ] **Step 5: Commit**

```bash
git add src/modules/activity/hr-utils.ts src/modules/activity/__tests__/hr-utils.test.ts src/lib src/modules/dashboard
git commit -m "feat(activity): add time in zones and gap helpers, share the zone styles"
```

---

### Task 5: HrTimeChart

**Files:**

- Create: `src/modules/activity/hr-time-chart.tsx` (`'use client'`)
- Modify (only if you choose to share code): `src/modules/activity/run-area-chart.tsx`, `src/modules/activity/run-chart-utils.ts`
- Test: `src/modules/activity/__tests__/hr-time-chart.test.tsx`

**Interfaces:**

- Consumes: `HrSeriesDTO`, `HrZoneBounds`, `splitAtGaps`, `hrChartLabel` (Tasks 1, 4); `smoothPath`, `niceTicks` from `run-chart-utils.ts`; `ZONE_STYLES` from `@/lib/constants`; `HR_ZONES` for names; `formatClock`.
- Produces: `HrTimeChart({ series, zoneBounds, avgBpm, peakBpm }: Props)` with `type Props = { series: HrSeriesDTO; zoneBounds: HrZoneBounds[] | null; avgBpm: number; peakBpm: number }`. Renders nothing when `series.points.length < 2`.

Visual contract (from the spec): same `WIDTH`, `HEIGHT`, `PAD`, grid, line color `var(--color-destructive)` and tooltip style as `run-area-chart.tsx`; X is elapsed seconds with about 5 `formatClock` ticks; Y is `niceTicks` around min and max bpm; one area and line path per `splitAtGaps(points, MAX_SAMPLE_GAP_S)` piece; when `zoneBounds` is set, a band per zone inside the Y range in `ZONE_STYLES[n].color` at low opacity, labeled `Z<n>` at the left inside edge; pointer and touch move show the nearest point. No entrance animation.

Test ids: `hr-chart` (the `svg`, `role="img"`, `aria-label` from `hrChartLabel`), `hr-chart-band-<n>`, `hr-chart-piece-<i>`, `hr-chart-tick-x-<i>`, `hr-chart-tooltip`.

- [ ] **Step 1: Write the failing tests**
    - `renders nothing with fewer than 2 points`: `queryByTestId('hr-chart')` is null.
    - `labels the chart`: `hr-chart` has `aria-label` `Heart rate over 17 minutes, average 140 bpm, peak 158 bpm` for a 1017 s series.
    - `draws one piece per gap-separated run`: points `[[0,120],[5,125],[30,130],[35,128]]` render `hr-chart-piece-0` and `hr-chart-piece-1`, no `hr-chart-piece-2`.
    - `draws zone bands only with bounds`: with bounds, at least one `hr-chart-band-*`, and each band contains its `Z<n>` text; with `zoneBounds: null`, none.
    - `uses h:mm:ss ticks past an hour`: a series ending at 3900 s has an `hr-chart-tick-x-*` with text matching `/^1:\d{2}:\d{2}$/`.
    - `shows the tooltip on pointer move`: firing `pointerMove` on `hr-chart` shows `hr-chart-tooltip` containing `bpm` (and `Z` plus a zone name when bounds are set). Follow how `run-area-chart` is tested for pointer coordinates, if it is; otherwise stub `getBoundingClientRect`.

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm test src/modules/activity/__tests__/hr-time-chart.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `HrTimeChart`**

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm test src/modules/activity`
Expected: PASS (the run chart tests too, if shared code changed).

- [ ] **Step 5: Commit**

```bash
git add src/modules/activity
git commit -m "feat(activity): add a heart rate over time chart with zone bands"
```

---

### Task 6: The free activity layout

**Files:**

- Create: `src/modules/activity/hr-zones.tsx` (time in zones section)
- Modify: `src/modules/activity/activity-view.tsx` (props, metrics, sections, laps rules)
- Modify: `src/modules/activity/activity-detail.tsx` (`Loaded` gains the two fields, passed through)
- Modify spec: `docs/tech-specs/core/ux-design.md` (activity detail: the `other` layout, the empty state copy, the single lap rule)
- Test: `src/modules/activity/__tests__/activity-view.test.tsx`, `src/modules/activity/__tests__/hr-zones.test.tsx`, `src/modules/activity/__tests__/activity-detail.test.tsx`

**Interfaces:**

- Consumes: `getActivity` result shape (Task 3); `timeInZones`, `ZoneTime` (Task 4); `HrTimeChart` (Task 5); `HR_ZONES`, `ZONE_STYLES`.
- Produces:
    - `ActivityView` gains `hrSeries?: HrSeriesDTO | null` and `hrZoneBounds?: HrZoneBounds[] | null` (default null).
    - `HrZones({ series, zoneBounds }: Props)`: section with heading `Time in zones`, test id `hr-zones`; rows Z5 at the top, each with label and name (`Z4 Threshold`), a bar in `ZONE_STYLES[n].color` whose width is the share, `hr-zone-<n>-time` (`formatClock`) and `hr-zone-<n>-share` (`36%`, rounded). With `zoneBounds === null` it renders `hr-zones-empty` with the dashboard copy: `Add your max and resting heart rate in Settings to see zones.`, where `Settings` links to `/settings`.

Rules for category `other` in `ActivityView`:

- Metrics: Time, Avg heart rate, Max heart rate, Calories (when `activity.calories` is truthy, `212 kcal`), Effort (when present). Distance only when `distanceM >= 100`. No pace, no fastest split.
- After the metrics: a `Heart rate` section (same heading and card style as `ChartCard` in `run-splits.tsx`, note `Every 5 s`) with `HrTimeChart` (`avgBpm` from `activity.avgHr`, `peakBpm` from `activity.maxHr`, falling back to the series mean and max), then `HrZones`. Both only when `hrSeries` has at least 2 points.
- Laps: hidden when there is one lap. With two or more, when no lap has `distanceM > 0`, the Segment and Pace columns are dropped.
- The other categories render exactly as today.

- [ ] **Step 1: Write the failing tests**
    - `HrZones`: with the Task 4 fixture, `hr-zone-3-time` has text `0:10`, `hr-zone-3-share` `50%`, `hr-zone-5-share` `25%`; without bounds, `hr-zones-empty` contains `Settings` and no `hr-zone-1-time`.
    - `ActivityView` with an `other` activity (`distanceM: 0`, `avgHr: 140`, `maxHr: 158`, `calories: 212`, 1017 s), one lap, a 2+ point series and bounds:
        - `metric-avg-hr-value` `140 bpm`, `metric-calories-value` `212 kcal`; no `metric-distance-value`, no `metric-pace-value`.
        - `hr-chart` and `hr-zones` present; no `laps-table`.
    - Same activity with `distanceM: 2500`: `metric-distance-value` present, still no pace.
    - Two laps without distance: `laps-table` present, no `lap-0-segment` and no `lap-0-pace`; `lap-0-hr` present.
    - `hrSeries: null`: no `hr-chart`, no `hr-zones`, metrics present, single lap hidden.
    - `hrSeries` with `points: []`: no `hr-chart`, no `hr-zones`.
    - `hrZoneBounds: null`: `hr-chart` present, `hr-zones-empty` present.
    - A run renders as before (existing tests stay green, no `hr-chart`).
    - `ActivityDetail`: `load` returning both fields passes them through (`hr-chart` present).

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm test src/modules/activity`
Expected: FAIL on the new cases.

- [ ] **Step 3: Implement `HrZones`, the view changes and the detail pass-through**

`activity-view.tsx` is already near the size limit: put the `other` metrics and sections in a small `FreeActivitySections` component in its own file if the view grows past it, rather than adding another lint disable.

- [ ] **Step 4: Update `ux-design.md`**

- [ ] **Step 5: Run to verify they pass**

Run: `pnpm test src/modules/activity`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/activity docs/tech-specs/core/ux-design.md
git commit -m "feat(activity): build the free activity page around heart rate"
```

---

### Task 7: Final verification

- [ ] **Step 1: Run the full gate**

Run: `pnpm fmt && pnpm check && pnpm knip && pnpm test`
Expected: all pass, no em-dash in the diff (`git diff main --unified=0 | rg '\x{2014}'` prints nothing).

- [ ] **Step 2: Mark the spec implemented**

In `docs/tech-specs/initiatives/2026-11-28-free-activity-heart-rate/tech-spec.md` set the status line to implemented and add the spec to `docs/tech-specs/README.md` if that index lists the dated designs.

- [ ] **Step 3: Commit**

```bash
git add docs/tech-specs
git commit -m "docs(activity): mark the free activity heart rate design implemented"
```

- [ ] **Step 4: Hand over the owner steps**

Tell the athlete, without running them: apply `0027_activity_hr_series.sql` to Supabase, then run
`pnpm dlx tsx --conditions=react-server tools/backfill-histograms.ts <user_id>` once so the activity from 28 November gets its chart.
