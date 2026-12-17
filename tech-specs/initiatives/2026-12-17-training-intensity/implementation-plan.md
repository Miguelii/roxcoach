# Training intensity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Training intensity" card replaces "Average heart rate" in the Run tab: the share of easy, moderate and hard running time over rolling four weeks.

**Architecture:** A pure helper in `packages/bff` turns the stored heart rate histograms into whole-number shares per four-week window and adds them to `training.getRunProgress` as `intensity`. A new card in `apps/web` shows the shares and a lazily loaded Recharts stacked bar chart. No migration and no new query.

**Tech Stack:** TypeScript, Effect v4 (service unchanged), React, Recharts, Vitest through `pnpm test`.

**Spec:** `tech-specs/initiatives/2026-12-17-training-intensity/tech-spec.md`

## Global Constraints

- Easy is Z1 and Z2, moderate is Z3, hard is Z4 and Z5, with the zones of the current profile.
- A window needs `MIN_ZONE_COMPARISON_S` (1200 s) and `MIN_ZONE_COMPARISON_RUNS` (3) runs with heart rate.
- Only complete weeks have a bar. Percentages are whole numbers that add up to 100.
- The Bike tab keeps `HeartRateCard`. The pace trend does not change.
- `CLAUDE.md` applies: aliases only, types at the top, no comments by default, no em-dashes, `pnpm` only, locate by `data-testid`, English copy.
- Nothing is committed until the athlete asks. The working tree already holds another finished change (the heart rate coverage label); keep the two apart when committing.

## Review Focus

- Runs in the week under way: they change no bar and no number (Task 1).
- Several weeks without running: those weeks have null shares, never 0% or NaN (Task 1), and the card still draws the others (Task 2).
- The first week of the range: its window includes the three weeks before the range (Task 1).
- A run with heart rate but no time in a group: that group reads "0%", not blank (Task 2).
- Too little data now but enough before: the card says what is missing and keeps the chart (Task 2).

---

### Task 1: Shares per four-week window in the running payload

**Files:**

- Create: `packages/bff/src/modules/training/helpers/build-training-intensity.helper.ts`
- Modify: `packages/bff/src/modules/training/types/progress.ts`, `packages/bff/src/modules/training/helpers/build-run-progress.helper.ts`
- Modify: every test fixture typed `RunProgressDTO` (`pnpm check` lists them): add `intensity: null`
- Test: `packages/bff/src/modules/training/helpers/__tests__/build-training-intensity.helper.test.ts`, `build-run-progress.helper.test.ts` next to it

**Interfaces:**

- Consumes: `zoneTotalsOf(histogram, bounds)` from `build-zone-comparison.helper.ts`, `rollingPeriods(today)` from `progress-range.utils.ts`, `addDays` and `startOfWeek` from `week-dates.utils.ts`, `ROLLING_WEEKS`.
- Produces, in `types/progress.ts`:

```ts
export type IntensitySharesDTO = { easy: number; moderate: number; hard: number }
export type IntensityWeekDTO = {
    start: string
    from: string
    to: string
    shares: IntensitySharesDTO | null
}
export type IntensityDTO = {
    recent: IntensitySharesDTO | null
    previous: IntensitySharesDTO | null
    weeks: IntensityWeekDTO[]
}
```

`RunProgressDTO` gains `intensity: IntensityDTO | null`. In a week, `start` is its Monday, `from` is the Monday three weeks earlier and `to` its Sunday.

- [ ] **Step 1: Write the failing tests.** `TODAY = '2026-11-20'` (a Friday), the `BOUNDS` of `build-run-progress.helper.test.ts`, `weekStarts` from `bucketStarts('2026-08-24', TODAY, 'week')`. `run(localDate, bins)` builds `{ localDate, hrHistogram }`; `minutes(easy, moderate, hard)` returns the bins `[130, easy * 60, 0]`, `[150, moderate * 60, 0]`, `[170, hard * 60, 0]`; `build(runs)` calls the helper.

```ts
it('groups Z1 and Z2, Z3, and Z4 and Z5', () => {
    const bins: HrBin[] = [
        [100, 600, 0],
        [130, 600, 0],
        [150, 600, 0],
        [170, 600, 0],
        [185, 600, 0],
    ]
    const runs = ['2026-11-09', '2026-11-11', '2026-11-13'].map((date) => run(date, bins))
    expect(build(runs)?.recent).toEqual({ easy: 40, moderate: 20, hard: 40 })
})
it('weighs by time, not by run', () => {
    const runs = [
        run('2026-11-09', minutes(80, 0, 0)),
        run('2026-11-11', minutes(0, 10, 0)),
        run('2026-11-13', minutes(0, 0, 10)),
    ]
    expect(build(runs)?.recent).toEqual({ easy: 80, moderate: 10, hard: 10 })
})
it('rounds to whole numbers that add up to 100, a tie going to the easier group', () => {
    const runs = ['2026-11-09', '2026-11-11', '2026-11-13'].map((date) =>
        run(date, minutes(10, 10, 10))
    )
    expect(build(runs)?.recent).toEqual({ easy: 34, moderate: 33, hard: 33 })
})
it('gives every complete week its window and leaves out the week under way', () => {
    const weeks = build([])?.weeks
    expect(weeks).toHaveLength(12)
    expect(weeks?.[0]).toEqual({
        start: '2026-08-24',
        from: '2026-08-03',
        to: '2026-08-30',
        shares: null,
    })
    expect(weeks?.at(-1)).toEqual({
        start: '2026-11-09',
        from: '2026-10-19',
        to: '2026-11-15',
        shares: null,
    })
})
it('ignores the runs of the week under way', () => {
    const runs = ['2026-11-16', '2026-11-17', '2026-11-18'].map((date) =>
        run(date, minutes(30, 0, 0))
    )
    expect(build(runs)).toMatchObject({ recent: null, previous: null })
})
it('counts the weeks before the range in the first bars', () => {
    const runs = ['2026-08-03', '2026-08-10', '2026-08-17'].map((date) =>
        run(date, minutes(30, 0, 0))
    )
    const weeks = build(runs)?.weeks
    expect(weeks?.[0]?.shares).toEqual({ easy: 100, moderate: 0, hard: 0 })
    expect(weeks?.[1]?.shares).toBeNull()
})
it('ends on the same shares as the last four weeks', () => {
    const runs = ['2026-10-19', '2026-11-01', '2026-11-15'].map((date) =>
        run(date, minutes(30, 10, 0))
    )
    const intensity = build(runs)
    expect(intensity?.recent).toEqual({ easy: 75, moderate: 25, hard: 0 })
    expect(intensity?.weeks.at(-1)?.shares).toEqual(intensity?.recent)
    expect(intensity?.previous).toBeNull()
})
it.each([
    ['two runs', [minutes(30, 0, 0), minutes(30, 0, 0)]],
    ['a third run without a histogram', [minutes(30, 0, 0), minutes(30, 0, 0), null]],
    ['a third run with an empty histogram', [minutes(30, 0, 0), minutes(30, 0, 0), []]],
    ['less than 20 minutes', [minutes(6, 0, 0), minutes(6, 0, 0), minutes(7, 0, 0)]],
])('has no shares with %s', (_, histograms) => {
    const runs = histograms.map((bins) => run('2026-11-09', bins))
    expect(build(runs)?.recent).toBeNull()
})
it('is null without zones', () => {
    expect(
        buildTrainingIntensity({ runs: [], today: TODAY, weekStarts: [], zoneBounds: null })
    ).toBeNull()
})
```

In `build-run-progress.helper.test.ts`: with `base` and no runs, `dto.intensity?.weeks` has length 12; with `zoneBounds: null`, `dto.intensity` is null.

- [ ] **Step 2: Run** `pnpm test build-training-intensity build-run-progress`. Expected: FAIL, the helper does not exist.
- [ ] **Step 3: Implement**

```ts
type Input = {
    runs: { localDate: string; hrHistogram: HrHistogram | null }[]
    today: string
    weekStarts: string[]
    zoneBounds: HrZoneBounds[] | null
}
export function buildTrainingIntensity(input: Input): IntensityDTO | null
```

Work out each run's seconds per group once, then sum them per window. Round by largest remainder: floor each percentage, then give the missing points to the largest remainders, easy first on a tie. `buildRunProgress` passes `progress.buckets.map(({ start }) => start)` as `weekStarts`.

- [ ] **Step 4: Run** `pnpm test build-training-intensity build-run-progress get-progress`. Expected: PASS.
- [ ] **Step 5: Run** `pnpm check`. Expected: no errors, after adding `intensity: null` to the fixtures it names.

### Task 2: The card in the Run tab

**Files:**

- Create, in `apps/web/src/modules/dashboard/progress/`: `training-intensity-card.tsx`, `training-intensity-chart.tsx`
- Modify, in the same folder: `run-progress-view.tsx` (`HeartRateCard` becomes `TrainingIntensityCard`, same full-width slot), `series-styles.ts`
- Test: `__tests__/training-intensity-card.test.tsx`, `__tests__/run-progress-view.test.tsx`, `../triathlon/__tests__/triathlon-dashboard.test.tsx`
- Docs: `tech-specs/core/dashboard-progress.md`, `tech-specs/core/ux-design.md`, `tech-specs/README.md`

**Interfaces:**

- Consumes: `IntensityDTO`, `IntensityWeekDTO` (Task 1); `ChartCard`, `ChartFrame`; `bucketLabel(start, 'week')` and `dateRangeLabel(from, to)` from `progress-utils.ts`; `NOT_ENOUGH_TEXT`, `MINIMUM_TEXT` from `zone-effort-utils.ts`.
- Produces: `TrainingIntensityCard({ intensity }: { intensity: IntensityDTO | null })`, `TrainingIntensityChart({ weeks }: { weeks: IntensityWeekDTO[] })`, and in `series-styles.ts`:

```ts
export const EASY_COLOR = 'color-mix(in srgb, var(--color-blue) 38%, var(--color-card))'
export const MODERATE_COLOR = 'var(--color-blue)'
export const HARD_COLOR = 'var(--color-blue-deep)'
```

- [ ] **Step 1: Write the failing tests.** Render with `withNuqsTestingAdapter()` as `run-progress-view.test.tsx` does. The default data has `recent` 84/9/7, `previous` 76/14/10 and two weeks, one with null shares.

| Case                                 | Assertions                                                                                                                                                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Default                              | `training-intensity-takeaway` "Last 4 weeks against the 4 before"; `training-intensity-easy` contains "Easy", "Z1-Z2", "84%", "76% before"; `-moderate` "Moderate", "Z3", "9%", "14% before"; `-hard` "Hard", "Z4-Z5", "7%", "10% before"; `training-intensity-figure` present |
| Figure label                         | `training-intensity-figure` has `aria-label` "Last 4 weeks: 84% easy, 9% moderate, 7% hard."                                                                                                                                                                                   |
| `recent` 100/0/0                     | `training-intensity-hard` contains "0%"                                                                                                                                                                                                                                        |
| `previous` null                      | takeaway "Last 4 weeks"; no `training-intensity-easy-before`                                                                                                                                                                                                                   |
| `recent` null, a week with shares    | `training-intensity-not-enough` "Not enough data to compare. Needs 20 min and 3 runs in each period."; no `training-intensity-easy`; figure present with the label "Share of easy, moderate and hard running time per week."                                                   |
| `intensity` null, or every week null | no `training-intensity`                                                                                                                                                                                                                                                        |
| Footnote                             | `training-intensity-footnote` "Each bar is that week and the three before it. The dashed line marks 80% easy, a common rule of thumb. Runs without heart rate are left out."                                                                                                   |

In `run-progress-view.test.tsx`, replace the average heart rate test: with `avgHrBpm` in the buckets and an `intensity`, `training-intensity` is present and `heart-rate-chart` is not. In `triathlon-dashboard.test.tsx`, the Run tab order ends with `training-intensity` (give `RUN_PROGRESS` an `intensity` with one bar); the Bike tab order keeps `heart-rate-chart`.

- [ ] **Step 2: Run** `pnpm test training-intensity run-progress-view triathlon-dashboard`. Expected: FAIL, the card does not exist.
- [ ] **Step 3: Implement the card.** `ChartCard` with `testId="training-intensity"` and the title "Training intensity". The three numbers are a `dl` of three equal columns with a color swatch, the group and its zones, the share in tabular numbers and the "before" line. Labels wrap, never truncate. The chart loads through `next/dynamic` with `ssr: false` and a skeleton, like `PaceChart`.
- [ ] **Step 4: Implement the chart.** A Recharts `BarChart` with three `Bar`s sharing one `stackId`, easy at the bottom. Y axis fixed at 0 to 100 with ticks every 20 and a `%` suffix. `ReferenceLine` at `y={80}`, `stroke="var(--color-ink)"`, dashed `6 4`, drawn over the bars. Tooltip title `dateRangeLabel(from, to)`, rows "Hard", "Moderate", "Easy" in the order of the stack. Reuse the axis, grid, tooltip and reduced motion treatment of `bucket-chart.tsx`; a week with null shares has no bar.
- [ ] **Step 5: Run** the tests of Step 2. Expected: PASS.
- [ ] **Step 6: Update the specs.** `dashboard-progress.md`: goals, running payload (`intensity`), layout table and diagram, the chart rules (the card, its colors and the contrast exception), known limitations (a change takes four weeks to show in full). `ux-design.md`: the Run tab sentence. `README.md`: a row in the initiatives table.
- [ ] **Step 7: Run** `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`. Expected: no errors, every test passes.
- [ ] **Step 8: Look at it.** Render the real card with sample data at 375 px and at desktop width, with 52 weeks: the bars are told apart, nothing overflows, the 80% line is readable over the bars. The dev server needs the athlete's OK first (`CLAUDE.md`).
