# Running Progress Summary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A card in the Overview tab with volume, consistency and pace at the same effort over the last four complete weeks, and a line there and in the zone card saying how many runs have heart rate data.

**Architecture:** `training.getRunProgress` gains two facts it can already work out: the runs with heart rate data in each period, and whether the athlete has any run. The copy lives in pure utils next to the existing ones. The Overview mounts the same query as the Run tab through a shared hook, so both tabs read one cache entry.

**Tech Stack:** Effect v4, tRPC, React 19, TanStack Query, nuqs, vite-plus tests.

**Spec:** `tech-specs/initiatives/2026-12-16-progress-summary/tech-spec.md`

## Global Constraints

- English code and copy, no em-dashes, no comments unless they record an edge case or a business rule.
- Alias imports only, `type Props`, types at the top of the file, `cn()`, semantic tokens, no green or red for a change.
- Tests run with `pnpm test <path>`, never vitest, and locate elements by `data-testid` only.
- Periods come from `rollingPeriods(today)` and never depend on the range. The card has no range control.
- A run has heart rate data when its stored histogram has at least one entry. The total is the runs with a distance and a moving time.
- Errors are only the global toast: a failed query draws no card.
- Text wraps at 375 px and is never cut, and buttons are at least 44 px tall. No migration and no new query.
- Never start a dev server unless the owner asks. Nothing is pushed.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. An athlete whose first run is this week: no run in either period. The card says when the first run was, "0 of 4 weeks" and "No recorded runs in these weeks.", with no coverage line (Task 3).
2. Heart rate data only in the older period (a strap that stopped working): "Not enough data to compare" and "0 of 14 runs, 8 of 12 before", never "None of these runs" (Task 3).
3. The running query fails while the rest of the Overview loads: only this card is missing (Task 4).
4. The card is tapped from halfway down the page, or with a keyboard: the Run tab opens at its top, with the focus inside it (Task 4).
5. One run in a period: "1 of 1 run" and "no heart rate data in 1 run" (Task 2).

---

### Task 1: Coverage and `hasRuns` in `training.getRunProgress`

**Files:**

- Modify: `packages/bff/src/modules/training/types/progress.ts`, `packages/bff/src/modules/training/helpers/build-run-volume.helper.ts`, `packages/bff/src/modules/training/helpers/build-run-progress.helper.ts`, `tech-specs/core/dashboard-progress.md`
- Modify (fixtures only, so the web compiles): `run-progress-view.test.tsx` and `volume-trend-utils.test.ts` in `apps/web/src/modules/dashboard/progress/__tests__/`, `apps/web/src/modules/dashboard/triathlon/__tests__/triathlon-dashboard.test.tsx`
- Test: `build-run-volume.helper.test.ts` and `build-run-progress.helper.test.ts` in `packages/bff/src/modules/training/helpers/__tests__/`, `packages/bff/src/modules/training/services/__tests__/get-progress.service.test.ts`

**Interfaces:**

- Consumes: `isMeasuredRun`, `HrHistogram`, `firstRunDate` (already an input of `buildRunProgress`).
- Produces: `VolumePeriodDTO` gains `runsWithHeartRate: number`. `RunProgressDTO` gains `hasRuns: boolean`. The `VolumeRun` type of the volume helper gains `hrHistogram: HrHistogram | null`.

- [ ] **Step 1: Write the failing tests**

In `build-run-volume.helper.test.ts`, add `hrHistogram: null` to the existing run fixtures, `runsWithHeartRate: 0` to both periods of the first test, and:

```ts
const WITH_HEART_RATE: HrHistogram = { v: 1, bins: [[150, 600, 2000]] }
const runOn = (localDate: string, hrHistogram: HrHistogram | null): Run => ({
    localDate,
    distanceM: 5000,
    movingTimeS: 1500,
    avgHr: null,
    hrHistogram,
})

it('counts the runs with heart rate data among the runs of each period', () => {
    const volume = volumeOf('2026-01-01', [
        runOn('2026-10-18', WITH_HEART_RATE),
        runOn('2026-10-19', WITH_HEART_RATE),
        runOn('2026-11-15', WITH_HEART_RATE),
        runOn('2026-11-16', WITH_HEART_RATE),
        runOn('2026-11-20', null),
        runOn('2026-11-21', { v: 1, bins: [] }),
        { ...runOn('2026-11-22', WITH_HEART_RATE), distanceM: null },
        runOn('2026-12-13', WITH_HEART_RATE),
        runOn('2026-12-14', WITH_HEART_RATE),
    ])

    expect(volume.recent).toMatchObject({ runs: 4, runsWithHeartRate: 2 })
    expect(volume.previous).toMatchObject({ runs: 2, runsWithHeartRate: 2 })
})
```

In `build-run-progress.helper.test.ts`:

```ts
it('tells an athlete with older runs from one with none', () => {
    expect(buildRunProgress({ ...base, runs: [] }).hasRuns).toBe(true)
    expect(buildRunProgress({ ...base, runs: [], firstRunDate: null }).hasRuns).toBe(false)
})
```

In `get-progress.service.test.ts`, the first `getRunProgress` test expects `dto.hasRuns` to be `true` and the empty history test expects `false`.

- [ ] **Step 2: Run `pnpm test packages/bff/src/modules/training`**

Expected: FAIL, `runsWithHeartRate` and `hasRuns` are undefined.

- [ ] **Step 3: Implement**

Count `runsWithHeartRate` in `sumPeriod`, over the runs it already counts. `hasRuns` is `firstRunDate !== null`. Web fixtures: `hasRuns: true` in both `RunProgressDTO`, and `runsWithHeartRate` of 9 and 7 in `run-progress-view.test.tsx`, 14 and 12 in `volume-trend-utils.test.ts`, 6 and 8 in `triathlon-dashboard.test.tsx` (recent, then previous).

- [ ] **Step 4: Update "Running payload" in `dashboard-progress.md`** with both fields and what counts as heart rate data.

- [ ] **Step 5: Run `pnpm test packages/bff/src/modules/training apps/web/src/modules/dashboard` and `pnpm check`**

Expected: PASS.

- [ ] **Step 6: Commit** with `feat: count the runs with heart rate data in each four weeks`

---

### Task 2: The evidence in the Run tab

**Files:**

- Modify: `zone-effort-utils.ts`, `zone-effort-summary.tsx`, `zone-card.tsx`, `progress-utils.ts` and `run-progress-view.tsx` in `apps/web/src/modules/dashboard/progress/`, `tech-specs/core/dashboard-progress.md`
- Test: `zone-effort-utils.test.ts`, `progress-utils.test.ts` and `run-progress-view.test.tsx` in its `__tests__/`

**Interfaces:**

- Consumes: `runsWithHeartRate` and `hasRuns` from Task 1.
- Produces, in `zone-effort-utils.ts` (the two period texts now take the volume, which has the same dates, instead of the comparison):

```ts
export const MINIMUM_TEXT: string // moved from zone-effort-summary.tsx, same copy
export const recentPeriodText: (volume: RunVolumeDTO, effort: ZoneEffortDTO) => string
export const previousPeriodText: (volume: RunVolumeDTO, effort: ZoneEffortDTO) => string
export const coverageText: (volume: RunVolumeDTO) => string | null
```

- Produces, in `progress-utils.ts`: `emptyRangeText(range: ProgressRange, hasRuns: boolean): string`.
- Produces, in `zone-effort-summary.tsx`: `DirectionIcon` becomes an export. `ZoneEffortSummary` gains the prop `volume: RunVolumeDTO`.

- [ ] **Step 1: Write the failing tests of the copy**

`volume(recent, previous)` builds the periods 16 Nov to 13 Dec and 19 Oct to 15 Nov from `readonly [runs, runsWithHeartRate]` pairs, with zero distance and time. Move the existing period text cases to `volume([14, 11], [12, 8])`; their expected texts do not change.

```ts
it.each([
    [[14, 11], [12, 8], 'Heart rate data in 11 of 14 runs, 8 of 12 before.'],
    [[14, 14], [12, 12], 'Heart rate data in 14 of 14 runs, 12 of 12 before.'],
    [[1, 1], [0, 0], 'Heart rate data in 1 of 1 run.'],
    [[0, 0], [12, 8], 'Heart rate data in 8 of 12 runs from 19 Oct to 15 Nov.'],
    [[0, 0], [0, 0], null],
] as const)('says how many of %s and %s have heart rate data', (recent, previous, text) => {
    expect(coverageText(volume(recent, previous))).toBe(text)
})

it.each([
    [[12, 8], 'no runs in this zone'],
    [[12, 0], 'no heart rate data in 12 runs'],
    [[1, 0], 'no heart rate data in 1 run'],
    [[0, 0], 'no recorded runs'],
] as const)('says why a period of %s has nothing in the zone', (previous, text) => {
    const nothing = effort(342, null, {
        isComparable: false,
        previous: { paceSecPerKm: null, minutes: 0, runs: 0 },
    })
    expect(previousPeriodText(volume([14, 11], previous), nothing)).toBe(
        `19 Oct to 15 Nov: ${text}`
    )
})
```

In `progress-utils.test.ts`:

```ts
it.each([
    ['3m', true, 'No recorded runs in the last 3 months. Pick a longer range or upload a run.'],
    ['6m', true, 'No recorded runs in the last 6 months. Pick a longer range or upload a run.'],
    ['12m', true, 'No recorded runs in the last 12 months. Upload a run to see your pace.'],
    ['3m', false, 'Upload a run to see your pace.'],
] as const)('explains an empty range of %s, with runs %s', (range, hasRuns, text) => {
    expect(emptyRangeText(range, hasRuns)).toBe(text)
})
```

- [ ] **Step 2: Write the failing tests of the card**

In `run-progress-view.test.tsx`:

- `view()`, and again after a click on `zone-tab-all`: `zone-effort-coverage` reads "Heart rate data in 9 of 9 runs, 7 of 8 before."
- The existing empty range test passes `hasRuns: false`. A second one, with `hasRuns: true`, expects `run-progress-empty` to read "No recorded runs in the last 3 months. Pick a longer range or upload a run." and `run-progress-empty-range-6m` to be there.

- [ ] **Step 3: Run `pnpm test apps/web/src/modules/dashboard/progress`**

Expected: FAIL on the new cases.

- [ ] **Step 4: Implement**

The coverage line is the last line of the summary, for one zone and under "All", in `text-sm text-muted-foreground`. It is not drawn when `coverageText` is null.

- [ ] **Step 5: Update `dashboard-progress.md`**: the zone card paragraph (coverage line, three reasons for an empty period) and the empty states (empty range).

- [ ] **Step 6: Run `pnpm test apps/web/src/modules/dashboard` and `pnpm check`**

Expected: PASS.

- [ ] **Step 7: Commit** with `feat: say how many runs have heart rate data in the zone card`

---

### Task 3: The summary card

**Files:**

- Create: `apps/web/src/modules/dashboard/progress/run-summary-utils.ts`, `apps/web/src/modules/dashboard/progress/run-summary-card.tsx`
- Test: `run-summary-utils.test.ts` and `run-summary-card.test.tsx` in `apps/web/src/modules/dashboard/progress/__tests__/`

**Interfaces:**

- Consumes: `coverageText`, `MINIMUM_TEXT`, `effortChange`, `DirectionIcon` (Task 2), `volumeChange`, `formatValue`, `ChangeBadge`, `dateRangeLabel`, `formatPaceSeconds`, `ROLLING_WEEKS`.
- Produces:

```ts
// run-summary-utils.ts
export type SummaryPace =
    | { kind: 'compared'; effort: ZoneEffortDTO }
    | { kind: 'no-runs' | 'no-heart-rates' | 'no-heart-rate-data' | 'not-enough' }
export const summaryPace: (data: Pick<RunProgressDTO, 'volume' | 'zoneComparison'>) => SummaryPace

// run-summary-card.tsx
export function RunSummaryCard(props: { data: RunProgressDTO; onOpenRun: () => void })
export function RunSummaryCardLoading()
```

- [ ] **Step 1: Write the failing tests of `summaryPace`**

`effort(zone, recentMinutes, previousMinutes, isComparable = true)` builds a zone. `compared(zones)` is a comparison with those zones, and `volume` is built as in Task 2.

```ts
it.each([
    ['the most minutes over both periods', [effort(2, 60, 40), effort(3, 70, 50)], 3],
    ['the lower zone on a tie', [effort(2, 60, 60), effort(3, 70, 50)], 2],
    ['only a zone that can be compared', [effort(2, 300, 10, false), effort(4, 30, 25)], 4],
])('picks %s', (_name, zones, zone) => {
    const pace = summaryPace({ volume: volume([14, 11], [12, 8]), zoneComparison: compared(zones) })
    expect(pace).toMatchObject({ kind: 'compared', effort: { zone } })
})

it.each([
    ['no-runs', [0, 0], [0, 0], compared([])],
    ['no-runs', [0, 0], [0, 0], null],
    ['no-heart-rates', [14, 11], [12, 8], null],
    ['no-heart-rate-data', [14, 0], [12, 0], compared([effort(2, 0, 0, false)])],
    ['not-enough', [14, 0], [12, 8], compared([effort(2, 0, 90, false)])],
] as const)('is %s for %s and %s', (kind, recent, previous, zoneComparison) => {
    expect(summaryPace({ volume: volume(recent, previous), zoneComparison })).toEqual({ kind })
})
```

- [ ] **Step 2: Write the failing tests of the card**

The default data is the example of the spec: 148 and 124 km, 14 and 12 runs, 11 and 8 with heart rate data, 4 and 4 weeks, Z2 at 342 against 350.

```ts
it('shows volume, consistency and pace with the data behind them', () => {
    card()
    for (const [id, text] of [
        ['run-summary-period', '16 Nov to 13 Dec'],
        ['run-summary-volume', '148.0 km'],
        ['run-summary-volume-delta', '+24.0 km'],
        ['run-summary-volume-change', '(+19%) vs 124.0 km, 19 Oct to 15 Nov'],
        ['run-summary-consistency', '4 of 4 weeks'],
        ['run-summary-consistency-before', '4 of 4 before'],
        ['run-summary-pace-label', 'Pace in Z2'],
        ['run-summary-pace', '5:42 /km'],
        ['run-summary-pace-change', '0:08 faster'],
        ['run-summary-coverage', 'Heart rate data in 11 of 14 runs, 8 of 12 before.'],
    ] as const)
        expect(screen.getByTestId(id)).toHaveTextContent(text)
    expect(screen.getByTestId('zone-effort-icon-faster')).toBeInTheDocument()
})
```

One case per missing pace, each with no `run-summary-pace`. `run-summary-pace-label` reads "Pace at the same effort" and `run-summary-pace-missing` reads:

| Kind                 | Text                                                                                                     | Coverage line |
| -------------------- | -------------------------------------------------------------------------------------------------------- | ------------- |
| `no-runs`            | "No recorded runs in these weeks."                                                                       | No            |
| `no-heart-rates`     | "Add your max and resting heart rate in Settings to compare your pace at the same effort." (`/settings`) | No            |
| `no-heart-rate-data` | "None of these runs has heart rate data."                                                                | No            |
| `not-enough`         | "Not enough data to compare. Needs 20 min and 3 runs in each period."                                    | Yes           |

And:

- Heart rate data only in the older period (14 runs with 0, then 12 with 8): the `not-enough` text, and `run-summary-coverage` "Heart rate data in 0 of 14 runs, 8 of 12 before."
- No runs in the eight weeks but older ones (`historyStartsOn: null`): `run-summary-volume` "0.0 km", `run-summary-volume-change` "No recorded runs from 19 Oct to 15 Nov", `run-summary-consistency` "0 of 4 weeks", `run-summary-consistency-before` "0 of 4 before".
- First run this week (`historyStartsOn: '2026-12-15'`, no runs in either period): `run-summary-volume` "0.0 km", `run-summary-volume-change` "Your first run here is from 15 Dec 2026, so there are not 8 full weeks to compare yet.", `run-summary-consistency` "0 of 4 weeks", no `run-summary-volume-delta`, no `run-summary-consistency-before`, no `run-summary-coverage`.
- `hasRuns: false`: `run-summary-empty` reads "Upload a run to see your running progress.", with no `run-summary-volume` and no `run-summary-open`.
- A click on `run-summary-open` ("See your running", class `h-11`) calls `onOpenRun` once.
- `RunSummaryCardLoading`: `run-summary-loading` has `aria-busy="true"` and contains "Volume", "Consistency" and "Pace at the same effort".

- [ ] **Step 3: Run `pnpm test apps/web/src/modules/dashboard/progress`**

Expected: FAIL, the modules do not exist.

- [ ] **Step 4: Implement both files**

- `summaryPace` checks in this order: runs in either period, the comparison, heart rate data in either period, a comparable zone.
- The card is a `section` (`data-testid="run-summary"`) with the surface classes of `WeeklyGoalsCardView` and an `h2` eyebrow "Running, last 4 weeks · 16 Nov to 13 Dec". The rows are one `dl`: three columns from `sm` (label, value, change), stacked below it.
- The pace row is its own component and takes `pace: SummaryPace`.
- The loading card uses the same shell and labels, with a `Skeleton` per value.

- [ ] **Step 5: Run the same command and `pnpm check`**

Expected: PASS.

- [ ] **Step 6: Commit** with `feat: add the running progress summary card`.

---

### Task 4: The card in the Overview tab

**Files:**

- Create: `apps/web/src/modules/dashboard/progress/use-run-progress.ts`, `apps/web/src/modules/dashboard/progress/run-summary.tsx`
- Modify: `apps/web/src/modules/dashboard/progress/run-progress.tsx`, `overview-tab.tsx` and `triathlon-dashboard.tsx` in `apps/web/src/modules/dashboard/triathlon/`, `apps/web/src/app/(app)/dashboard/page.tsx`
- Modify: `tech-specs/core/dashboard-progress.md`, `tech-specs/core/ux-design.md`, `tech-specs/README.md`, the status line of the spec
- Test: `apps/web/src/modules/dashboard/triathlon/__tests__/triathlon-dashboard.test.tsx`, `apps/web/src/modules/dashboard/__tests__/dashboard-content.test.tsx`

**Interfaces:**

- Consumes: `RunSummaryCard`, `RunSummaryCardLoading` (Task 3).
- Produces: `useRunProgress(range: ProgressRange)`, the query now inside `RunProgress`, with its options unchanged. `RunSummary({ range, onOpenRun })`. `OverviewTab` gains `onOpenRun: () => void`.

- [ ] **Step 1: Write the failing tests**

In `triathlon-dashboard.test.tsx`:

- The Overview order becomes `race-banner`, `week-strip`, `weekly-goals-card`, `run-summary`, `triathlon-hero`, `recent-activities`.
- "loads only the Overview queries in Overview" now expects `getRunProgressQuery` to have been called. The Bike test keeps expecting that it was not.
- The Overview loading layout has `run-summary-loading`.

```ts
it('opens the Run tab from the summary, at its top and with the focus inside', async () => {
    const { updates } = setup('?range=3m')
    fireEvent.click(screen.getByTestId('run-summary-open'))

    await waitFor(() => expect(screen.getByTestId('triathlon-run')).toBeInTheDocument())
    expect(updates.at(-1)?.searchParams.get('view')).toBe('run')
    expect(updates.at(-1)?.searchParams.get('range')).toBe('3m')
    expect(updates.at(-1)?.options.scroll).toBe(true)
    expect(screen.getByTestId('triathlon-content')).toHaveFocus()
})

it('keeps the rest of the Overview when the running progress fails', () => {
    mocks.getRunProgressQuery.mockReturnValue({ data: undefined, isPending: false, isError: true })
    setup()

    expect(screen.queryByTestId('run-summary')).toBeNull()
    expect(screen.queryByTestId('run-summary-loading')).toBeNull()
    expect(screen.getByTestId('week-strip')).toBeInTheDocument()
    expect(screen.getByTestId('triathlon-hero')).toBeInTheDocument()
})
```

In `dashboard-content.test.tsx`, the triathlon mode test also expects the `getRunProgress` meta to be `{ errorMessage: 'Could not load your running progress.' }`.

- [ ] **Step 2: Run `pnpm test apps/web/src/modules/dashboard`**

Expected: FAIL on the new cases.

- [ ] **Step 3: Implement**

- `RunSummary` draws the loading card while pending without data, nothing when the query failed without data, and the card otherwise. It is the last child of `dashboard-overview`, after the goals, in both the tab and its loading layout.
- `TriathlonDashboard` wraps `TabContent` in a `div` with `data-testid="triathlon-content"`, `tabIndex={-1}` and a ref. `onOpenRun` calls `setView('run', { scroll: true })` and then focuses that `div` with `preventScroll: true`. Use the button and not a `Link`: a navigation would wait for the server and draw the loading layout, and the data is already in the cache.
- In `page.tsx`, the Overview prefetches `getTriathlonProgress` and `getRunProgress` in a `Promise.all`, with the run progress caught to `null` like the personal bests. Bike keeps only `getTriathlonProgress`.

- [ ] **Step 4: Run the same command**

Expected: PASS.

- [ ] **Step 5: Update the specs**

- `dashboard-progress.md`: the Triathlon goal, the Overview row of the tab table, the server prefetch paragraph, the loading list, a "Running summary" section (rows, zone choice, missing data, coverage) and the testing list.
- `ux-design.md`: the Overview sentence of the Dashboard section.
- The spec status and the README row become "Implemented".

- [ ] **Step 6: Run `pnpm fmt`, `pnpm check`, `pnpm knip` and `pnpm test`**

Expected: all pass.

- [ ] **Step 7: Commit** with `feat: show the running progress summary in the Overview`

- [ ] **Step 8: Check by hand**

Ask the owner before starting a dev server. At 375 px and on desktop: the card against the numbers of the Run tab, 3M, 6M and 1Y, the button from halfway down the page, the zone card with one zone and "All", nothing cut and no horizontal scroll.
