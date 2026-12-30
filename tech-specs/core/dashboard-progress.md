# Dashboard progress

The dashboard is mode based: the athlete picks **Triathlon** or **Strength**, the choice is saved in
the athlete profile, and the page shows progress for that mode. Triathlon (since `0035`) joins the
former Running and Ironman modes in one mode with three tabs, see
[the Triathlon dashboard design](../initiatives/2026-12-15-triathlon-dashboard/tech-spec.md). Status:
implemented (migrations `0015` and `0035`).

## Why

The athlete trains for running and Hyrox goals and also lifts. When opening the dashboard they want
to see, at a glance and without digging:

- Triathlon: how their pace is evolving, how it relates to the goal of their next race, and how their
  pace behaves inside each heart rate zone (Z1 to Z5).
- Strength: whether the heaviest set of their most used exercises keeps going up.

Success means the athlete can answer "am I getting better, and am I on track for my goal?" in a few
seconds, on a phone, from charts that are readable first and pretty second.

## Goals

- A Triathlon/Strength mode switch, persisted in `athlete_profiles`, in the desktop sidebar and in
  Settings (its own Dashboard tab). It is not on the dashboard page itself.
- Triathlon mode: three tabs. Overview: the next event, this week's totals and goals, a running summary
  of the last four complete weeks (volume, consistency, pace at the same effort), a heart rate zone
  reference, and the latest runs and rides. Run: personal bests, a headline that
  opens on the last four complete weeks against the four before (distance, time or runs, with a bar per
  week to pick one and a four-week average line), the pace trend of one run type at a time with the goal pace as a reference line, pace by heart rate zone
  (opening on the pace in the picked zone over the same four weeks against the four before), the
  latest runs and the training intensity (share of easy, moderate and hard time). Bike: the same cards for the rides, with the average speed in the place
  of the pace, the average heart rate in the place of the intensity and without the zones, see [the Bike tab design](../initiatives/2026-12-16-bike-tab/tech-spec.md).
- Strength mode: first one card per exercise for the top 4 most used by default, two columns on
  wide screens and one column on a phone, each with its picture, the latest top
  set (kg and its reps) and a chart of its top set over time with the reps of each top set as
  bars underneath (the top set is the heaviest set of the workout, more reps wins a tie on load;
  `points` carry `topSetKg` and `topSetReps`). A filter chooses one exercise instead (any of the 12
  most used), then the training volume and workouts per week side by side on wide screens. The
  dashboard has no data tables: every series is a chart.
- A shared time range (3 months, 6 months, 1 year) for every mode, picked once above the cards in the Run and Bike tabs and on each chart in Strength mode.
- Real time-in-zone data: heart rate zones come from the track points of the stored files, not from
  average heart rate.
- Works on a phone first, accessible (keyboard, screen readers, reduced motion), light and dark.

## Non-goals

- Hyrox specific charts (stations, splits).
- Per-activity charts (heart rate curve, map, laps). That belongs to the activity detail page.
- Zoom, brush, export, or editing the zone model. Zones are fixed (see Heart rate zones).
- Showing the new data to the coach. The coach tools stay as they are; feeding them progress data
  is a possible follow-up.
- Automatic or background processing. The history is reprocessed once, by a script the owner runs.

## Anti-goals

- Charts that look good and cannot be read: no 3D, no heavy gradients, no pies, no decoration that
  hides the trend.
- Meaning carried by color alone, or by hover alone.
- A dashboard that jumps around while loading (every card reserves its height).
- Slowing down the first paint of the dashboard because of the chart library.

## Approaches considered

How to get heart rate zone data (the one decision that shaped the work):

| Approach                                         | Trade-off                                                                                       | Decision   |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ---------- |
| Compute from the stored files on every load      | No new storage, but reading and decoding dozens of files per visit is slow and costly           | Rejected   |
| Store time per zone, fixed at upload             | Small and fast, but zones are frozen: changing max or resting heart rate leaves stale history   | Rejected   |
| **Store an HR histogram per run, zones at read** | Same cost as the one above, but zones follow the current profile and the model can change later | **Chosen** |

The files are already stored (see [manual-upload.md](manual-upload.md), "Track points are not
stored ... re-parsed from the stored file"), so the history can be reprocessed without new uploads.

Chart library: **Recharts** (chosen by the athlete), loaded lazily.

## Data model

Migration `0015_dashboard_progress.sql` (follows the `0014` conventions, one transaction, ends with
the `schema_migrations` insert):

| Table              | Change                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `athlete_profiles` | `dashboard_mode text not null default 'triathlon' check (dashboard_mode in ('triathlon', 'strength'))`  |
| `activities`       | `hr_histogram jsonb null`. `null` means not computed yet; an empty `bins` array means computed, no data |

`0035` set the mode values above (`run` and `ironman` rows became `triathlon`) and added
`activities.best_efforts` (see [manual-upload.md](manual-upload.md)).

No new table, no new policy: the existing owner policies and grants cover the new columns (check the
column grants in `0001` while writing the migration). Update [database.md](database.md).

### HR histogram

```json
{
    "v": 1,
    "bins": [
        [152, 412.0, 1530],
        [153, 388.5, 1451]
    ]
}
```

Each bin is `[bpm, time_s, distance_m]`: the moving time and the distance covered at that heart rate.
Time has at most one decimal, distance is rounded to whole meters, bpm is an integer from 30 to 250.
A run has at most a few dozen bins. The shape is validated with zod when read; a value that does not
parse is treated as "not computed".

How it is built (pure helper `buildHrHistogram(samples)` in `packages/bff/src/modules/training/helpers`):

- Input: ordered track points `{ t, hr, distanceM?, speedMps? }`. Each parser (FIT records, TCX
  trackpoints, GPX with the heart rate extension) maps its points to this shape.
- For each pair of consecutive points the interval is attributed to the heart rate of the **later**
  point.
- An interval is skipped when: the time step is not positive, or larger than `MAX_SAMPLE_GAP_S`
  (10 s, a pause), or the heart rate is missing or outside 30 to 250, or the athlete is stopped
  (speed below `MIN_MOVING_SPEED_MPS`, 0.5 m/s).
- Distance of an interval is the difference of cumulative distance when both points have it,
  otherwise speed times the time step, never negative.
- An interval with neither a distance delta nor a speed is skipped (it would give a time with no
  distance, and pace needs both). Indoor files with heart rate only therefore have an empty
  histogram; outdoor runs carry distance and speed per record.
- The histogram is computed for every parsed activity that has heart rate data, whatever its
  category; only `run` activities feed the charts.

`ParsedActivity` gains `hrHistogram`; the upload service saves it with the activity row. Constants
live in `packages/bff/src/core/constants/hr-histogram.constants.ts`.

### Backfill

A service `backfillHistograms` plus a thin script in `tools/` (same conventions as
`tools/gemini-smoke.ts`): for every `parsed` file whose activity has `hr_histogram is null`,
download it from Storage, parse it, update the row. Idempotent and resumable (it only touches rows
still `null`), a file that fails is logged with the activity id and error code only (never file
content) and does not stop the run, and it prints counts at the end. The owner runs it once after
applying `0015`. Activities without a stored file (for example Lyfta workouts) keep `null`. The same
service now also fills `hr_series` (`0027`) and writes only the columns that are still `null`, see
[manual-upload.md](manual-upload.md).

## Heart rate zones

Five zones from the **heart rate reserve** (Karvonen), using `max_hr` and `resting_hr` from the
profile: `bpm = resting + percent * (max - resting)`.

| Zone | Name      | From (reserve) |
| ---- | --------- | -------------- |
| Z1   | Recovery  | below 60%      |
| Z2   | Easy      | 60%            |
| Z3   | Moderate  | 70%            |
| Z4   | Threshold | 80%            |
| Z5   | Maximum   | 90%            |

A heart rate belongs to the last zone whose floor is at or below it, so Z1 includes everything under
60% and Z5 everything above 90% (including values over the stored max). The table lives in
`packages/bff/src/core/constants/hr-zones.constants.ts` with the pure function `zoneBoundsBpm(profile)` and
`zoneOfHeartRate(bpm, bounds)`, importable from the client for legends and tooltips.

Both `max_hr` and `resting_hr` are required. Without them the zone chart shows an empty state that
links to Settings; the pace trend does not depend on zones and still works.

The Overview tab shows all five ranges and a short explanation of the Karvonen calculation in a
dedicated card after the weekly goals and running summary. It remains visible when the selected range
has no runs. It links to Settings instead of showing ranges when either profile value is missing or
invalid. Run keeps its separate pace-by-zone chart.

The card shows the zones as five tiles of equal size on the same neutral background: a Z1 to Z5
badge, the name, the bpm range as the main value and a neutral five-segment meter filled up to the
zone's level. They are stacked rows in a narrow card and five columns in a wide one. Only the badge
has color, from the shared `ZONE_STYLES` (slate, blue, deep green, amber, red), next to its label. The
calculation text is folded behind "How your zones are calculated".

## Backend

New tRPC procedures in the training module (protected controllers, services, repositories, pure
helpers, per the layering in [architecture.md](architecture.md)):

| Procedure                      | Input                                                      | Output                                                   |
| ------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------- |
| `training.getRunProgress`      | `{ range: '3m' \| '6m' \| '12m' }`                         | pace and zone series, four-week volume, KPIs, goal       |
| `training.getRideProgress`     | `{ range: '3m' \| '6m' \| '12m' }`                         | weekly rides, four-week volume, totals                   |
| `training.getNextRace`         | none                                                       | the next event, or null                                  |
| `training.getPersonalBests`    | `{ range: '3m' \| '6m' \| '12m', sport: 'run' \| 'ride' }` | best, goal and results per catalog distance of the sport |
| `training.getStrengthProgress` | `{ range: '3m' \| '6m' \| '12m' }`                         | top exercises with their top sets over time              |
| `athlete.setDashboardMode`     | `{ mode: 'triathlon' \| 'strength' }`                      | `{ status: 200 }`                                        |

`athlete.getProfile` (`ProfileDTO`) gains `dashboardMode`. `updateProfile` never writes it, and
`setDashboardMode` never writes anything else. The dashboard reads the mode from the profile query
(verify whether it also carries the timezone; if so the dashboard stops using `getTimezone`).
Cross-module reads go through services: the training services call the athlete service for the
profile and the races service for the goal race.

### Strength progress summary and exercise insights

The dashboard judges strength by weight and reps of the top set, not by the estimated 1RM (that
stays on the activity page). From the first to the latest workout of a lift in the range
(`exerciseInsights`, in the client from the exercise `points`):

- More weight with the same or more reps, or the same weight with more reps: "Progressing".
- Nothing changed: "Holding steady". Less weight or fewer reps with nothing gained: "Slipping".
- More weight with fewer reps ("More weight, fewer reps") or less weight with more reps ("Lighter,
  more reps"): a trade, counted as "trading weight and reps".

Each exercise card with at least two workouts shows this verdict, the change in weight and in reps,
the first date and how many workouts ago the heaviest top set was.

Strength mode opens with a "Progress summary" card (`strengthSummary`) before Top exercises, hidden
without exercises: the lifts progressing, trading, holding steady or slipping, the top set records
in the range (a top set heavier than every earlier top set of that lift, the first workout of a lift
never counts), the heaviest top set with its lift, the average change in top set reps, the lift
with the biggest gain in weight and up to three slipping lifts. It covers the most used lifts the
response carries, not every lift. The card is neutral, like an activity summary: four stats
(progressing, records with a PR medal, heaviest top set, reps) as a muted label over a large ink
value, split by hairlines (two by two on a phone, one row from `lg`). Below a hairline, the biggest
gain and each slipping lift are feed rows: the exercise picture (a barbell placeholder when the
source has none), the label in bold, the lift and, for the gain, the extra weight in green.

### Next event

`getNextRace` (`build-next-race.helper.ts`, for the Overview) returns the upcoming race (`pickNextEvent`) dated today (in
the athlete's timezone) or later with the highest
priority, then the earliest date, then the name, among Hyrox, running with a distance, triathlon,
duathlon and Ironman. Running and Hyrox show their race pace when there is one (`racePaceSPerKm`,
`core/utils/race-pace.utils.ts`), multisport races show their type.

### Personal bests data

`BEST_EFFORTS` (`core/constants/best-efforts.constants.ts`) holds the distances and the limits of the search per
sport. The rides have 20K, 40K, 60K and 90K (`RIDE_DISTANCES`, `core/constants/ride-distances.constants.ts`). Their
results are only the best efforts of the rides: a race stores its total time and no bike split, so a ride
distance has no race result and no goal, and the races are not read.

The distances of the runs come from `RACE_DISTANCES` (`core/constants/race-distances.constants.ts`): 5K, 10K, half
marathon and marathon. A result is either the best effort of a run (`activities.best_efforts`) or a
`completed` `running` race, dated today or earlier, with a result time and a distance within 1% of a
catalog distance. The source run of a race is the single run of that day within 5% of the distance;
its own segment at that distance is then left out. The candidates are only runs that have best
efforts, so a same-day run without a track is invisible to that rule. The goal is the earliest upcoming `running` race of
that distance.

### Buckets

The range decides the resolution: every range uses ISO weeks (Monday start, existing
`week-dates.utils`): `3m` is 13, `6m` 26 and `12m` 52 weeks. In strength mode the training volume and
workouts charts are stacked at full width so the weekly bars have room. A bucket is keyed by its
first date.
The axis shows the short start date (`16 Nov`), and the tooltip title names the whole bucket:
`Week 47 · 16 to 22 Nov` (`30 Nov to 6 Dec` across a month) or `November 2026` (`bucketRangeLabel`). Buckets with
no data are present in the response with `null` values so the x axis is continuous.

### Shared sport payload

`buildSportProgress` (`build-sport-progress.helper.ts`) builds what both sports have: the buckets (distance,
moving time, `sessions`, average heart rate and the four-week average), the `volume`, the `totals` of the range and
`hasSessions`. `getRideProgress` returns it as it is (`SportProgressDTO`). `getRunProgress` adds the pace, the
zones, the goal and the KPIs below. The rules of volume, four-week average, heart rate and history are the same
for a ride.

### Running payload

- **Pace series**: per bucket, `paceSecPerKm = sum(moving_time_s) / (sum(distance_m) / 1000)` over
  `run` activities with distance and moving time, plus `distanceKm` and `sessions`.
- **Zone series**: per bucket and zone, time and distance summed from the histograms, converted
  with the current profile bounds. `paceSecPerKm` per zone and `minutes`. A zone point is `null`
  when the bucket has less than `MIN_ZONE_SAMPLE_S` (300 s, 5 minutes) in that zone, so a few
  seconds do not draw a wild point.
- **Zone comparison** (`zoneComparison`, built by `build-zone-comparison.helper.ts`): per zone, the last
  four complete weeks against the four before (`rollingPeriods`, whatever the range). Each period has
  its dates, and per zone the pace (total time over total distance in the zone, never a mean of paces),
  the minutes and the runs. A run counts from `MIN_ZONE_RUN_S` (60 s) in the zone; a shorter pass adds
  nothing. `isComparable` needs `MIN_ZONE_COMPARISON_S` (1200 s) and `MIN_ZONE_COMPARISON_RUNS` (3) in
  both periods. Both use the bounds of the current profile, whose max and resting heart rate travel with
  it. Null without zones.
- **Intensity** (`intensity`, built by `build-training-intensity.helper.ts`): the share of the running
  time in each of the five zones, from the histograms and the current zones. `recent` and `previous`
  are the two periods of `rollingPeriods`; `weeks` has one entry per complete week of the range, each with the
  shares of that week and the three before it (`from`, `to`), so the last entry equals `recent`. Shares are
  total time per zone over total time, in whole percentages that add up to 100 (largest remainder). They are
  null below `MIN_ZONE_COMPARISON_S` or `MIN_ZONE_COMPARISON_RUNS` runs with heart rate. Null without zones.
- **Run type paces** (`runTypePaces`, built by `build-run-type-paces.helper.ts`): for each run type with runs in
  the range (chill, long, fast, then the runs with no type), the pace (total time over total distance), the runs,
  one point per week, and the last four complete weeks against the four before. `isComparable` needs
  `MIN_RUN_TYPE_COMPARISON_RUNS` (3) runs in both periods. The runs with no type are never compared.
- **Goal**: the next upcoming `running` race (priority A first, then the earliest date) with a
  distance. `paceSecPerKm = target_time_s / (distance_m / 1000)`, plus race name, date and days left.
  `null` when there is none (Hyrox races have no distance, so they never give a goal pace).
- **Heart rate**: `avgHrBpm` per bucket is the average heart rate of the runs counted in the pace,
  weighted by moving time (from `activities.avg_hr`); null without any heart rate.
- **Volume** (`volume`, built by `build-sport-volume.helper.ts`): `recent` is the four complete weeks
  before the week under way and `previous` the four before those (`rollingPeriods`), each with its dates,
  distance, moving time, `sessions`, `activeWeeks` (weeks with a run), average heart rate (weighted by moving time, over the
  runs that have one, like the buckets) and, for runs only, `runsWithHeartRate`, how many of those runs have a heart rate
  histogram with at least one entry (one never computed and an empty one both count as without data). They
  never depend on the range.
  `historyStartsOn` is the date of the first run (`selectFirstActivityDate`, the oldest run that is not
  deleted, in any range) when it leaves part of those eight weeks without history, and null otherwise; a
  first run in the middle of the first week counts as full history.
- **Four-week average**: each bucket carries `fourWeekAverage`, the mean of its week and the three before
  it, where an empty week counts as zero. It is null in the week under way and while the athlete has
  less than four weeks of history. The service reads three weeks before the range for it; those weeks
  are not buckets and change no other series, KPI or empty state.
- **Buckets** also carry `movingTimeS` (the headline's Time). The recent runs
  come from the same calendar window as the week strip (35 days), not from this query. Each run in
  Recent runs and Recent activities has a compare icon in place of the chevron, next to the row link
  and never inside it (`/activities/compare?first=<id>&from=<dashboard URL>`, so Back returns to the same tab and range); a ride keeps its chevron in a slot of the same
  width.
- **History**: `hasSessions` tells whether the athlete has any run at all, so an empty range is not mistaken
  for an athlete who never recorded one.
- **KPIs**: average pace, total distance and number of runs in the range, and the difference of the
  recent pace (last bucket with data) against the goal pace.

### Strength payload

- **Top exercises**: an exercise is keyed by `source_exercise_id` when present, otherwise by its
  lower-cased, trimmed name; the displayed name is the most recent one. Ranked by the number of
  distinct workouts in the range, ties broken by total sets, then name. The first
  `MAX_EXERCISES` (12) are returned, so the dashboard has a list to choose from (it shows the
  top 4 by default).
- Per exercise and workout date: `topSetKg`, the highest `load_kg` among the sets with reps and a
  positive load. Dates with no usable set have no point, so a point is never null. Two workouts on
  the same date collapse to one point.
- **Buckets** (`granularity` and `buckets` of `StrengthProgressDTO`): per week or month, `volumeKg`
  (sum of reps times load over every set with reps and a positive load, all exercises), `workouts`
  (distinct workouts) and `sets`. Empty buckets are present.
- **Picture**: `imageUrl` is `exercise_image_url` of the most recent workout that has one (null
  when none does). The images are Lyfta URLs shown through `next/image` (the hosts are in
  `next.config` `images.remotePatterns`).
- There is no body weight series and no estimated 1RM: the dashboard does not use them.

All aggregation lives in pure helpers under `packages/bff/src/modules/training/helpers`, fed by repository
queries that always filter by `user_id`. Queries select only the columns they need and are bounded
by the range.

The run progress reads the profile first (its timezone gives the local day), then the runs and the upcoming races together.

The activity page compares a strength workout with its earlier ones in one query: the last 150 earlier workouts with only the sets of the exercises of the current workout embedded (plus sets with no exercise id, matched by name). The coach `getActivity` tool skips the comparison entirely.

The strength progress reads the workouts of the range with their sets embedded (`strength_sets(...)`, filtered by `user_id`), in one query after the timezone. PostgREST's max rows counts only the top-level workouts, so a long range is never cut short.

Every read of many workouts' sets embeds them under the workouts for the same reason: PostgREST's max rows would otherwise cut a long list of set rows silently and skew volume and top sets.

## Frontend

### Layout

The title and activity actions stay above the dashboard blocks. On a phone, blocks stack in reading
order. The weekly summary uses a full-width row, and so do the weekly goals in Strength mode. In the
Overview the goals and the running summary sit side by side from `lg`, at the same height; if one of them
fails to load, the other takes the full row. Both cards lay out their rows by their own width (container
queries: one line per row from 26rem inside the card), because the sidebar and the pair make the width of the
screen a poor guide. The week strip has two columns
in Strength mode, and two on a phone and four from `lg` in Triathlon mode, so no grid cell is left
empty. Strength progress uses a two-column grid at `lg`.

Triathlon mode has tabs below the header (`triathlon-tab-<view>`, at least 44 px tall on a phone). The
tab is in the URL as `view` (`overview`, `run`, `bike`, default `overview`, `history: 'replace'`) and is
not saved in the profile. Only the open tab is mounted, so each tab loads only its own queries. The
components live in `apps/web/src/modules/dashboard-triathlon/components/`.

| Tab      | Content, in reading order                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------- |
| Overview | Next event, week strip, weekly goals, running summary, recent runs and rides                            |
| Run      | Personal bests, training headline, training intensity, pace by heart rate zone, pace trend, recent runs |
| Bike     | Personal bests, training headline, average speed, recent rides, average heart rate                      |

Run tab from `xl`:

```
+--------------------------------------+--------------------------------------+
| Personal bests                       | Training headline                    |
+--------------------------------------+--------------------------------------+
| Training intensity, when data exists | Pace by heart rate zone              |
+--------------------------------------+--------------------------------------+
| Pace trend                           | Recent runs                          |
+--------------------------------------+--------------------------------------+
```

Bike tab from `xl`:

```
+--------------------------------------+--------------------------------------+
| Personal bests                       | Training headline                    |
+-------------------------+------------+------------+-------------------------+
| Average speed           | Average heart rate      | Recent rides            |
+-------------------------+-------------------------+-------------------------+
```

Both tabs use `CardGrid` and `CardCell` (`dashboard-progress/components/shared/card-grid.tsx`), a wrapping flex row and not grid columns: a
card that renders nothing (no heart rate, a failed query) leaves no hole, the next card moves up and the last row
fills the width. Between `lg` and `xl` only the pace trend (or the average speed) and the recent list share a row,
and the other cards are full width. Below `lg` there is one column, in the reading order of the table above.
Cards in a row have the same height, and the chart of the shorter one grows to fill it (`ChartFrame`). The personal
best tiles (four in a row from 30rem) and the headline stats (two, three or five in a row) follow the width of
their card, not the screen. The loading cards use the same cells.

The Bike tab has no zone card or training intensity: on a bike the speed at a heart rate follows the hills and the
wind more than the fitness.

Strength mode keeps the progress summary and Top exercises section full width. Exercise cards
use two columns on wide screens, followed by training volume and workouts side by side. In the
Overview the next event, the week summary and the recent activities are full width. Blocks stack in their original reading order on a phone. Loading layouts use the
same grids so the content does not jump when data arrives.

On a phone, stat groups remain compact and strength exercise cards stay in one column. Exercise charts
are 176 px high on a phone and 208 px from `md`.

The week strip follows the mode: in triathlon mode time and sessions count runs, rides and strength
and there are run and bike distance tiles; in strength mode they count strength workouts only, with no
distance tile. There is no Load tile (removed on 2026-12-01). In triathlon mode the week strip and the
goals show only in the Overview tab.
Each tile shows a round `ToneIcon` (`apps/web/src/components/tone-icon.tsx`) at its top right, next to the eyebrow:
time is a clock on amber, sessions a calendar check on signal, run and bike distance use the `KINDS`
icon and tone of their sport (blue, green).

Right under it, `WeeklyGoalsCard` shows what is left of this week's goals for the mode (distance,
run and bike distance, long, fast and chill runs and strength sessions in triathlon mode,
strength sessions in strength mode), or a link to
`/goals` when the mode has no goal. It reads `athlete.getWeeklyGoals` and the same
`training.getCalendar` query as the week strip (same key, no second request). Details in
`tech-specs/initiatives/2026-11-27-weekly-goals/tech-spec.md`.

### Mode switch and range

- The mode switch is the existing `Tabs` (base-ui) as a segmented control, labels "Triathlon" and
  "Strength", each at least 44 px tall on touch (in the sidebar, smaller, with the icon above the
  label). It lives in
  three places, all built from the same `DashboardModeSwitch` and wired by `DashboardModeToggle`:
  the bottom of the desktop sidebar (above the Log out button, under a "Dashboard" label), and a
  "Dashboard" section in its own Settings tab, apart from Profile so it is not mistaken for a
  profile field, and a bottom drawer opened from a dashboard icon in the phone top bar (on every
  page), since the sidebar is hidden on a phone and Settings alone was hard to find there. Picking a
  mode in the drawer closes it. It is saved as it is picked, apart from the profile
  form. Changing it updates the UI immediately (optimistic cache update) and calls
  `athlete.setDashboardMode`; on failure it reverts and shows a toast.
- The range (3M, 6M, 1Y) is not in the page header, because it only changes the charts. Every control is the same
  `RangeTabs` (`dashboard-progress/components/shared/range-tabs.tsx`) and reads and writes the one `range` in the URL (nuqs, `useProgressRange`).
  The Run and Bike tabs have one (`triathlon-range`), in the row of the Overview, Run and Bike tabs: on the right from
  `sm`, under them at full width on a phone (triggers 44 px tall). It stays when the range has no activity and while
  the tab loads, so a range with nothing in it is never a dead end. The Overview has none: no card there follows the
  range. In Strength mode the control is in the Top exercises heading (beside the exercise filter), in the header of
  the volume and workouts charts (the `action` of `ChartCard`) and in the empty card. The strength progress summary
  is not a chart: it follows the same range without a control of its own.
  On a phone each control is full width (triggers 44 px tall) under the title or tabs it belongs
  to. The range is kept in the URL so a refresh restores it. It is not saved in the profile.
  Default `12m`.
- The page prefetches on the server, behind a `Suspense` whose fallback is `DashboardContent`
  itself (not a skeleton): it reads the client cache, so a return visit within the cache lifetime
  shows the last data at once instead of a skeleton on every navigation. This outer fallback is the
  page's part of the prerendered static shell, so a cold load paints the dashboard header at once
  (the authenticated layout no longer holds the page back, see `ux-design.md`, App shell loading).
  The static shell is shared by every athlete and the mode is not known before the request, so with
  an empty cache it draws only the header (`loadingMode={null}`), never the layout of a mode, and
  it does not read the URL (`useProgressRange` is called in the body only: reading the search
  params there would suspend the static shell). Inside it, the cookie gives the mode and the loading
  layout of that mode is drawn (see below). Then the profile first (for the timezone and mode), then in parallel the week strip calendar
  window (`weekStripWindow(today)`, the last 35 days) and the progress query of the current mode, or
  of the triathlon tab in the URL (Run: run progress and personal bests; Overview: next event
  and run progress; Bike: ride progress and personal bests of the rides), for the `range` in the URL (parsed with `loadProgressSearchParams`, a nuqs loader of
  `range` and `view`). The results reach the client cache through a `HydrationBoundary`, so the page
  opens with data and no client round-trip. A failed server read is left out of the cache and the client
  query fetches it with its own loading and error states.
- The shell's mode toggle creates the profile query before the page hydrates, so the hydrated
  profile only lands after commit. The page also passes the server profile to `DashboardContent`
  (`initialProfile`), which renders from it until the client query has data.
- Loading never replaces the page with skeleton blocks. The real components are drawn at once
  (marked `aria-busy`) with placeholders only where a value would go, and nothing claims a zero or an
  empty state before the data arrives:
    - Without a profile (empty cache, or a failed server read while the client query loads), the
      header is real (title, upload and sync), the week strip shows its tiles and
      labels with placeholder values (`WeekStripLoading`), and the progress area shows the loading
      layout of the remembered mode. The last known mode is kept in the `dashboard_mode` cookie
      (written by `useDashboardMode` whenever the profile is known, so also after a mode change, one
      year, `samesite=lax`). The page reads it with `cookies()` in a boundary above the prefetch, so
      the fallback is drawn in the right mode with no query; a missing or unknown value falls back to
      the column default (`LOADING_DASHBOARD_MODE`, `triathlon`, so a retired `run` or `ironman` cookie
      also reads as triathlon). The cookie only picks a loading layout:
      the profile stays the source of truth and replaces it as soon as it arrives. The authenticated
      layout reads the same cookie (in its session promise, `ShellSession.dashboardMode`) and the
      sidebar mode switch and the phone mode drawer read it behind their own boundary (`initialMode`), which
      shows the remembered mode until the profile arrives and keeps its skeleton when there is no
      cookie (it never guesses a selected mode). The Settings tab switch has no remembered mode and
      keeps its skeleton.
    - While the 35-day calendar loads, the week strip is the same `WeekStripLoading` in the athlete's mode.
      If it fails, the global query error handler toasts "Could not load this week's training." (the
      query's `meta.errorMessage`) and the strip is not drawn (no inline error, no retry button, so it
      takes no room). A failed profile load toasts "Could not load your profile." and the page keeps
      only its header.
    - While the goals or that calendar load, `WeeklyGoalsCardLoading` reserves the goals card's height.
      If the goals fail, an error toast says "Could not load this week's goals." and the card is not
      drawn; the calendar query is shared with the week strip, so its failure is toasted once (the
      toast id is the query hash).
    - The triathlon loading layout matches the tab in the URL.
    - While the running series loads, the Overview shows `RunSummaryCardLoading` (title and row labels).
      If it fails, the running summary is not drawn and the rest of the tab stays. The same holds for the
      next event: each part of the Overview loads and fails on its own.
    - In the Run tab, while the running series loads, `RunProgressLoading` shows the headline card (metric tabs,
      disabled arrows, stat labels) and the pace trend and zone cards with their titles. In the Bike tab
      `RideProgressLoading` does the same with the average speed and the recent rides.
    - While the strength series loads, `StrengthProgressLoading` shows the progress summary (tile
      labels), the Top exercises heading with two exercise card frames, and the volume and workouts
      cards with their titles.
    - `ChartCard` takes `takeaway: null` while loading: the title stays and the takeaway is a
      placeholder line.

### Chart cards

One reusable card: title, one-line takeaway, optional controls, the chart. How to read a chart goes in `info`: an `InfoTip` beside the title that opens on
hover, tap or keyboard (pace trend, pace by heart rate zone, training intensity). Charts are
client components loaded with `next/dynamic` (`ssr: false`) with a skeleton of the same height, so
the week strip paints first and the chart library is not in the initial bundle. Each card owns its
own loading and empty state. A failed load is toasted by the global query error handler with the
copy in the query's `meta.errorMessage` ("Could not load your running progress.", "Could not load
your cycling progress.", "Could not load your next event.", "Could not load your strength progress.") and the card is not drawn.

Empty states: no run at all ("Upload a run to see your pace."); older runs but none in the range ("No recorded
runs in the last 3 months. Pick a longer range or upload a run.", and for 1Y "Upload a run to see your pace."
in place of the longer range, `emptyRangeText`); the Bike tab says the same about rides and speed; zones need heart rate
settings ("Add your max and resting heart rate in Settings to compare your pace at the same effort.");
no run with zone data ("No zone data yet. Upload a run with heart rate to compare your pace at the same effort."); no goal race with a distance (the pace trend has no goal line); no strength
data ("Sync Lyfta to see your progress", linking to the Lyfta settings tab). A chart is always drawn when there is data, even with one or two points (a
dot or a short line); a chart with no data at all becomes an empty state with a way to fill it.

### Training headline

`ProgressHero` opens on the last four complete weeks: the total of the chosen metric, its change from the
four weeks before in the unit and as a percentage, the mean week and how many weeks had runs. The
metric tabs (distance, time, runs) change every figure, the bars and the line.

- The change is worked out from the two values on screen, so they always add up. The same shown value
  reads "Same as 19 Oct to 15 Nov". Without runs in the four weeks before there is no change ("No
  recorded runs from 19 Oct to 15 Nov"), and when the history does not cover the eight weeks the card
  says from when the first run is, with no change; the mean week is left out
  only when that run is after the four weeks start. The copy is in
  `volume-trend.utils.ts`.
- The week under way is never compared: it has its own line ("This week so far: 12.3 km") and a dashed
  bar.
- A tap on a column picks its week, an empty one too, and the card shows that week against the one
  before. The previous arrow goes from the four weeks to the week under way and then older; the next
  arrow undoes it. "Last 4 weeks" goes back and moves the focus to the summary.
- The picked week is kept by its date: it survives a range change, and the card shows the four weeks
  when the new range does not hold it.
- Under the chart: distance, time, runs, average pace and average heart rate of what is shown, four
  weeks or one. Without a heart rate it reads "-".
- The legend names the average line (only when there is one) and the dashed bar.
- The Bike tab shows the same card with `sport="ride"`: the third tab is "Rides", the sentences speak of rides
  (`SPORT_COPY`, `sport-copy.constants.ts`) and the average speed (distance over moving time) takes the place of the pace.

### Average speed

`SpeedCard` (`dashboard-progress/components/ride/speed-card.tsx`), in the Bike tab only: the distance over the moving time of each week in
km/h, with a line. The takeaway is the average of the range, "easy and hard rides together" (`speedSummary`), with
no verdict: a different mix of rides moves it. There is no goal line.

### Running summary

`RunSummary` (`dashboard-progress/run-summary.tsx`, card in `run-summary-card.tsx`) sits in the Overview beside the weekly
goals. It reads the same `training.getRunProgress` as the Run tab (`useRunProgress`), so the numbers always
match and the Run tab opens from the cache. Its periods never change with the range, so it has no range
control. Its rows are in `run-summary-rows.tsx`.

- **Volume**: the distance of the last four complete weeks and the sentence of the training headline
  (`volumeChange`). **Consistency**: "4 of 4 weeks" with a run, and "4 of 4 before" when the history covers
  both periods.
- **Pace** (`summaryPace`, `run-summary.utils.ts`): among the zones that can be compared, the one with the most
  minutes over both periods (a tie goes to the lower zone), with the words of the zone card. The row says why
  that zone: "0:08 faster in your most run zone", or "in your most run zone with enough data" when a zone with
  more minutes cannot be compared. The Run tab can
  open on another zone, since it picks its own from the range.
- When no zone can be compared, the run type with the most runs takes its place ("Pace, chill runs"), and the row
  says that there is not enough heart rate data to compare the same effort.
- Without a pace it says why, in this order: no runs in the eight weeks ("No recorded runs in these weeks."),
  no heart rates in the profile (the link to Settings), no run with heart rate data ("None of these runs has
  heart rate data."), or the minimum ("Not enough data to compare. Needs 20 min and 3 runs in each period.").
- An athlete with no run at all (`hasSessions`) sees only "Upload a run to see your running progress.".
- "See your running" switches to the Run tab in place, keeps the range, scrolls to the top and moves the focus
  to the content of the tab. It is a button and not a link: a navigation would wait for the server.

### Personal bests card

The first card of the triathlon Run and Bike tabs, also when the range has no activity of the sport (the empty
state follows it). It reads `training.getPersonalBests({ range, sport })` with the copy "Could not load your
personal bests." and lives in `apps/web/src/modules/dashboard-personal-bests/`: `personal-bests.tsx`
(query), `personal-bests-card.tsx` (card and loading layout), `personal-bests-chart.tsx` (Recharts,
loaded with `next/dynamic`, `ssr: false`), `personal-best-marker.tsx` (marker shapes shared by the
chart and its legend) and `personal-bests.utils.ts` (`defaultDistance`, `gapText`,
`averageSentence`, `monthTicks`, `periodBests`, `periodStartNear`). The server prefetches it with the progress of the sport when the URL opens
the Run or the Bike tab.

- Four record tiles (`personal-best-tile-<id>`, `grid-cols-2 lg:grid-cols-4`, buttons at least 44 px
  tall with `aria-pressed`) are the distance picker and are all time: label, time (`-` without a
  result), source ("Race, 18 Oct 2026" or "In a run, 22 Nov 2026", or "No full marathon yet") and
  the goal gap ("48 s to go", "2:05 to go", "Goal met", "Goal 21:30" without a best, "No goal set"). A ride tile shows the average speed of the record
  ("30.0 km/h", nothing without a record) in the place of the goal gap, and so does the panel.
- The card opens on the distance of the earliest goal, otherwise the first with a best, otherwise
  the shortest. The pick is local state.
- The range (shared `RangeTabs`) changes the chart and the takeaway only. The takeaway is the mean of
  every result of the distance in the range, including those too slow for the chart: "Average 23:14
  for 5K in the last 12 months.", "No half marathon results in the last 3 months." or "No full 5K
  yet.". While the previous range's data
  is still on screen, the takeaway shows its loading placeholder.
- The chart is a `ComposedChart` on a numeric axis from the range start to its end, ticked at UTC
  month starts (`monthTicks`), with a reversed time axis (faster is higher). A `--blue` line joins the
  best result of each period (`periodBests`), drawn at that result's own date: one per month, or one
  per week when the range is at most 100 days (`granularityOf`, so the 3 month range). An empty period
  has no marker. Best markers: filled `--blue` circle (new record), hollow `--blue` circle (best of
  the period), `--signal-deep` diamond (race). When the all-time record is among the plotted results,
  its marker keeps its shape and is colored `--green`, identified as "Current record" in the legend.
  Every other result is a small faint dot, except a race, which is always a diamond. Neither can be
  picked. The goal is a dashed `--signal` reference line. A legend names the five marker types.
- The y domain covers the bests, the races and the goal only, so one slow long run never flattens the line.
  Other results slower than the axis are not drawn, but they count in the panel.
- There is no Recharts tooltip. A panel above the chart (`personal-bests-readout`) shows a time, its
  kind and date, and a link to the run or to the races. With nothing picked it shows the current
  record ("Current record: Race, 18 Oct 2026"). With a period picked it shows its best ("New record.
  In a run, 5 Oct 2026"), how many results that period had and the gap to the goal ("Best of 4 results,
  October 2026. 48 s to go"). The selected result's icon uses the current-record green when it matches
  the all-time best; otherwise it keeps its marker color. The whole plot is a pointer surface that
  resolves to the period under the pointer, or the nearest one with a result (`periodStartNear`).
  Hovering previews it and leaving the plot goes back to the record. A click pins it, so the mouse can
  reach the link without changing it: while a period is pinned hovering does nothing, clicking another
  period moves the pin and clicking the same one releases it. Tapping or sliding a finger pins, and
  vertical swipes still scroll the page. The shown best gets a ring and a vertical guide, dashed for a
  preview and solid when pinned. Picking another distance releases the pin. Best markers are also focusable buttons for the keyboard. The chart frame is `role="group"` so
  they stay reachable.
- Without a result for the distance the chart is replaced by "Run the full distance to see it
  here." (`personal-bests-empty`). With a record but no result in the range, the flat record line
  is drawn alone.
- The link in the panel goes to the run (`/activities/<id>`) or to `/races` for an unlinked race and is
  at least 44 px tall. Below the chart: the goal's race name, date and target time. The card has no
  info icon.

### Visual design

Follows BrewStock tokens ([ux-design.md](ux-design.md)): paper ground, white cards with hairline
borders, `display` headings, tabular numbers for every figure (`font-variant-numeric:
tabular-nums`). Chart colors are tokens (`var(--...)`), never raw hex, so dark mode follows
`theme-dark.css`.

| Series     | Token and treatment                   | On white |
| ---------- | ------------------------------------- | -------- |
| Pace trend | `--blue`, solid, round markers        | 7.6:1    |
| 4-week avg | `--blue`, solid, no markers           | 7.6:1    |
| Goal pace  | `--tangerine`, dashed 6 4, label      | 4.5:1    |
| Z1         | `--slate`, solid, circle marker       | 4.9:1    |
| Z2         | `--blue`, solid, square marker        | 4.6:1    |
| Z3         | `--green-deep`, solid, diamond marker | 8.5:1    |
| Z4         | `--amber`, solid, triangle            | 2.0:1    |
| Z5         | `--red`, dashed, cross                | 4.8:1    |
| Exercise 1 | `--blue`, solid, circle marker        | 7.6:1    |
| Exercise 2 | `--green`, solid, square marker       | 4.4:1    |
| Exercise 3 | `--tangerine`, solid, diamond         | 4.5:1    |
| Exercise 4 | `--slate`, solid, triangle            | 8.1:1    |
| Exercise 5 | `--tangerine-deep`, dashed, cross     | 8.2:1    |

`--amber` (2.0:1 on white) is used for data only as the Z4 color, where the order, the marker or a label also tells it apart. The contrast of every series against the card is
verified in light and dark (3:1 minimum for lines, 4.5:1 for text) during implementation.

Chart rules:

- One chart answers one question. Lines for trends, no pies, no 3D. Grid lines are low contrast.
- Pace axes are reversed (faster is higher) and say so ("Faster is up"), because a falling number
  is an improvement and the picture must match the feeling. This matches Strava.
- Zones are never told apart by color alone: each has its own dash style and marker, shown in the
  zone picker too.
- The zone chart shows one zone at a time, picked in a segmented control (`zone-tab-<n>`, at least
  44 px tall on touch) that offers only the zones with a point in the range. It opens on the zone
  with the most minutes (a tie goes to the lower zone), since the five zone paces sit close
  together and five overlaid lines cross into noise. With two or more zones the control ends with
  "All" (`zone-tab-all`): every zone's trend line together, without the bucket markers, each line
  named at its last point ("Z2") so none relies on color alone. Helpers in `progress.utils.ts`:
  `zonesWithData`, `defaultZone` and `zoneSeries`.
- `zoneSeries` takes the zones to draw and starts all of them at the first bucket where any has
  data (the range does not open on empty months, and the series share their buckets). It gives
  each point a trailing trend: the mean of it and the points with data before it,
  up to `ZONE_TREND_WINDOW` (3). The chart draws the bucket averages as faint markers and the trend
  as the line; the pace axis covers the drawn values only (the bucket averages for one zone, the
  trends under "All"), with round ticks.
- The zone card (`zone-card.tsx`) has no takeaway when it draws a chart. `ZoneEffortSummary`, between the
  picker and the chart, shows the zone and its bounds, the recent pace, the change ("0:08 faster",
  "About the same" up to 3 seconds) and the runs and minutes of each period. Below the minimum it says
  "Not enough data to compare", with the minutes (rounded down) and runs there are and no pace. A period with
  nothing in the zone says why: "no recorded runs", "no heart rate data in 12 runs" or "no runs in this zone".
  Missing heart rate data never hides the comparison. Under
  "All" it names the two periods once and gives one line per zone. The change is worked out from the
  rounded paces on screen. Copy in `zone-effort.utils.ts`; `effortSentence` is the chart label (under
  "All", one sentence per zone). The info beside the title says that the start of a run counts while the heart rate is still rising (so a low zone
  can look faster than it is), that terrain, heat and wind can also change the pace,
  and which max and resting heart rate the zones use.
- The training intensity card (`training-intensity-card.tsx`) shows the share of easy (Z1 and Z2), moderate (Z3)
  and hard (Z4 and Z5) time in the last four complete weeks, each with the share of the four before, over a stacked
  bar per week from 0 to 100% with one segment per zone, in its zone color. A dashed line with a card-colored
  outline (readable over the dark bars) marks 80% easy, a common rule of thumb explained in the info beside the title, never
  a verdict. Below the minimum, "Not enough data to compare" takes the place of the shares; without the four weeks
  before, only the "before" lines are left out. The card renders nothing without zones or without any bar.
- `ZONE_STYLES` (`apps/web/src/lib/constants.ts`) is the only source of the zone colors: the zone reference tiles, the zone
  chart, the training intensity and the activity page all read it.
- The pace trend (`run-type-pace-card.tsx`) shows one run type at a time, never all runs in one average. It opens on
  the type with the most runs. The takeaway is the average of that type in the range with its runs, and a line
  compares the last four complete weeks with the four before ("0:08 faster: 5:42 /km in 5 runs ..."), or says how
  many runs are missing. It needs no heart rate. The info beside the title says that types use distance and pace.
- Values are readable without hovering: the cards show latest value and change; tooltips are a bonus
  on hover and on tap.
- A change is shown with a sign and an arrow icon plus text ("+5 kg"), never by color alone. An
  exercise card hides its change when the top set did not move or there is only one workout.
- Pace is formatted `m:ss /km`, loads in kg with at most one decimal, dates in the athlete's
  locale-neutral short form. Reuse the existing formatters; add a seconds-per-km pace formatter next
  to `formatPace` (which takes meters per second) instead of duplicating.

### Accessibility and motion

- Each chart is `role="img"` with an `aria-label` summarising its message ("Chill runs:
  average 5:45 /km over 12 months, 40 runs."). The athlete asked for charts and no tables, so
  there is no table fallback; the tooltip carries the exact value of every point.
- Recharts `accessibilityLayer` is on, so the chart is reachable and navigable by keyboard. The
  personal bests chart is the exception: its markers are focusable buttons (see its card above).
- Animations are off when `prefers-reduced-motion` is set; otherwise at most one short entrance
  (under 400 ms, ease-out).
- Focus rings stay visible; touch targets are at least 44 px; no horizontal page scroll at 375 px.
- Card heights are fixed (chart 240 px on phone, 280 px from `md`) so loading does not shift layout.

## Cache and refresh

Both progress queries and the dashboard's profile query use the dashboard stale time, so data
hydrated from the server is not refetched as soon as the page mounts. Uploading an activity and syncing Lyfta already
invalidate the training queries; add `training.getRunProgress` and `training.getStrengthProgress`
to those invalidations. Uploading an activity, a Zepp sync and clearing the Zepp activities also
invalidate `training.getRideProgress`, `training.getPersonalBests` and `training.listRuns` (the runs to compare).
These three share `invalidateEnduranceQueries` (`apps/web/src/lib/invalidate-endurance-queries.ts`), which also covers
the calendar and `training.getRunProgress`; every provider that imports runs or rides uses it.
The race changes invalidate `training.getRunProgress`, `training.getPersonalBests` and `training.getNextRace`.
A Lyfta sync and clearing the Lyfta activities leave `training.getRideProgress` alone: it holds no
strength data. An upload and a Zepp sync also invalidate `athlete.getProfile` (they can raise `max_hr`); a mounted
profile form takes the new values into the fields the athlete has not edited.
Changing a run type or saving the goals (which can reclassify runs) invalidates `training.getRunProgress`.
Changing `max_hr` or `resting_hr` in Settings invalidates
`training.getRunProgress` (the zones follow the profile, which is the point of the histogram).
The cache is cleared on logout as today.

## Testing

- Pure helpers, unit tested: `buildHrHistogram` (pause gaps, stopped intervals, missing heart rate,
  cumulative distance versus speed), zone bounds and `zoneOfHeartRate` (edges, values above max),
  bucketing (week and month), pace aggregation, zone aggregation with the minimum sample rule, goal
  selection, top exercise ranking and tie breaks, top set per date, exercise picture,
  the four-week periods and averages (turn of the year, week 53, short history, empty weeks) and the copy
  of their change, the zone comparison (weighted pace, both minimums, short passes, other zone bounds) and
  its copy, the runs with heart rate data in each period, and the zone and the missing data of the running
  summary.
- Parsers: each of FIT, TCX and GPX returns a histogram for its fixture, and `null`-safe output for
  a file without heart rate.
- Services with a fake Supabase client; the backfill service with fake storage; repositories check
  the `user_id` filter.
- PGlite SQL tests: the new columns, the check constraint on `dashboard_mode`, RLS unchanged.
- Components: headline, recent runs, cards, empty states, and the mode switch (optimistic update and revert),
  always located by `data-testid`. SVG drawing is not asserted; tests read the frames with their
  `aria-label` summaries, the takeaways, the legends and the empty states.

## Documents to update in the same change

[database.md](database.md) (columns), [athlete-races.md](athlete-races.md) (`dashboardMode`, zones
use `max_hr` and `resting_hr`), [manual-upload.md](manual-upload.md) (histogram in the pipeline,
backfill), [ux-design.md](ux-design.md) (the Dashboard section and its "charts are a follow-up"
sentence), [architecture.md](architecture.md) (module map and procedures), and the index in
[README.md](../README.md).

## Known limitations

- Runs without a stored file, or whose file has no heart rate, count in the pace trend but not in the
  zone chart.
- Run types depend on pace: a chill run that gets faster than the fast pace becomes a fast run, so the pace of the
  chill runs can never pass that limit.
- Zones use the profile as it is today, for every date in the range; the athlete's fitness changes
  are not modelled.
- The zones count from the first second of a run, when the heart rate still lags behind the pace, so the
  first minutes of a fast run fall in a low zone. The athlete chose to keep them in the comparison.
- The training intensity covers four weeks, so a change takes four weeks to show in full.
- A zone is wide, so running near its top or its bottom also moves the pace in the zone comparison.
- Exercises are matched by Lyfta's exercise id or by exact normalized name, so a renamed exercise can
  split into two series.

## Calls made by the author (to be checked)

- Karvonen zones with fixed floors (60, 70, 80, 90%) and both heart rates required.
- every range weekly (13, 26 and 52 weeks); default `12m`; range kept in the URL, not in the profile.
- Zone points need 5 minutes of data; intervals over 10 s apart or slower than 0.5 m/s are dropped.
- Goal pace comes from the next upcoming running race (priority A first).
- Top 4 exercises by number of workouts by default, each in its own card with its own axis (loads
  differ too much for one shared chart). Its chart is drawn from one workout on.
- The exercise filter is a dropdown on a wide screen (`Select`, first option "Top 4", then every
  exercise) and, on a phone, a full-width button that opens a bottom drawer with the same list
  (rows at least 56 px tall, picture, name, workouts, a check on the current one): no dropdown on a
  phone. Choosing an exercise shows only its card (full width); "Top 4" goes back. The choice is
  not saved; if the chosen exercise is not in the data of another range, it falls back to the top.
- The week strip stays in both modes; in strength mode it drops the distance tiles and counts
  strength workouts only for time and sessions.
