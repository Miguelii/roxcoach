# Ironman Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third dashboard mode, Ironman, that shows run km, bike km and strength sessions per week against the
weekly goals, plus a weekly bike distance goal and a Load tile that counts only the mode's activities.

**Architecture:** One migration widens `dashboard_mode` and adds `weekly_ride_distance_m`. A new protected
procedure `training.getIronmanProgress` returns weekly buckets per sport from a pure helper. The client adds an
Ironman view built on the existing `SelectableBarChart`, the week strip and the weekly goals card; Running and
Strength keep their endpoints.

**Tech Stack:** Next.js (read `node_modules/next/dist/docs/` before touching pages), tRPC, Effect v4, Supabase
(`roxcoach` schema), zod, TanStack Query, nuqs, Recharts, shadcn on base-ui, vite-plus tests (`pnpm test`).

**Spec:** `docs/tech-specs/initiatives/2026-12-01-ironman-dashboard/tech-spec.md`

## Global Constraints

- All code, identifiers, comments and UI copy in English. No em-dashes anywhere.
- `@/` imports only, never relative. Types at the top of the file. Named `type Props`.
- No unnecessary comments; only non-obvious business rules.
- `DbTables` for table names and `selectColumns(DbTables.X, [...])` for every column list.
- Every query filters by `user_id`. `return yield*` when failing, no try/catch in `Effect.gen`.
- Controllers: zod input, `runEffect`, exhaustive `Match.tag`; never map `UnauthenticatedError` or `GetUserError`.
- Errors are `toast.error`; query errors through `meta: { errorMessage }`, never inline.
- Tests locate by `data-testid` only. Pass fakes, never mock modules.
- `pnpm db:types` in the same commit as the migration. Every commit passes `pnpm fmt`, `pnpm check`, `pnpm knip`; run
  `pnpm test` before committing.
- Running and Strength modes keep their behaviour except the three-option switch and the Load tile per mode.
- A ride never counts in a run figure.
- Update the spec docs listed in each task in the same commit.

## Review Focus

1. A ride or run with `distance_m` null (indoor, manual) counts as a session with 0 km and never yields NaN. Test
   in Task 6.
2. An activity on Sunday 23:30 local time falls in that week: buckets use `local_date`, not `started_at`. Test in
   Task 6.
3. A Strength athlete with months of runs and no strength history sees "No history yet", not a ratio. Test in
   Task 4.
4. Running mode's recent list never shows a ride after the list is widened. Test in Task 8.
5. The current, unfinished week below goal does not lower "weeks at goal"; reaching it mid-week does count. Test
   in Task 8.

---

### Task 1: Migration, generated types and the `ironman` mode value

**Files:**

- Create: `db/migrations/0030_ironman_dashboard.sql`
- Modify: `src/_bff/core/db/database.types.ts` (generated with `pnpm db:types`, never by hand)
- Modify: `src/_bff/core/constants/athlete.constants.ts`
- Test: `db/tests/schema.test.ts`
- Docs: `docs/tech-specs/core/database.md`

**Interfaces:**

- Produces: `DASHBOARD_MODES = ['run', 'strength', 'ironman'] as const`, so `DashboardMode` includes `'ironman'`.
- Produces: `DASHBOARD_MODE_CATEGORIES: Record<DashboardMode, readonly ('run' | 'ride' | 'strength')[]>` =
  `{ run: ['run'], strength: ['strength'], ironman: ['run', 'ride', 'strength'] }` in the same file.

- [ ] **Step 1: Write the failing db tests** in `db/tests/schema.test.ts`, next to the existing check-constraint
      cases (`CHECK_ERROR`): `athlete_profiles.dashboard_mode` accepts `'ironman'` and still rejects `'swim'`;
      `weekly_goals.weekly_ride_distance_m` accepts `null`, `1000` and `1000000`, rejects `999` and `1000001`.
- [ ] **Step 2: Run** `pnpm test db/tests/schema.test.ts`. Expected: FAIL on the new cases.
- [ ] **Step 3: Write `0030_ironman_dashboard.sql`**: `begin;`, drop the inline check
      `athlete_profiles_dashboard_mode_check` (confirm the name in the database first) and add it back as
      `check (dashboard_mode in ('run', 'strength', 'ironman'))`, update the column comment to "run, strength or
      ironman", `alter table roxcoach.weekly_goals add column weekly_ride_distance_m int check (weekly_ride_distance_m
  between 1000 and 1000000)`, a column comment, the `schema_migrations` insert, `commit;`. Check the column grants
      of `weekly_goals` in `0025`: if they list columns, grant the new one the same way.
- [ ] **Step 4: Apply and regenerate**: apply the migration the way the repo does, then `pnpm db:types`.
- [ ] **Step 5: Update `DASHBOARD_MODES` and add `DASHBOARD_MODE_CATEGORIES`.** Update the `dashboard_mode` comment
      and the `weekly_goals` table in `database.md`.
- [ ] **Step 6: Keep the build green**: in `src/modules/dashboard/dashboard-mode-switch.tsx` add
      `MODE_LABELS.ironman = 'Ironman'` and `MODE_ICONS.ironman = IconTriangle` (from `@tabler/icons-react`); anything
      else `pnpm check` flags as non-exhaustive on `DashboardMode` gets its Ironman branch in the task that owns it, with
      the Running behaviour as a stand-in until then.
- [ ] **Step 7: Run** `pnpm test db/tests` and `pnpm check`. Expected: PASS.
- [ ] **Step 8: Commit** `feat(db): ironman dashboard mode and weekly bike distance goal`.

### Task 2: Weekly bike distance goal in the backend and the coach

**Files:**

- Modify: `src/_bff/core/constants/weekly-goals.constants.ts`
- Modify: `src/_bff/modules/athlete/repositories/weekly-goals.repository.ts`
- Modify: `src/_bff/modules/athlete/helpers/weekly-goals-validation.helper.ts`
- Modify: `src/_bff/modules/athlete/controllers/save-weekly-goals.controller.ts`
- Modify: `src/_bff/core/utils/weekly-goals.utils.ts`
- Modify: `src/_bff/modules/coach/helpers/build-coach-context.helper.ts`
- Test: the `__tests__` next to each of these files
- Docs: `docs/tech-specs/initiatives/2026-11-27-weekly-goals/tech-spec.md`, `docs/tech-specs/core/athlete-races.md`,
  `docs/tech-specs/core/coach-chat.md`

**Interfaces:**

- Consumes: column `weekly_ride_distance_m` (Task 1).
- Produces: `WeeklyGoals.weeklyRideDistanceM: number | null`; `DEFAULT_WEEKLY_GOALS.weeklyRideDistanceM = null`;
  `WEEKLY_GOAL_LIMITS.weeklyRideDistanceMinM = 1000`, `weeklyRideDistanceMaxM = 1000000`.
- Produces: `WeeklyGoalProgress.rideDistanceM: GoalProgress | null`; `GoalItem.activity.category` already covers
  `'ride'`.

- [ ] **Step 1: Write failing tests.**
    - `weekly-goals.utils.test.ts`: `computeWeeklyGoalProgress` with `weeklyRideDistanceM: 100000`, a ride of 42000 m
      this week, a ride last week and a run this week gives `rideDistanceM` `{ goal: 100000, done: 42000, remaining:
      58000 }` and `distanceM.done` excludes the ride; with `weeklyRideDistanceM: null`, `rideDistanceM` is `null`.
    - Repository test: the select includes `weekly_ride_distance_m` and maps it to `weeklyRideDistanceM`; the upsert
      writes it.
    - Validation and controller tests: `999` and `1000001` rejected, `null` accepted.
    - `build-coach-context.helper.test.ts`: with the bike goal set and 42 km ridden of 120 km, the Weekly goals section
      contains `Riding distance: 42 of 120 km done, 78 km to go` (format with `formatKmNumber` like the running line);
      no line when the goal is null.
- [ ] **Step 2: Run** `pnpm test src/_bff`. Expected: FAIL on the new cases.
- [ ] **Step 3: Implement** the field through constants, repository (`COLUMNS`, `goalsRowSchema`, `toWeeklyGoals`,
      upsert row), validation, controller input (`int(LIMITS.weeklyRideDistanceMinM,
  LIMITS.weeklyRideDistanceMaxM).nullable()`), `computeWeeklyGoalProgress` (sum `distanceM` of `ride` items of the
      week) and the coach line, placed right after the running distance line.
- [ ] **Step 4: Run** `pnpm test src/_bff`. Expected: PASS.
- [ ] **Step 5: Docs**: the bike goal in the weekly goals design (data model table, type, coach section) and in
      `athlete-races.md`; the riding line in `coach-chat.md`.
- [ ] **Step 6: Commit** `feat(goals): weekly bike distance goal`.

### Task 3: Bike distance field on the Goals page

**Files:**

- Modify: `src/modules/settings/use-goals-form.ts`, `src/modules/settings/goals-form.tsx`
- Test: `src/modules/settings/__tests__/` (the existing goals form test)

**Interfaces:**

- Consumes: `weeklyRideDistanceM` and its limits (Task 2).
- Produces: form field `weeklyRideDistanceKm` (text in km, like the running distance field), test id
  `goals-ride-distance`, label "Bike distance per week".

- [ ] **Step 1: Write failing tests**: typing `120` saves `weeklyRideDistanceM: 120000`; an empty field saves `null`;
      `0.5` shows the field's validation message under `goals-ride-distance`; an existing goal of 80000 loads as `80`.
- [ ] **Step 2: Run** `pnpm test src/modules/settings`. Expected: FAIL.
- [ ] **Step 3: Implement** the field right after the running distance, reusing that field's km schema and
      conversion helpers with the ride limits.
- [ ] **Step 4: Run** `pnpm test src/modules/settings`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(goals): bike distance field on the Goals page`.

### Task 4: Load per mode and the Ironman week strip

**Files:**

- Modify: `src/_bff/core/utils/week-stats.utils.ts`
- Modify: `src/modules/dashboard/week-strip-view.tsx`
- Test: `src/_bff/core/utils/__tests__/week-stats.utils.test.ts`, `src/modules/dashboard/__tests__/week-strip-view.test.tsx`
- Docs: `docs/tech-specs/core/dashboard-progress.md` (replace "The load ratio always uses every activity")

**Interfaces:**

- Consumes: `DASHBOARD_MODE_CATEGORIES` (Task 1).
- Produces: `computeLoadRatio(items: StatsItem[], today: string, categories?: readonly string[]): number | null`.
  `categories` undefined counts every activity (the coach keeps calling it without it).

- [ ] **Step 1: Write failing tests.**
    - `computeLoadRatio` with five weeks of runs only: `['strength']` gives `null`; `['run']` gives the same ratio as
      today's call; no third argument still counts everything.
    - `WeekStripView` mode `strength` with runs only in the last 35 days: tile `week-strip-load` shows `No history yet`.
    - Mode `ironman` with a 10 km run, a 40 km ride and a strength workout this week: time and sessions count all three
      (`3`), `week-strip-run` shows `10.0 km`, `week-strip-ride` shows `40.0 km`, `week-strip-load` is present; five
      tiles. Mode `run` still has no ride tile.
- [ ] **Step 2: Run** `pnpm test src/_bff/core/utils src/modules/dashboard`. Expected: FAIL.
- [ ] **Step 3: Implement.** `computeLoadRatio` filters by `categories` before summing. `WeekStripView` scopes items
      with `DASHBOARD_MODE_CATEGORIES[mode]` for totals and for the ratio. `WeekTiles` adds a `ride` tile ("Bike
      distance") in Ironman mode; grid `lg:grid-cols-3` (strength), `lg:grid-cols-4` (run), `lg:grid-cols-5` (ironman).
      `WeekStripLoading` follows the same tiles. Update the component's doc comment.
- [ ] **Step 4: Run** the same tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(dashboard): load per mode and the ironman week strip`.

### Task 5: Weekly goals card in Ironman mode

**Files:**

- Modify: `src/modules/dashboard/weekly-goals-card-view.tsx`
- Test: `src/modules/dashboard/__tests__/weekly-goals-card-view.test.tsx`

**Interfaces:**

- Consumes: `WeeklyGoalProgress.rideDistanceM` (Task 2).

- [ ] **Step 1: Write failing tests**: mode `ironman` with run, ride and strength goals renders rows
      `weekly-goal-distance` (label "Run distance"), `weekly-goal-ride` (label "Bike distance", value `42 / 120 km`,
      `78 km to go`) and `weekly-goal-strength`, and no `weekly-goal-long` or `weekly-goal-fast`; mode `ironman` with only
      long and fast run goals shows `weekly-goals-empty`; mode `run` never renders `weekly-goal-ride`.
- [ ] **Step 2: Run** `pnpm test src/modules/dashboard`. Expected: FAIL.
- [ ] **Step 3: Implement** an `ironman` branch. Extract a `distanceRow(id, label, progress)` builder so the run
      distance row and the ride row share code; Running keeps its "Weekly distance" label.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(dashboard): weekly goals card in ironman mode`.

### Task 6: `training.getIronmanProgress` endpoint

**Files:**

- Modify: `src/_bff/modules/training/types/progress.ts` (DTO types)
- Create: `src/_bff/modules/training/helpers/build-ironman-progress.helper.ts`
- Modify: `src/_bff/modules/training/repositories/activities.repository.ts` (`selectIronmanActivitiesInRange`)
- Create: `src/_bff/modules/training/services/get-ironman-progress.service.ts`
- Create: `src/_bff/modules/training/controllers/get-ironman-progress.controller.ts`
- Modify: `src/_bff/modules/training/training.router.ts`, `src/_bff/lib/error-codes.ts`
- Test: matching files under each `__tests__`

**Interfaces:**

- Produces (in `types/progress.ts`):
    ```ts
    export type IronmanBucketDTO = {
        start: string
        runDistanceM: number
        runMovingTimeS: number
        runs: number
        rideDistanceM: number
        rideMovingTimeS: number
        rides: number
        strengthSessions: number
    }
    export type IronmanProgressDTO = { buckets: IronmanBucketDTO[] }
    ```
- Produces: `buildIronmanProgress({ activities, today, range }): IronmanProgressDTO` where `activities:
  { localDate: string; category: 'run' | 'ride' | 'strength'; distanceM: number | null; movingTimeS: number | null }[]`.
- Produces: `selectIronmanActivitiesInRange(supabase, userId, from, to)` returning that row shape; columns `id`,
  `local_date`, `category`, `distance_m`, `moving_time_s`; `.in('category', ['run', 'ride', 'strength'])`,
  `.is('deleted_at', null)`, bounded by `local_date`.
- Produces: `getIronmanProgress(user, range, deps?)` with the same deps shape as `getRunProgress` minus `listRaces`;
  procedure `training.getIronmanProgress` with input `{ range: z.enum(PROGRESS_RANGES) }`.
- Produces: error codes `TRAINING_IRONMAN_PROGRESS_SELECT`, `_SELECT_ERR`, `_SELECT_PARSE` (8-char random hashes like
  the others).

- [ ] **Step 1: Write failing helper tests** in `build-ironman-progress.helper.test.ts`, `today = '2026-12-02'`
      (a Wednesday), `range '3m'`:
    - 13 buckets, first `start` = `rangeBounds(today, '3m').from`, last `'2026-11-30'`, every week present, empty
      weeks all zeros.
    - A run on Monday `'2026-11-30'` and one on Sunday `'2026-11-29'` land in different buckets.
    - Two runs (5000 m, 1500 s and 10000 m, 3000 s) in one week: `runDistanceM 15000`, `runMovingTimeS 4500`, `runs 2`.
    - A ride with `distanceM: null` and `movingTimeS: null`: `rides 1`, `rideDistanceM 0`, `rideMovingTimeS 0`.
    - Two strength workouts on the same day: `strengthSessions 2`.
    - A ride never changes any `run*` field.
- [ ] **Step 2: Write failing repository and service tests** with a fake Supabase client: the query filters
      `user_id`, the three categories, `deleted_at is null`, `local_date` between `from` and `today`; the service uses
      the profile timezone for `today` (`now` in deps at `2026-12-06T23:30:00Z` with timezone `Europe/Lisbon` still
      yields Sunday's week); a Supabase error becomes `ActivityQueryError` with the `_SELECT_ERR` code; an unparseable
      row uses `_SELECT_PARSE`. Controller test: the `Match` maps `CreateSbClientError`, `ActivityQueryError` and
      `ProfileQueryError` to `INTERNAL_SERVER_ERROR`.
- [ ] **Step 3: Run** `pnpm test src/_bff/modules/training`. Expected: FAIL.
- [ ] **Step 4: Implement** the types, helper (reuse `rangeBounds`, `bucketStarts`, `bucketStartOf` with `'week'`),
      repository function, service, controller and router entry `getIronmanProgress`.
- [ ] **Step 5: Run** `pnpm test src/_bff/modules/training`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(training): ironman progress endpoint`.

### Task 7: Three-option mode switch

**Files:**

- Modify: `src/modules/dashboard/dashboard-mode-switch.tsx`
- Test: `src/modules/dashboard/__tests__/dashboard-mode-toggle.test.tsx`

**Interfaces:**

- Consumes: `DashboardMode` with `'ironman'` (Task 1).

- [ ] **Step 1: Write failing tests**: the toggle renders `dashboard-mode-ironman` with text `Ironman`; clicking it
      calls `setDashboardMode` with `{ mode: 'ironman' }` and writes the `dashboard_mode=ironman` cookie;
      `modeFromCookie('ironman')` returns `'ironman'` (in `utils.test.ts`).
- [ ] **Step 2: Run** `pnpm test src/modules/dashboard`. Expected: FAIL.
- [ ] **Step 3: Implement**: `grid-cols-3` on `TabsList` (label and icon came in Task 1). Check the compact sidebar variant fits three labels at the
      sidebar width; if not, hide the label under `compact` below `xl` and keep the `aria-label` from the trigger text.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(dashboard): ironman option in the mode switch`.

### Task 8: Ironman progress view, recent activities and page wiring

**Files:**

- Create: `src/modules/dashboard/progress/ironman-progress.tsx` (query container)
- Create: `src/modules/dashboard/progress/ironman-progress-view.tsx` (`IronmanProgressView`, `IronmanProgressLoading`)
- Create: `src/modules/dashboard/progress/ironman-hero.tsx`
- Modify: `src/modules/dashboard/progress/progress-utils.ts` (`weeksAtGoal`)
- Rename: `src/modules/dashboard/progress/recent-runs.tsx` to `recent-activities.tsx` (`RecentActivities`)
- Modify: `src/modules/dashboard/progress/run-progress-view.tsx`, `src/modules/dashboard/dashboard-content.tsx`,
  `src/app/(app)/dashboard/page.tsx`
- Test: `src/modules/dashboard/progress/__tests__/ironman-progress-view.test.tsx`, `progress-utils.test.ts`,
  `run-progress-view.test.tsx`, `src/modules/dashboard/__tests__/dashboard-content.test.tsx`
- Docs: `docs/tech-specs/core/dashboard-progress.md`, `docs/tech-specs/core/ux-design.md`, `docs/tech-specs/README.md`,
  `docs/tech-specs/initiatives/2026-12-01-ride-activity/tech-spec.md` (non-goal note now points to this spec)

**Interfaces:**

- Consumes: `IronmanProgressDTO` (Task 6), `WeeklyGoals.weeklyRideDistanceM` (Task 2), `SelectableBarChart`,
  `weekStripWindow`, `DASHBOARD_QUERY_STALE_TIME`.
- Produces: `weeksAtGoal(values: number[], goal: number | null, currentIndex: number): { met: number; total: number } | null`.
  `null` when `goal` is null; `total` excludes the current week unless its value reaches the goal; `met` counts
  values `>= goal`.
- Produces: `RecentActivities({ items, categories }: { items: CalendarItem[]; categories: readonly ('run' | 'ride')[] })`.
  Running passes `['run']` and keeps the heading "Recent runs" and test ids `recent-runs` / `recent-run-<id>`;
  Ironman passes `['run', 'ride']` with heading "Recent activities" and test ids `recent-activities` /
  `recent-activity-<id>`. A ride row shows `formatSpeed(avgSpeedMps)` instead of the pace.
- Produces: `IronmanProgress({ range, today })`.

- [ ] **Step 1: Write failing tests.**
    - `weeksAtGoal([40, 20, 45, 10], 40, 3)` gives `{ met: 2, total: 3 }`; `weeksAtGoal([40, 20, 45, 41], 40, 3)` gives
      `{ met: 3, total: 4 }`; goal `null` gives `null`.
    - `IronmanProgressView` with goals `{ weeklyRunDistanceM: 40000, weeklyRideDistanceM: 120000,
      strengthSessionsPerWeek: 2 }` and four buckets whose `runDistanceM` are `40000, 20000, 45000, 10000` (the last is
      the current week): default tab `ironman-sport-run` selected; `ironman-hero-value` shows `10.0 km` and
      `ironman-hero-goal` shows `of 40 km`; `ironman-goal-line` label `Goal 40 km`; `ironman-weeks-at-goal` shows
      `2 of 3 weeks at goal`; `ironman-goal-footnote` shows `Against your current weekly goal`. Switching to
      `ironman-sport-ride` shows ride km; `ironman-sport-strength` shows sessions and `Goal 2 sessions`. With the ride
      goal null: no goal line, no weeks at goal, `ironman-set-goal-link` to `/goals`.
    - No runs and no rides in any bucket: `ironman-empty` with "Upload a run or a ride to see your training"; strength
      tab with no sessions: "Sync Lyfta to see your strength sessions" linking to the Lyfta settings tab.
    - Recent activities in Ironman mode list a ride row with `km/h`; Running mode's `recent-runs` never lists a ride.
    - `DashboardContent` in mode `ironman` renders the Ironman view; with no profile and `loadingMode="ironman"` it
      renders `IronmanProgressLoading`.
- [ ] **Step 2: Run** `pnpm test src/modules/dashboard`. Expected: FAIL.
- [ ] **Step 3: Implement.**
    - `IronmanProgress` mirrors `RunProgress`: `trpc.training.getIronmanProgress.queryOptions({ range }, { staleTime,
      placeholderData: keepPreviousData, meta: { errorMessage: 'Could not load your training progress.' } })`, plus the
      shared calendar window and `athlete.getWeeklyGoals` (same options as `WeeklyGoalsCard`, so one request).
    - `IronmanHero`: sport tabs Run / Bike / Strength (component state, default Run), the same step buttons and period
      label as `ProgressHero`, the selected week's value with "of <goal>" when set, change vs previous week, a
      `ReferenceLine` at the goal (`--tangerine`, `strokeDasharray="6 4"`, label). Add an optional `goal?: number |
      null` prop to `SelectableBarChart` that draws that line, so the Running headline is unchanged when it omits it.
    - Below the chart: run time and runs, or ride time and rides; weeks at goal line and the footnote.
    - `IronmanProgressLoading`: hero frame with tabs, disabled arrows and stat placeholders, and the recent activities
      frame, all reserving their height.
    - `DashboardContent` and the loading fallback branch on all three modes; the page prefetches
      `getIronmanProgress` when `profile.dashboardMode === 'ironman'` (turn the run/strength ternary into a lookup).
- [ ] **Step 4: Run** `pnpm test`. Expected: PASS (the whole suite, since Running files changed).
- [ ] **Step 5: Docs**: third mode, Load per mode and the Ironman layout in `dashboard-progress.md`; the dashboard
      screen in `ux-design.md`; a module index row for the Ironman spec and the dashboard description in `README.md`;
      the ride design's non-goal note.
- [ ] **Step 6: Commit** `feat(dashboard): ironman progress view`.
