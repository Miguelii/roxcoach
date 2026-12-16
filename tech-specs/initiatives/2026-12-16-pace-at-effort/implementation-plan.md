# Pace at the Same Effort Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The "Pace by heart rate zone" card opens with the pace in the picked zone over the last four complete weeks against the four before, and the "Pace trend" sentence stops claiming progress.

**Architecture:** A new pure helper sums time and distance per zone from the histograms of the runs `training.getRunProgress` already reads, over the existing `rollingPeriods`. A web utils file turns the result into copy, and the zone card moves to its own file with a summary above the chart.

**Tech Stack:** Effect v4, tRPC, React 19, Recharts, vite-plus tests.

**Spec:** `tech-specs/initiatives/2026-12-16-pace-at-effort/tech-spec.md`

## Global Constraints

- English code and copy, no em-dashes, no comments unless they record an edge case or a business rule.
- Alias imports only, `type Props`, types at the top of the file, `cn()`, semantic tokens, no green or red for a change.
- Tests run with `pnpm test <path>`, never vitest, and locate elements by `data-testid` only.
- Periods come from `rollingPeriods(today)` and never depend on the range.
- A run counts in a zone from 60 s in it. A comparison needs 1200 s and 3 runs in each period. (Replaced after the check by hand: a run counts from 600 s, and a comparison needs 3 runs. The spec has the final rule.) Up to 3 s of difference is "About the same".
- Text wraps at 375 px and is never cut. No migration and no new query.
- Never start a dev server unless the owner asks. Nothing is pushed.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. 19 min 50 s in the zone: the card says "19 min" next to "Not enough data to compare", never "20 min" (Task 2).
2. A run whose histogram is empty (`bins: []`, a file without heart rate): it adds nothing and breaks nothing (Task 1).
3. An athlete who started less than four weeks ago: the period before reads "no runs in this zone", with no difference (Tasks 1 and 2).
4. One run in a period: "1 run", not "1 runs" (Task 2).
5. A range change drops the picked zone: the card falls back to the zone with the most minutes and its summary follows (Task 3).

---

### Task 1: Zone comparison in `training.getRunProgress`

**Files:**

- Create: `packages/bff/src/modules/training/helpers/build-zone-comparison.helper.ts`
- Modify: `packages/bff/src/core/constants/progress.constants.ts`, `packages/bff/src/modules/training/types/progress.ts`, `packages/bff/src/modules/training/helpers/build-run-progress.helper.ts`, `packages/bff/src/modules/training/services/get-run-progress.service.ts`
- Modify (fixtures only, so the web compiles): `apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx`, `apps/web/src/modules/dashboard/triathlon/__tests__/triathlon-dashboard.test.tsx`
- Test: `packages/bff/src/modules/training/helpers/__tests__/build-zone-comparison.helper.test.ts`, `packages/bff/src/modules/training/helpers/__tests__/build-run-progress.helper.test.ts`, `packages/bff/src/modules/training/services/__tests__/get-progress.service.test.ts`

**Interfaces:**

- Consumes: `rollingPeriods(today)`, `zoneOfHeartRate(bpm, bounds)`, `HR_ZONES`, `ProfileHeartRates`.
- Produces, in `progress.constants.ts`: `MIN_ZONE_RUN_S = 60`, `MIN_ZONE_COMPARISON_S = 1200`, `MIN_ZONE_COMPARISON_RUNS = 3`.
- Produces, in `types/progress.ts`:

```ts
export type ZoneEffortPeriodDTO = { paceSecPerKm: number | null; minutes: number; runs: number }
export type ZoneEffortDTO = {
    zone: ZoneNumber
    recent: ZoneEffortPeriodDTO
    previous: ZoneEffortPeriodDTO
    isComparable: boolean
}
export type ZoneComparisonDTO = {
    recent: { from: string; to: string }
    previous: { from: string; to: string }
    maxHr: number
    restingHr: number
    zones: ZoneEffortDTO[]
}
// RunProgressDTO gains: zoneComparison: ZoneComparisonDTO | null
```

- Produces, in `build-zone-comparison.helper.ts`:

```ts
type ZoneTotals = { timeS: number; distanceM: number }
type ZoneRun = { localDate: string; hrHistogram: HrHistogram | null }
type Input = {
    runs: ZoneRun[]
    today: string
    zoneBounds: HrZoneBounds[] | null
    heartRates: ProfileHeartRates
}
export function zoneTotalsOf(
    histogram: HrHistogram,
    bounds: HrZoneBounds[]
): Map<ZoneNumber, ZoneTotals>
export function buildZoneComparison(input: Input): ZoneComparisonDTO | null
```

- `buildRunProgress` input gains `heartRates: ProfileHeartRates`.

- [ ] **Step 1: Write the failing tests of `buildZoneComparison`**

Use the `BOUNDS` of `build-run-progress.helper.test.ts` (Z2 is 120 to 139), `TODAY = '2026-12-16'`, `heartRates = { maxHr: 190, restingHr: 50 }`, and a builder `z2Run(localDate, timeS, distanceM)` whose histogram is `[[130, timeS, distanceM]]`. `zone(dto, n)` finds a zone in the result.

```ts
const PREVIOUS = [
    z2Run('2026-10-19', 600, 1500),
    z2Run('2026-11-01', 600, 1500),
    z2Run('2026-11-15', 600, 1500),
]

it('divides total time by total distance, so a long run weighs more', () => {
    const recent = [
        z2Run('2026-11-16', 600, 2000),
        z2Run('2026-12-01', 3000, 8000),
        z2Run('2026-12-13', 600, 2000),
    ]
    const dto = compare([...PREVIOUS, ...recent])
    expect(dto).toMatchObject({
        recent: { from: '2026-11-16', to: '2026-12-13' },
        previous: { from: '2026-10-19', to: '2026-11-15' },
        maxHr: 190,
        restingHr: 50,
    })
    expect(dto?.zones).toHaveLength(5)
    expect(zone(dto, 2)).toEqual({
        zone: 2,
        recent: { paceSecPerKm: 350, minutes: 70, runs: 3 },
        previous: { paceSecPerKm: 400, minutes: 30, runs: 3 },
        isComparable: true,
    })
})

it('leaves out the week under way and what is older than eight weeks', () => {
    const dto = compare([z2Run('2026-12-14', 600, 2000), z2Run('2026-10-18', 600, 2000)])
    expect(zone(dto, 2)).toMatchObject({ recent: { runs: 0 }, previous: { runs: 0 } })
})

it.each([
    ['20 minutes in 3 runs', [400, 400, 400], true],
    ['just under 20 minutes', [400, 400, 399], false],
    ['2 runs', [900, 900], false],
    ['a third run under 1 minute', [900, 900, 59], false],
    ['a third run of 1 minute', [900, 900, 60], true],
])('needs 20 minutes and 3 runs in each period: %s', (_name, times, isComparable) => {
    const enough = [400, 400, 400]
    const runsOn = (date: string, seconds: number[]) =>
        seconds.map((timeS) => z2Run(date, timeS, timeS * 3))
    const thinRecent = compare([...runsOn('2026-12-01', times), ...runsOn('2026-11-01', enough)])
    const thinPrevious = compare([...runsOn('2026-12-01', enough), ...runsOn('2026-11-01', times)])
    expect(zone(thinRecent, 2)?.isComparable).toBe(isComparable)
    expect(zone(thinPrevious, 2)?.isComparable).toBe(isComparable)
})

it('adds nothing for a pass under 1 minute, or for a run without heart rate', () => {
    const dto = compare([
        z2Run('2026-12-01', 59, 200),
        { localDate: '2026-12-01', hrHistogram: null },
        { localDate: '2026-12-01', hrHistogram: { v: 1, bins: [] } },
    ])
    expect(zone(dto, 2)?.recent).toEqual({ paceSecPerKm: null, minutes: 0, runs: 0 })
})

it('moves both periods when the zones change', () => {
    const dto = compare(PREVIOUS, { zoneBounds: BOUNDS_WITH_130_IN_Z3 })
    expect(zone(dto, 2)?.previous.runs).toBe(0)
    expect(zone(dto, 3)?.previous.runs).toBe(3)
})

it('is null without zones', () => {
    expect(compare(PREVIOUS, { zoneBounds: null })).toBeNull()
})
```

- [ ] **Step 2: Run `pnpm test packages/bff/src/modules/training/helpers/__tests__/build-zone-comparison.helper.test.ts`**

Expected: FAIL, the module does not exist.

- [ ] **Step 3: Add the constants, the types and the helper**

For each run in a period, take `zoneTotalsOf` and, per zone with `timeS >= MIN_ZONE_RUN_S`, add its time, distance and one run. `isComparable` also requires a pace in both periods (no division by a zero distance). Return null when the bounds or either heart rate is null.

- [ ] **Step 4: Run the same command**

Expected: PASS.

- [ ] **Step 5: Write the failing tests of the wiring**

In `build-run-progress.helper.test.ts`, add `heartRates: { maxHr: 190, restingHr: 50 }` to `base` and:

```ts
it('compares the same periods for every range', () => {
    const runs = [run('2026-11-10', 5000, 1500, [[130, 1200, 4000]])]
    const of = (range: '3m' | '6m' | '12m') =>
        buildRunProgress({ ...base, range, runs }).zoneComparison
    expect(of('3m')?.recent).toEqual({ from: '2026-10-19', to: '2026-11-15' })
    expect(of('6m')).toEqual(of('3m'))
    expect(of('12m')).toEqual(of('3m'))
})

it('keeps distance and pace without zones', () => {
    const dto = buildRunProgress({
        ...base,
        zoneBounds: null,
        heartRates: { maxHr: null, restingHr: null },
        runs: [run('2026-11-16', 5000, 1500)],
    })
    expect(dto.zoneComparison).toBeNull()
    expect(dto.kpis).toMatchObject({ avgPaceSecPerKm: 300, distanceKm: 5 })
})
```

In `get-progress.service.test.ts`, the first `getRunProgress` test also expects `dto.zoneComparison` to match `{ maxHr: 190, restingHr: 50 }`, and the missing heart rates test expects both `zoneComparison` to be null.

- [ ] **Step 6: Run `pnpm test packages/bff/src/modules/training`**

Expected: FAIL, `zoneComparison` is undefined.

- [ ] **Step 7: Wire it**

`buildRunProgress` returns `zoneComparison`, and its `addHistogram` uses `zoneTotalsOf` instead of walking the bins itself. The service passes `heartRates` from the profile. Give both web fixtures a `zoneComparison`; the one in `run-progress-view.test.tsx` is the `COMPARISON` of Task 3.

- [ ] **Step 8: Run `pnpm test packages/bff/src/modules/training` and `pnpm check`**

Expected: PASS.

- [ ] **Step 9: Commit** with `feat: compare the pace in each zone over four weeks`

---

### Task 2: The copy of the comparison

**Files:**

- Create: `apps/web/src/modules/dashboard/progress/zone-effort-utils.ts`
- Modify: `apps/web/src/modules/dashboard/progress/progress-utils.ts` (export `PACE_STEADY_SECONDS`)
- Test: `apps/web/src/modules/dashboard/progress/__tests__/zone-effort-utils.test.ts`

**Interfaces:**

- Consumes: the Task 1 types, `dateRangeLabel`, `PACE_STEADY_SECONDS`, `formatPaceSeconds`, `formatClock`.
- Produces:

```ts
type EffortDirection = 'faster' | 'slower' | 'same'
export type EffortChange = { direction: EffortDirection | null; text: string }
export const zoneBoundsText: (bounds: HrZoneBounds) => string
export const effortChange: (effort: ZoneEffortDTO) => EffortChange
export const recentPeriodText: (comparison: ZoneComparisonDTO, effort: ZoneEffortDTO) => string
export const previousPeriodText: (comparison: ZoneComparisonDTO, effort: ZoneEffortDTO) => string
export const effortSentence: (comparison: ZoneComparisonDTO, effort: ZoneEffortDTO) => string
```

- [ ] **Step 1: Write the failing tests**

`effort(recentPace, previousPace, overrides)` builds a comparable Z2 with 9 runs and 212 minutes against 7 runs and 168 minutes. The periods are 16 Nov to 13 Dec and 19 Oct to 15 Nov.

```ts
it('names the bounds of a zone', () => {
    expect(zoneBoundsText({ zone: 2, fromBpm: 134, toBpm: 147 })).toBe('134 to 147 bpm')
    expect(zoneBoundsText({ zone: 1, fromBpm: 0, toBpm: 133 })).toBe('up to 133 bpm')
    expect(zoneBoundsText({ zone: 5, fromBpm: 176, toBpm: null })).toBe('from 176 bpm')
})

it.each([
    [342, 350, 'faster', '0:08 faster'],
    [350, 342, 'slower', '0:08 slower'],
    [342, 345, 'same', 'About the same'],
    [342.4, 345.6, 'faster', '0:04 faster'],
])('describes %s against %s from the paces on screen', (recent, previous, direction, text) => {
    expect(effortChange(effort(recent, previous))).toEqual({ direction, text })
})

it('gives no direction without enough data', () => {
    expect(effortChange(effort(342, 350, { isComparable: false }))).toEqual({
        direction: null,
        text: 'Not enough data to compare',
    })
})

it('shows the evidence of each period, and the earlier pace only when it is compared', () => {
    const comparable = effort(342, 350)
    expect(recentPeriodText(COMPARISON, comparable)).toBe('16 Nov to 13 Dec: 9 runs, 212 min')
    expect(previousPeriodText(COMPARISON, comparable)).toBe(
        '19 Oct to 15 Nov: 5:50 /km, 7 runs, 168 min'
    )
    const thin = effort(342, null, {
        isComparable: false,
        recent: { paceSecPerKm: 342, minutes: 19.83, runs: 1 },
        previous: { paceSecPerKm: null, minutes: 0, runs: 0 },
    })
    expect(recentPeriodText(COMPARISON, thin)).toBe('16 Nov to 13 Dec: 1 run, 19 min')
    expect(previousPeriodText(COMPARISON, thin)).toBe('19 Oct to 15 Nov: no runs in this zone')
})

it('says it in one sentence for a screen reader', () => {
    expect(effortSentence(COMPARISON, effort(342, 350))).toBe(
        'Z2 pace 5:42 /km from 16 Nov to 13 Dec, 0:08 faster than 19 Oct to 15 Nov.'
    )
    expect(effortSentence(COMPARISON, effort(342, 343))).toBe(
        'Z2 pace 5:42 /km from 16 Nov to 13 Dec, about the same as 19 Oct to 15 Nov.'
    )
    expect(effortSentence(COMPARISON, effort(342, 350, { isComparable: false }))).toBe(
        'Z2: not enough data to compare.'
    )
})
```

- [ ] **Step 2: Run `pnpm test apps/web/src/modules/dashboard/progress/__tests__/zone-effort-utils.test.ts`**

Expected: FAIL, the module does not exist.

- [ ] **Step 3: Implement the functions**

Round both paces to whole seconds before subtracting. Minutes are rounded down.

- [ ] **Step 4: Run the same command**

Expected: PASS.

- [ ] **Step 5: Commit** with `feat: describe the change in pace at the same effort`

---

### Task 3: The cards and the specs

**Files:**

- Create: `apps/web/src/modules/dashboard/progress/zone-card.tsx` (`ZoneCard` and `ZoneEmpty` move here), `apps/web/src/modules/dashboard/progress/zone-effort-summary.tsx`
- Modify: `apps/web/src/modules/dashboard/progress/run-progress-view.tsx`, `apps/web/src/modules/dashboard/progress/chart-card.tsx`, `apps/web/src/modules/dashboard/progress/progress-utils.ts`
- Modify: `tech-specs/core/dashboard-progress.md`, `tech-specs/README.md`, the spec's status
- Test: `apps/web/src/modules/dashboard/progress/__tests__/run-progress-view.test.tsx`, `apps/web/src/modules/dashboard/progress/__tests__/progress-utils.test.ts`, `apps/web/src/modules/dashboard/progress/__tests__/chart-card.test.tsx`

**Interfaces:**

- Consumes: everything Task 2 produces.
- Produces: `ZoneCard({ data }: { data: RunProgressDTO })` and `ZONE_TITLE` from `zone-card.tsx`; `ZoneEffortSummary({ comparison, zoneBounds, zones }: { comparison: ZoneComparisonDTO; zoneBounds: HrZoneBounds[]; zones: ZoneNumber[] })`, where one zone gives the full summary and more give the list; `paceSummary(avgPaceSecPerKm: number | null, range: ProgressRange): string`; `ChartCard`'s `takeaway` becomes optional (`takeaway?: string | null`): left out, the card draws no sentence and is not busy.

- [ ] **Step 1: Write the failing tests**

`COMPARISON` in `run-progress-view.test.tsx`: periods 12 Oct to 8 Nov and 14 Sep to 11 Oct 2026, `maxHr` 190, `restingHr` 50. Z2 is 342 (212 min, 9 runs) against 350 (168 min, 7 runs), comparable. Z3 is 310 (6 min, 1 run) against null (0, 0), not comparable. The other zones are empty and not comparable.

```ts
// run-progress-view.test.tsx
it('opens on the recent pace in the zone against the four weeks before', () => {
    view()
    expect(screen.getByTestId('zone-effort-zone')).toHaveTextContent('Z2 · 134 to 147 bpm')
    expect(screen.getByTestId('zone-effort-pace')).toHaveTextContent('5:42 /km')
    expect(screen.getByTestId('zone-effort-change')).toHaveTextContent('0:08 faster')
    expect(screen.getByTestId('zone-effort-recent')).toHaveTextContent(
        '12 Oct to 8 Nov: 9 runs, 212 min'
    )
    expect(screen.getByTestId('zone-effort-previous')).toHaveTextContent(
        '14 Sep to 11 Oct: 5:50 /km, 7 runs, 168 min'
    )
    expect(screen.queryByTestId('zone-chart-takeaway')).toBeNull()
    expect(screen.getByTestId('zone-chart-figure')).toHaveAttribute(
        'aria-label',
        'Z2 pace 5:42 /km from 12 Oct to 8 Nov, 0:08 faster than 14 Sep to 11 Oct.'
    )
})

it('says there is not enough data instead of a pace', () => {
    view()
    fireEvent.click(screen.getByTestId('zone-tab-3'))
    expect(screen.queryByTestId('zone-effort-pace')).toBeNull()
    expect(screen.getByTestId('zone-effort-change')).toHaveTextContent('Not enough data to compare')
    expect(screen.getByTestId('zone-effort-recent')).toHaveTextContent(
        '12 Oct to 8 Nov: 1 run, 6 min'
    )
    expect(screen.getByTestId('zone-effort-previous')).toHaveTextContent(
        '14 Sep to 11 Oct: no runs in this zone'
    )
    expect(screen.getByTestId('zone-effort-minimum')).toHaveTextContent(
        'Needs 20 min and 3 runs in each period.'
    )
})

it('gives one line per zone under All', () => {
    view()
    fireEvent.click(screen.getByTestId('zone-tab-all'))
    expect(screen.getByTestId('zone-effort-periods')).toHaveTextContent(
        '12 Oct to 8 Nov against 14 Sep to 11 Oct'
    )
    expect(screen.getByTestId('zone-effort-line-2')).toHaveTextContent('Z2 5:42 /km, 0:08 faster')
    expect(screen.getByTestId('zone-effort-line-3')).toHaveTextContent(
        'Z3 Not enough data to compare'
    )
})

it('names what else changes the pace and the heart rates behind the zones', () => {
    view()
    expect(screen.getByTestId('zone-chart-footnote')).toHaveTextContent(
        'Terrain, heat and wind can also change your pace. Zones use your current max (190) and resting (50) heart rate.'
    )
})
```

Also in this file:

- The zone tab tests keep their tab assertions and drop the old takeaway ones.
- The empty states expect "Add your max and resting heart rate in Settings to compare your pace at the same effort." and "No zone data yet. Upload a run with heart rate to compare your pace at the same effort.", and the first also checks that `pace-chart` and `progress-hero` are still there.
- A test picks Z3, rerenders with buckets that have only Z2, and expects `zone-effort-zone` to start with "Z2".
- The pace trend test expects "Average pace 5:21 /km over 3 months, easy and hard runs together." as takeaway and as `aria-label`.

```ts
// progress-utils.test.ts, replacing the paceSummary suite; the zoneSummary suite goes away
it('gives the average of the range without a verdict', () => {
    expect(paceSummary(324, '12m')).toBe(
        'Average pace 5:24 /km over 12 months, easy and hard runs together.'
    )
    expect(paceSummary(null, '3m')).toBe('No pace data in this range.')
})
```

In `chart-card.test.tsx`: a card without `takeaway` has neither `<testId>-takeaway` nor `<testId>-takeaway-loading`, and `aria-busy` is `false`.

- [ ] **Step 2: Run `pnpm test apps/web/src/modules/dashboard/progress`**

Expected: FAIL on the new cases.

- [ ] **Step 3: Build the summary and the card**

- The summary sits between the picker and the chart. The zone and the dates are `text-muted-foreground`, the pace is the large number (`display text-3xl tabular-nums`), and the change sits beside it and wraps under it.
- The change has an icon from `@tabler/icons-react`, `aria-hidden`: `IconArrowUpRight` for faster (faster is up, as in the chart), `IconArrowDownRight` for slower, `IconMinus` for the same, none without enough data.
- The minimum in the copy comes from the Task 1 constants.
- In the list, the change is lower case after a pace ("Z2 5:42 /km, about the same").
- The footnote keeps today's sentences about the chart and adds the two new ones at the end.
- The chart label joins `effortSentence` of every zone drawn.
- With a chart the card passes no `takeaway`; in the empty states it keeps `ZONE_TAKEAWAY`.
- Delete `zoneSummary`, `ALL_ZONES_TAKEAWAY` and whatever only they used. Drop the `import/max-dependencies` disable in `run-progress-view.tsx` if the split makes it unnecessary.

- [ ] **Step 4: Run `pnpm test apps/web/src/modules/dashboard`**

Expected: PASS.

- [ ] **Step 5: Update the specs**

In `dashboard-progress.md`: the Run tab goal, the Running payload (a "Zone comparison" entry with the periods, the 60 s, 20 minutes and 3 runs, and the weighting), the `zoneSummary` and takeaway paragraphs, the empty states, the pace trend label example, the testing list, and a known limitation (a zone is wide, so running at its top or bottom also moves the pace). Set the spec's status line and the README row to "Implemented", and the README plan link.

- [ ] **Step 6: Run `pnpm fmt`, `pnpm check`, `pnpm knip` and `pnpm test`**

Expected: all pass.

- [ ] **Step 7: Commit** with `feat: open the zone card on the pace at the same effort`

- [ ] **Step 8: Check by hand**

Ask the owner before starting a dev server. At 375 px and on desktop: every zone, "All" with five zones, a zone without enough data, nothing cut and no horizontal scroll.
