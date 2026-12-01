# Run Route Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show every run's route on a MapLibre map with a replay dot, the splits beside it, and one continuous pace and heart rate chart linked to the map.

**Architecture:** A new `activities.track` jsonb column holds one point per 5 s (`[offset_s, distance_m, lat, lon, hr, speed_mps]`), built by one shared helper from the samples the Zepp adapter and the FIT/TCX/GPX parsers already produce (now with positions). `getActivity` returns it for runs. On the page, a client section owns the shared state (cursor index, replay, highlighted lap) and renders the splits table, a lazily loaded MapLibre map and an SVG chart.

**Tech Stack:** Next.js 16, React 19, Effect v4, Supabase (`roxcoach` schema), zod, `maplibre-gl` (new), OpenFreeMap tiles, vite-plus tests.

**Spec:** `docs/tech-specs/initiatives/2026-12-01-run-route-map/tech-spec.md`

## Global Constraints

- Read `CLAUDE.md` and `AGENTS.md` first. Read `node_modules/next/dist/docs/` for `next/dynamic` before Task 7.
- The working tree has uncommitted changes that are not part of this plan (`CLAUDE.md`, `docs/tech-specs/core/zepp.md`, `mocks/zepp_history_mock.json`, `mocks/zepp_ride_detail_mock.json`). Before Task 1, ask the user how to handle them. Never stage them as part of a task without asking.
- Stage only the files each task names. Do not push.
- No em-dashes anywhere. English for all code, copy and docs.
- `@/` imports only. Types at the top of the file. `type Props` for components. `cn()` for classes. Semantic tokens only.
- Table names via `DbTables`, selects via `selectColumns`. `pnpm db:types` in the same task as the migration.
- Errors are toasts only (`toast.error` from `sonner`). No inline error UI.
- Tests locate by `data-testid` only. No module mocks when a fake can be passed in.
- Run tests with `pnpm test`. Before each commit: `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`.
- Track step: `TRACK_STEP_S = 5`. Lat and lon rounded to 5 decimals, distance to 0.1 m, speed to 0.01 m/s, hr to an integer.
- Pace clamp: 150..600 s/km. Pace smoothing window: 30 s.
- Replay duration: `REPLAY_DURATION_MS = 12000`.
- Map style URLs in one constant, `MAP_STYLE_URLS = { light: 'https://tiles.openfreemap.org/styles/positron', dark: <OpenFreeMap dark style if one exists, else the positron URL> }`.
- Route line color `var(--color-signal)`. Start marker `var(--color-green)`. Pace series `var(--color-blue)`. Heart rate series `var(--color-destructive)`.
- Map error toast: `toast.error('Could not load the map.', { id: 'run-map' })`.
- UI copy: "Splits", "Pace", "Heart rate", "Avg", "Replay run", "Pause replay", "Start", "Finish".

## Review Focus

- A run with no GPS (treadmill, indoor upload): there is a track with null positions. No map, the splits take the full width, and the chart still shows. Pinned in Task 7.
- A run with no heart rate (a GPX without the extension): the chart shows pace only, the heart rate switch is not rendered, and the "Avg" row has no heart rate. A run with neither series shows no chart and keeps the per kilometre fallback. Pinned in Task 6.
- A Zepp detail whose `longitude_latitude` or `time` is missing or empty: the import still succeeds and the track has null positions. Pinned in Task 3.
- A run with pauses: the replay never stalls on a pause, and the chart (over distance) does not draw a flat segment for it. Pinned in Task 5.
- An uploaded activity that is not a run, in the backfill: it is never selected for a track forever (the query only targets runs). Pinned in Task 2.

---

### Task 1: Track column, types and builder

**Files:**

- Create: `db/migrations/0028_activity_track.sql`
- Modify: `src/_bff/core/db/database.types.ts` (generated with `pnpm db:types`)
- Modify: `src/_bff/core/constants/progress.constants.ts` (add `TRACK_STEP_S = 5`)
- Modify: `src/_bff/modules/training/types/progress.ts` (types below, and `position` on `HrSample`)
- Create: `src/_bff/modules/training/helpers/build-track.helper.ts`
- Test: `src/_bff/modules/training/helpers/__tests__/build-track.helper.test.ts`
- Modify: `docs/tech-specs/core/database.md` (the new column, same wording style as `hr_series`)

**Interfaces:**

- Produces, in `types/progress.ts`:
    - `type LatLon = { lat: number; lon: number }`
    - `HrSample` gains `position?: LatLon | null` (optional, so existing sample builders and tests keep compiling)
    - `type TrackPoint = [offsetS: number, distanceM: number, lat: number | null, lon: number | null, hr: number | null, speedMps: number | null]`
    - `type Track = { v: 1; step_s: number; points: TrackPoint[] }`
    - `type TrackDTO = { stepS: number; points: TrackPoint[] }`
- Produces, in `build-track.helper.ts`:
    - `buildTrack(samples: HrSample[], startedAt: string): Track`
    - `parseTrack(value: unknown): Track | null` (zod, version 1 only, same pattern as `parseHrSeries`)

- [ ] **Step 1: Write the migration** `0028_activity_track.sql`: `alter table roxcoach.activities add column track jsonb;`, a column comment `'Run track {v: 1, step_s: 5, points: [[offset_s, distance_m, lat, lon, hr, speed_mps]]}; null = not computed.'`, the `schema_migrations` insert, wrapped in `begin; ... commit;` like `0027`.
- [ ] **Step 2: Apply it and run `pnpm db:types`.** Expected: `database.types.ts` has `track: Json | null` on `activities`, and `pnpm test db/tests/database-types.test.ts` passes.
- [ ] **Step 3: Write the failing tests** in `build-track.helper.test.ts`:
    - `buckets samples into 5 s points with the last known values`: samples at offsets 0, 2, 4, 6 s with distances 0, 5, 10, 15, hr 120, 124, 126, 130, speeds 2.5 each, and positions. Expect two points: `[0, 10, lat4, lon4, 123, 2.5]` (hr is the bucket mean of 120, 124, 126 rounded, the other values are the last sample's) and `[5, 15, lat6, lon6, 130, 2.5]`.
    - `rounds lat and lon to 5 decimals, distance to 0.1 and speed to 0.01`: `{ lat: 38.7123456, lon: -9.1398765 }`, `distanceM: 12.345`, `speedMps: 3.14159` give `38.71235`, `-9.13988`, `12.3`, `3.14`.
    - `leaves no point for a bucket with no sample (a pause)`: samples at 0 s and 60 s give offsets `[0, 60]`.
    - `keeps null positions`: a sample without `position` gives `lat` and `lon` `null`.
    - `drops heart rate outside MIN_HR_BPM..MAX_HR_BPM`: hr `20` gives `null`.
    - `returns empty points for no samples`: `{ v: 1, step_s: 5, points: [] }`.
    - `parseTrack rejects another version and accepts a valid track`.
- [ ] **Step 4: Run `pnpm test build-track`.** Expected: FAIL, module not found.
- [ ] **Step 5: Implement `buildTrack` and `parseTrack`.** Same bucket loop as `buildHrSeries` (offset from `startedAt`, skip negative offsets). A point's distance carries forward the last non-null distance seen so far (0 before any). A bucket with no sample has no point.
- [ ] **Step 6: Run `pnpm test build-track`.** Expected: PASS.
- [ ] **Step 7: Update `docs/tech-specs/core/database.md`** with the `track` column (format, null means not computed, empty `points` means computed with no usable samples, read only by the run page).
- [ ] **Step 8: Commit** the files above: `feat(training): add the activity track column and builder`.

### Task 2: Track from uploaded files and the upload backfill

**Files:**

- Modify: `src/_bff/modules/training/helpers/parse-fit.helper.ts` (`fitSamples`)
- Modify: `src/_bff/modules/training/helpers/parse-tcx.helper.ts` (`tcxSamples`, the trackpoint schema)
- Modify: `src/_bff/modules/training/helpers/parse-gpx.helper.ts` (`gpxSamples`)
- Modify: `src/_bff/modules/training/types/index.ts` (`ParsedActivity.track: Track`)
- Modify: `src/_bff/modules/zepp/types/index.ts` (add `'track'` to the `Omit` of `AdaptedActivity`)
- Modify: `src/_bff/modules/training/helpers/parse-activity-file.helper.ts` (build `track` next to `hrSeries`)
- Modify: `src/_bff/modules/training/services/upload-activity.service.ts` (write `track` only when category is `run`, else `null`)
- Modify: `src/_bff/modules/training/repositories/activities.repository.ts` (`selectBackfillTargets`, `updateHistograms`, the insert row type)
- Modify: `src/_bff/modules/training/services/backfill-histograms.service.ts`
- Test: `parse-fit.helper.test.ts`, `parse-tcx.helper.test.ts`, `parse-gpx.helper.test.ts`, the upload and backfill service tests under `services/__tests__/`
- Modify: `docs/tech-specs/core/manual-upload.md` (the stored track and the backfill)

**Interfaces:**

- Consumes: `buildTrack`, `Track`, `LatLon` (Task 1).
- Produces: `fitSamples`, `tcxSamples`, `gpxSamples` set `position` on each sample. `ParsedActivity.track: Track`. `updateHistograms` accepts `track: Track | null` in its values (null means leave it). `selectBackfillTargets` rows have `track: boolean` (true when missing).

- [ ] **Step 1: Write the failing parser tests:**
    - FIT `maps positionLat and positionLong to degrees`: a record with `positionLat: 461815384, positionLong: -109009166` (semicircles) gives `position` `{ lat: 38.709..., lon: -9.137... }` (assert to 4 decimals with `toBeCloseTo`). A record already in degrees (`38.7`, `-9.13`) is kept as is. A record without them gives `position: null`.
    - TCX `reads Position/LatitudeDegrees and LongitudeDegrees`: a trackpoint with `<Position><LatitudeDegrees>38.71</LatitudeDegrees><LongitudeDegrees>-9.13</LongitudeDegrees></Position>` gives `{ lat: 38.71, lon: -9.13 }`; one without `Position` gives `null`.
    - GPX `sets the position from lat and lon`: a point with both gives it, a point missing one gives `null`.
    - `parseActivityFile` on an existing run fixture returns a `track` whose `points.length > 0`.
- [ ] **Step 2: Run `pnpm test parse-`.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** FIT: convert with `deg = value * 180 / 2 ** 31` when `Math.abs(value) > 180`. A position is set only when both coordinates are finite and inside -90..90 and -180..180.
- [ ] **Step 4: Run `pnpm test parse-`.** Expected: PASS.
- [ ] **Step 5: Write the failing service tests:**
    - Upload: a run upload inserts a row with `track` (the fake client records the insert), a non-run upload inserts `track: null`.
    - Backfill: `selectBackfillTargets` adds `and(category.eq.run,track.is.null)` to its `or(...)` filter (assert on the fake client's recorded filter string). A target missing only the track gets `updateHistograms` with `track` set and the three others `null`. A non-run activity with every histogram present is not a target.
- [ ] **Step 6: Run `pnpm test upload-activity backfill-histograms`.** Expected: FAIL.
- [ ] **Step 7: Implement** the repository and service changes. The backfill builds the track only for runs.
- [ ] **Step 8: Run `pnpm test`.** Expected: PASS.
- [ ] **Step 9: Update `docs/tech-specs/core/manual-upload.md`:** the fourth stored series (`activities.track`, migration `0028`, runs only) and that the backfill also fills it.
- [ ] **Step 10: Commit:** `feat(training): store the run track from uploaded files`.

### Task 3: Track from Zepp, import and sync backfill

**Files:**

- Create: `src/_bff/modules/zepp/utils/route.utils.ts`
- Modify: `src/_bff/modules/zepp/utils/schemas.utils.ts` (`longitude_latitude`, `time` as optional strings)
- Modify: `src/_bff/modules/zepp/types/index.ts` (`ZeppRunDetail.route: string`, `ZeppRunDetail.routeTime: string`)
- Modify: `src/_bff/modules/zepp/utils/adapter.utils.ts` (`buildSamples` sets `position`)
- Modify: `src/_bff/modules/training/services/import-zepp-activity.service.ts`
- Modify: `src/_bff/modules/training/repositories/activities.repository.ts` (`insertZeppActivity` row, new `selectZeppActivityIdsWithoutTrack`, new `updateTrack`)
- Modify: `src/_bff/modules/zepp/services/sync-zepp-activities.service.ts`
- Modify: `src/modules/zepp/zepp-ui.utils.ts` (the "Added splits to" copy) and its test `src/modules/zepp/__tests__/zepp-ui.utils.test.ts`
- Test: `zepp/utils/__tests__/route.utils.test.ts`, `adapter.utils.test.ts`, `schemas.utils.test.ts`, the sync and import service tests, the toast copy test
- Modify: `docs/tech-specs/core/zepp.md`

**Interfaces:**

- Consumes: `buildTrack`, `LatLon`, `HrSample.position` (Task 1).
- Produces:
    - `decodeZeppRoute(route: string, time: string): { offsetS: number; position: LatLon }[]`
    - `findZeppRunsToBackfill(userId: string, trackIds: string[], context: ImportContext): Effect<Map<string, { activityId: string; laps: boolean; track: boolean }>>` (booleans mean "missing"), replacing `findZeppRunsWithoutLaps`
    - `backfillZeppRun(userId: string, activityId: string, missing: { laps: boolean; track: boolean }, summary: ZeppRunSummary, activity: AdaptedActivity, context: ImportContext): Effect<void>`, replacing `replaceZeppLaps`

- [ ] **Step 1: Write the failing tests** in `route.utils.test.ts`, against `mocks/zepp_detail_mock.json`:
    - `decodes one position per time entry`: 722 positions (the trailing empty entry is skipped).
    - `the first position is the absolute anchor`: `{ lat: 38.71, lon: -9.13 }` at offset 142.
    - `offsets sum the time deltas`: the last offset is `1329`.
    - `the decoded route is about 3239 m`: haversine sum between 3200 and 3280.
    - `returns no positions for empty strings` and `skips malformed entries`.
- [ ] **Step 2: Run `pnpm test route.utils`.** Expected: FAIL.
- [ ] **Step 3: Implement `decodeZeppRoute`.** Entries `a,b` in 1e-8 degrees. The first is absolute, every later one is a delta from the previous. The first value is the latitude (see the spec, "Zepp route format"). Each entry's offset is the running sum of the matching `time` entry.
- [ ] **Step 4: Run `pnpm test route.utils`.** Expected: PASS.
- [ ] **Step 5: Write the failing adapter and schema tests:**
    - `parseZeppDetail` maps `longitude_latitude` to `route` and `time` to `routeTime`, and missing fields become `''`.
    - `adaptZeppRun` on the mock: every sample after the first position has a `position`. With `route: ''` it still returns samples, all with `position: null`.
- [ ] **Step 6: Run, implement (carry the position forward with the existing `carryForward` pattern), run again.** Expected: FAIL, then PASS.
- [ ] **Step 7: Write the failing service tests:**
    - Import: the inserted row has `track` from `buildTrack(activity.samples, activity.startedAt)`.
    - `findZeppRunsToBackfill`: a run without laps and with a track gives `{ laps: true, track: false }`. A run with laps and without a track gives `{ laps: false, track: true }`. A run with both is absent.
    - Sync: a known run missing only the track is fetched and `backfillZeppRun` is called with `{ laps: false, track: true }`. `updated` counts it. Laps are not replaced for it.
    - `remaining` still counts every run left to backfill when the ceiling is hit.
- [ ] **Step 8: Run, implement, run.** `selectZeppActivityIdsWithoutTrack(supabase, userId, activityIds)` filters `track is null` by `user_id`, chunked like `selectActivityIdsWithLaps`. `updateTrack(supabase, userId, activityId, track)` updates by `id` and `user_id` and checks both the catch and the returned `error`. Expected: FAIL, then PASS.
- [ ] **Step 9: Change the final toast copy** from "Added splits to N runs." to "Updated N runs." (keep the singular form the current code uses for 1). Update its test.
- [ ] **Step 10: Run `pnpm test`.** Expected: PASS.
- [ ] **Step 11: Update `docs/tech-specs/core/zepp.md`.** Remove "GPS coordinates" from the out of scope list. Document `longitude_latitude` and `time` (units, absolute first entry, latitude first, checked against the anonymized mock, still to be confirmed with a real run), the track in the import, and the backfill of runs without laps or without a track.
- [ ] **Step 12: Commit:** `feat(zepp): import the run route and backfill it`.

### Task 4: Return the track with the activity

**Files:**

- Modify: `src/_bff/modules/training/repositories/activities.repository.ts` (new `selectTrack`)
- Modify: `src/_bff/modules/training/services/get-activity.service.ts`
- Modify: `src/modules/activity/activity-detail.tsx` (`Loaded.track`, pass it on)
- Modify: `src/modules/activity/activity-view.tsx` (`Props.track?: TrackDTO | null`, forwarded to Task 7's section)
- Test: `services/__tests__/get-activity-heart-rate.service.test.ts` (or a new `get-activity-track.service.test.ts`)

**Interfaces:**

- Consumes: `parseTrack`, `TrackDTO` (Task 1).
- Produces: `selectTrack(supabase, userId, id): Effect<Track | null>`. `getActivity` returns `track: TrackDTO | null`.

- [ ] **Step 1: Write the failing tests:** a run returns `track` `{ stepS: 5, points }`; an `other` activity returns `track: null` and never selects it; `withHeartRate: false` returns `track: null` and never selects it (assert on the fake client's recorded selects).
- [ ] **Step 2: Run `pnpm test get-activity`.** Expected: FAIL.
- [ ] **Step 3: Implement.** Read the track in the same branch that reads the run's histogram, with `Effect.all` so both run in parallel.
- [ ] **Step 4: Run `pnpm test`.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat(training): return the run track with the activity`.

### Task 5: Pure track logic for the page

**Files:**

- Create: `src/modules/activity/track-utils.ts`
- Test: `src/modules/activity/__tests__/track-utils.test.ts`

**Interfaces:**

- Consumes: `TrackDTO`, `TrackPoint`, `LapDTO`.
- Produces:
    - `type TrackSeriesPoint = { index: number; km: number; offsetS: number; paceSPerKm: number | null; hr: number | null }`
    - `toTrackSeries(track: TrackDTO): TrackSeriesPoint[]` (one per track point, pace from `speed_mps` smoothed over 30 s of offsets, `null` outside 150..600 s/km or without speed)
    - `hasSeries(series: TrackSeriesPoint[], key: 'paceSPerKm' | 'hr'): boolean` (at least two non-null values)
    - `routeCoordinates(track: TrackDTO): { index: number; lngLat: [number, number] }[]` (positioned points only, MapLibre order `[lon, lat]`)
    - `replayIndexAt(track: TrackDTO, progress: number): number` (progress 0..1 over the sum of moving time, pauses skipped, returns a track point index)
    - `lapDistanceRanges(laps: LapDTO[]): { lapIndex: number; fromM: number; toM: number }[]` (cumulative `distanceM`)
    - `indicesInRange(track: TrackDTO, fromM: number, toM: number): number[]`
    - `nearestIndexAtKm(series: TrackSeriesPoint[], km: number): number`

- [ ] **Step 1: Write the failing tests:**
    - `toTrackSeries smooths pace over 30 s`: speeds alternating 2.5 and 3.5 m/s every 5 s give paces near 333 s/km after the first window.
    - `toTrackSeries clamps pace`: speed 1 m/s (1000 s/km) gives `null`. Speed `null` gives `null`.
    - `hasSeries is false for a run without heart rate`.
    - `routeCoordinates drops null positions and swaps to lon, lat`.
    - `replayIndexAt skips pauses`: points at offsets 0, 5, 10, then 610, 615, 620. At `progress 0.5` the index is 2 or 3 (the middle of the moving time), never stuck in the 600 s gap. `progress 0` gives 0 and `progress 1` gives the last index.
    - `lapDistanceRanges` for laps of 1000, 1000, 500 m gives `[0,1000]`, `[1000,2000]`, `[2000,2500]`.
    - `indicesInRange` returns the points whose distance is within the range.
    - `nearestIndexAtKm` picks the closest point.
- [ ] **Step 2: Run `pnpm test track-utils`.** Expected: FAIL.
- [ ] **Step 3: Implement.** Pure, no React.
- [ ] **Step 4: Run `pnpm test track-utils`.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat(activity): add the run track helpers`.

### Task 6: Continuous pace and heart rate chart

**Files:**

- Create: `src/modules/activity/run-track-chart.tsx`
- Test: `src/modules/activity/__tests__/run-track-chart.test.tsx`

**Interfaces:**

- Consumes: `toTrackSeries`, `hasSeries`, `nearestIndexAtKm`, `TrackSeriesPoint` (Task 5), `kmTicks`, `niceTicks`, `smoothPath` from `run-chart-utils.ts`, `Switch` from `@/components/ui/switch`, `formatClock`, `formatPaceSeconds`.
- Produces: `RunTrackChart` with `type Props = { series: TrackSeriesPoint[]; avgPaceSPerKm: number | null; avgHr: number | null; cursorIndex: number | null; onCursorChange: (index: number | null) => void }`.

Test ids: `run-track-chart`, `run-track-chart-pace-line`, `run-track-chart-hr-line`, `run-track-chart-pace-switch`, `run-track-chart-hr-switch`, `run-track-chart-avg-pace`, `run-track-chart-avg-hr`, `run-track-chart-tooltip`, `run-track-chart-tooltip-time`, `run-track-chart-tooltip-distance`, `run-track-chart-tooltip-pace`, `run-track-chart-tooltip-hr`.

- [ ] **Step 1: Write the failing tests:**
    - Both lines and both switches render, `avg-pace` has text `4:30 /km` for `270`, `avg-hr` has text `138 bpm`.
    - Turning the pace switch off hides `pace-line`, and then the heart rate switch is disabled (the last one on cannot be turned off).
    - Without heart rate in the series: no `hr-line`, no `hr-switch`, no `avg-hr`.
    - `cursorIndex` set: the tooltip shows the point's time (`17:24` for offset 1044), distance (`4.0 km`), pace (`4:35 /km`) and heart rate (`128 bpm`).
    - Pressing the right arrow on the focused chart calls `onCursorChange` with the next index.
    - Pointer move over the chart calls `onCursorChange` with `nearestIndexAtKm` of the pointer's km. Pointer leave calls it with `null`.
- [ ] **Step 2: Run `pnpm test run-track-chart`.** Expected: FAIL.
- [ ] **Step 3: Implement.** SVG like `run-area-chart.tsx` (lines only, no fill). Pace on the left axis, inverted. Heart rate on the right axis. `null` values break the line (one path per non-null run of points). The chart is controlled: the cursor comes from `cursorIndex`, not internal state. `tabIndex={0}` with an `aria-label` summarizing the averages.
- [ ] **Step 4: Run `pnpm test run-track-chart`.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat(activity): add the continuous pace and heart rate chart`.

### Task 7: Map, replay and the run route section

**Files:**

- Modify: `package.json`, `pnpm-lock.yaml` (`pnpm add maplibre-gl@<latest 5.x, exact>`)
- Create: `src/modules/activity/map-constants.ts` (`MAP_STYLE_URLS`, `REPLAY_DURATION_MS`)
- Create: `src/modules/activity/run-route-map.tsx` (the MapLibre wrapper, client only)
- Create: `src/modules/activity/use-replay.ts`
- Create: `src/modules/activity/run-route-section.tsx`
- Modify: `src/modules/activity/run-splits.tsx` (export the table as `SplitsTable` with `highlightedLap` and `onHighlightLap`. The per kilometre charts render only when no track chart is shown.)
- Modify: `src/modules/activity/activity-view.tsx` (render `RunRouteSection` where `RunSplits` renders today)
- Test: `src/modules/activity/__tests__/run-route-section.test.tsx`, `use-replay.test.ts`
- Modify: `docs/tech-specs/core/ux-design.md` (the run page layout), `docs/tech-specs/initiatives/2026-12-01-run-route-map/tech-spec.md` (status to implemented, the dark style finding)

**Interfaces:**

- Consumes: Tasks 4 to 6.
- Produces:
    - `RunRouteMap` with `type Props = { coordinates: { index: number; lngLat: [number, number] }[]; dotIndex: number | null; highlightIndices: number[]; playing: boolean; onTogglePlay: () => void; onError: () => void }`
    - `useReplay(track: TrackDTO, onIndex: (index: number) => void): { playing: boolean; toggle: () => void; stop: () => void }` (rAF loop, `REPLAY_DURATION_MS`, uses `replayIndexAt`)
    - `RunRouteSection` with `type Props = { track: TrackDTO | null; laps: LapDTO[]; avgSpeedMps: number | null; avgHr: number | null; MapComponent?: ComponentType<RunRouteMapProps> }`. `MapComponent` defaults to the dynamic import of `RunRouteMap` (`next/dynamic`, `ssr: false`, `Skeleton` while loading). Tests pass a fake.

Test ids: `run-route-section`, `run-route-map` (the map container, also on the fake), `run-route-replay` (the play button, inside the map), `split-<lapIndex>` (existing).

- [ ] **Step 1: Write the failing section tests** with a fake `MapComponent` that renders `data-testid="run-route-map"` and exposes its props as data attributes:
    - With a positioned track: the map, the splits table and the chart render. The per kilometre "Pace" and "Heart rate" charts do not.
    - With a track whose points all have `null` positions: no `run-route-map`, the splits and the chart render.
    - With `track: null`: no map, no track chart, and the existing per kilometre charts render.
    - Hovering `split-1` passes the indices of km 1 to the map's `highlightIndices`. Leaving clears them.
    - The chart cursor change passes the same index to the map's `dotIndex`.
    - The fake map calling `onError` shows the toast `Could not load the map.` (render a `Toaster` in the test and assert on its test id or text through `getByTestId`).
- [ ] **Step 2: Write the failing `use-replay` tests** with fake timers and a fake `requestAnimationFrame`: `toggle` starts, `onIndex` reaches the last index after 12000 ms, `playing` turns false at the end, `stop` halts it.
- [ ] **Step 3: Run `pnpm test run-route-section use-replay`.** Expected: FAIL.
- [ ] **Step 4: Install `maplibre-gl`** with an exact version. Import its CSS only in `run-route-map.tsx`.
- [ ] **Step 5: Implement `useReplay` and `RunRouteSection`.** Pointing at the chart or hovering a split calls `stop()`. During the replay, `onIndex` drives the shared cursor index, so the chart tooltip follows the dot.
- [ ] **Step 6: Implement `RunRouteMap`.** Requirements from the spec, "Map" and "Replay":
    - Style from `MAP_STYLE_URLS`, light or dark from the app theme, switched with `setStyle` when the theme changes.
    - `fitBounds` with padding on load.
    - A route line layer in `--color-signal`, about 4 px, over a casing in `--color-background`. A highlight layer, wider and darker, filtered to `highlightIndices`.
    - A start marker in `--color-green` (`aria-label` "Start") and a checkered finish marker ("Finish").
    - A GeoJSON point source for the dot, updated from `dotIndex`. The camera never moves for it.
    - `NavigationControl` (zoom only), `FullscreenControl`, `ScaleControl`, compact `AttributionControl`, `cooperativeGestures: true` on touch devices.
    - The replay button bottom right: `aria-label` "Replay run" or "Pause replay", at least 44x44 px, `data-testid="run-route-replay"`.
    - A map `error` event during style or tile loading calls `onError` once. The section then hides the map.
    - Resolve CSS variables to colors with `getComputedStyle`, since MapLibre paint properties take color strings, not `var(...)`.
- [ ] **Step 7: Layout in `RunRouteSection`:** on `lg` and up, a card with the splits in one third and the map in two thirds, about 420 px tall, with the splits scrolling inside their column. Below `lg`: the map (aspect 4:3), then the splits, then the chart. Without a map, the splits take the full width.
- [ ] **Step 8: Run `pnpm test`.** Expected: PASS.
- [ ] **Step 9: Check in the browser** (ask the user before starting the dev server, `CLAUDE.md` forbids starting it unasked): a Zepp run and an uploaded run show the route. The replay runs in 12 s. The chart and the map are linked. Dark mode. Mobile width 375 px: a one finger swipe scrolls the page. Note whether OpenFreeMap has a dark style and set `MAP_STYLE_URLS.dark` accordingly.
- [ ] **Step 10: Update** `docs/tech-specs/core/ux-design.md` (run page layout) and the design doc (status implemented, the dark style finding).
- [ ] **Step 11: Commit:** `feat(activity): show the run route map with replay and the linked chart`.

### Task 8: Confirm the Zepp route with a real run

**Files:**

- Modify: `docs/tech-specs/core/zepp.md`, `docs/tech-specs/initiatives/2026-12-01-run-route-map/tech-spec.md` (open questions)

- [ ] **Step 1: Ask the user to run a Zepp sync** (or the backfill) on their account and open one real run. The route must sit on the real streets where they ran. If it lands in the sea or mirrored, the order of latitude and longitude is swapped. Fix `decodeZeppRoute` and its anchor test, and rerun `pnpm test`.
- [ ] **Step 2: Record the result** in `zepp.md` ("confirmed with a real run on <date>") and remove the open question from the design doc.
- [ ] **Step 3: Commit:** `docs(zepp): confirm the route format with a real run`.
