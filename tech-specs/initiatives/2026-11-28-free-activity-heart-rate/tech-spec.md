# Free activity heart rate page

Status: implemented (migration `0027`). Binding, together with the specs it amends:
[manual-upload.md](../../core/manual-upload.md), [database.md](../../core/database.md),
[dashboard-progress.md](../../core/dashboard-progress.md) (backfill) and [ux-design.md](../../core/ux-design.md).

## Intent

A free activity is what the watch saves when the athlete does a session that has no sport of its
own. One example is a Hyrox circuit of 1750 m SkiErg then 1750 m row, saved as a free activity and
uploaded as a FIT file (`sport = training`, category `other`). Today the detail page treats it like
a run without distance: it shows 0.0 km, an empty pace and a laps table with one row that repeats
the totals. None of that says anything about the session.

For these sessions the heart rate tells the story, so the page for category `other` is built around
heart rate: a heart rate curve over the session, time in each zone, and the totals that still make
sense.

## Goals

- A heart rate over time chart on the detail page of every `other` activity whose file has heart
  rate.
- Time in each heart rate zone for the same activity, from the athlete's profile zones.
- Only metrics that mean something for a free activity. No pace, and no distance when there is none.
- Activities uploaded before this change get the chart through the existing backfill tool, without
  uploading them again.

## Non-goals

- Marking or naming blocks of the session (for example "1750 m Ski", "1750 m Row"). The athlete chose
  heart rate only. Blocks may come later as their own feature.
- Changing the run, Hyrox, strength or cross pages. The series is stored for every upload, but only
  the `other` page reads it for now.
- Zepp API imports. They only bring runs (type 1), so they get no series.
- Zoom, brush or export on the chart.

## Anti-goals

- A page that loads slower because it reads the stored file. The series is read with the activity
  row, never from Storage on a page view.
- Storing every track point. [manual-upload.md](../../core/manual-upload.md) already rejects it.
- An error block when the series is missing. A section without data renders nothing, as everywhere
  else.

## Constraints

- Track points are not stored (manual-upload.md). A small derived series is allowed in the same way
  as `hr_histogram`.
- `hr_histogram` only counts **moving** intervals (`MIN_MOVING_SPEED_MPS`). A SkiErg or row session
  on a wrist watch has no distance, so its histogram is empty. Time in zones therefore cannot come
  from the histogram. It comes from the new series.
- Zones are the Karvonen zones of [dashboard-progress.md](../../core/dashboard-progress.md)
  (`zoneBoundsBpm`, `zoneOfHeartRate`). They need `max_hr` and `resting_hr` in the profile.
- Layering, `selectColumns`, `DbTables` and the generated types (`pnpm db:types` with the migration)
  follow CLAUDE.md. Errors are toasts only.

## Approaches

| Approach                                    | Trade-off                                                                                                               | Decision   |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------- |
| **A. Store a downsampled series at upload** | One small migration and one backfill run. The page reads it with the activity row, so it is as fast as today            | **Chosen** |
| B. Parse the stored file on every page view | No migration, but a Storage download and a FIT parse on every view: slower, more fragile, only works for uploaded files | Rejected   |
| C. Store every track point in a table       | Most flexible, but rejected by manual-upload.md and far more data than one chart needs                                  | Rejected   |

The athlete picked A.

## Data

### Column `activities.hr_series` (migration `0027_activity_hr_series.sql`)

`jsonb null`. Null means "not computed" (Lyfta workouts, Zepp imports, uploads before `0027` that
the backfill has not reached). An empty `points` array means the file has no usable heart rate.

```json
{
    "v": 1,
    "step_s": 5,
    "points": [
        [0, 98],
        [5, 104],
        [10, 111]
    ]
}
```

- `step_s`: bucket width in seconds, `HR_SERIES_STEP_S = 5` in
  `src/_bff/core/constants/progress.constants.ts`.
- `points`: `[offset_s, bpm]`, sorted by offset. `offset_s` is a multiple of `step_s`: the start of
  the bucket, counted from the activity's `started_at`. `bpm` is the rounded mean of the valid
  samples in the bucket.
- A bucket without a valid sample has no point. A gap between two points longer than
  `MAX_SAMPLE_GAP_S` (10 s) breaks the line (the watch lost contact or the session was paused).
- Size: 16 minutes is about 200 points and 2 hours about 1440, a few KB at most.

### Helper `buildHrSeries(samples, startedAt)`

Pure, in `src/_bff/modules/training/helpers/build-hr-series.helper.ts`, with `parseHrSeries(value)`
next to it (zod, version 1 only, null when invalid), the same shape as `build-hr-histogram.helper.ts`.

- Input: the `HrSample[]` the parsers already build for the histogram (`t` in ms, `hr`).
- A sample counts when `hr` is finite and within `MIN_HR_BPM..MAX_HR_BPM`. Movement does not matter.
- A sample before `startedAt` is ignored (the lead-in some watches record).
- Bucket index is `floor((t - startedAt) / 1000 / step_s)`.

### Parsers and upload

`ParsedActivity` gains `hrSeries`. The FIT, TCX and GPX parsers build it in the same pass as the
histograms, from the same samples. `uploadActivity` writes it to `activities.hr_series`. This applies
to every uploaded category, not only `other`, because it costs nothing and later features can read
it.

### Backfill

`tools/backfill-histograms.ts` also fills `hr_series`. A row is picked when any of
`hr_histogram`, `pace_histogram` or `hr_series` is null, and only the null ones are written. Same
command, same output, same rerun safety. The owner runs it once after applying `0027`. The section
in manual-upload.md and dashboard-progress.md is updated to say so.

## Backend

`training.getActivity` returns two more fields:

- `hrSeries: HrSeriesDTO | null`: `{ stepS, points: [offsetS, bpm][] }`, from `parseHrSeries`. Only
  for category `other`. Every other category gets null, so their payload does not grow.
- `hrZoneBounds: HrZoneBounds[] | null`: from `zoneBoundsBpm` of the athlete's profile, read through
  the athlete module's profile service (the way `getRunProgress` does it). Only read when
  `hrSeries` has points. Null when the profile lacks `max_hr` or `resting_hr`.

The series comes with the activity row in the same query (`selectActivityDetail`, since 2026-12-01;
it was a separate `selectHrSeries` read after the activity) and is used only for an `other`
activity. `selectActivityById` and the calendar rows keep their columns. A failure to read the
profile fails the request when the series has points (the controller maps `ProfileQueryError` to
`INTERNAL_SERVER_ERROR`); the profile is read in parallel, so its failure is ignored otherwise.

The coach's `getActivity` tool never sends the series to the model, so it calls the service with
`withHeartRate: false` and skips both reads.

## Page (category `other`)

```
[Other] Saturday 28 November
training

 TIME        AVG HEART RATE   MAX HEART RATE   CALORIES
 16m         140 bpm          158 bpm          212 kcal

Heart rate                                    every 5 s
 ┌──────────────────────────────────────────────┐
 │ Z5 ........................................... │
 │ Z4 ......../\......../\/\............/\...... │
 │ Z3 ....../    \____/      \_______/    \.... │
 │ Z2 ..../                                    \ │
 │ Z1 ../                                        │
 └──────────────────────────────────────────────┘
  0:00      4:00      8:00      12:00     16:00

Time in zones
 Z5 Maximum     ▏                     0:00   0%
 Z4 Threshold   ████████              6:10  36%
 Z3 Moderate    ██████████            7:45  46%
 Z2 Easy        ███                   2:20  14%
 Z1 Recovery    ▌                     0:40   4%
```

### Metrics

Time, Avg heart rate, Max heart rate, Calories (when present), Effort (when present). Distance only
when the activity has at least 100 m (a free activity may be a walk). Never pace or fastest split.
Uses the same metric cards as today.

### Heart rate chart

- A new client component `HrTimeChart` in `src/modules/activity/`, in the same visual language as
  `run-area-chart.tsx`: SVG area with the HR line color (`var(--color-destructive)`), the same
  padding, grid and tooltip. It reuses `smoothPath` and `niceTicks` from `run-chart-utils.ts`.
  Generalizing `RunAreaChart` to a time axis is left to the builder if it stays simple.
- X axis: elapsed time from the start, labeled `m:ss` (or `h:mm:ss` past an hour) with
  `formatClock`, about 5 ticks.
- Y axis: bpm, `niceTicks` from just under the minimum to just over the maximum.
- Zone bands: when `hrZoneBounds` is set, five horizontal bands behind the curve in the zone colors
  at low opacity, each labeled `Z1`..`Z5` at the left inside edge so zones never rely on color alone
  (a band under 12 px, clipped by the Y range, stays unlabelled so labels never overlap).
  Only the bands that fall within the Y range are drawn.
- A gap longer than `MAX_SAMPLE_GAP_S` splits the line and the area into separate pieces.
- Tooltip on pointer and touch move: time, bpm and zone label (`Z3 Moderate`) when zones are known.
- Accessible: the SVG has `role="img"` and an `aria-label` that states the duration, the average and
  the peak ("Heart rate over 16 minutes, average 140 bpm, peak 158 bpm"). No entrance animation, so
  `prefers-reduced-motion` has nothing to turn off.
- Not rendered when `hrSeries` is null or has fewer than 2 points.

### Time in zones

- One row per zone, Z5 at the top: label and name, a bar whose length is the share of the time with
  heart rate, the time (`formatClock`) and the share in percent.
- Time per zone: every point counts the seconds until the next point (so a watch that records every
  8 s is not undercounted), one `step_s` across a gap over `MAX_SAMPLE_GAP_S` and for the last
  point, in the zone of its bpm (`zoneOfHeartRate`). A pure function in the module's utils, unit
  tested.
- Zone colors: `ZONE_STYLES` now has two consumers (the dashboard and the activity page), so it moves
  from `src/modules/dashboard/progress/series-styles.ts` to `src/lib/constants.ts`.
- Without zone bounds: the section shows the same empty state as the dashboard zone chart, linking to
  Settings to fill in max and resting heart rate. The chart then has no bands.
- Not rendered when the chart is not rendered.

### Laps

- One lap only: hidden, because it repeats the totals.
- Two or more laps (the athlete pressed lap on the watch): the table stays. When no lap has a
  distance, the Segment and Pace columns are dropped.

### Test ids

`hr-chart`, `hr-chart-tooltip`, `hr-zones`, `hr-zone-<n>-time`, `hr-zone-<n>-share`,
`hr-zones-empty`. Tests locate by test id only.

## Tests

- `buildHrSeries`: bucketing, rounding, out-of-range bpm, samples before the start, empty input.
- `parseHrSeries`: valid, wrong version, malformed.
- Time-in-zone function: totals, shares, values above the max land in Z5.
- Parsers: FIT, TCX and GPX fixtures return a series. The fake Supabase upload test writes it.
- Backfill: a row missing only `hr_series` gets only that column.
- `getActivity` service: series and bounds for `other`, nulls for a run, no profile read without
  points.
- `ActivityView` for `other`: metrics without pace, chart and zones present, empty state without
  bounds, a single lap hidden, nothing rendered without a series.
- `db/tests/database-types.test.ts` stays green after `pnpm db:types`.

## Addendum: time in zones on runs

Approved after the free activity page shipped. The run detail page also shows the Time in zones
section, below the pace and heart rate charts.

- Source: `activities.hr_histogram`, not `hr_series`. Every run has the histogram (uploads and Zepp
  imports, which store no series) and it counts moving time only, which is what a run's zones should
  measure. Approaches considered: the series (rejected, Zepp runs have none and it counts stopped
  time) and the histogram (chosen).
- `training.getActivity` also returns `hrHistogram: HrHistogram | null` for category `run` (null for
  every other category), read with the activity row (`selectActivityDetail`, it was `selectHrHistogram` after the activity), and `hrZoneBounds` when the
  histogram has bins. `withHeartRate: false` skips both, as for the series.
- Time per zone from the histogram: each bin adds its `time_s` to the zone of its bpm
  (`timeInZonesFromHistogram`); shares are of the histogram's total time.
- `HrZones` takes the computed `zoneTimes` (null shows the Settings empty state), so the free
  activity and the run page share it.
- Not rendered when the histogram is null (a run uploaded before `0015` and not backfilled) or has
  no bins (no heart rate).

## Left to the builder

- Whether `HrTimeChart` is a new component or a generalized `RunAreaChart`.
- Exact tick count, band opacity and tooltip layout, within the existing chart style.
- The wording of the chart note ("every 5 s") and the empty state copy, in line with ux-design.md.
