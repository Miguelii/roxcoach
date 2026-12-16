# Training Volume over Rolling Four Weeks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Run tab headline opens on the last four complete weeks against the four before, with a four-week average line over the weekly bars.

**Architecture:** `training.getRunProgress` gains the two periods and a four-week average per week, computed in a new pure helper from runs read three weeks further back. A web utils file turns them into copy, and the existing headline card and bar chart are extended to show them.

**Tech Stack:** Effect v4, Supabase, zod, tRPC, React 19, Recharts 3.11, vite-plus tests.

**Spec:** `tech-specs/initiatives/2026-12-16-training-volume-trend/tech-spec.md`

## Global Constraints

- English code and copy, no em-dashes anywhere, no comments unless they record an edge case or a business rule.
- Alias imports only, `type Props`, types at the top of the file, `cn()`, semantic tokens, no green or red for a change.
- Tests run with `pnpm test <path>`, never vitest, and locate elements by `data-testid` only.
- Every query filters by `user_id` and every column list goes through `selectColumns`.
- ISO weeks in the athlete's timezone. The periods never depend on the range.
- A run counts when it is not deleted and has a distance and a moving time above zero, as today.
- Names and labels wrap at 375 px, buttons are at least 44 px tall.
- Never start a dev server unless the owner asks. Nothing is pushed.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A week is picked and the range changes: the same week stays picked, or the card goes back to the four weeks when the new range does not hold it (Task 3).
2. The four weeks before hold only a few metres, shown as "0.0 km": the change has no percentage, never infinity (Task 2).
3. The athlete's first run was this week: the last four weeks read zero with the history sentence, not a drop (Task 2).
4. An empty week has no bar to tap: the whole column picks it (Task 3, by hand in Task 4).
5. Pressing "Last 4 weeks" with the keyboard removes the button: focus moves to the summary, not to the top of the page (Task 3).

---

### Task 1: Periods and averages in `training.getRunProgress`

**Files:**

- Create: `packages/bff/src/modules/training/helpers/build-run-volume.helper.ts`
- Modify: `packages/bff/src/core/constants/progress.constants.ts`, `packages/bff/src/core/utils/progress-range.utils.ts`, `packages/bff/src/modules/training/types/progress.ts`, `packages/bff/src/modules/training/helpers/build-run-progress.helper.ts`, `packages/bff/src/modules/training/repositories/activities.repository.ts`, `packages/bff/src/modules/training/services/get-run-progress.service.ts`, `packages/bff/src/lib/error-codes.ts`
- Modify (fixtures only, so the web still compiles): `apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx`, `apps/web/src/modules/dashboard/triathlon/__tests__/triathlon-dashboard.test.tsx`
- Test: `packages/bff/src/modules/training/helpers/__tests__/build-run-volume.helper.test.ts`, plus the existing tests of `progress-range.utils`, `build-run-progress.helper`, `progress-queries.repository` and `get-progress.service`

**Interfaces:**

- Produces, in `types/progress.ts`:

```ts
export type VolumeTotalsDTO = { distanceKm: number; movingTimeS: number; runs: number }
export type VolumePeriodDTO = VolumeTotalsDTO & { from: string; to: string; weeksWithRuns: number }
export type RunVolumeDTO = {
    recent: VolumePeriodDTO
    previous: VolumePeriodDTO
    // Date of the first run when it leaves part of the eight weeks without history, otherwise null.
    historyStartsOn: string | null
}
// RunBucketDTO gains: fourWeekAverage: VolumeTotalsDTO | null
// RunProgressDTO gains: volume: RunVolumeDTO
```

- Produces: `ROLLING_WEEKS = 4` (`progress.constants.ts`); `rollingPeriods(today: string): { recent: { from: string; to: string }; previous: { from: string; to: string } }` (`progress-range.utils.ts`); `selectFirstRunDate(supabase, userId)` giving `string | null`.

- [ ] **Step 1: Write the failing test of `rollingPeriods`**

```ts
it.each([
    ['a Wednesday', '2026-12-16', ['2026-11-16', '2026-12-13'], ['2026-10-19', '2026-11-15']],
    ['a Monday', '2026-12-14', ['2026-11-16', '2026-12-13'], ['2026-10-19', '2026-11-15']],
    ['a Sunday', '2026-12-13', ['2026-11-09', '2026-12-06'], ['2026-10-12', '2026-11-08']],
    ['after week 53', '2027-01-06', ['2026-12-07', '2027-01-03'], ['2026-11-09', '2026-12-06']],
])('takes the eight complete weeks before %s', (_name, today, recent, previous) => {
    expect(rollingPeriods(today)).toEqual({
        recent: { from: recent[0], to: recent[1] },
        previous: { from: previous[0], to: previous[1] },
    })
})
```

- [ ] **Step 2: Write the failing tests of the helper** in `build-run-volume.helper.test.ts`

`TODAY = '2026-12-16'`. `weekly(entries)` makes one run per `[monday, km]` at 300 s/km. `EIGHT_WEEKS` is 30, 28, 34, 32, 35, 37, 36, 40 km on the Mondays from 2026-10-19 to 2026-12-07, then 12.3 km on 2026-12-14.

```ts
const volumeOf = (firstRunDate: string | null, runs = EIGHT_WEEKS) =>
    buildRunVolume({ runs, today: TODAY, firstRunDate })

it('sums both periods and leaves out the week under way', () => {
    expect(volumeOf('2026-01-01')).toEqual({
        recent: {
            from: '2026-11-16',
            to: '2026-12-13',
            distanceKm: 148,
            movingTimeS: 44_400,
            runs: 4,
            weeksWithRuns: 4,
        },
        previous: {
            from: '2026-10-19',
            to: '2026-11-15',
            distanceKm: 124,
            movingTimeS: 37_200,
            runs: 4,
            weeksWithRuns: 4,
        },
        historyStartsOn: null,
    })
})
it('counts a week with two runs once' /* two runs on 2026-12-07: runs 2, weeksWithRuns 1 */)
it(
    'leaves out a run without distance or moving time' /* null and 0 of each: runs 0, weeksWithRuns 0 */
)
it.each([
    ['2026-10-22', null],
    ['2026-10-26', '2026-10-26'],
    ['2026-12-15', '2026-12-15'],
    [null, TODAY],
])('with a first run on %s the history starts on %s', (first, expected) => {
    expect(volumeOf(first).historyStartsOn).toBe(expected)
})

const averagesOf = (runs: Run[], weekStarts: string[], firstRunDate: string | null) =>
    buildFourWeekAverages({ runs, weekStarts, today: TODAY, firstRunDate })

it('averages each complete week with the three before it', () => {
    const averages = averagesOf(EIGHT_WEEKS, ['2026-12-07', '2026-12-14'], '2026-01-01')
    expect(averages.get('2026-12-07')).toEqual({ distanceKm: 37, movingTimeS: 11_100, runs: 1 })
    expect(averages.get('2026-12-14')).toBeNull()
})
it(
    'counts an empty week as zero' /* 20 km on 08-31, 09-07, 09-14, none on 09-21: 09-21 gives distanceKm 15, runs 0.75 */
)
it(
    'has no average before four weeks of history' /* first run 2026-11-18: 2026-11-30 null, 2026-12-07 not null */
)
```

- [ ] **Step 3: Write the failing tests of the callers**

- `build-run-progress.helper.test.ts`: `base` gains `firstRunDate: '2025-01-01'`. New test "reads the weeks before the range for the average only": range `3m`, today `2026-12-16`, one 20 km run on each of 2026-08-31, 2026-09-07 and 2026-09-14. Expect 13 buckets, the first starting `2026-09-21` with `distanceKm: 0` and `fourWeekAverage.distanceKm` 15, and `kpis.runs` 0.
- Same file, "gives the same periods for every range": `dto.volume` is equal for `3m`, `6m` and `12m`.
- `progress-queries.repository.test.ts`, `selectFirstRunDate`: filters `user_id`, `category` `run` and `deleted_at` null, orders `local_date` ascending, `limit(1)`; gives `'2026-03-02'` for that row and `null` for `ok(null)`; thrown, returned and malformed results are `ActivityQueryError`.
- `get-progress.service.test.ts`: the first case expects `gte('local_date', '2026-08-03')` (the 3m range starts on 2026-08-24, three weeks earlier) and `chains[1]` with `eq('user_id', 'user-1')` and `limit(1)`. The second queued result of every `getRunProgress` case becomes `ok({ local_date: '2026-11-10' })`, or `ok(null)` for an empty history. A failed first-run query fails the service with `ActivityQueryError`.

- [ ] **Step 4: Run them**

Run: `pnpm test packages/bff/src/core/utils/__tests__/progress-range.utils.test.ts packages/bff/src/modules/training`
Expected: FAIL, `rollingPeriods`, `buildRunVolume`, `buildFourWeekAverages` and `selectFirstRunDate` do not exist.

- [ ] **Step 5: Implement**

In `build-run-volume.helper.ts`:

```ts
type VolumeRun = { localDate: string; distanceM: number | null; movingTimeS: number | null }

export const isMeasuredRun = <Run extends VolumeRun>(run: Run): run is Run & { distanceM: number; movingTimeS: number }
export function buildRunVolume(input: { runs: VolumeRun[]; today: string; firstRunDate: string | null }): RunVolumeDTO
export function buildFourWeekAverages(input: { runs: VolumeRun[]; weekStarts: string[]; today: string; firstRunDate: string | null }): Map<string, VolumeTotalsDTO | null>
```

- Sum metres and divide once, so the kilometres stay exact.
- History is complete when `startOfWeek(firstRunDate) <= previous.from`. An average exists when the week is complete and `startOfWeek(firstRunDate) <= addDays(week, -21)`. Without a first run the history starts today.
- `buildRunProgress` takes `firstRunDate`, uses `isMeasuredRun` in place of its own condition, and fills `volume` and `fourWeekAverage`. Runs before the range already fall outside its buckets.
- `getRunProgress` reads runs from `addDays(from, -7 * (ROLLING_WEEKS - 1))` and reads the first run date in the same `Effect.all`, listed second, with concurrency 3.
- `selectFirstRunDate` uses `.maybeSingle()` and new codes `TRAINING_FIRST_RUN_SELECT = 'fr5k2w8m'`, `TRAINING_FIRST_RUN_SELECT_ERR = 'fr9c4x7t'`, `TRAINING_FIRST_RUN_SELECT_PARSE = 'fr3h6b1p'`.
- In the two web fixtures, buckets get `fourWeekAverage: null` and the data gets a `volume`. In `run-progress-view.test.tsx` use the one Task 3 needs:

```ts
const VOLUME: RunVolumeDTO = {
    recent: {
        from: '2026-10-12',
        to: '2026-11-08',
        distanceKm: 60,
        movingTimeS: 18_000,
        runs: 9,
        weeksWithRuns: 3,
    },
    previous: {
        from: '2026-09-14',
        to: '2026-10-11',
        distanceKm: 48,
        movingTimeS: 14_400,
        runs: 8,
        weeksWithRuns: 4,
    },
    historyStartsOn: null,
}
```

- [ ] **Step 6: Run the tests again, then `pnpm check`**

Expected: PASS, and no type errors in any workspace.

- [ ] **Step 7: Commit** `feat: add four-week periods and averages to the run progress`

### Task 2: The words of the card

**Files:**

- Create: `apps/web/src/modules/dashboard/progress/volume-trend-utils.ts`
- Modify: `apps/web/src/modules/dashboard/progress/progress-utils.ts`, `apps/web/src/modules/dashboard/progress/progress-hero.tsx` (imports what moves out)
- Test: `apps/web/src/modules/dashboard/progress/__tests__/volume-trend-utils.test.ts`

**Interfaces:**

- Consumes: `VolumeTotalsDTO`, `RunVolumeDTO` from Task 1; `formatResultDate` from `@/modules/dashboard/personal-bests/personal-bests-utils`.
- Produces, in `volume-trend-utils.ts`: `Metric`, `METRICS`, `asMetric`, `valueOf(totals: VolumeTotalsDTO, metric: Metric): number`, `formatValue`, `formatAxis` (all moved from `progress-hero.tsx`, same behavior), and

```ts
export type VolumeChange = { delta: number | null; text: string }
export const volumeChange: (volume: RunVolumeDTO, metric: Metric) => VolumeChange
export const weeklyText: (volume: RunVolumeDTO, metric: Metric) => string
export const currentWeekText: (week: VolumeTotalsDTO, metric: Metric) => string
export const fourWeeksSummary: (volume: RunVolumeDTO, metric: Metric) => string
```

- Produces, in `progress-utils.ts`: `dateRangeLabel(from: string, to: string): string` ("19 Oct to 15 Nov", "2 to 29 Nov" in one month). `bucketRangeLabel` uses it.

- [ ] **Step 1: Write the failing tests**

`volume(overrides)` is the example of the spec: recent 148 km, 48 000 s, 14 runs, 4 weeks; previous 124 km, 40 920 s, 12 runs, 4 weeks; dates 16 Nov to 13 Dec and 19 Oct to 15 Nov.

```ts
describe('volumeChange', () => {
    it.each([
        ['distance', 24, '(+19%) vs 124.0 km, 19 Oct to 15 Nov'],
        ['time', 7080, '(+17%) vs 11h 22m, 19 Oct to 15 Nov'],
        ['runs', 2, '(+17%) vs 12 runs, 19 Oct to 15 Nov'],
    ] as const)('compares %s', (metric, delta, text) => {
        const change = volumeChange(volume(), metric)
        expect(change.delta).toBeCloseTo(delta)
        expect(change.text).toBe(text)
    })
})
```

Further cases, distance unless said otherwise:

| Case                                             | `delta` | `text`                                                                                   |
| ------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------- |
| recent 0 km, 0 runs                              | -124    | `(-100%) vs 124.0 km, 19 Oct to 15 Nov`                                                  |
| recent 124.04, previous 124.0                    | null    | `Same as 19 Oct to 15 Nov`                                                               |
| recent 124.1, previous 124.0                     | 0.1     | `(under 1%) vs 124.0 km, 19 Oct to 15 Nov`                                               |
| previous 0 km, 0 runs                            | null    | `No recorded runs from 19 Oct to 15 Nov`                                                 |
| previous 0.04 km, 1 run                          | 148     | `vs 0.0 km, 19 Oct to 15 Nov`                                                            |
| `historyStartsOn` 2026-11-03                     | null    | `Your first run here is from 3 Nov 2026, so there are not 8 full weeks to compare yet.`  |
| `historyStartsOn` 2026-12-15, both periods empty | null    | `Your first run here is from 15 Dec 2026, so there are not 8 full weeks to compare yet.` |

```ts
expect(weeklyText(volume(), 'distance')).toBe('37.0 km a week. Ran in 4 of 4 weeks, 4 of 4 before.')
expect(weeklyText(volume(), 'time')).toBe('3h 20m a week. Ran in 4 of 4 weeks, 4 of 4 before.')
expect(weeklyText(volume(), 'runs')).toBe('3.5 runs a week. Ran in 4 of 4 weeks, 4 of 4 before.')
expect(weeklyText(volume({ historyStartsOn: '2026-11-03' }), 'distance')).toBe(
    'Ran in 4 of 4 weeks.'
)

expect(currentWeekText({ distanceKm: 12.3, movingTimeS: 4000, runs: 1 }, 'distance')).toBe(
    'This week so far: 12.3 km'
)
expect(currentWeekText({ distanceKm: 12.3, movingTimeS: 4000, runs: 1 }, 'runs')).toBe(
    'This week so far: 1 run'
)
expect(currentWeekText({ distanceKm: 0, movingTimeS: 0, runs: 0 }, 'time')).toBe(
    'This week so far: no recorded runs'
)

expect(fourWeeksSummary(volume(), 'distance')).toBe(
    'Distance per week. Last 4 weeks, 16 Nov to 13 Dec: 148.0 km, 24.0 km more than 19 Oct to 15 Nov.'
)
```

`fourWeeksSummary` says "less than" for a drop, and without a delta it ends with the text of `volumeChange`: `... 148.0 km. No recorded runs from 19 Oct to 15 Nov.` and, with a first run in the period, `... 148.0 km. Your first run here is from 3 Nov 2026, so there are not 8 full weeks to compare yet.`

- [ ] **Step 2: Run them**

Run: `pnpm test apps/web/src/modules/dashboard/progress/__tests__/volume-trend-utils.test.ts`
Expected: FAIL, the module does not exist.

- [ ] **Step 3: Implement**

- Compare the values as shown: distance rounded to 0.1 km, time cut to whole minutes when it is a minute or more (as `formatDuration` does), runs as they are.
- Order of the checks: history, no runs before, same, change. The percentage is left out when the shown value before is 0.
- With `historyStartsOn` set, `weeklyText` gives only the weeks with runs: a mean over weeks before the first run would be wrong.

- [ ] **Step 4: Run the new tests and the existing ones**

Run: `pnpm test apps/web/src/modules/dashboard/progress`
Expected: PASS, the moved functions change nothing in the card yet.

- [ ] **Step 5: Commit** `feat: describe the change over rolling four weeks`

### Task 3: The card opens on the last four weeks

**Files:**

- Create: `apps/web/src/modules/dashboard/progress/four-weeks-summary.tsx`
- Modify: `apps/web/src/modules/dashboard/progress/progress-hero.tsx`, `apps/web/src/modules/dashboard/progress/selectable-bar-chart.tsx`, `apps/web/src/modules/dashboard/progress/triathlon-hero.tsx`, `apps/web/src/modules/dashboard/progress/series-styles.ts`
- Test: `apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx`

**Interfaces:**

- Consumes: everything Task 2 produces; `volume` and `fourWeekAverage` from Task 1; the `VOLUME` fixture.
- Produces: `FourWeeksSummary({ volume, metric }: Props)`; `AVERAGE_COLOR = 'var(--color-blue)'` in `series-styles.ts`; `StepButtons` gains `forwardLabel?: string` (default `Next ${period}`); and the chart takes

```ts
type BarPoint = {
    label: string
    value: number
    isSelected: boolean
    isPartial?: boolean
    average?: number | null
}
// Props: data: BarPoint[], onSelect, formatAxis, goal. `selected` is gone.
```

- [ ] **Step 1: Replace the `ProgressHero` tests with these** (fixture weeks: 20, 20, 0, 20 km, then 25 km this week)

| Test                                                      | Action                                               | Assertions by test id                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opens on the last four weeks                              | none                                                 | `hero-eyebrow` "Last 4 weeks · 12 Oct to 8 Nov"; `hero-value` "60.0 km"; `hero-delta` "+12.0 km"; `hero-change` "(+25%) vs 48.0 km, 14 Sep to 11 Oct"; `hero-weekly` "15.0 km a week. Ran in 3 of 4 weeks, 4 of 4 before."; `hero-stat-time` "5h 00m", `hero-stat-runs` "9", `hero-stat-pace` "5:00 /km"; `hero-next` disabled; `hero-four-weeks` absent |
| shows this week apart                                     | none                                                 | `hero-current-week` "This week so far: 25.0 km"                                                                                                                                                                                                                                                                                                          |
| switches every figure with the metric                     | click `hero-metric-time`, then `-runs`               | "5h 00m", "+1h 00m", "This week so far: 1h 40m"; then "9", "+1", "This week so far: 3 runs"                                                                                                                                                                                                                                                              |
| steps to this week, which has no change                   | `hero-previous` once                                 | `hero-eyebrow` "This week so far"; `hero-value` "25.0 km"; `hero-delta` absent; `hero-next` has `aria-label` "Last 4 weeks"                                                                                                                                                                                                                              |
| compares a complete week with the one before              | `hero-previous` four times                           | `hero-eyebrow` "Week 43 · 19 to 25 Oct"; `hero-delta` "0.0 km"                                                                                                                                                                                                                                                                                           |
| says a complete week has no recorded runs                 | `hero-previous` three times                          | `hero-eyebrow` "Week 44 · 26 Oct to 1 Nov"; `hero-value` "0.0 km"; `hero-note` "No recorded runs"; `hero-delta` absent                                                                                                                                                                                                                                   |
| stops at the first week                                   | `hero-previous` five times                           | `hero-previous` disabled; `hero-delta` "-"                                                                                                                                                                                                                                                                                                               |
| goes back with the arrow                                  | `hero-previous`, `hero-next`                         | `hero-eyebrow` starts "Last 4 weeks"                                                                                                                                                                                                                                                                                                                     |
| goes back with the button and keeps the focus in the card | `hero-previous` twice, click `hero-four-weeks`       | `hero-eyebrow` starts "Last 4 weeks"; `hero-four-weeks` absent; `hero-summary` has the focus                                                                                                                                                                                                                                                             |
| keeps the picked week when the range grows                | pick 2 to 8 Nov, rerender with 3 more weeks in front | `hero-eyebrow` "Week 45 · 2 to 8 Nov"                                                                                                                                                                                                                                                                                                                    |
| goes back to the four weeks when the range loses the week | pick 12 to 18 Oct, rerender without it               | `hero-eyebrow` starts "Last 4 weeks"                                                                                                                                                                                                                                                                                                                     |
| explains a short history                                  | `historyStartsOn: '2026-10-20'`                      | `hero-change` "Your first run here is from 20 Oct 2026, so there are not 8 full weeks to compare yet."; `hero-delta` absent                                                                                                                                                                                                                              |
| describes the chart                                       | none, then `hero-previous` twice                     | `hero-figure` label "Distance per week. Last 4 weeks, 12 Oct to 8 Nov: 60.0 km, 12.0 km more than 14 Sep to 11 Oct."; then "Distance per week, week 45 · 2 to 8 nov: 20.0 km."                                                                                                                                                                           |
| names the line and the dashed bar                         | none                                                 | `hero-legend` contains "4-week average" and "This week so far"                                                                                                                                                                                                                                                                                           |

- [ ] **Step 2: Run them**

Run: `pnpm test apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx`
Expected: FAIL, the card still opens on "This week".

- [ ] **Step 3: Implement the card**

- State is the picked week's start date (`string | null`, null is the four weeks), not its index, so a range change cannot move it.
- Previous from the four weeks picks the last bucket. Next from the last bucket returns to null, with `forwardLabel="Last 4 weeks"`.
- `hero-summary` wraps eyebrow to weekly line with `tabIndex={-1}`, and gets the focus when `hero-four-weeks` is pressed.
- The stats come from the period or the week. Average pace is moving time over distance, "-" without distance.
- `hero-four-weeks` is a `Button` (`variant="outline"`, `h-11`), drawn only while a week is picked. `hero-current-week` is always drawn, under the legend.
- `ProgressHeroLoading` gains a skeleton line for the weekly text and one for this week, so the card does not jump.

- [ ] **Step 4: Implement the chart**

- `ComposedChart` with the same axes. `Bar` gets `background={{ fill: 'transparent' }}`, which Recharts draws at full height and gives the same `onClick`, so an empty week can be picked.
- Selected bars are `ink`, others the current muted color. A partial bar has no fill (muted fill when selected) and an `ink` dashed stroke, `strokeDasharray="4 3"`.
- A `Line` on `average` in `AVERAGE_COLOR`, width 2.5, no dots, `connectNulls={false}`, not clickable (`pointerEvents: 'none'`), drawn only when a point has an average.
- In the four-week view the four recent weeks are selected (`start` from `recent.from` to `recent.to`).
- `triathlon-hero.tsx` passes `isSelected` and nothing else, so it looks the same.

- [ ] **Step 5: Run the dashboard tests and `pnpm check`**

Run: `pnpm test apps/web/src/modules/dashboard`
Expected: PASS, the triathlon and bike tests unchanged.

- [ ] **Step 6: Commit** `feat: open the running headline on the last four weeks`

### Task 4: Specs and verification

**Files:**

- Modify: `tech-specs/core/dashboard-progress.md`, `tech-specs/core/ux-design.md`, `tech-specs/README.md`, `tech-specs/initiatives/2026-12-16-training-volume-trend/tech-spec.md`

- [ ] **Step 1: Update the specs**

- `dashboard-progress.md`: the Run line of the overview list, "Running payload" (periods, average, first run date, the three extra weeks), a "Training headline" section under "Chart cards" with the card's behavior, the average line in the series table, and Testing.
- `ux-design.md`: the Run tab sentence says the headline opens on the last four complete weeks against the four before.

- [ ] **Step 2: Run everything**

Run: `pnpm fmt && pnpm check && pnpm knip && pnpm test && pnpm --filter ./apps/web build`
Expected: no errors, every test passes.

- [ ] **Step 3: Commit** `docs: update the specs for the rolling four weeks`

- [ ] **Step 4: Check by hand** in the owner's running app, or after their OK to start one: at 375 px and on desktop, in light and dark. Tap a bar and an empty week, use the arrows and the button with the keyboard, change the metric and the range, and look at the Overview and Bike charts, which share the bars.

- [ ] **Step 5: Set the status to Implemented** in the tech spec and the README, only after Step 4, and commit.
