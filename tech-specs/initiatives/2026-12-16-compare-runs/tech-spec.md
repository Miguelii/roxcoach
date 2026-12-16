# Compare two runs

Status: approved on 2026-12-16, not implemented yet. Issue: [#35](https://github.com/Miguelii/roxcoach/issues/35).
Amends when implemented: [ux-design.md](../../core/ux-design.md), [architecture.md](../../core/architecture.md)
and [dashboard-progress.md](../../core/dashboard-progress.md) (recent activities list).

Lines marked **(call)** were decided by the author of this document, not by the athlete.

## Intent

The athlete picks two of their runs and sees what changed between them, beyond a single average
pace: how much faster or slower, at what heart rate, and where along the run. The page also says when
the two runs are too different for the numbers to be read as progress.

## Goals

- A page of its own that compares two runs, with both ids in the URL.
- A way in from the run's activity page and from each run in Recent runs and Recent activities.
- The differences come first, in words and units ("12 s/km faster"), with both values under them.
- Pace and heart rate of the two runs drawn over the distance, and a kilometre by kilometre table.
- Clear warnings when distance, climb, run type or the way pace is measured differ.
- A missing value reads "Unavailable", never zero.

## Non-goals

- Matching routes, or suggesting a run because it follows the same route.
- Comparing more than two runs, or anything that is not a run (rides, Hyrox, strength).
- A verdict ("you improved"), a score, or the coach commenting on the comparison.
- A Compare button on calendar chips or in the calendar day panel: from the calendar the athlete
  opens the run first. **(call)**
- Search or filters in the list of runs. **(call)**
- Elevation for Zepp runs: Zepp sends none (see [zepp.md](../../core/zepp.md)).

## Anti-goals

- Green and red differences: a lower heart rate or a longer run is not good or bad by itself.
- Suggesting that two runs of the same distance had the same route or effort.
- A difference that does not match the two values shown next to it.

## Approaches

**How the page reads the runs**

1. **Reuse the read of the activity page, once per run (chosen by the athlete).**
   `training.getActivity` already returns totals, laps and track, and only for the signed-in user.
   Changing one run loads only that run. It also returns data the page does not use (heart rate
   histogram and zones).
2. **One new read for both runs.** A smaller payload, but it repeats `getActivity`, reloads both runs
   when one changes, and the issue asks for a new read only if it is required.

The activity page keeps its data in the router cache of its own route, which no other page can read.
So arriving from a run's page still loads both runs; the advantage of approach 1 is in changing a run.

**How the numbers are laid out**

1. **Difference first (chosen by the athlete from mockups).** The change is the large text, both
   values sit under it. Answers "what changed?" at once.
2. **Side by side.** Both values large, the difference small. Better for looking up values.

**Level of detail**: numbers plus charts and splits (chosen by the athlete) over numbers only, which
adds little to opening both runs.

## Page

Route `/activities/compare?first=<id>&second=<id>`, title "Compare runs". It is already behind the
`/activities` protected path. It uses `main-container-lg`.

```
[ Back ]
Compare runs
[ first run: name, date, type, Change ] [ second run: name, date, type, Change ]
[ warnings, "How runs are compared" ]
Differences describe the 13 Dec run against the 12 Nov run, 31 days earlier.
[ Avg pace: 12 s/km faster                      ]
[ Avg heart rate: 8 bpm lower ] [ Distance: 1.2 km longer ]
[ Moving time ]                 [ Elapsed time ]
[ Elevation gain ]
Pace          (both runs over the distance)
Heart rate    (both runs over the distance)
Splits        (km, first, second, difference)
```

On a phone the tiles use two columns, with pace and elevation gain across the full width. From `lg`
the tiles use three columns and two rows, and the two charts sit side by side. **(call)** Names wrap,
they are never cut.

### URL and selection

- `first` and `second` are read and written with nuqs. Changing a run replaces the URL entry, so Back
  leaves the page instead of walking through earlier choices. **(call)**
- The Back button goes to the activity page of the first run, or to `/calendar` when there is none.
  **(call)**
- A slot without an id shows "Choose a run". While a slot is empty, the list of runs is drawn in the
  page itself, for the first empty slot, instead of the comparison. Arriving
  from a Compare button therefore needs one tap: the other run. **(call)**
- "Change" on a run card opens the same list in the shared `DetailDrawer`. Choosing a run closes it.
- The run in the other slot is left out of the list. A URL with the same id twice is treated as an
  empty second slot. **(call)**
- An id that is not a UUID, does not exist, was deleted, belongs to someone else or is not a run gives
  the same not-found page, so the answer never tells which case it was. One bad id is enough, in either
  slot.
- The name on each card links to that run's activity page (`ActivityLink`, `prefetchOn: 'intent'`).

### List of runs

- All the athlete's runs, at any age. Each row: name, date with year, duration, distance, pace.
- Order: closest distance to the run in the other slot, then most recent. A run without a distance
  goes last. When the other slot is empty or has no distance: most recent first.
- A line says the order: "Closest distance to 8.2 km first." or "Most recent first."
- The first 20 rows are shown, with a "Show more" button for 20 more. **(call)**
- No other run yet: "You need another run to compare. Upload one or sync an integration." with a link
  to `/integrations`. **(call)**

### Ways in

- Activity page of a run: a "Compare" button in the same row as Back, at the right.
- Recent runs and Recent activities: a round icon button (44 px, `aria-label` "Compare <name>,
  <date>") next to the row link, never inside it, because a link cannot contain another one. It
  replaces the chevron of run rows. Ride rows keep their chevron, centred in a slot of the same width,
  so the numbers stay aligned.
- All of them link to `/activities/compare?first=<id>`.

## Comparison rules

Pure functions and constants in the web module. One constant per threshold, used by the rules, the
warnings and the explanation drawer, so the text can never disagree with the check.

### Differences

Always the first run against the second. Each is computed from the two values **as displayed** (pace
and times to the second, heart rate to the beat, distance to 0.1 km, elevation to the metre), so it
always adds up on screen. Equal displayed values read "Same".

| Metric         | Value                                      | Words             | Example        |
| -------------- | ------------------------------------------ | ----------------- | -------------- |
| Avg pace       | `avgSpeedMps`, else distance over duration | faster or slower  | 12 s/km faster |
| Avg heart rate | `avgHr`                                    | lower or higher   | 8 bpm lower    |
| Distance       | `distanceM`                                | longer or shorter | 1.2 km longer  |
| Moving time    | `movingTimeS`                              | longer or shorter | 5m 05s longer  |
| Elapsed time   | `elapsedTimeS`                             | longer or shorter | 5m 32s longer  |
| Elevation gain | `elevationGainM`                           | more or less      | 12 m more      |

- Pace uses the same rule as the activity page (`speedOf` in `activity-view.tsx`), moved to a shared
  place instead of copied. A pace difference of a minute or more reads "1m 05s/km slower".
- Times carry units ("5m 05s", "1h 02m 10s"), because the issue asks for explicit units. The mockup
  showed "5:05 longer".
- A stored zero (or less) in pace, heart rate, distance or a time counts as missing. An elevation gain
  of zero is a real value (a flat run).
- A missing value reads "Unavailable" next to its line marker, and the difference reads "Cannot
  compare". All six tiles are always shown.
- A run is named by its short date ("13 Dec") in the caption, the legends and the splits, with the year
  when the two years differ. Two runs on the same date read "First run" and "Second run". **(call)**
- The caption gives the days between the runs ("31 days earlier", "1 day later", "on the same day").

### Warnings

| Check        | Warns when                                                      | Copy                                             |
| ------------ | --------------------------------------------------------------- | ------------------------------------------------ |
| Distance     | The longer run is over 10% longer than the shorter one          | "Distance differs by 17%."                       |
| Climb        | Elevation gain per km differs by over 10 m/km                   | "Climb differs: 18 m per km against 4 m per km." |
| Run type     | Both runs have a type and the types differ                      | "Run types differ: Chill run against Fast run."  |
| Pace measure | Exactly one run has a moving time shorter than its elapsed time | "The pace of Evening run may include pauses."    |

- Pace measure: a TCX file stores no moving time and a GPX file stores the elapsed time as moving
  time, so their pace includes pauses; Zepp and FIT exclude them. A run with no separate moving time is
  the one that "may" include pauses: a FIT run without a single pause looks the same, so the copy never
  says it does.
  The check only runs when both runs have a pace.
- Checks use the stored values, not the rounded ones. The percentage is shown as a whole number, and
  the copy of climb and run type gives the first run first.
- The climb check needs the elevation gain and the distance of both runs.
- A check that lacks a value is never silent: "Elevation gain is unavailable for Easy run Monsanto, so
  the climb was not checked.", and the same for distance and run type. When both runs lack it: "for both
  runs".
- At least one warning: an amber block titled "Read this comparison with care", with the warnings and
  then the checks that could not be made.
- No warning but some check not made: the same block in the neutral tone, titled "Some checks were not
  possible". Two Zepp runs always land here, and an amber block on all of them would teach the
  athlete to ignore it. **(call)**
- Neither: "No large differences in distance, climb, run type or pace measure." in the neutral tone.
- The block always ends with "How runs are compared", which opens a `DetailDrawer` with the four
  checks, their limits, and "Route and effort are not compared: two runs of the same distance can be
  very different."
- When the two runs share a name, copy that names a run uses its date label (see Differences)
  instead. **(call)**

## Charts

- One chart for pace and one for heart rate, both over the distance, from the stored track through
  the existing `toTrackSeries`. Pace keeps its inverted axis (faster is higher).
- First run: solid `blue`. Second run: dashed `slate`. The dash, not only the colour, tells them apart,
  and the same two line markers appear on the run cards, the tiles, the legends and the splits.
- The distance axis ends at the longer run; the shorter line simply stops.
- One cursor, in kilometres, shared by both charts: pointer, touch, and the arrow keys on a focused
  chart in steps of 0.1 km. The tooltip gives the distance and the value of each run; a run that ended
  before the cursor, or has a gap there, reads a dash.
- Each chart has a text summary for screen readers with both averages.
- A chart needs the series of both runs. Otherwise its place reads "Pace over the distance is
  unavailable for Evening run." (muted text: missing data is not an error). **(call)**
- The drawing helpers that are private to `run-track-chart.tsx` (axis, line segments) are moved out and
  shared. The run page must look the same as today.

## Splits

- One row per full kilometre: number, pace of each run, difference ("3 s slower", "Same"). A kilometre
  only one run has shows a dash for the other and for the difference. The last partial kilometre is
  left out.
- Laps are not always kilometres (interval or manual laps in a FIT file). A run's laps count as
  kilometres when every split but the last is between 950 and 1050 m, the last is no longer than 1050 m,
  at least one is a full kilometre (950 m or more) and no lap with a distance lacks a pace (the
  numbering would shift). One lap for the whole run does not qualify. If a run does not qualify, the
  table is replaced by "Evening run has no kilometre splits, so they are not compared.", or "Neither run has
  kilometre splits, so they are not compared." **(call)**

## Data

- No schema change and no migration.
- Each run: the tRPC query `training.getActivity`, one per id, with `meta.errorMessage` "Could not load
  the run.". The page reads the runs of the URL on the server first and hands them to the client cache
  (`HydrationBoundary`, like the dashboard), because Next.js supports `notFound()` in server code only.
  Changing a run in the page is a client query for that run alone.
- A run that disappears while the page is open (deleted in another tab) turns its slot into an empty
  one. Opening its URL again gives the not-found page.
- New protected query `training.listRuns` (no input), through controller, service
  (`list-runs.service.ts`) and a new function in `activities.repository.ts`: live runs of the user,
  newest first, read in pages of 500 like `selectBestEffortRuns`. Columns through `selectColumns`,
  filtered by `user_id`. It returns `id`, `name`, `localDate`, `distanceM`, `movingTimeS`,
  `elapsedTimeS` and `avgSpeedMps`. `getCalendar` cannot serve the list: it accepts at most 100 days.
- `meta.errorMessage` of the list: "Could not load your runs.".
- `training.listRuns` is invalidated where runs are added or removed: the upload, the end of a Zepp
  sync and clearing the Zepp activities. Lyfta only imports strength.

## States

- Loading: the real header and cards with placeholders where the values go. Changing one run keeps the
  other one on screen and puts placeholders only in what depends on the new run.
- Error: the global query toast. The part whose data failed renders nothing.
- Keyboard: every control is reachable with a visible focus; the drawer returns focus to "Change".

## Testing

Located by `data-testid`, with fake dependencies instead of mocked modules.

- Rules: each metric in both directions, equal values, differences that match the rounded values,
  missing values in one and in both runs, each threshold just under, at and over its limit, the pace
  measure for TCX, GPX, FIT and Zepp shapes.
- Splits: different lengths, partial last kilometre, laps that are not kilometres.
- Page: no ids, one id, the same id twice, an invalid id, an unknown or foreign id, an activity that is
  not a run, changing a run, missing tracks.
- List: order by distance and by date, no distance, the other run left out, "Show more", no other run.
- Service and repository: filter by user, only live runs, more than one page, query and parse errors.
- Ways in: the button only on runs, the icon outside the row link, no icon on rides.
- Charts: both lines, keyboard cursor, the cursor beyond the shorter run.
- By hand on a phone width and on desktop before it is called done.

## Constraints

- Project rules in `CLAUDE.md`: English copy and identifiers, no em-dashes, aliases for imports, errors
  as toasts only, shared drawers only, semantic tokens, comments forbidden by default.
- The run activity page must not change beyond the new button.

## Left to the builder

- File and component split inside the new web module, and the exact skeletons.
- The icon of the Compare button (a Tabler icon).
- How the shared chart helpers are cut.
