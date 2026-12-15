# Ironman dashboard

> Replaced on 2026-12-15: the Ironman and Running modes are now one Triathlon mode, see
> [the Triathlon dashboard design](../2026-12-15-triathlon-dashboard/tech-spec.md). This design is kept
> for history; the weekly bike goal and the multisport next race still apply inside Triathlon.

Status: implemented on 2026-12-01 (migration `0030`, branch `feat/ironman-dashboard`). Amends: [dashboard-progress.md](../../core/dashboard-progress.md),
[2026-11-27-weekly-goals-design.md](../2026-11-27-weekly-goals/tech-spec.md),
[2026-12-01-ride-activity-design.md](../2026-12-01-ride-activity/tech-spec.md) (which ruled out a ride dashboard
mode), [database.md](../../core/database.md) and [coach-chat.md](../../core/coach-chat.md).

## Intent

The athlete is building towards an Ironman. Today the dashboard has a Running mode and a Strength mode, and
rides only appear in the calendar and on their own page. The athlete wants a third mode, **Ironman**, that
answers one question when they open it: **"am I training enough?"**, measured in **kilometres of each sport
against the weekly goal**.

It is the Running dashboard widened to the bike (and later to swimming), with strength as a complement: only
whether the strength sessions of the goal were done. Detail stays in the other modes: pace, zones, readiness
and goal pace live in Running, exercises and top sets live in Strength.

Today's goals are general. Ironman specific goals come later; this change only adds a weekly bike distance
goal so the bike has something to be measured against.

## Goals

- A third dashboard mode, `ironman`, labelled "Ironman", picked from the same switch as the other two (desktop
  sidebar and the Dashboard Settings tab), persisted in `athlete_profiles.dashboard_mode`.
- A new weekly goal, **bike distance per week** (`weekly_ride_distance_m`), set on the Goals page next to the
  running distance.
- The Ironman mode shows, per week over the selected range (3M, 6M, 1Y): run km, ride km and strength sessions,
  each against its weekly goal, so the athlete sees at a glance which weeks were enough and which were not.
- Rides and runs in one list of recent activities.
- Works on a phone first, accessible, light and dark, same loading and error rules as the other modes.

## Non-goals

- Swimming. The model and the endpoint are shaped so a swim series is one more field later, but nothing is
  built for it now.
- Ironman specific goals (total hours, brick sessions, long ride). Later.
- A history of weekly goals. Past weeks are measured against the current goal.
- Pace trend, pace by zone, heart rate, race readiness or goal pace in this mode. (The race banner came later,
  see "Next multisport race" below.)
- Exercise detail (top sets, volume) in this mode.
- Indoor rides, power, cadence (still out of scope from the ride design).
- Any change to the Running or Strength modes, other than the mode switch gaining a third option and the Load tile
  counting only the mode's activities (below).

## Anti-goals

- Adding run km and ride km into one number. They are not comparable; every distance is per sport.
- A ride counted as a run anywhere (Running mode, weekly run goal, readiness).
- Slowing down or breaking the Running dashboard by sharing its endpoint.
- A dashboard that duplicates the Running and Strength charts instead of answering "enough or not".

## Approaches

| Approach                                                                  | Trade-off                                                                                                                                                 | Decision   |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **A. `ironman` mode with its own endpoint `training.getIronmanProgress`** | Some bucketing similar to the run progress (shared helpers keep it small); Running and Strength are untouched, and a swim series is one more field later  | **Chosen** |
| B. Widen `getRunProgress` with a `sports` parameter                       | Less new code, but the run payload carries pace, zones, readiness and goal pace the Ironman mode does not use, and any change risks the Running dashboard | Rejected   |
| C. Compute everything in the client from `training.getCalendar`           | No endpoint, but the calendar loads 35 days; 6M or 1Y would pull a year of activities into the browser                                                    | Rejected   |

The athlete picked A.

## Data model

Migration `0030_ironman_dashboard.sql` (one transaction, same conventions as `0025` and later, ends with the
`schema_migrations` insert). `pnpm db:types` in the same change. Update [database.md](../../core/database.md).

| Table              | Change                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `athlete_profiles` | Replace the `dashboard_mode` check with `dashboard_mode in ('run', 'strength', 'ironman')`. Default stays `'run'` |
| `weekly_goals`     | `weekly_ride_distance_m int null`, null = no goal; check between 1000 and 1000000 (1 to 1000 km)                  |

No new table, policy or grant: the existing owner policies and column grants cover the new column (check the
grants of `weekly_goals` in `0025` while writing the migration).

`DASHBOARD_MODES` in `_bff/core/constants/athlete.constants.ts` becomes `['run', 'strength', 'ironman']`. The
repository zod enum, the `setDashboardMode` controller input, `modeFromCookie` and the cookie all follow from it.

## Weekly goals

- `WeeklyGoals` gains `weeklyRideDistanceM: number | null`, with its limits next to the run distance in
  `weekly-goals.constants.ts`. Repository, validation helper, `getWeeklyGoals`, `saveWeeklyGoals` and the
  controller input carry it like `weeklyRunDistanceM`.
- Goals page form (`goals-form.tsx`, `use-goals-form.ts`): a "Bike distance per week" field in km, right after
  the running distance, with the same km conversion and empty-means-no-goal behaviour.
- `computeWeeklyGoalProgress` gains `rideDistanceM: GoalProgress | null`, summing `distanceM` of `ride`
  activities of the current ISO week.
- `WeeklyGoalsCardView` per mode:
    - Running: unchanged (run distance, long runs, fast runs).
    - Strength: unchanged (strength sessions).
    - Ironman: run distance, bike distance, long runs, fast runs and strength sessions, in that order (the ones
      that are set). Long and fast runs come from the same rules as in Running mode (decided by the athlete).
    - No goal set for the mode: the existing link to `/goals`.
- Coach: the Weekly goals section of the context gets a `Riding distance: 42.0 of 120 km done` line when the bike
  goal is set. Nothing else in the coach changes.

## Backend

New protected procedure in the training module, per the layering in [architecture.md](../../core/architecture.md):

| Procedure                     | Input                              | Output               |
| ----------------------------- | ---------------------------------- | -------------------- |
| `training.getIronmanProgress` | `{ range: '3m' \| '6m' \| '12m' }` | `IronmanProgressDTO` |

Files: `controllers/get-ironman-progress.controller.ts`, `services/get-ironman-progress.service.ts`,
`helpers/build-ironman-progress.helper.ts` (pure), a repository function on the existing activities repository
(no new table).

```ts
type IronmanBucket = {
    start: string // ISO date of the Monday
    runDistanceM: number
    runMovingTimeS: number
    runs: number
    rideDistanceM: number
    rideMovingTimeS: number
    rides: number
    strengthSessions: number
}

type IronmanRace = {
    raceId: string
    name: string
    raceType: 'triathlon' | 'duathlon' | 'ironman'
    raceDate: string
    daysLeft: number
    targetTimeS: number
    priority: string
}

type IronmanProgressDTO = { buckets: IronmanBucket[]; nextRace: IronmanRace | null }
```

- Buckets are ISO weeks like the other modes (`3m` 13, `6m` 26, `12m` 52), keyed by their Monday, empty weeks
  present with zeros so the axis is continuous and a week with nothing reads as "not enough" against the goal.
- Runs: `category = 'run'`. Rides: `category = 'ride'`. Strength: `category = 'strength'`, counted as sessions
  (one activity is one session, the same rule as the weekly goal). Hyrox, cross and other are left out.
- Not deleted activities only, filtered by `user_id`, bounded by the range, local day from the profile timezone
  (same as the run progress service). The query selects only `id`, `category`, the date column the run progress
  uses, `distance_m` and `moving_time_s` through `selectColumns`.
- The goals are not in the payload: the client already reads `athlete.getWeeklyGoals` for the goals card, so the
  charts take the goal lines from that query.
- Errors: same tagged errors and controller `Match` as `getRunProgress`.

### Next multisport race

Added after the first release, once the race types `triathlon`, `duathlon` and `ironman` existed (migration
`0031`, see [athlete-races.md](../../core/athlete-races.md)).

- The service also reads the upcoming races (`listRaces` with `status: ['upcoming']`) and picks the next
  triathlon, duathlon or Ironman with `pickNextMultisportRace`: priority A to C, then the earliest date, then the
  name (the same order as the running readiness race). `daysLeft` is whole days from the athlete's today, never
  below 0.
- The controller also maps `RaceQueryError` to `INTERNAL_SERVER_ERROR`.
- The Ironman view shows the shared `RaceBanner` first ("Next event", days to go, name, date, priority, links to
  `/races`) with two stats: the goal time and the race type ("Ironman"). No race pace: a multisport race has no
  single pace. Without such a race there is no banner. Running and Hyrox races never show here.

## Frontend

### Layout

```
Progress                                          [ 3M  6M  1Y ]   [Upload] [Sync]

[ week strip: time and sessions of runs + rides + strength, run km, ride km ]
[ This week's goals: run km · bike km · long runs · fast runs · strength sessions ]

+--------------------------------------------------------------------+
| [ Run | Bike | Strength ]                                          |
| THIS WEEK                                           [<] [>]        |
| 34.2 km of 40 km        +5.1 km vs previous week                   |
|  bars, one per week, selected one in the accent colour,            |
|  dashed goal line "Goal 40 km"                                     |
|  8 of 13 weeks at goal                                             |
+--------------------------------------------------------------------+
| Recent activities                                                  |
|  Long run   Wed 18 Nov, 55m                  10.0 km  5:30 /km  >  |
|  Ride       Sat 21 Nov, 2h 10m               62.4 km  28.8 km/h >  |
|  ... (5 at most, runs and rides, each links to its page)           |
+--------------------------------------------------------------------+
```

- **Headline card** (`IronmanHero`), built on the same pieces as the Running headline (`ProgressHero`,
  `SelectableBarChart`): a sport tab (Run, Bike, Strength) instead of the metric tab. Run and Bike show km per
  week, Strength shows sessions per week. The headline is the selected week's value, "of" the goal when one is
  set, and the change against the previous week. Below the stats: run time and runs, or ride time and rides, or
  nothing more for strength.
- **Goal line**: a dashed reference line at the weekly goal of the selected sport, labelled "Goal 40 km" (or "Goal
  3 sessions"), in `--tangerine` like the goal pace. No goal set: no line and a small link "Set a weekly goal"
  to `/goals`. While the goals load neither the line nor the link shows.
- **Weeks at goal**: one line under the chart, "8 of 13 weeks at goal", counting the weeks of the range whose value
  reaches the goal, compared at the one decimal shown (39.96 km reads 40.0 km and counts for a 40 km goal). The current week counts only once it reaches the goal (it is not over yet). Hidden without a
  goal. This is the direct answer to "am I training enough" over the range (my call).
- **Current goal for every week** (decided by the athlete): there is one set of goals and no history, so the goal
  line and the weeks at goal compare every past week with today's goal. The card says so in its footnote,
  "Against your current weekly goal". The weekly goals design's non-goal "a goal history, or goal met streaks" is
  amended: there is still no goal history, but this count against the current goal is allowed.
- **Recent activities**: `RecentRuns` widened to runs and rides from the same 35-day calendar window. A ride shows
  its speed in km/h instead of a pace, with the ride icon and label. Running mode keeps showing runs only.
- **Week strip** in Ironman mode: time and sessions count runs, rides and strength; a run km tile and a ride km tile
  (`computeTotals` already returns `rideKm`), and the Load tile as in Running mode. Five tiles: two columns on a
  phone, five in one row from `lg` (my call: load matters most when volume across sports grows).
- **Load per mode** (superseded on 2026-12-01: the athlete removed the Load tile and the load ratio from the
  dashboard and the coach, so the week strip has four tiles in Ironman mode). Original decision, applies to every mode: the Load tile's acute to chronic ratio only
  counts the activities of the mode, like Time and Sessions already do. Running: `run`. Strength: `strength`.
  Ironman: `run`, `ride` and `strength`. Today it counts every activity, so Strength mode shows "Too high" after a
  week of runs with no strength at all. `computeLoadRatio` takes the categories to count (the week strip passes the
  mode's list); with no chronic history in those categories it returns null and the tile shows what it shows today
  for null. This amends [dashboard-progress.md](../../core/dashboard-progress.md) ("The load ratio always uses every
  activity").
- Sport tab and range are local UI: the range is the shared nuqs `range`; the sport tab is component state,
  default Run (my call: not worth a URL param or a saved setting).

### Mode switch

`DashboardModeSwitch` gets a third option, "Ironman" (`grid-cols-3`), in the sidebar (compact, with icons:
`IconSwimming` or `IconTriangle` is the builder's pick, kept consistent with the calendar icons) and in the
Settings Dashboard tab. Each option at least 44 px tall on touch. Saving, optimistic update, revert with a toast,
and the `dashboard_mode` cookie behave exactly as today.

### Loading, errors, empty states

Same rules as [dashboard-progress.md](../../core/dashboard-progress.md):

- The page prefetches `training.getIronmanProgress` on the server when the mode is `ironman`, next to the calendar
  window, into the `HydrationBoundary`.
- `IronmanProgressLoading` draws the headline card (sport tabs, disabled arrows, stat labels) and the recent
  activities frame with placeholders, chosen by the `dashboard_mode` cookie when there is no profile yet.
- A failed load is toasted by the global query handler with `meta.errorMessage` "Could not load your training
  progress." and the card is not drawn.
- No run and no ride in the range: the Run and Bike tabs show "Upload a run or a ride to see your training" with
  the upload action. No strength workout: "Sync Lyfta to see your strength sessions", linking to the Lyfta tab.

### Visual design

Soft Studio tokens as in the other modes. Bars use the accent token for the selected week, like the Running
headline; the goal line is `--tangerine` dashed `6 4` with its label (never colour alone). Ride rows use the ride
kind tone (`green`) from `KINDS.ride`.

## Constraints

- Project rules in `CLAUDE.md`: English copy and identifiers, no em-dashes, `@/` imports, errors as toasts,
  `data-testid` in tests, `DbTables` and `selectColumns`, `pnpm db:types` with the migration, shared dialogs only.
- Running and Strength modes do not change behaviour, and their tests keep passing unchanged except for the
  three-option switch and the Load tile per mode.
- A ride never counts in a run figure.

## Tests

- `buildIronmanProgress`: bucket boundaries (Monday and Sunday), empty weeks present, each category in its own
  series, hyrox and other ignored, deleted activities ignored, activities without distance count as sessions with
  zero km.
- Service and repository with a fake Supabase client: filters by `user_id`, bounded by the range, timezone.
- `computeWeeklyGoalProgress`: ride distance counted from rides only, absent when the goal is not set.
- Weekly goals validation and repository: the new field's limits; Goals form: km conversion and empty field.
- `computeLoadRatio` per categories: runs ignored in Strength mode, strength ignored in Running mode, all three
  counted in Ironman mode, null without chronic history in the mode; the week strip Load tile per mode.
- Weeks at goal: the current week only counts once reached, hidden without a goal.
- UI by `data-testid`: the Ironman headline per sport tab, goal line label, weeks at goal, recent activities with a
  ride row in km/h, week strip tiles in Ironman mode, goals card in Ironman mode, the three-option mode switch,
  loading layout from the cookie.
- Coach context: the riding distance line.
- `db/tests`: the new check values on `dashboard_mode` and `weekly_ride_distance_m`.

## Docs to update in the same change

[dashboard-progress.md](../../core/dashboard-progress.md) (third mode), the weekly goals design (bike goal, and the amended
non-goal on streaks) and
[athlete-races.md](../../core/athlete-races.md) (bike goal), [database.md](../../core/database.md), [coach-chat.md](../../core/coach-chat.md),
[ux-design.md](../../core/ux-design.md), the ride design's non-goal note, and [README.md](../../README.md) (module index row for
this spec and the dashboard description).

## Left to the builder

- Whether `IronmanHero` is a new component or `ProgressHero` gains a configuration for sport tabs.
- The mode icon, the exact copy of empty states within the rules above.
- Commit order (a sensible one: migration and types, goals backend and form, ironman endpoint, mode switch, Ironman
  view, docs).
