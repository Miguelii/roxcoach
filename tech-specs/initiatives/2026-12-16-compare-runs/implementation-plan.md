# Compare Two Runs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A page that compares two of the athlete's runs: differences in words, warnings when the comparison is not fair, pace and heart rate over the distance, and kilometre splits.

**Architecture:** The page reads each run with the existing `training.getActivity`, on the server for the ids in the URL and on the client when a run is changed. A new light query, `training.listRuns`, feeds the list to choose from. Every rule (differences, checks, splits, order of the list) is a pure function in `apps/web/src/modules/compare-runs/`, and the components only draw their results.

**Tech Stack:** Next.js 16, React 19, tRPC, TanStack Query, nuqs, Effect v4, Supabase, zod, vitest through vite-plus.

**Spec:** `tech-specs/initiatives/2026-12-16-compare-runs/tech-spec.md`

> **Changed after Task 7 (2026-12-16):** the athlete removed the warnings (`compare-checks.ts`, `compare-notice.tsx` and their drawer) and the list inside the page. An empty slot now opens the list in the drawer. The tech spec holds the current behavior.

## Global Constraints

- Work on branch `feat/compare-runs`. Never push. No migration. Do not start a dev server unless the owner asks.
- `pnpm` only. Tests: `pnpm test <path>`, never vitest directly.
- Every commit passes `pnpm fmt`, `pnpm check`, `pnpm knip` and `pnpm test`. Export a type only when another file imports it (knip).
- English everywhere. No em-dashes. Comments only for what code cannot show. Types at the top of the file. Alias imports only. Props are a named `type Props`.
- Read `tech-specs/core/ux-design.md` before Tasks 4 to 7, and the page, caching and `searchParams` guides in `apps/web/node_modules/next/dist/docs/` before Task 6.
- Tests find elements by `data-testid` only. The one mocked module is `@/lib/trpc` (`apps/web/src/lib/__mocks__/trpc.ts`) and, for the controller, the services, as their neighbours do.
- Errors are toasts through `meta.errorMessage`, never inline. Names wrap and are never truncated. Touch targets are at least 44 px. Semantic tokens only, classes merged with `cn()`.
- Limits: distance 10%, climb 10 m per km, kilometre lap 950 to 1050 m, 20 rows per step in the list.
- Differences always describe the first run against the second, from the displayed (rounded) values. Checks use the stored values.
- First run: solid `var(--color-blue)`. Second run: dashed `var(--color-slate)`. No green or red on a difference.

## Review Focus

1. A file with one lap for the whole run: the splits say they are not compared, instead of calling 8 km "kilometre 1" (Task 3).
2. Two runs with the same name on the same day: every text still tells them apart, as "First run" and "Second run" (Task 2).
3. A lap in the middle without a pace: the kilometres after it do not shift, the splits are not compared (Task 3).
4. A run stored with an average speed of 0 but a valid distance and time: its pace is worked out, not "Unavailable" (Task 2).
5. A run deleted in another tab while the page is open: its slot becomes empty, the page does not break (Task 6).

## File Structure

All paths in the second group are under `apps/web/src/modules/compare-runs/`.

| File                                                                                                         | Responsibility                                                       |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| `packages/bff/src/modules/training/{services/list-runs.service,controllers/list-runs.controller}.ts`         | `training.listRuns`                                                  |
| `packages/bff/src/core/utils/activity-time.utils.ts`                                                         | gains `speedOf`, moved from `activity-view.tsx`                      |
| `apps/web/src/modules/activity/track-chart-geometry.ts`                                                      | axis and line helpers shared by the run chart and the compare charts |
| `apps/web/src/app/(app)/activities/compare/page.tsx`                                                         | server reads, not found, hydration                                   |
| `constants.ts`                                                                                               | limits, URL parsers and loader, `compareRunsHref`                    |
| `run-labels.ts`, `compare-metrics.ts`, `compare-checks.ts`, `compare-splits.ts`, `run-options.ts`            | pure rules                                                           |
| `run-marker.tsx`, `run-slot-card.tsx`, `compare-notice.tsx`, `compare-tiles.tsx`, `compare-splits-table.tsx` | presentational parts                                                 |
| `compare-chart.tsx`, `compare-charts.tsx`                                                                    | one chart, and the pair with the shared cursor                       |
| `run-list.tsx`                                                                                               | list to choose a run                                                 |
| `use-compare-runs.ts`, `compare-runs.tsx`                                                                    | URL state and queries, and the page content                          |

---

### Task 1: `training.listRuns`

**Files:**

- Create: `packages/bff/src/modules/training/services/list-runs.service.ts`, `packages/bff/src/modules/training/controllers/list-runs.controller.ts`
- Modify: `packages/bff/src/modules/training/types/index.ts`, `packages/bff/src/modules/training/repositories/activities.repository.ts`, `packages/bff/src/lib/error-codes.ts`, `packages/bff/src/modules/training/training.router.ts`, `apps/web/src/modules/activity/upload-activity.tsx`, `apps/web/src/modules/zepp/use-zepp-sync.ts`, `apps/web/src/modules/zepp/use-clear-zepp-activities.ts`
- Test: `packages/bff/src/modules/training/repositories/__tests__/run-options.repository.test.ts`, `packages/bff/src/modules/training/services/__tests__/list-runs.service.test.ts`, `packages/bff/src/modules/training/controllers/__tests__/list-runs.controller.test.ts`

**Interfaces:**

- Produces:
    - `type RunOptionDTO = Pick<ActivityDTO, 'id' | 'name' | 'localDate' | 'distanceM' | 'movingTimeS' | 'elapsedTimeS' | 'avgSpeedMps'>` in `training/types`
    - `selectRunOptions(supabase: TrainingClient, userId: string): Effect<RunOptionDTO[], ActivityQueryError>`
    - `listRuns(user: User, deps?: { createClient: () => Effect<TrainingClient, CreateSbClientError> }): Effect<RunOptionDTO[], ActivityQueryError | CreateSbClientError>`
    - tRPC query `training.listRuns`, no input

- [ ] **Step 1: Create the branch and commit the approved documents**

```bash
git switch -c feat/compare-runs
git add tech-specs/README.md tech-specs/initiatives/2026-12-16-compare-runs
git commit -m "docs: add the design and plan to compare two runs"
```

- [ ] **Step 2: Write the failing repository test** (with `makeFakeDb` and `ok`, like `best-efforts.repository.test.ts`)

```ts
it('reads the live runs of the user, newest first', async () => {
    // one row: id a1, name 'Easy run', 2026-12-13, 8200 m, 2657 s moving, 2762 s elapsed, 3.0862 m/s
    expect(result).toEqual([
        {
            id: 'a1',
            name: 'Easy run',
            localDate: '2026-12-13',
            distanceM: 8200,
            movingTimeS: 2657,
            elapsedTimeS: 2762,
            avgSpeedMps: 3.0862,
        },
    ])
    expect(chain?.eq).toHaveBeenCalledWith('user_id', USER_ID)
    expect(chain?.eq).toHaveBeenCalledWith('category', 'run')
    expect(chain?.is).toHaveBeenCalledWith('deleted_at', null)
    expect(chain?.order).toHaveBeenNthCalledWith(1, 'started_at', { ascending: false })
    expect(chain?.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false })
    expect(chain?.range).toHaveBeenCalledWith(0, 499)
})
it('reads every page', ...) // 500 rows then 3: 503 runs, chains[1].range called with (500, 999)
it('fails with ActivityQueryError on a returned error, a rejected query and a malformed row', ...)
```

- [ ] **Step 3: Run it.** `pnpm test packages/bff/src/modules/training/repositories/__tests__/run-options.repository.test.ts`. Expected: FAIL, `selectRunOptions` is not exported.
- [ ] **Step 4: Implement `selectRunOptions`**, following `selectBestEffortRuns` and reusing its page size constant (rename it `RUNS_PAGE_SIZE`). Columns through `selectColumns`. New codes `TRAINING_RUN_OPTIONS_SELECT`, `TRAINING_RUN_OPTIONS_SELECT_ERR`, `TRAINING_RUN_OPTIONS_SELECT_PARSE`, with unique 8-character values like their neighbours.
- [ ] **Step 5: Run it again.** Expected: PASS.
- [ ] **Step 6: Write the failing service and controller tests.** Service: with a fake client in `deps`, it returns the rows and filters by `'user-1'`; a client that fails gives `CreateSbClientError`. Controller (pattern of `get-progress.controller.test.ts`): `caller.training.listRuns()` returns what the service gives; without a session it rejects with `UNAUTHORIZED`; `CreateSbClientError` and `ActivityQueryError` both become `INTERNAL_SERVER_ERROR`.
- [ ] **Step 7: Implement** the service, `LIST_RUNS_PROTECTED_CONTROLLER` with the exhaustive `Match`, and `listRuns` in the router. Run the three test files. Expected: PASS.
- [ ] **Step 8: Invalidate the list.** Add `queryClient.invalidateQueries(trpc.training.listRuns.queryFilter())` next to the `getCalendar` line in the upload and the two Zepp hooks. Run `pnpm test apps/web/src/modules/activity apps/web/src/modules/zepp`. Expected: PASS (extend any assertion that lists the invalidated queries).
- [ ] **Step 9: Run the checks and commit** `feat: add the training.listRuns query`.

---

### Task 2: Differences and checks

**Files:**

- Create: `constants.ts`, `run-labels.ts`, `compare-metrics.ts`, `compare-checks.ts` in `apps/web/src/modules/compare-runs/`
- Modify: `packages/bff/src/core/utils/activity-time.utils.ts`, `apps/web/src/modules/activity/activity-view.tsx` (import `speedOf` instead of declaring it)
- Test: `__tests__/fixtures.ts`, `__tests__/run-labels.test.ts`, `__tests__/compare-metrics.test.ts`, `__tests__/compare-checks.test.ts`

**Interfaces:**

- Produces:
    - `speedOf(speedMps: number | null, distanceM: number | null, timeS: number | null): number | null` in `@roxcoach/bff/core/utils/activity-time.utils`
    - `MAX_DISTANCE_DIFFERENCE_PERCENT = 10`, `MAX_CLIMB_DIFFERENCE_M_PER_KM = 10`, `MIN_KM_LAP_M = 950`, `MAX_KM_LAP_M = 1050`, `RUN_LIST_STEP = 20`
    - `type RunLabels = { first: string; second: string }`
    - `dateLabels(first: ActivityDTO, second: ActivityDTO): RunLabels`, `nameLabels(first, second): RunLabels`, `compareCaption(first, second): string`
    - `type ComparedMetric = { id: 'pace' | 'hr' | 'distance' | 'moving-time' | 'elapsed-time' | 'elevation'; label: string; first: string | null; second: string | null; difference: string | null }`, where null means unavailable or not comparable
    - `compareMetrics(first: ActivityDTO, second: ActivityDTO): ComparedMetric[]`, always six, in the order above
    - `paceSPerKmOf(activity: ActivityDTO): number | null` and `describePaceDifference(firstS: number, secondS: number, unit: 's/km' | 's'): string`
    - `type CompareCheck = { id: 'distance' | 'climb' | 'run-type' | 'pace-measure'; outcome: 'ok' | 'differs' | 'unchecked'; message: string | null }`
    - `checkRuns(first: ActivityDTO, second: ActivityDTO): CompareCheck[]`, always four, in the order above
    - test fixtures `FIRST_RUN` and `SECOND_RUN`

- [ ] **Step 1: Write the fixtures** with `makeActivity`

```ts
export const FIRST_RUN = makeActivity({
    id: '7a1f0f4e-3b0e-4c53-9a0a-6a3a3d2f9c11',
    name: 'Easy run Monsanto',
    source: 'zepp',
    localDate: '2026-12-13',
    distanceM: 8200,
    movingTimeS: 2657,
    elapsedTimeS: 2762,
    avgSpeedMps: 8200 / 2657,
    avgHr: 148,
    elevationGainM: null,
    runType: 'chill',
})
export const SECOND_RUN = makeActivity({
    id: '1c9b8a52-6f0d-4c1e-8a57-2f4d1b7e6a90',
    name: 'Evening run',
    localDate: '2026-11-12',
    distanceM: 7000,
    movingTimeS: 2352,
    elapsedTimeS: 2430,
    avgSpeedMps: null,
    avgHr: 156,
    elevationGainM: 64,
    runType: 'chill',
})
```

- [ ] **Step 2: Write the failing label tests**

```ts
expect(dateLabels(FIRST_RUN, SECOND_RUN)).toEqual({ first: '13 Dec', second: '12 Nov' })
// second on 2025-12-13
expect(dateLabels(...)).toEqual({ first: '13 Dec 2026', second: '13 Dec 2025' })
// both on 2026-12-13
expect(dateLabels(...)).toEqual({ first: 'First run', second: 'Second run' })
expect(nameLabels(FIRST_RUN, SECOND_RUN)).toEqual({ first: 'Easy run Monsanto', second: 'Evening run' })
// same name, different dates: the date labels. Same name, same date: 'First run', 'Second run'
expect(compareCaption(FIRST_RUN, SECOND_RUN)).toBe(
    'Differences describe the 13 Dec run against the 12 Nov run, 31 days earlier.'
)
// swapped: '... the 12 Nov run against the 13 Dec run, 31 days later.'  One day apart: '1 day earlier'
// same date: 'Differences describe the first run against the second run, on the same day.'
```

- [ ] **Step 3: Write the failing metric tests**

```ts
expect(compareMetrics(FIRST_RUN, SECOND_RUN)).toEqual([
    {
        id: 'pace',
        label: 'Avg pace',
        first: '5:24 /km',
        second: '5:36 /km',
        difference: '12 s/km faster',
    },
    {
        id: 'hr',
        label: 'Avg heart rate',
        first: '148 bpm',
        second: '156 bpm',
        difference: '8 bpm lower',
    },
    {
        id: 'distance',
        label: 'Distance',
        first: '8.2 km',
        second: '7.0 km',
        difference: '1.2 km longer',
    },
    {
        id: 'moving-time',
        label: 'Moving time',
        first: '44:17',
        second: '39:12',
        difference: '5m 05s longer',
    },
    {
        id: 'elapsed-time',
        label: 'Elapsed time',
        first: '46:02',
        second: '40:30',
        difference: '5m 32s longer',
    },
    { id: 'elevation', label: 'Elevation gain', first: null, second: '64 m', difference: null },
])
```

Then, one case each: swapped runs give "12 s/km slower", "8 bpm higher", "1.2 km shorter", "5m 05s shorter"; elevation 76 against 64 gives "12 m more" and the reverse "12 m less"; the same run twice gives "Same" wherever there is a value; paces 5:24 and 6:29 give "1m 05s/km faster"; times 42 s apart give "42s longer" and 3730 s apart "1h 02m 10s longer"; 8240 m against 8160 m (both "8.2 km") gives "Same"; `avgSpeedMps: 0` with 8200 m in 2657 s still gives "5:24 /km"; zero heart rate, distance or time gives null values and a null difference; elevation 0 gives "0 m".

- [ ] **Step 4: Write the failing check tests**

| Case                                                           | Check          | Outcome     | Message                                                                              |
| -------------------------------------------------------------- | -------------- | ----------- | ------------------------------------------------------------------------------------ |
| fixtures                                                       | `distance`     | `differs`   | `Distance differs by 17%.`                                                           |
| 11000 m against 10000 m, in both orders                        | `distance`     | `ok`        | null                                                                                 |
| 11010 m against 10000 m, in both orders                        | `distance`     | `differs`   | `Distance differs by 10%.`                                                           |
| first without distance                                         | `distance`     | `unchecked` | `Distance is unavailable for Easy run Monsanto, so it was not checked.`              |
| fixtures                                                       | `climb`        | `unchecked` | `Elevation gain is unavailable for Easy run Monsanto, so the climb was not checked.` |
| both without elevation                                         | `climb`        | `unchecked` | `Elevation gain is unavailable for both runs, so the climb was not checked.`         |
| both with elevation, first without distance                    | `climb`        | `unchecked` | `Distance is unavailable for Easy run Monsanto, so the climb was not checked.`       |
| 10000 m each, 140 m and 40 m                                   | `climb`        | `ok`        | null                                                                                 |
| 10000 m each, 180 m and 40 m                                   | `climb`        | `differs`   | `Climb differs: 18 m per km against 4 m per km.`                                     |
| `chill` against `fast`                                         | `run-type`     | `differs`   | `Run types differ: Chill run against Fast run.`                                      |
| second without type                                            | `run-type`     | `unchecked` | `Run type is unavailable for Evening run, so it was not checked.`                    |
| fixtures (both moving under elapsed)                           | `pace-measure` | `ok`        | null                                                                                 |
| second as TCX (moving null) or GPX (moving 2430, elapsed 2430) | `pace-measure` | `differs`   | `The pace of Evening run may include pauses.`                                        |
| both with moving equal to elapsed                              | `pace-measure` | `ok`        | null                                                                                 |
| second without speed, moving and elapsed time                  | `pace-measure` | `unchecked` | `Pace is unavailable for Evening run, so the pace measure was not checked.`          |

- [ ] **Step 5: Run the three files.** `pnpm test apps/web/src/modules/compare-runs`. Expected: FAIL, modules not found.
- [ ] **Step 6: Implement.** Move `speedOf` unchanged. Pace is `speedOf(avgSpeedMps when above 0, else null, distanceM, activityDurationS)`. Round first, subtract after. Compare the distance limit as `(longer - shorter) * 100 > shorter * MAX_DISTANCE_DIFFERENCE_PERCENT`, so 10% exactly is not a floating point accident. Values use the existing `formatPaceSeconds`, `formatClock` and `formatKm`. Run type names: `long` "Long run", `fast` "Fast run", `chill` "Chill run".
- [ ] **Step 7: Run them again, plus `apps/web/src/modules/activity`.** Expected: PASS.
- [ ] **Step 8: Run the checks and commit** `feat: add the rules that compare two runs`.

---

### Task 3: Splits and the order of the list

**Files:**

- Create: `compare-splits.ts`, `run-options.ts`
- Test: `__tests__/compare-splits.test.ts`, `__tests__/run-options.test.ts`

**Interfaces:**

- Consumes: `describePaceDifference`, `nameLabels`, the constants of Task 2, `toRunSplits` from `@/modules/activity/run-chart-utils`
- Produces:
    - `type SplitRow = { km: number; first: string | null; second: string | null; difference: string | null }`
    - `type ComparedSplits = { status: 'ready'; rows: SplitRow[] } | { status: 'unavailable'; message: string }`
    - `compareSplits(firstLaps: LapDTO[], secondLaps: LapDTO[], names: RunLabels): ComparedSplits`
    - `sortRunOptions(runs: RunOptionDTO[], referenceDistanceM: number | null, excludedId: string | null): RunOptionDTO[]`

- [ ] **Step 1: Write the failing split tests**

```ts
// first: 331, 328 s for 1000 m each, then 200 m in 64 s. second: 328, 331, 334 s for 1000 m each.
expect(compareSplits(first, second, NAMES)).toEqual({
    status: 'ready',
    rows: [
        { km: 1, first: '5:31', second: '5:28', difference: '3 s slower' },
        { km: 2, first: '5:28', second: '5:31', difference: '3 s faster' },
        { km: 3, first: null, second: '5:34', difference: null },
    ],
})
```

Then: equal paces give "Same"; laps of 950 and 1050 m count and laps of 949 or 1051 m do not; a last lap of 960 m is a row and one of 940 m is not. Not comparable, with the exact message:

| Second run's laps                                | Message                                                          |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| one lap of 8000 m                                | `Evening run has no kilometre splits, so they are not compared.` |
| 400 m intervals                                  | same                                                             |
| three 1000 m laps, the middle one without a time | same                                                             |
| none                                             | same                                                             |
| neither run qualifies                            | `Neither run has kilometre splits, so they are not compared.`    |

- [ ] **Step 2: Write the failing order tests.** Runs, newest first: `a` 6400 m, `b` 7000 m, `c` 8500 m, `d` no distance, `e` 8100 m, `f` 7900 m. `sortRunOptions(runs, 8000, null)` gives `e, f, c, b, a, d` (a tie keeps the most recent first). With a null reference the order stays as given. `excludedId: 'e'` leaves `e` out. The input array is not changed.
- [ ] **Step 3: Run both.** Expected: FAIL. **Implement.** Run again. Expected: PASS.
- [ ] **Step 4: Run the checks and commit** `feat: compare kilometre splits and order the runs to choose from`.

---

### Task 4: Charts

**Files:**

- Create: `apps/web/src/modules/activity/track-chart-geometry.ts`, `apps/web/src/modules/compare-runs/run-marker.tsx`, `compare-chart.tsx`, `compare-charts.tsx`
- Modify: `apps/web/src/modules/activity/run-track-chart.tsx`
- Test: `apps/web/src/modules/compare-runs/__tests__/compare-charts.test.tsx`

**Interfaces:**

- Consumes: `toTrackSeries`, `hasSeries`, `TrackSeriesPoint` (`track-utils`), `SERIES_CONFIG` (`track-chart-config`), `kmTicks` (`run-chart-utils`), `RunLabels`
- Produces:
    - `type ChartPlot = { width: number; height: number; pad: { top: number; right: number; bottom: number; left: number } }`
    - `buildAxis(values: number[], config: SeriesConfig, plot: ChartPlot): { ticks: number[]; sy: (value: number) => number }`
    - `segmentPaths(series: TrackSeriesPoint[], key: SeriesConfig['key'], sx: (km: number) => number, sy: (value: number) => number): string[]`
    - `<RunMarker run="first" | "second" />`, decorative (`aria-hidden`): a solid blue or a dashed slate line
    - `type ChartedRun = { track: TrackDTO | null; avgPaceSPerKm: number | null; avgHr: number | null }`
    - `<CompareCharts first={ChartedRun} second={ChartedRun} dates={RunLabels} names={RunLabels} />`

- [ ] **Step 1: Move `buildAxis` and `segmentPaths`** out of `run-track-chart.tsx`, taking the plot as a parameter. The run chart passes its current numbers (640 by 250, pad 12, 52, 30, 52). Run `pnpm test apps/web/src/modules/activity`. Expected: PASS with no test changed.
- [ ] **Step 2: Write the failing chart tests.** First run: points every 0.1 km up to 8.2 km. Second: up to 7.0 km.
    - Both lines exist in both charts (`compare-chart-pace-first-line`, `-second-line`, `compare-chart-hr-...`), and only the second has `stroke-dasharray`.
    - The legend reads "13 Dec" and "12 Nov" (`compare-chart-pace-legend`).
    - The plot's `aria-label` is "Pace over the distance. 13 Dec average 5:24 /km, 12 Nov average 5:36 /km."
    - `ArrowRight` on the focused pace plot moves the cursor to 0.1 km and shows the tooltip in both charts; with no cursor, `ArrowLeft` starts at the end of the longer run. The tooltip distance reads "0.1 km".
    - With the cursor at 7.5 km the tooltip gives a value for the first run and "-" for the second.
    - A point without heart rate at the cursor reads "-".
    - A second run without a track replaces both charts with "Pace over the distance is unavailable for Evening run." and "Heart rate over the distance is unavailable for Evening run." (`compare-chart-pace-unavailable`, `compare-chart-hr-unavailable`). Without both tracks: "... is unavailable for both runs."
    - A second run with a track but no heart rate keeps the pace chart.
- [ ] **Step 3: Run it.** Expected: FAIL.
- [ ] **Step 4: Implement.** `CompareCharts` owns `cursorKm: number | null`. One axis per chart, over the values of both runs; the distance axis ends at the longer run. The value at a kilometre is the nearest point of that run, or null past its last point or when that point is over 0.1 km away. Arrow steps are 0.1 km, rounded to one decimal and kept inside the axis. The plot is 220 px high and as wide as its container, measured with a `ResizeObserver` (640 until measured), so the 11 px labels stay readable on a phone. The two charts sit side by side from `lg`. Pointer, touch, focus ring and tooltip follow `run-track-chart.tsx`.
- [ ] **Step 5: Run it again.** Expected: PASS.
- [ ] **Step 6: Run the checks and commit** `feat: chart two runs over the distance`.

---

### Task 5: Parts of the page

**Files:**

- Create: `run-slot-card.tsx`, `compare-notice.tsx`, `compare-tiles.tsx`, `compare-splits-table.tsx`, `run-list.tsx`
- Test: `__tests__/compare-parts.test.tsx`, `__tests__/run-list.test.tsx`

**Interfaces:**

- Consumes: the results of Tasks 2 and 3, `RunMarker`, `DetailDrawer`, `ActivityLink`
- Produces:
    - `type RunSlot = { status: 'empty' } | { status: 'loading' } | { status: 'failed' } | { status: 'ready'; activity: ActivityDTO }`
    - `<RunSlotCard run="first" | "second" slot={RunSlot} onChange={() => void} />`
    - `<CompareNotice checks={CompareCheck[] | null} />`, `<CompareTiles metrics={ComparedMetric[] | null} />`, `<CompareSplitsTable splits={ComparedSplits | null} dates={RunLabels | null} />`, where null draws the loading placeholders
    - `<RunList runs={RunOptionDTO[] | null} referenceDistanceM={number | null} excludedId={string | null} onSelect={(id: string) => void} />`

- [ ] **Step 1: Write the failing part tests**
    - Slot card (`compare-first`, `compare-second`): ready shows the name as a link to `/activities/<id>` (`compare-first-link`), "Sun 13 Dec 2026", "Chill run", and a "Change" button whose `aria-label` is "Change the first run". Empty shows "Choose a run" and no button. Failed shows only the button. Loading shows placeholders.
    - Notice (`compare-notice`): with a `differs` check it has `data-tone="amber"` and the title "Read this comparison with care", lists the `differs` messages first and the `unchecked` ones after. With only `unchecked` checks: `data-tone="slate"` and "Some checks were not possible". With all `ok`: `data-tone="slate"` and "No large differences in distance, climb, run type or pace measure."
    - "How runs are compared" (`compare-rules-open`) is there in the three cases and opens a `DetailDrawer` (`compare-rules`) that contains "10%", "10 m per km", "Run type", "pauses" and "Route and effort are not compared: two runs of the same distance can be very different."
    - Tiles (`compare-tile-pace` and so on): the difference ("12 s/km faster"), both values, "Unavailable" for a null value and "Cannot compare" for a null difference. Six tiles always.
    - Splits table (`compare-split-1`): the three rows of Task 3, with "-" for null. Unavailable shows the message (`compare-splits-unavailable`) and no table.
- [ ] **Step 2: Write the failing list tests.** 25 runs: 20 rows (`run-option-<id>`), `run-list-more` shows the other 5 and goes away. The line `run-list-order` reads "Closest distance to 8.2 km first." with a reference of 8200 and "Most recent first." without one. A row shows the name, "Sat 24 Oct 2026, 45m", "8.1 km" and "5:33 /km", and a dash for a missing distance or pace. Clicking calls `onSelect` with the id. No run left after the exclusion: `run-list-empty` reads "You need another run to compare. Upload one or sync an integration." with a link to `/integrations`. `runs={null}` shows placeholders.
- [ ] **Step 3: Run both.** Expected: FAIL. **Implement**, following the approved mockup (difference first). The limits in the drawer text come from the constants. Tiles: two columns with pace and elevation across both, three columns from `lg` with every tile in one column. Rows and buttons are real `button` elements, at least 44 px high.
- [ ] **Step 4: Run both again.** Expected: PASS.
- [ ] **Step 5: Run the checks and commit** `feat: add the parts of the compare runs page`.

---

### Task 6: The page

**Files:**

- Create: `use-compare-runs.ts`, `compare-runs.tsx`, `apps/web/src/app/(app)/activities/compare/page.tsx`
- Modify: `constants.ts`
- Test: `__tests__/use-compare-runs.test.tsx`, `__tests__/compare-runs.test.tsx`, `__tests__/compare-page-ids.test.ts`

**Interfaces:**

- Consumes: everything above, `training.getActivity`, `training.listRuns`
- Produces:
    - `COMPARE_SEARCH_PARAMS = { first: parseAsString, second: parseAsString }` from `nuqs/server`, and `loadCompareSearchParams = createLoader(COMPARE_SEARCH_PARAMS)`
    - `comparedIds(params: { first: string | null; second: string | null }): { first: string | null; second: string | null } | null`: a repeated id empties the second slot; null when an id is not a UUID
    - `compareRunsHref(firstId: string): string`
    - `useCompareRuns()` returning `{ ids, slots, runs, options, choose(slot: 'first' | 'second', id: string) }`
    - `<CompareRuns />` and `<CompareRunsLoading />`

- [ ] **Step 1: Write the failing id tests.** Two valid ids pass through; one id leaves the other null; the same id twice gives a null second; `first=abc` gives null, and so does a bad `second` with a good `first`; `compareRunsHref(FIRST_RUN.id)` is `/activities/compare?first=<id>`.
- [ ] **Step 2: Write the failing page tests.** Wrap in `withNuqsTestingAdapter` and a real `QueryClientProvider`, with `vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))`. Seed the client with `setQueryData(fakeTrpc.training.getActivity.queryKey({ id }), ...)` and `setQueryData(fakeTrpc.training.listRuns.queryKey(), ...)`, and set `staleTime: Infinity`, so nothing is fetched.
    - Both ids: caption, notice, six tiles, both charts and the splits are on the page, and no list.
    - Only `first`: the list is on the page (`run-list`), ordered by the distance of the first run and without it; no tiles. Choosing a run writes `second` to the URL with `history: 'replace'` and shows the comparison.
    - No ids: the list fills `first`, "Most recent first.".
    - "Change" on the first card opens the list in a drawer (`compare-change`), without the second run; choosing one replaces `first`, closes the drawer and leaves `second` as it was.
    - The second run seeded as `null` (deleted meanwhile): its slot is empty and the list is shown.
    - `compare-back` points to `/activities/<first>`, or to `/calendar` without a first run.
- [ ] **Step 3: Run them.** Expected: FAIL.
- [ ] **Step 4: Implement the hook and the content.** One `useQuery` per id, with `skipToken` for an empty slot and `meta: { errorMessage: 'Could not load the run.' }`. The list query has `enabled` only while a slot is empty or the drawer is open, with `meta: { errorMessage: 'Could not load your runs.' }`. A failed run gives the `failed` slot, and what depends on both runs renders nothing. While one run loads, the other stays and the parts that need both show their placeholders.
- [ ] **Step 5: Implement the page.** `metadata` title "Compare runs", `<main className="main-container-lg">`, one `Suspense` with `CompareRunsLoading`. Inside, after `connection()`: load the params, call `notFound()` when `comparedIds` is null, read the runs in parallel with `getServerTrpc()`, call `notFound()` when a read succeeds with null or with a category other than `run`, also prefetch `listRuns` when a slot is empty, and render `CompareRuns` in a `HydrationBoundary`. A read that fails is left out, as on the dashboard, and the client query retries and toasts.
- [ ] **Step 6: Run the module's tests.** `pnpm test apps/web/src/modules/compare-runs`. Expected: PASS.
- [ ] **Step 7: Build.** `pnpm --filter @roxcoach/web build`. Expected: it succeeds and lists `/activities/compare` next to `/activities/[id]`.
- [ ] **Step 8: Run the checks and commit** `feat: add the compare runs page`.

---

### Task 7: Ways in

**Files:**

- Modify: `apps/web/src/modules/activity/activity-view.tsx`, `apps/web/src/modules/dashboard/progress/recent-activities.tsx`
- Test: `apps/web/src/modules/activity/__tests__/activity-view.test.tsx`, `apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx`

**Interfaces:**

- Consumes: `compareRunsHref`

- [ ] **Step 1: Write the failing tests**

```ts
// ActivityView, category 'run'
expect(screen.getByTestId('activity-compare')).toHaveAttribute(
    'href',
    '/activities/compare?first=act-1'
)
expect(screen.getByTestId('activity-compare')).toHaveTextContent('Compare')
// ActivityView, categories 'ride', 'strength', 'hyrox' and 'other'
expect(screen.queryByTestId('activity-compare')).toBeNull()

// RecentActivities, ['run', 'ride']
const compare = screen.getByTestId('recent-activity-r2-compare')
expect(compare).toHaveAttribute('href', '/activities/compare?first=r2')
expect(compare).toHaveAttribute('aria-label', 'Compare Long run, Wed 18 Nov')
expect(screen.getByTestId('recent-activity-r2')).not.toContainElement(compare)
expect(screen.queryByTestId('recent-activity-b1-compare')).toBeNull()
```

The existing test that lists every link of Recent runs now finds two per run: change it to read the links by their own test ids.

- [ ] **Step 2: Run both files.** Expected: FAIL on the new cases.
- [ ] **Step 3: Implement.** Back and Compare share one row, Compare at the right, same size and variant as Back. In the recent list each item becomes a flex row: the `ActivityLink`, then a 44 px slot with the round icon link for a run, or the chevron inside the row link for a ride, at the same width. Both places use the same Tabler icon.
- [ ] **Step 4: Run both files, plus `apps/web/src/modules/dashboard`.** Expected: PASS.
- [ ] **Step 5: Run the checks and commit** `feat: open the comparison from a run and from the recent lists`.

---

### Task 8: Specs and a look at the real page

**Files:**

- Modify: `tech-specs/core/ux-design.md`, `tech-specs/core/architecture.md`, `tech-specs/core/dashboard-progress.md`, `tech-specs/README.md`, `tech-specs/initiatives/2026-12-16-compare-runs/tech-spec.md`

- [ ] **Step 1: Update the core specs.** `ux-design.md`: a "Compare runs" screen after Activity detail (URL, slots, notice, tiles, charts, splits, states), the Compare button in Activity detail, and `compare-runs/` in the components table. `architecture.md`: `training.listRuns` and where the rules live. `dashboard-progress.md`: the compare icon in the recent lists.
- [ ] **Step 2: Run everything.** `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`. Expected: all pass.
- [ ] **Step 3: Check by hand.** Ask the owner before starting the dev server. At 375 px and on desktop: open a run, press Compare, choose another run, change the first, reload, go back. Then the same with the keyboard only: closing the list returns the focus to "Change". Then a made-up id and a ride's id in the URL: both give the not-found page. Nothing scrolls sideways and no name is cut.
- [ ] **Step 4: Set the status** to "Implemented" with the date in the tech spec and the README, only after Step 3. Commit `docs: update the specs for the compare runs page`.
