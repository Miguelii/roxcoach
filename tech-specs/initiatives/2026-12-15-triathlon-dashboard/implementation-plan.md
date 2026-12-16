# Triathlon Dashboard and Personal Bests Implementation Plan

> Carried out on 2026-12-15. The owner then removed the race readiness card, the goal pace card and the
> week dots, so steps that mention them are out of date: see "Changes after approval" in the tech spec.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Join the Running and Ironman dashboards into one tabbed Triathlon mode, and show personal bests for 5K, 10K, half marathon and marathon from stored tracks and race results.

**Architecture:** Best efforts are derived from a run's stored 5 s track by a pure helper and saved on the activity row with the track. `training.getPersonalBests` joins them with completed races. The dashboard keeps its existing cards and regroups them under URL-driven tabs. The tabs are built inside the old `ironman` mode first, then the modes are merged, so every commit passes the checks.

**Tech Stack:** Next.js 16, React 19, tRPC, TanStack Query, nuqs, Recharts, Effect v4, Supabase Postgres, zod, vitest through vite-plus, PGlite.

**Spec:** `tech-specs/initiatives/2026-12-15-triathlon-dashboard/tech-spec.md`

## Global Constraints

- Work on branch `feat/triathlon-dashboard`. Never push. Never apply the migration or run a backfill against a real database: the owner does that.
- `pnpm` only. Tests: `pnpm test <path>`, never vitest directly. Do not start a dev server.
- Every commit passes `pnpm fmt`, `pnpm check`, `pnpm knip` and `pnpm test`.
- English everywhere. No em-dashes. Comments only for what code cannot show. Types at the top of the file. Alias imports only.
- Read `node_modules/next/dist/docs/` before changing the page in Tasks 9 and 10, and the Zepp mocks before Task 3.
- Tests find elements by `data-testid` only, and never mock a module when a fake dependency can be passed.
- Errors are toasts (`meta.errorMessage` for queries), never inline. Text wraps and is never truncated. Touch targets are at least 44 px.
- Repositories: `DbTables`, `selectColumns`, `user_id` on every query, both error paths. New error codes are unique 8-character codes like their neighbours.
- Distances: `5k` 5000, `10k` 10000, `half` 21097.5, `marathon` 42195 meters. Race match 1%, source run match 5%.

## Review Focus

1. One run has a corrupt `best_efforts` value: the other records still load (Task 5).
2. A form date moves from past back to future after a result was typed: the hidden result is not sent (Task 8).
3. The athlete changes tab with a range selected: the range stays in the URL (Task 9).
4. A completed race dated in the future, which the server accepts today: it is not a record yet (Task 5).
5. Only one result exists in the range: the chart still shows its point and the sentence makes no comparison (Task 11).

## File Structure

| File                                                                                                                   | Responsibility                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `db/migrations/0035_triathlon_dashboard.sql`                                                                           | mode values, `best_efforts` column                                                                                          |
| `packages/bff/src/core/constants/race-distances.constants.ts`                                                          | distance catalog, version, race matching                                                                                    |
| `packages/bff/src/modules/training/helpers/build-best-efforts.helper.ts`                                               | track to best efforts, parser                                                                                               |
| `packages/bff/src/modules/training/services/backfill-best-efforts.service.ts`, `tools/backfill-best-efforts.ts`        | history                                                                                                                     |
| `packages/bff/src/modules/training/helpers/build-personal-bests.helper.ts`                                             | results, records, goals                                                                                                     |
| `packages/bff/src/modules/training/{services/get-personal-bests.service,controllers/get-personal-bests.controller}.ts` | API                                                                                                                         |
| `apps/web/src/modules/dashboard/triathlon/`                                                                            | `triathlon-tabs.tsx`, `use-triathlon-view.ts`, `triathlon-dashboard.tsx`, `overview-tab.tsx`, `run-tab.tsx`, `bike-tab.tsx` |
| `apps/web/src/modules/dashboard/personal-bests/`                                                                       | `personal-bests.tsx` (query), `personal-bests-card.tsx`, `personal-bests-chart.tsx`, `personal-bests-utils.ts`              |

Existing `*ironman-progress*` and `ironman-hero` files are renamed to `triathlon-*`.

---

### Task 1: Migration

**Files:**

- Create: `db/migrations/0035_triathlon_dashboard.sql`
- Modify: `packages/bff/src/core/db/database.types.ts` (generated)
- Test: `db/tests/schema.test.ts`

**Interfaces:**

- Produces: `roxcoach.activities.best_efforts jsonb null`; `athlete_profiles.dashboard_mode` in `('triathlon', 'strength')`, default `'triathlon'`.

- [ ] **Step 1: Write the failing tests.** Add `0035_triathlon_dashboard.sql` to the migration list. Update the `dashboard_mode` test: the default is `'triathlon'`, `'strength'` is accepted, and `'run'`, `'ironman'` and `'swim'` each reject with `CHECK_ERROR`. Add:
    - `'0035 turns run and ironman profiles into triathlon and keeps strength'`: following the `0033` test, read the migration file and run its `update` against rows `run`, `ironman` and `strength`, with the new check dropped inside the test and restored after. Expect `['triathlon', 'triathlon', 'strength']`.
    - `'adds a nullable best_efforts jsonb to activities'`: the default is `null` and `{"v":1,"efforts":{}}` round-trips.
- [ ] **Step 2:** Run `pnpm test db/tests/schema.test.ts`. Expected: FAIL, the migration is missing.
- [ ] **Step 3: Write the migration.** One transaction in this order: drop `athlete_profiles_dashboard_mode_check`; `update roxcoach.athlete_profiles set dashboard_mode = 'triathlon' where dashboard_mode in ('run', 'ironman')`; set the default; add the check under the same name; add the column; comment both columns; insert into `schema_migrations`.
- [ ] **Step 4:** Run `pnpm db:types`, then `pnpm test db/tests`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add the triathlon mode and best efforts column`.

### Task 2: Distance catalog and best efforts

**Files:**

- Create: `packages/bff/src/core/constants/race-distances.constants.ts`, `packages/bff/src/modules/training/helpers/build-best-efforts.helper.ts`
- Modify: `packages/bff/src/modules/training/types/progress.ts`
- Test: `packages/bff/src/core/constants/__tests__/race-distances.constants.test.ts`, `packages/bff/src/modules/training/helpers/__tests__/build-best-efforts.helper.test.ts`

**Interfaces:**

```ts
// race-distances.constants.ts
export const RACE_DISTANCE_CATALOG_VERSION = 1
export const RACE_DISTANCES: readonly { id: RaceDistanceId; label: string; distanceM: number }[]
export type RaceDistanceId = '5k' | '10k' | 'half' | 'marathon' // derived from the catalog
export type RaceDistance = (typeof RACE_DISTANCES)[number]
export const matchRaceDistance = (distanceM: number): RaceDistance | null // within 1%, inclusive

// types/progress.ts
export type BestEffort = { time_s: number; start_s: number }
export type BestEfforts = { v: number; efforts: Partial<Record<RaceDistanceId, BestEffort>> }

// build-best-efforts.helper.ts
export function buildBestEfforts(track: Track): BestEfforts
export function bestEffortsForCategory(category: string, track: Track | null): BestEfforts | null
export function parseBestEfforts(value: unknown): BestEfforts | null
```

`bestEffortsForCategory` returns `null` unless the category is `run` and the track is not null. Labels are `5K`, `10K`, `Half marathon`, `Marathon`.

- [ ] **Step 1: Write the failing tests.** `steady(distanceM, speedMps)` builds a track with a GPS point every 5 s, ending exactly on `distanceM`.

```ts
expect(matchRaceDistance(21000)?.id).toBe('half')
expect(matchRaceDistance(21100)?.id).toBe('half')
expect(matchRaceDistance(42000)?.id).toBe('marathon')
expect(matchRaceDistance(5050)?.id).toBe('5k')
expect(matchRaceDistance(5051)).toBeNull()
expect(matchRaceDistance(15000)).toBeNull()

expect(buildBestEfforts(steady(5000, 4)).efforts).toEqual({ '5k': { time_s: 1250, start_s: 0 } })
expect(buildBestEfforts(steady(10000, 4)).efforts['10k']?.time_s).toBe(2500)
expect(buildBestEfforts(steady(21097.5, 4)).efforts.half?.time_s).toBe(5274)
expect(buildBestEfforts(steady(42195, 4)).efforts.marathon?.time_s).toBe(10549)
expect(buildBestEfforts(steady(21000, 4)).efforts.half).toBeUndefined()
expect(buildBestEfforts(steady(42000, 4)).efforts.marathon).toBeUndefined()
```

Also one test each, with these results:

- 2 km at 3 m/s, 5 km at 5 m/s, 2 km at 3 m/s: 5K is 1000 s (within 1 s) and `start_s` is within 5 s of 667.
- A fast part starting on a point, and one ending on a point, each with the other end between points: both match the exact time to 1 s.
- 5 km at 4 m/s with a 120 s hole and 0 m advance: 1370 s. The same hole with 300 m advance in a 5.3 km run: no 5K.
- A distance that falls in the middle of a 6 km run: no 5K. A step of 60 m in 5 s in the middle of a 6 km run: no 5K.
- 5 km at 7 m/s (143 s/km): no 5K.
- All positions null, an empty track and a one-point track: `{ v: 1, efforts: {} }`.
- `bestEffortsForCategory('ride', track)` and `('run', null)` are `null`.
- `parseBestEfforts` accepts its own output, and returns `null` for `null`, a missing `v` and a text time.
- [ ] **Step 2:** Run `pnpm test packages/bff/src/core/constants packages/bff/src/modules/training/helpers/__tests__/build-best-efforts.helper.test.ts`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** Constants in the helper: `MAX_PLAUSIBLE_SPEED_MPS = 10`, `MAX_SIGNAL_GAP_S = 60`, `MAX_PAUSE_ADVANCE_M = 50`. Reuse `MIN_PACE_S_PER_KM` for the 150 s/km floor. The algorithm:

```
stretches = split points between a and b when
    b.d < a.d
    or (b.d - a.d) / (b.t - a.t) > 10
    or (b.t - a.t > 60 and b.d - a.d > 50)
for each stretch and distance D, with two moving indexes (linear time):
    start on point i: first j with d[j] >= d[i] + D, end time interpolated in (j-1, j)
    end on point j:   last i with d[i] <= d[j] - D, start time interpolated in (i, i+1)
drop candidates faster than 150 s/km
keep the lowest rounded time, then the earliest start; round start_s too
```

- [ ] **Step 4:** Run the same tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: compute best efforts from a run track`.

### Task 3: Store best efforts with every track

**Files:**

- Modify: `packages/bff/src/modules/training/types/index.ts`, `repositories/activities.repository.ts`, `services/{upload-activity,import-zepp-activity,backfill-histograms}.service.ts` (all in the training module)
- Test: the existing tests of those services, `repositories/__tests__/{activities-write,activities-sourced,hr-backfill}.repository.test.ts`

**Interfaces:**

- Consumes: `bestEffortsForCategory`.
- Produces: `NewActivityRow.best_efforts: BestEfforts | null` (carried by `NewZeppActivityRow`); `updateTrack(supabase, userId, activityId, { track, bestEfforts }: { track: Track; bestEfforts: BestEfforts | null })`; `updateHistograms` values gain `bestEfforts: BestEfforts | null`; backfill targets gain `category: string`.

- [ ] **Step 1: Write the failing tests.** With a track that has a 5K:
    - Upload and Zepp import of a run insert `best_efforts` equal to `buildBestEfforts(track)`. A ride and a file labelled Hyrox insert `null`.
    - The Zepp refill sends `track` and `best_efforts` in one `update` for a run, and `best_efforts: null` for a ride.
    - The histogram backfill writes `best_efforts` whenever it writes a run's track, and does not include the key when the track was already stored.
- [ ] **Step 2:** Run `pnpm test packages/bff/src/modules/training`. Expected: FAIL on the new assertions.
- [ ] **Step 3: Implement.** Upload uses the final `category`, not `parsed.category`. Zepp builds the track once and passes it to both columns. `processTarget` uses the target's stored category.
- [ ] **Step 4:** Run the same command and `pnpm test packages/bff/src/modules/zepp`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: store best efforts with the run track`.

### Task 4: History backfill

**Files:**

- Create: `packages/bff/src/modules/training/services/backfill-best-efforts.service.ts`, `tools/backfill-best-efforts.ts`
- Modify: `activities.repository.ts`, `error-codes.ts`, `packages/bff/src/lib/fake-bd.ts` (add `gt`)
- Test: `services/__tests__/backfill-best-efforts.service.test.ts`, `repositories/__tests__/best-efforts.repository.test.ts`, `tools/__tests__/backfill-best-efforts.test.ts`

**Interfaces:**

- Consumes: `buildBestEfforts`, `parseTrack`; `parseUserIdArg` and `formatBackfillOutput` from `tools/backfill-histograms.ts`.
- Produces: `selectBestEffortTargets(supabase, userId, afterId: string | null, limit: number)` returning `{ activityId: string; track: Track | null }[]`; `updateBestEfforts(supabase, userId, activityId, bestEfforts)`; `backfillBestEfforts(client, userId)` returning the same shape as `backfillHistograms`.

- [ ] **Step 1: Write the failing tests.**
    - The query filters `user_id`, `category = 'run'`, `deleted_at` null, `track` not null, and `or('best_efforts.is.null,best_efforts->>v.neq.1')` built from the catalog version. It orders by `id`, limits, and adds `gt('id', afterId)` only after the first page.
    - Service: two pages of 20 and 1 rows update 21. A failing update is counted with its id and code and the next row still runs. An unreadable track is `skipped`. No row gives `{ updated: 0, skipped: 0, failed: 0, failures: [] }`.
    - Tool: an invalid id prints the usage line and sets exit code 1 without loading the app.
- [ ] **Step 2:** Run the three test files. Expected: FAIL.
- [ ] **Step 3: Implement.** Page size 20. The cursor is the last id of the page, so failed rows never loop. The tool mirrors `tools/backfill-histograms.ts` (`createDBAdminClient`, dynamic imports after `loadEnvConfig`).
- [ ] **Step 4:** Run the same files. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add the best efforts backfill`.

### Task 5: Personal bests API

**Files:**

- Create: `helpers/build-personal-bests.helper.ts`, `services/get-personal-bests.service.ts`, `controllers/get-personal-bests.controller.ts` in the training module
- Modify: `types/progress.ts`, `activities.repository.ts`, `training.router.ts`, `error-codes.ts`
- Test: `helpers/__tests__/build-personal-bests.helper.test.ts`, `services/__tests__/get-personal-bests.service.test.ts`, `repositories/__tests__/best-efforts.repository.test.ts`, `controllers/__tests__/get-progress.controller.test.ts`

**Interfaces:**

```ts
export type PersonalBestResultDTO = {
    timeS: number
    date: string
    kind: 'race' | 'segment'
    activityId: string | null
}
export type PersonalBestGoalDTO = {
    raceId: string
    name: string
    raceDate: string
    targetTimeS: number
    gapS: number | null // best minus target
}
export type PersonalBestDTO = {
    distance: RaceDistanceId
    best: PersonalBestResultDTO | null
    goal: PersonalBestGoalDTO | null
    previousBestS: number | null
    points: (PersonalBestResultDTO & { isNewBest: boolean })[]
}
export type PersonalBestsDTO = { from: string; to: string; distances: PersonalBestDTO[] }

export type BestEffortRun = {
    activityId: string
    localDate: string
    distanceM: number | null
    bestEfforts: BestEfforts
}
selectBestEffortRuns(supabase, userId): Effect<BestEffortRun[], ActivityQueryError>
buildPersonalBests(input: { runs: BestEffortRun[]; races: RaceDTO[]; today: string; from: string }): PersonalBestsDTO
getPersonalBests(user, range, deps?) // same deps as getRunProgress
```

- [ ] **Step 1: Write the failing helper tests.**
    - Always four distances, in catalog order. With no data: `best`, `goal` and `previousBestS` null, `points` empty.
    - Segment 1300 and race 1290 at 5K: best is the race. Two results of 1300: the earlier date wins.
    - Races of 21000 and 21100 m count as `half`. A 15000 m race, a Hyrox, an upcoming race, a cancelled race, a completed race without a result and a completed race dated after `today` give no result.
    - A race with one run on its date within 5%: `activityId` is that run and the run's 5K segment is absent, even when it is faster, while its other distances stay. With no run or two runs: `activityId` is null and the segments stay. A recorded 21.4 km run matches a half marathon race.
    - Goal: the earliest upcoming running race at that distance, today included, past excluded, priority ignored. Best 1338 and target 1290 give `gapS: 48`. Best 1280 gives `-10`. No best gives `null`. A 10K goal never appears at 5K.
    - With 1400 before the range and 1410 then 1380 inside: `previousBestS` is 1400 and `isNewBest` is `[false, true]`. Two results on one day are ordered by time, so only the faster can be a new best.
- [ ] **Step 2: Write the failing repository, service and controller tests.** The repository selects `id`, `local_date`, `distance_m` and `best_efforts` without `track`, filtered by user, `run`, not deleted and non-null, ordered by `started_at` then `id`, in pages of 500 with `range`: 500 then 3 rows return 503 from two queries. One corrupt `best_efforts` is skipped and the others return. The service asks `listRaces` for `['upcoming', 'completed']` and uses the athlete's timezone and `rangeBounds`. The controller rejects an unknown range and maps all four errors to `INTERNAL_SERVER_ERROR`.
- [ ] **Step 3:** Run `pnpm test packages/bff/src/modules/training`. Expected: FAIL.
- [ ] **Step 4: Implement** the helper, repository, service and controller, and register `getPersonalBests` in the router.
- [ ] **Step 5:** Run the same command. Expected: PASS.
- [ ] **Step 6:** Commit `feat: add the personal bests query`.

### Task 6: Triathlon progress and next event

**Files:**

- Rename: `get-ironman-progress.{service,controller}.ts`, `build-ironman-progress.helper.ts` and their tests to `triathlon`
- Modify: `pick-next-race.helper.ts`, `types/progress.ts`, `training.router.ts`, `activities.repository.ts`, `error-codes.ts`, every web caller, `apps/web/src/modules/dashboard/progress/race-banner.tsx`
- Test: `pick-next-race.helper.test.ts`, `build-triathlon-progress.helper.test.ts`, `get-progress.service.test.ts`, the Ironman view test

**Interfaces:**

- Produces: `training.getTriathlonProgress({ range })` returning `TriathlonProgressDTO = { buckets: TriathlonBucketDTO[]; nextRace: TriathlonRaceDTO | null }`. `TriathlonRaceDTO` is the old race type plus `racePaceSPerKm: number | null`. `pickNextEvent(races: RaceDTO[]): RaceDTO | null` replaces `pickNextMultisportRace`. `pickNextRace` does not change.

- [ ] **Step 1: Write the failing tests.** `pickNextEvent` considers Hyrox, running with a distance, triathlon, duathlon and Ironman, and never `other`. An A Hyrox next year wins over a B Ironman next month; same priority takes the earliest date, then the name. The payload has `racePaceSPerKm: 240` for a 10 km race in 2400 s, the table pace for a Hyrox, and `null` for an Ironman. The banner shows the pace for running and Hyrox and the type for multisport, never both.
- [ ] **Step 2:** Run `pnpm test packages/bff/src/modules/training apps/web/src/modules/dashboard`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use `racePaceSPerKm` from `race-pace.utils.ts`. Rename `Ironman*` types, functions and error codes of this endpoint, keeping the code values. The race type `ironman` stays.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `refactor: turn the ironman progress into the triathlon progress`.

### Task 7: Races already run, server

**Files:**

- Modify: `types/index.ts`, `helpers/race-validation.helper.ts`, `controllers/{race-input.schema,delete-race.controller}.ts`, `services/{create,update,delete}-race.service.ts`, `repositories/races.repository.ts` in the races module
- Test: the four existing test files of the module

**Interfaces:**

- Produces: `RaceInput = Omit<RaceDTO, 'id' | 'status'>`, so it carries `resultTimeS: number | null`. `RACE_INPUT` gains `resultTimeS: z.number().int().min(1).max(86400).nullable().default(null)`. `validateRace(input, today, context)` with `context: { kind: 'create' } | { kind: 'edit'; status: RaceStatus; originalDate: string }`.

- [ ] **Step 1: Write the failing tests.**

| Case                                          | Result                                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| create, today or past, result 1338            | ok                                                                                |
| create, today or past, no result              | fails on `resultTimeS`: `Enter the result time of a race that already took place` |
| create, future, result                        | fails on `resultTimeS`: `A future race has no result yet`                         |
| edit upcoming, unchanged past date, no result | ok                                                                                |
| edit upcoming, with a result                  | fails on `resultTimeS`                                                            |
| edit completed, today or past, with a result  | ok                                                                                |
| edit completed, no result                     | fails on `resultTimeS`                                                            |
| edit completed, future date                   | fails on `raceDate`: `Date must be today or earlier`                              |

A cancelled race follows the upcoming rows, as today. Also: creating a past race sends `status: 'completed'` and `result_time_s: 1338` in one insert; a future one sends `upcoming` and `null`. Editing a completed race sends its fields and result in one update and no `status`. Deleting a completed race removes it, filtered by `id` and `user_id`. Another user's race is not found for edit and delete.

- [ ] **Step 2:** Run `pnpm test packages/bff/src/modules/races`. Expected: FAIL.
- [ ] **Step 3: Implement.** `insertRace` derives the status from the result. Remove the state check and the `result_time_s` guard from delete, and `RaceStateError` from its controller. In the web, add `resultTimeS: null` to `toRaceInput` so types pass.
- [ ] **Step 4:** Run the same command and `pnpm check`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: accept races that already took place`.

### Task 8: Races already run, interface

**Files:**

- Modify: `apps/web/src/modules/races/{use-race-form.ts,race-form-fields.tsx,race-form-drawer.tsx,race-card-view.tsx,races-manager.tsx,races-list.tsx,race-confirmation-dialog.tsx}`
- Test: `use-race-form.test.ts`, `race-form-drawer.test.tsx`, `race-card-view.test.tsx`, `races-view.test.tsx`

**Interfaces:**

- Consumes: `RaceInput.resultTimeS`, `parseResultTime` from `use-complete-race-form.ts`.
- Produces: form value `resultTime: string`; `createRaceSchema(today, original?: { date: string; status: RaceStatus })`; `needsResult(raceDate, today, original?): boolean`; `toRaceInput(values, today, original?)`.

- [ ] **Step 1: Write the failing tests.**
    - `race-form-result`, labelled `Result time (h:mm:ss)`, is hidden with an empty or future date and shown with today or a past date, for every race type. It is always shown for a completed race and hidden for an upcoming race kept on its past date.
    - An empty or invalid result shows `Enter your time such as 1:12:30 (up to 24 hours)` in `race-form-result-error`. A completed race with a future date shows `The date must be today or earlier`.
    - Type a past date and a result, then a future date: the submitted `resultTimeS` is `null`.
    - A completed card shows `race-edit-<id>` and `race-delete-<id>`, and no Cancel or Complete. Edit opens with its result filled in. Delete asks for confirmation first, with the added sentence `Its result no longer counts for your personal bests.` A card without a result keeps today's text.
    - Every race change invalidates the calendar, run progress, triathlon progress, personal bests and the race list.
- [ ] **Step 2:** Run `pnpm test apps/web/src/modules/races`. Expected: FAIL.
- [ ] **Step 3: Implement.** Watch `raceDate` with `useWatch`, next to `raceType`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat: log and correct races that already took place`.

### Task 9: Tabs

Built inside the `ironman` mode. The `run` mode still works until Task 10.

**Files:**

- Create: the six files of `apps/web/src/modules/dashboard/triathlon/`
- Rename: `progress/ironman-{hero,progress,progress-view}.tsx` to `triathlon-*`, test ids `ironman-*` to `triathlon-*`
- Modify: `dashboard-content.tsx`, `constants.ts`, `progress/{mode-progress,run-progress-view,race-readiness-card}.tsx`, `apps/web/src/app/(app)/dashboard/page.tsx`
- Test: `dashboard/__tests__/dashboard-content.test.tsx`, `dashboard/triathlon/__tests__/triathlon-dashboard.test.tsx`, `progress/__tests__/{run-progress-view,triathlon-progress-view}.test.tsx`

**Interfaces:**

- Produces: `TRIATHLON_VIEWS = ['overview', 'run', 'bike'] as const`, `type TriathlonView`, `TRIATHLON_VIEW_PARSER` (default `overview`), added to `loadProgressSearchParams` as `view`; `useTriathlonView(): { view; setView }` with `history: 'replace'`; `TriathlonDashboard({ range, today })`; `TriathlonDashboardLoading({ view })`; `TriathlonHero({ buckets, goals, sport?: 'ride' })`, where `sport` fixes the sport and hides the picker. `DashboardContent` gains `loadingView?: TriathlonView`, default `overview`.

- [ ] **Step 1: Write the failing tests.**
    - `triathlon-tab-overview`, `-run` and `-bike` (labels Overview, Run, Bike) are at least 44 px on touch. `?view=run` opens Run and `?view=swim` opens Overview. Picking Bike with `?range=3m` keeps the range.
    - Overview, in order: next event, week strip, weekly goals, volume, recent runs and rides. Run has no race banner, week strip or goals. Bike shows ride distance and goal with no sport picker, and only rides.
    - Bike average speed: 60 km in 7200 s is `30.0 km/h`, and 0 rides is `-`.
    - Each tab creates only its own queries: Run never asks for goals or triathlon progress, Overview and Bike never ask for run progress.
    - Run order after Task 11's card: headline, pace, zones, goal pace, readiness, week dots, recent runs, heart rate. The readiness card shows its race name and date in `readiness-race`.
    - `TriathlonDashboardLoading` draws the tabs and the layout of its view. Strength has no tabs and ignores `view`.
- [ ] **Step 2:** Run `pnpm test apps/web/src/modules/dashboard`. Expected: FAIL.
- [ ] **Step 3: Implement.** Move the week strip and goals from `DashboardBody` into `OverviewTab`, keeping them above the progress in the other modes. The page reads `view` inside `DashboardWithRememberedMode`, which is already below the outer `Suspense`, and prefetches the calendar plus triathlon progress for Overview and Bike, or run progress for Run. The static shell keeps `loadingMode={null}`.
- [ ] **Step 4:** Run the same command and `pnpm build`. Expected: PASS, and the build does not report `/dashboard` reading request data in the static shell.
- [ ] **Step 5:** Commit `feat: split the triathlon dashboard into tabs`.

### Task 10: Merge the modes

**Files:**

- Modify: `packages/bff/src/core/constants/athlete.constants.ts`, `get-profile.service.ts`, `build-coach-context.helper.ts`, `apps/web/src/modules/dashboard/{constants.ts,dashboard-mode-switch.tsx,dashboard-content.tsx,week-strip-view.tsx,weekly-goals-card-view.tsx,progress/mode-progress.tsx}`, the dashboard page
- Delete: `apps/web/src/components/ironman-mark.tsx`
- Test: every test that uses the modes `run` or `ironman`

**Interfaces:**

- Produces: `DASHBOARD_MODES = ['triathlon', 'strength'] as const`; `DASHBOARD_MODE_CATEGORIES.triathlon = ['run', 'ride', 'strength']`; `LOADING_DASHBOARD_MODE = 'triathlon'`.

- [ ] **Step 1: Write the failing tests.**
    - The switch has two options, `Triathlon` and `Strength`, in two columns, in the sidebar, the drawer and Settings.
    - `modeFromCookie('run')` and `('ironman')` are `null`, and the dashboard then loads the triathlon layout. `setDashboardMode` rejects both old values. A new profile defaults to `triathlon`.
    - Week strip and goals in `triathlon` show what `ironman` showed.
    - Coach: a `triathlon` profile without an Ironman race has no `Ironman week`. With an upcoming one today or later it does. With a past one it does not.
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL on the new assertions.
- [ ] **Step 3: Implement.** Remove the `run` branches, and `RaceBanner` from `RunProgressView`. Use a generic Tabler icon for Triathlon, not a swimming one.
- [ ] **Step 4:** Run `pnpm test`, `pnpm check` and `pnpm knip`. Then `grep -rniE "ironman" apps/web/src packages/bff/src`. Expected: PASS, and only the race type, its label and the coach's Ironman week remain.
- [ ] **Step 5:** Commit `feat: merge running and ironman into the triathlon mode`.

### Task 11: Personal bests card

**Files:**

- Create: the four files of `apps/web/src/modules/dashboard/personal-bests/`
- Modify: `triathlon/run-tab.tsx`, the dashboard page (prefetch), `apps/web/src/modules/activity/upload-activity.tsx`, `apps/web/src/modules/zepp/{use-zepp-sync,use-clear-zepp-activities}.ts`
- Test: `personal-bests/__tests__/{personal-bests-utils.test.ts,personal-bests-card.test.tsx}`, existing tests of the modified hooks

**Interfaces:**

- Consumes: `PersonalBestsDTO`, `RACE_DISTANCES`, `ChartCard`, `ChartFrame`, `useProgressRange`.
- Produces: `PersonalBests({ range })`; `PersonalBestsCard({ data, range })`; `PersonalBestsCardLoading()`; `defaultDistance(distances): RaceDistanceId`; `progressSentence(item, range): string`; `gapText(goal): { text: string; met: boolean }`; `recordSteps(item, from, to): { date: string; timeS: number }[]`.

- [ ] **Step 1: Write the failing utility tests.**
    - `defaultDistance`: the distance of the earliest goal, otherwise the first with a best, otherwise `5k`.
    - `gapText`: 48 gives `48 s to go`, 125 gives `2:05 to go`, 0 and -10 give `Goal met`, no goal gives `No goal set`, a goal without a best gives `Goal 21:30`.
    - `progressSentence`: from 1422 to 1338 over `12m` gives `1:24 faster over 5K in the last 12 months.` No improvement in `3m` gives `No new 5K best in the last 3 months.` Exactly one point and no previous best gives `Your first 5K result in this period.` No best at all gives `No full 5K yet.`
    - `recordSteps`: starts at `from` with `previousBestS` when there is one, changes only on new bests, and ends at `to`. With a previous best and no point it has two entries with the same time.
- [ ] **Step 2: Write the failing card tests.**
    - `personal-best-tile-<id>` for the four distances: label, time, `Race, 18 Oct 2026` or `In a run, 22 Nov 2026`, and gap. An empty one shows `-` and `No full marathon yet`. Tiles are buttons with `aria-pressed`, and picking one changes `personal-bests-figure`.
    - `personal-best-source` links to `/activities/<id>`, or to `/races` when `activityId` is null. `personal-best-goal` shows the goal's name, date and time.
    - No result: `personal-bests-empty` reads `Run the full distance to see it here.` and there is no figure. One point only: the figure is drawn. A best but no point in the range: the figure is drawn.
    - The footnote has `Faster is up.` and `Run times are measured from GPS and can be off by a few seconds.` The legend names `New best in a run`, `Other run` and `Race result`.
    - In the Run tab the card comes first, also when there is no run in the range.
    - Upload, Zepp sync and Zepp clear invalidate `getPersonalBests` and `getTriathlonProgress`. The query's message is `Could not load your personal bests.`
- [ ] **Step 3:** Run `pnpm test apps/web/src/modules/dashboard apps/web/src/modules/activity apps/web/src/modules/zepp`. Expected: FAIL.
- [ ] **Step 4: Implement.** Load the chart with `next/dynamic`, `ssr: false`, like `PaceChart`. Use a Recharts `ComposedChart` with a numeric time x axis and a reversed y axis: a `stepAfter` `Line` from `recordSteps`, a `Scatter` with custom shapes (filled circle, hollow circle, diamond) and a dashed goal `ReferenceLine`. The y domain covers points, steps and goal. Tiles are `grid-cols-2 lg:grid-cols-4`. Prefetch the query for the Run tab.
- [ ] **Step 5:** Run the same command. Expected: PASS.
- [ ] **Step 6:** Commit `feat: show personal bests on the run tab`.

### Task 12: Specs and final checks

**Files:**

- Modify: `tech-specs/core/{dashboard-progress,database,ux-design,coach-chat,athlete-races,manual-upload,zepp,architecture}.md`, `tech-specs/README.md`, `tech-specs/initiatives/2026-12-01-ironman-dashboard/tech-spec.md`, this initiative's two documents

- [ ] **Step 1:** Update each core spec to the behaviour built: modes, tabs and queries; column and mode values; the races table, date and delete rules; the coach's Ironman condition; best efforts on upload, Zepp import and backfill; the new procedure and tool. Set this spec to implemented, link this plan in the README table, and note in the Ironman design that this one replaces its mode.
- [ ] **Step 2:** Write the release steps in `database.md`: apply `0035`, deploy web, sync engine and the Trigger.dev fallback, run `pnpm dlx tsx --conditions=react-server tools/backfill-best-efforts.ts <user_id>`. Until that last step the card has no results from old runs.
- [ ] **Step 3:** Run `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test` and `pnpm build`. Expected: all pass.
- [ ] **Step 4:** Check the dashboard on a phone width and a wide screen, in light and dark, only if the owner allows a dev server. Otherwise report it as not checked.
- [ ] **Step 5:** Commit `docs: update the specs for the triathlon dashboard`.
