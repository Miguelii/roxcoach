# Triathlon dashboard and personal bests

Status: implemented on 2026-12-15 (see "Changes after approval"). Covers issue
[Miguelii/roxcoach#34](https://github.com/Miguelii/roxcoach/issues/34). Amends
[dashboard-progress.md](../../core/dashboard-progress.md) and the
[Ironman dashboard design](../2026-12-01-ironman-dashboard/tech-spec.md).

> Amended on 2026-12-16: the weekly volume card of the Overview and its sport picker are gone, and
> `training.getTriathlonProgress` returns only the rides of each week. The Bike tab keeps its chart.

## Intent

Running and Ironman are two dashboard modes today. Running answers "am I getting better?" and Ironman
answers "am I training enough?". An athlete training for a triathlon needs both answers and has to change
the saved mode to see each one. This change joins them in one mode, **Triathlon**, with tabs, and adds the
first new running feature on top: **personal bests** for 5K, 10K, half marathon and marathon over time, with
the gap to the goal.

Decided by the athlete: one mode called Triathlon, tabs instead of one long page, a records card with the
four bests on top and the chart of the picked distance below, and best times stored on each run. Everything
marked "(my call)" is the author's proposal.

## Goals

- Two dashboard modes: Triathlon and Strength. Nobody loses a saved preference.
- Triathlon has three tabs: Overview, Run and Bike. Everything the two old modes show has a place in them.
- The best time at each distance, its date, a link to its source, its evolution and the gap to a goal.
- A race result and a best segment of a run are always told apart.
- Races run before using the app can be logged with their official time.
- Adding a distance later means one catalog entry and one backfill run.

## Non-goals

- The other open issues (#30 to #33, #35 and #36). The Run tab leaves room for them.
- Estimated race times. The issue only requires that estimates are never shown as records.
- Bike or swim records, swimming data, changes to the Strength mode.
- Giving the records to the coach.
- Choosing by hand which run belongs to a race, or importing past races in bulk.

## Anti-goals

- A record the athlete did not run: no extrapolation, and no 21 km run shown as a half marathon.
- Reading tracks or files when the dashboard opens.

## Approaches

Page organisation: **tabs** (chosen) keep the first view short and leave room for the next running issues. One
long page shows everything without a tap, but is long on a phone.

Records storage:

| Approach                                                                    | Trade-off                                                                                         | Decision   |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------- |
| **A. Best efforts on each activity row, computed when the track is stored** | Fast reads, removed with the run, same pattern as the histograms. A new distance needs a backfill | **Chosen** |
| B. A table with one row per run and distance                                | Easy to query alone, but another table to protect and keep in sync                                | Rejected   |
| C. Compute from tracks on every visit                                       | Nothing new to store, but loads every track each time                                             | Rejected   |

## Triathlon mode

### Saved mode

- `DASHBOARD_MODES` becomes `['triathlon', 'strength']`. `triathlon` is the column default and the default
  everywhere `run` is today (`LOADING_DASHBOARD_MODE`, the default profile).
- The migration drops the old check, turns `run` and `ironman` rows into `triathlon`, then sets the new default
  and check.
- An old `dashboard_mode` cookie (`run` or `ironman`) is no longer a mode, so it falls back to `triathlon`.
- The mode switch has two options, Triathlon and Strength. The Ironman mark is replaced by a generic icon from
  the set already in use, not a swimming one (swimming is not supported).
- `Ironman*` names that mean the dashboard mode become `Triathlon*`, including `training.getTriathlonProgress`.
  The race type `ironman` and the coach's Ironman week keep their names.
- Coach: today the Ironman week section is added when the mode is `ironman` or there is an upcoming Ironman
  race. It becomes the race condition only, as it is written today. Otherwise every runner would be coached for
  an Ironman.

### Tabs

The tabs sit below the page header. The tab is in the URL as `view` (`overview`, `run`, `bike`), default
`overview`, with `history: 'replace'`, so a refresh and the way back from an activity keep it. An unknown value
reads as `overview`. It is not saved in the profile. Strength has no tabs and ignores `view`.

| Tab      | Content, in reading order                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview | Next event, week strip, weekly goals, weekly volume against the goal (Run, Bike, Strength picker), running summary, heart rate zones reference, recent runs and rides |
| Run      | Personal bests, training headline, pace trend, pace by heart rate zone, goal pace, readiness, week dots, recent runs, average heart rate                              |
| Bike     | Weekly bike distance against the goal, recent rides                                                                                                                   |

- The week strip and goals use today's Ironman content: time and sessions of runs, rides and strength, run km,
  bike km and every goal set. They appear only in Overview. In Strength they stay where they are.
- **Next event** is the upcoming race with the highest priority, then the earliest date, then the name, among
  Hyrox, running with a distance, triathlon, duathlon and Ironman. Running and Hyrox show their race pace, when
  there is one, and multisport races show their type. It comes from `getTriathlonProgress` and shows once, in
  Overview.
- **Readiness** still follows the next running or Hyrox race, which may differ from the next event, so the card
  now names its race and date.
- **Bike** reuses the bike series of the weekly volume card, without the sport picker, and adds the average
  speed of the selected week (distance over moving time, `-` without either).
- The existing cards keep their rules, ranges and empty states. If there is no run in the range, the Run tab
  still shows personal bests, then today's running empty state.

### Loading

- Each tab loads only its own queries. Overview: calendar, weekly goals, triathlon progress. Run: calendar, run
  progress, personal bests. Bike: calendar, weekly goals, triathlon progress.
- The server prefetches the tab in the URL, as it does for the mode today, and the loading layout matches that
  tab. The static shell still draws only the header and never reads the URL.
- Errors follow the global query toast, with no inline error.

## Personal bests

### Distance catalog

One constant in `packages/bff/src/core/constants`, importable by the client, with a version number:

| Id         | Label         | Meters  |
| ---------- | ------------- | ------- |
| `5k`       | 5K            | 5000    |
| `10k`      | 10K           | 10000   |
| `half`     | Half marathon | 21097.5 |
| `marathon` | Marathon      | 42195   |

Calculation, API and UI iterate over the catalog. Nothing else hardcodes a distance. Adding one raises the
version.

### Best effort of a run

A pure helper takes a stored track (`{ v, step_s, points }`) and returns, for each distance, the fastest
continuous segment, or nothing.

- Only activities of category `run` qualify. The track needs at least two points and at least one GPS position.
  A treadmill distance is an estimate, so a run without GPS has no best effort (my call).
- **Elapsed time**: from the start to the end of the segment, pauses included.
- **Exact distance**: the segment covers exactly the catalog distance. One end may fall between two points and is
  interpolated linearly. Both a segment starting on a point and one ending on a point are tried. The track is
  never extended beyond its last point, so a 21.0 km run has no half marathon.
- **Invalid data**: a segment cannot cross a step where the distance goes down, where the implied speed is above
  10 m/s, or where more than 60 s without points advances more than 50 m (lost signal). A long gap with at most
  50 m of advance is a pause and counts as time. A segment faster than 150 s/km is discarded.
- **Known limit**: a GPX file split into several track segments restarts its stored distance at each one, so a best
  effort never continues across that split and such a run can miss a record. Fixing it means parsing the files
  again, which is left out (my call).
- The time is rounded to the nearest second. Ties keep the earliest segment.
- **Precision**: the track has one point every 5 seconds, so a time can be off by a few seconds (up to about 5).
  Old and new runs use the same stored track, so all segments are measured the same way. The card says "Run times
  are measured from GPS and can be off by a few seconds."

### Storage

`activities.best_efforts jsonb null`:

```json
{ "v": 1, "efforts": { "5k": { "time_s": 1360, "start_s": 905 } } }
```

`v` is the catalog version. `null` means not computed, an empty `efforts` means computed with nothing that
qualifies. It is validated with zod on read, and an invalid value reads as not computed.

- Every write of a run's track writes its best efforts in the same insert or update: file upload, Zepp import,
  the Zepp track refill, and the existing histogram backfill. Other categories store `null`.
- Deleting a run removes them. A correction that rewrites the track recomputes them.
- **History**: a service and a script in `tools/`, run once by the owner after the migration, like
  `tools/backfill-histograms.ts`. It selects the user's runs that have a track and whose value is `null` or has an
  older version, reads the stored track (no file parsing), and writes the result. It works in small pages, can be
  run again, continues after a failure and prints counts. Runs with no stored track are not touched: the
  existing histogram backfill or the next Zepp sync fills the track first.

### Race results

- A race result is a `completed` race of type `running` with a result time and a distance within 1% of a catalog
  distance. A race entered as 21 or 21.1 km is a half marathon. The time is the one the athlete entered,
  whatever the GPS recorded.
- **Source run**: the run on the race's date whose distance is within 5% of the catalog distance. Exactly one
  candidate is linked. With none or several, the result links to `/races` (my call).
- When a run is linked, its own segment at that distance is left out, so one effort is not shown twice and the
  official time wins. Its segments at other distances stay.

### Races already run

Today a race can only be created with a future date, so official times from before the app would never count. The
athlete decided to include them.

- The existing "new race" drawer also accepts today or a past date, for every race type. With such a date it shows
  a required "Result time (h:mm:ss)" field, with the limits of the complete dialog. With a future date the field is
  hidden and its value is not sent.
- `createRace` takes an optional result time. Today or earlier requires it and creates the race as `completed` with
  its result in one insert. A future date with a result is rejected. "Today" is the athlete's local date.
- The goal time stays required, as for every race (my call): making it optional would change every screen and
  coach text that reads it.
- **Corrections**: today a completed race has no Edit in the interface and cannot be deleted, so a typing mistake
  would be a permanent record. A completed race now offers Edit, with its result time and a date of today or
  earlier, and Delete, with the shared confirmation dialog. The race and its result are saved in one update. This
  amends the delete rule in [athlete-races.md](../../core/athlete-races.md) (my call). Cancel stays unavailable.
- Upcoming races, Complete, Cancel and Restore do not change. No migration is needed for this part.

### Best, goal and evolution

- **Best**: the lowest time among race results and segments, over all time. Ties keep the earliest.
- **Goal**: the target time of the earliest upcoming `running` race, dated today or later, within 1% of the same
  distance. The gap is the best minus the target. At zero or below it reads "Goal met". Goals of other distances
  are never used.
- **Evolution**: each result in the range is a point, and a step line shows the record at each moment. The line
  starts at the range start with the record standing then, if there was one. "New best" means better than
  everything before it, including before the range.

### API

`training.getPersonalBests`, protected, input `{ range }`. For each catalog distance, in order:

- `best`: time, date, kind (`race` or `segment`), activity id or null, or `null` without a result.
- `goal`: race id, name, date, target time and gap (null without a best), or `null`.
- `previousBestS`: the record standing just before the range, or `null`.
- `points` in the range, oldest first: time, date, kind, activity id or null, `isNewBest`.

Dates are athlete-local dates. The service reads all of the user's live runs with non-null best efforts, without
the track, page by page so PostgREST's row limit never hides an old record, plus the races through the races
service. Race and activity failures map to tagged errors like `getRunProgress`. Every mutation that refreshes
`getRunProgress` today (upload, Zepp sync and clear, race changes) also refreshes this query and
`getTriathlonProgress`.

### Card

```
+------------------------------------------------------------------+
| Personal bests                                     [ 3M 6M 1Y ]  |
| 1:24 faster over 5K in the last 12 months.                       |
| [5K        ] [10K         ] [Half         ] [Marathon          ] |
| [22:18     ] [47:05       ] [1:46:40      ] [-                 ] |
| [Race, date] [In a run    ] [Race, date   ] [No full marathon  ] |
| [48 s to go] [2:05 to go  ] [No goal set  ] [No goal set       ] |
|                                                                  |
|  - - - - - - - - - - - - - - - - - - - - - - - - - Goal 21:30    |
|                                    ________<>____________        |
|        ________o_________o________|            o                 |
|  o____|    o         o                                           |
|                                                                  |
|  o New best in a run   o Other run   <> Race result              |
|  Best: Race, 18 Oct 2026. See the run                            |
+------------------------------------------------------------------+
```

- The four tiles are the distance picker: four in a row on a wide screen, two by two on a phone, at least 44 px
  tall, keyboard reachable, with the selected state announced. Text wraps and is never cut.
- It opens on the distance of the earliest upcoming goal, otherwise the first with a result, otherwise 5K. The
  pick is local state (my call).
- The tiles are all time. The range only changes the chart and the sentence under the title.
- That sentence compares the current record with `previousBestS`, or with the first point in the range when there
  was none. Without an improvement it says "No new 5K best in the last 3 months."
- Below the chart, the selected distance shows its best's full date and source link, and its goal's name, date and
  time. A linked result opens the activity, and an unlinked race opens `/races`.
- The time axis is reversed and the card says "Faster is up". Filled and hollow circles and a diamond tell the
  three kinds apart, not color alone. The goal is a dashed line. Tapping or focusing a point shows time, date and
  kind.
- No result for a distance: "No full marathon yet" in the tile, and "Run the full distance to see it here." in
  place of the chart. A result exists but none is in the range: the standing record line alone.
- Existing chart frame, tokens, reduced motion, lazy loading and reserved height apply.

## Data and release

Migration `0035`, in one transaction: the mode change above and the new column, with `pnpm db:types`. No new
table, policy or grant is expected; check the column grants while writing it.

Release order: apply the migration, deploy web and the sync engine (the Zepp import runs there) and the
Trigger.dev fallback, then run the backfill. Between the first two steps the old code does not know `triathlon`, so
the dashboard can fail for a moment. This is accepted with one athlete (my call). Nothing here is run without the
owner's order.

## Tests

- Best efforts: each exact distance; 21.0 and 42.0 km near-misses; a fast segment inside a longer run; both
  interpolated ends; pauses; lost signal; falling distance; impossible speed; no GPS; too few points.
- Records: race against segment, 21 and 21.1 km races, GPS distance different from the race, one, none and several
  source runs, ties, no goal, goal met, another distance's goal, record from before the range.
- Races already run: past date and today need a result, a future date refuses one, the race is created as completed,
  a completed race can be edited and deleted, another user's cannot, and the records follow each change.
- Writes: each path stores track and best efforts together, and a deleted run no longer counts.
- Backfill: null, old version, rerun, a failing row, several pages. Reads: more than one page, always by user.
- Migration: `run` and `ironman` rows become `triathlon`, `strength` stays, old values are refused.
- UI by `data-testid`: tabs and URL, each tab's content and queries, loading layouts, old cookie, two-option
  switch, tile picking, race and segment labels, links and every empty state.
- Coach: no Ironman week from the mode alone, still there with an upcoming Ironman race.

## Documents to update in the same change

`dashboard-progress.md`, `database.md`, `ux-design.md`, `coach-chat.md`, `athlete-races.md`, `manual-upload.md`,
`zepp.md`, `architecture.md`, the initiatives table and core descriptions in `tech-specs/README.md`, and a note in
the Ironman dashboard design that this one replaces its mode.

## Left to the builder

File and component names, the exact grid of each tab, the generic Triathlon icon, backfill page size, and how the
code is split, within the conventions in `CLAUDE.md`.

## Changes after approval

2026-12-15, by the owner, during implementation. The design above is kept as approved; where it differs,
this section and the core specs win.

- Removed the race readiness card, the goal pace card and the week dots, with their code. The Run tab has
  none of them, and `getRunProgress` returns no readiness. The goal pace stays as the reference line of the
  pace trend.
- Added migrations `0036` (an activity's peak heart rate raises the profile max heart rate) and `0037`
  (default resting heart rate of 60 for new profiles).
- The profile form no longer has the weekly hours cap.
- The personal bests chart joins the best result of each month (each week in the 3 month range) instead
  of stepping through every record, with the other results as faint dots. A panel above the chart
  replaces the tooltip, and the footnote is gone.
- The personal bests sentence is the average time of the range ("Average 23:14 for 5K in the last 12
  months."), not the improvement of the record, so `previousBestS` is no longer in the DTO.
