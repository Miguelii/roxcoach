# Ride Activity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `ride` activity category, import rides from Zepp (type 9) and from FIT/TCX/GPX files, and give them a Strava-style page with a full-width route map, a speed and heart rate chart and time in zones.

**Architecture:** One enum value (`ride`) flows through the existing pipelines. The track (migration 0028) is stored for every category in `TRACK_CATEGORIES = ['run', 'ride']`. The run map component is reused as is. The run track chart gains a `measure` (`pace` or `speed`). The activity page gets a ride branch that renders a new `RideRouteSection`.

**Tech Stack:** Next.js 16, React 19, Effect v4, Supabase (`roxcoach` schema), zod, `maplibre-gl` 6.18.0, vite-plus tests.

**Spec:** `docs/tech-specs/initiatives/2026-12-01-ride-activity/tech-spec.md`

## Global Constraints

- Read `CLAUDE.md`, `AGENTS.md`, the spec, and the Zepp mocks (`mocks/zepp_history_mock.json`, `mocks/zepp_ride_detail_mock.json`) before Task 4.
- Never commit. Stage each task's files with `git add`. Do not push.
- No em-dashes. English for code, copy and docs. `@/` imports only. Types at the top of the file.
- `DbTables` and `selectColumns` for every query. `pnpm db:types` in the same task as the migration.
- Errors are toasts only. Tests locate by `data-testid` only. Fakes over module mocks.
- Before a task is done: `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`.
- Category value `ride`, label "Ride", tone `green`, icon `IconBike`.
- Ride sport names: FIT `cycling` (except sub sports `indoor_cycling` and `spin`), TCX `Biking`, GPX type (case insensitive) `cycling`, `biking`, `ride`, `road_biking`.
- Zepp sport types imported: `[1, 9]`; `1` is `run`, `9` is `ride`.
- Speed: shown in km/h with one decimal (`28.4 km/h`). Speed series kept between 1 and 25 m/s, smoothed with the same 30 s centred window as pace.
- Zepp copy: "Sync activities", "No new activities.", "Updated 3 activities.", "Cleared 2 Zepp activities.", "1 activity" / "N activities" on the card.
- Ride page copy: "Avg speed", "Max speed", "Elevation gain", "Speed", "Heart rate", "Avg", "Speed and heart rate".
- The run page, run figures (weekly goals, week km, run progress, readiness, run types) must not change.

## Review Focus

- A ride never reaches a run figure: `week-stats.utils.ts`, `weekly-goals.utils.ts`, `recent-runs.tsx`, `week-dots.tsx`, run progress and readiness keep filtering on `run` only.
- A FIT `cycling` file with sub sport `indoor_cycling` stays `other` (no map, free activity page).
- The backfill reselects an indoor cycling file on every rerun (still `other`, track null): it must report it as skipped, not as updated, and write nothing.
- A ride with no positioned points (a Zepp ride with GPS off) shows the chart and zones but no map.
- Speed above 25 m/s (GPS spike) breaks the chart line instead of squashing the axis.

---

### Task 1: Category, migration, kind and speed formatter

**Files:**

- Create: `db/migrations/0029_ride_category.sql`
- Modify: `src/_bff/core/db/database.types.ts` (generated), `db/tests/schema.test.ts`, `src/_bff/modules/training/types/index.ts`, `src/_bff/modules/training/repositories/activities.repository.ts` (category zod enum), `src/_bff/modules/coach/tools/get-activities.tool.ts` (enum), `src/modules/calendar/kinds.ts`, `src/_bff/core/utils/formatters.utils.ts`, `src/_bff/core/constants/progress.constants.ts`
- Test: `src/_bff/core/utils/__tests__/formatters.utils.test.ts`, `src/modules/calendar/__tests__/kinds.test.ts` (create if missing)

**Interfaces:**

- Produces: `ActivityCategory` includes `'ride'`; `TRACK_CATEGORIES: readonly ['run', 'ride']` and `storesTrack(category: ActivityCategory): boolean` in `progress.constants.ts`; `formatSpeed(metersPerSecond: number | null | undefined): string | null` in `formatters.utils.ts`; `KINDS.ride`.

- [ ] **Step 1: Write the failing tests**

```ts
it('formats a speed in km/h with one decimal', () => {
    expect(formatSpeed(7.9)).toBe('28.4 km/h')
    expect(formatSpeed(null)).toBeNull()
    expect(formatSpeed(0)).toBeNull()
})
it('stores a track for runs and rides only', () => {
    expect(storesTrack('run')).toBe(true)
    expect(storesTrack('ride')).toBe(true)
    expect(storesTrack('other')).toBe(false)
})
it('shows rides as Ride in green with a bike', () => {
    expect(KINDS.ride).toEqual({ label: 'Ride', tone: 'green', Icon: IconBike })
})
```

`KINDS.Tone` gains `'green'`.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm test formatters.utils kinds progress.constants`
Expected: FAIL, `formatSpeed` / `storesTrack` / `KINDS.ride` undefined.

- [ ] **Step 3: Implement**

Migration body: `begin; alter type roxcoach.activity_category add value if not exists 'ride'; insert into roxcoach.schema_migrations ...; commit;` (copy the insert shape from `0028`; do not use the new value in the same file). Add `'0029_ride_category.sql'` to `schema.test.ts`. Run `pnpm db:types`. Add `'ride'` to every category zod enum (`grep -rn "'cross', 'other'" src`).

- [ ] **Step 4: Run the tests and the type check**

Run: `pnpm test formatters.utils kinds progress.constants schema database-types && pnpm check`
Expected: PASS. `pnpm check` lists every `Record<ActivityCategory, ...>` missing `ride`: fill each one.

- [ ] **Step 5: Stage**

```bash
git add db/migrations/0029_ride_category.sql db/tests/schema.test.ts src/_bff src/modules/calendar
```

### Task 2: Files become rides and keep their track

**Files:**

- Modify: `src/_bff/modules/training/helpers/parse-fit.helper.ts` (`categoryFromSport`), `parse-tcx.helper.ts`, `parse-gpx.helper.ts`, `src/_bff/modules/training/services/upload-activity.service.ts`
- Test: `helpers/__tests__/parse-fit.helper.test.ts`, `parse-tcx.helper.test.ts`, `parse-gpx.helper.test.ts`, `services/__tests__/upload-activity.service.test.ts`

**Interfaces:**

- Consumes: `storesTrack` (Task 1).
- Produces: parsers return `category: 'ride'` for the ride sport names; the upload stores `track` when `storesTrack(category)`.

- [ ] **Step 1: Write the failing tests**

```ts
expect(categoryFromSport('cycling', 'road')).toBe('ride')
expect(categoryFromSport('cycling', null)).toBe('ride')
expect(categoryFromSport('cycling', 'indoor_cycling')).toBe('other')
expect(categoryFromSport('cycling', 'spin')).toBe('other')
// TCX: a minimal Activity Sport="Biking" parses to category 'ride'
// GPX: <type>Cycling</type>, <type>road_biking</type> parse to 'ride'; <type>hiking</type> stays 'other'
// upload: a parsed ride stores its track and a null run_type
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm test parse-fit parse-tcx parse-gpx upload-activity`
Expected: FAIL, category `'other'` and track `null` for rides.

- [ ] **Step 3: Implement** the mappings; in the upload replace `category === 'run' ? parsed.track : null` with `storesTrack(category) ? parsed.track : null`.

- [ ] **Step 4: Run the tests**

Run: `pnpm test parse-fit parse-tcx parse-gpx upload-activity`
Expected: PASS.

- [ ] **Step 5: Stage** the four helpers, the service and their tests.

### Task 3: Backfill tracks for rides and reclassify cycling files

**Files:**

- Modify: `src/_bff/modules/training/repositories/activities.repository.ts` (`selectBackfillTargets`, `updateHistograms`), `src/_bff/modules/training/services/backfill-histograms.service.ts`, `tools/backfill-histograms.ts`
- Test: `repositories/__tests__/hr-backfill.repository.test.ts`, `services/__tests__/backfill-histograms.service.test.ts`

**Interfaces:**

- Produces: `missing` gains `category: boolean` (an `other` row whose `sport_type` names a ride); `updateHistograms(..., values: { ...; track: Track | null; category: 'ride' | null })`; `backfillHistograms` returns `{ updated, skipped, failed, failures }`.

- [ ] **Step 1: Write the failing tests**

```ts
// repository: the select filter includes
//   'and(category.in.(run,ride),track.is.null)'
//   'and(category.eq.other,track.is.null,or(sport_type.ilike.cycling,sport_type.ilike.biking,sport_type.ilike.ride,sport_type.ilike.road_biking))'
// and maps such a row to missing.category = true, missing.track = true
// service: an 'other' cycling file that parses to 'ride' writes { category: 'ride', track } and counts as updated
// service: an 'other' cycling file that parses to 'other' (indoor) writes nothing and counts as skipped
// service: a ride missing only its track writes the track
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm test hr-backfill backfill-histograms`
Expected: FAIL.

- [ ] **Step 3: Implement**

`missing.track = (storesTrack(row.category) && row.track === null) || missing.category`. In `processTarget`, write `category: 'ride'` and the track only when `missing.category && parsed.category === 'ride'`; when every value to write is null, skip the update and return `'skipped'`. The tool prints `updated: N, skipped: S, failed: M`. Update the comment above `backfillHistograms`.

- [ ] **Step 4: Run the tests**

Run: `pnpm test hr-backfill backfill-histograms`
Expected: PASS.

- [ ] **Step 5: Stage** the repository, service, tool and tests.

### Task 4: Zepp imports rides

**Files:**

- Modify: `src/_bff/modules/zepp/constants/index.ts`, `src/_bff/modules/zepp/utils/adapter.utils.ts`, `src/_bff/modules/training/services/import-zepp-activity.service.ts`, `src/modules/zepp/zepp-ui.utils.ts`, `zepp-card.tsx`, `use-clear-zepp-activities.ts`
- Test: `zepp/utils/__tests__/adapter.utils.test.ts`, `zepp/services/__tests__/sync-zepp-activities.service.test.ts`, `training/services/__tests__/import-zepp-activity.service.test.ts`, `src/modules/zepp/__tests__/*`

**Interfaces:**

- Consumes: `storesTrack`.
- Produces: `ZEPP_IMPORTED_SPORT_TYPES = [1, 9]`; `adaptZeppRun` (rename to `adaptZeppActivity`) returns `category: 'ride'` and `sportType: 'cycling'` for type 9, name fallback `'Ride'`.

- [ ] **Step 1: Write the failing tests**

```ts
// adapter, with the ride mock: category 'ride', sportType 'cycling', 24905 m, samples with positions,
//   and the first heart rate entry (dt 0, then an empty step) does not add a sample at 95 bpm
// sync: a type 9 summary in the history is imported; type 52 is still skipped
// import: a ride stores its track and a null run_type
// ui: zeppSyncMessage({ imported: 0, skipped: 0, updated: 3, remaining: 0 }) === 'Updated 3 activities.'
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm test adapter.utils sync-zepp import-zepp zepp-ui`
Expected: FAIL.

- [ ] **Step 3: Implement.** `deleteActivitiesBySource` filters by source only, so clearing already removes rides. Update every copy listed in Global Constraints.

- [ ] **Step 4: Run the tests**

Run: `pnpm test adapter.utils sync-zepp import-zepp zepp`
Expected: PASS.

- [ ] **Step 5: Stage** the Zepp and training files and tests.

### Task 5: Activity read and coach

**Files:**

- Modify: `src/_bff/modules/training/services/get-activity.service.ts`, `src/_bff/modules/coach/helpers/build-coach-context.helper.ts`
- Test: `training/services/__tests__/get-activity-track.service.test.ts`, `coach/helpers/__tests__/build-coach-context.helper.test.ts`

**Interfaces:**

- Produces: `getActivity` returns `hrHistogram`, `hrZoneBounds` and `track` for rides, read like runs.

- [ ] **Step 1: Write the failing tests**

```ts
// get-activity: a ride reads its histogram and track (both repository calls made)
// coach: a ride line reads '2026-12-01 | Morning ride | ride | 24.9 km at 20.6 km/h | ...'
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm test get-activity-track build-coach-context`
Expected: FAIL.

- [ ] **Step 3: Implement** with `storesTrack(activity.category)` in place of `=== 'run'` in `get-activity.service.ts`; in the coach line, `formatSpeed` for rides.

- [ ] **Step 4: Run the tests**

Run: `pnpm test get-activity build-coach-context`
Expected: PASS.

- [ ] **Step 5: Stage.**

### Task 6: Speed series and chart measure

**Files:**

- Modify: `src/modules/activity/track-utils.ts`, `src/modules/activity/run-track-chart.tsx`
- Test: `src/modules/activity/__tests__/track-utils.test.ts`, `__tests__/run-track-chart.test.tsx`

**Interfaces:**

- Produces: `TrackSeriesPoint.speedKmh: number | null`; `hasSeries` accepts `'speedKmh'`; `RunTrackChart` prop `measure?: 'pace' | 'speed'` (default `'pace'`), with series id `speed` (test ids `run-track-chart-speed-line`, `-speed-switch`, `-avg-speed`, `-tooltip-speed`) and prop `avgSpeedMps?: number | null`.

- [ ] **Step 1: Write the failing tests**

```ts
// track-utils: a point at 8 m/s gives speedKmh 28.8; 30 m/s gives null; 0.5 m/s gives null
// chart, measure 'speed': renders run-track-chart-speed-line and no pace line,
//   avg 'Avg' cell reads '28.4 km/h' for avgSpeedMps 7.9, tooltip-speed reads 'Speed 28.8 km/h',
//   the speed axis is not inverted (higher speed has a smaller y)
// chart, default: unchanged run behaviour (existing tests stay green)
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm test track-utils run-track-chart`
Expected: FAIL.

- [ ] **Step 3: Implement.** Speed uses the same window sums as pace (`sum / count` m/s, kept in 1..25). Add a `speed` entry to the chart `CONFIG` (`var(--color-blue)`, step 2 km/h, `invert: false`, axis label integer km/h) and pick `[measure, 'hr']` as the series ids.

- [ ] **Step 4: Run the tests**

Run: `pnpm test track-utils run-track-chart run-route-section`
Expected: PASS.

- [ ] **Step 5: Stage.**

### Task 7: Ride page

**Files:**

- Create: `src/modules/activity/ride-route-section.tsx`
- Modify: `src/modules/activity/activity-view.tsx`, `docs/tech-specs/core/ux-design.md`, `docs/tech-specs/core/zepp.md`, `docs/tech-specs/core/manual-upload.md`, `docs/tech-specs/core/database.md`, the spec (status implemented)
- Test: `src/modules/activity/__tests__/ride-route-section.test.tsx`, `__tests__/activity-view.test.tsx`

**Interfaces:**

- Consumes: `RunRouteMap` / `RunRouteMapProps`, `useReplay`, `RunTrackChart` with `measure="speed"`, `routeCoordinates`, `toTrackSeries`, `formatSpeed`.
- Produces: `RideRouteSection({ track: TrackDTO | null; avgSpeedMps: number | null; avgHr: number | null; MapComponent?: ComponentType<RunRouteMapProps> })`, test id `ride-route-section`.

- [ ] **Step 1: Write the failing tests**

```tsx
// section: map (coordinates length = positioned points) and the speed chart; highlightIndices always []
// section: no positioned points -> no map, chart shown
// section: null track -> renders nothing
// section: map onError -> toast 'Could not load the map.' with id 'run-map', map hidden
// view, a ride: metric-avg-speed-value '28.4 km/h', metric-max-speed-value from the top track speed,
//   metric-elevation-gain-value '312 m', no metric-pace, no laps-table, no run-splits,
//   ride-route-section present, time in zones present
// view, a run: unchanged
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm test ride-route-section activity-view`
Expected: FAIL.

- [ ] **Step 3: Implement.** Section layout: `space-y-8`; map wrapper `aspect-[4/3] md:aspect-[16/9] overflow-hidden rounded-[var(--radius-surface-inner)] shadow-soft`; the map loaded with the same `next/dynamic` default as `RunRouteSection`. In `ActivityView`: `isRide`; `showsLaps` excludes rides; metric `avg-speed` replaces `pace` for rides, plus `max-speed` (from `Math.max` of track speeds, omitted without a track) and `elevation-gain` (`elevationGainM`, rounded, `m`); render `RideRouteSection` and `HistogramZones` for rides. Update the docs listed above.

- [ ] **Step 4: Run every check**

Run: `pnpm fmt && pnpm check && pnpm knip && pnpm test`
Expected: all pass.

- [ ] **Step 5: Stage** everything from this task.

### Task 8: Real ride check

- [ ] Ask the user to apply migration 0029 in the Supabase SQL editor, press "Sync activities", and open one Zepp ride. Confirm the route lands on real roads and the speed looks right. If a file ride exists, run the backfill tool and confirm it became a ride. Record the result in `zepp.md` and the spec's open questions.
