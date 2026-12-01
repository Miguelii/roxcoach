# Run route map

Status: implemented (2026-12-01). Amends: [zepp.md](../../core/zepp.md),
[manual-upload.md](../../core/manual-upload.md), [database.md](../../core/database.md) and [ux-design.md](../../core/ux-design.md).

## Intent

The run page today shows the totals, the splits table, two per kilometre charts (pace and heart rate,
one point per lap) and the time in zones. It never shows where the run happened, and the charts are
too coarse to show what happened inside a kilometre.

The athlete wants the run page to feel like Strava: the route on a map, with a dot that can replay
the run along it, the splits next to the map, and below them one continuous chart over the distance
with pace and heart rate. Reference: the Strava activity page (map with "Splits" on the left, a
replay button on the map, a chart below it with one switch per series and the average under each
switch). Elevation, GAP (grade adjusted pace) and cadence are explicitly not wanted.

## Goals

- A map of the route on the page of every run that has GPS positions, from a Zepp import or from an
  uploaded FIT, TCX or GPX file.
- A replay button on the map: a dot travels along the route from start to finish, and can be paused
  and started again.
- The splits table beside the map on desktop and under it on mobile.
- One continuous chart over the distance with two series, pace and heart rate, each with a switch
  and its average under the switch. The tooltip shows elapsed time, distance, pace and heart rate.
- The chart and the map are linked: pointing at the chart moves the dot to that point of the route,
  and the replay moves the chart cursor with the dot.
- Runs already imported or uploaded get the map and the chart without importing or uploading them
  again.

## Non-goals

- Elevation, grade, GAP, cadence, power or any other series.
- Route creation, GPX download, a map style switcher, photos or points of interest on the map (all
  present on Strava, none wanted).
- Maps on pages other than runs: Hyrox, rides (type 9 is not imported yet), free activities,
  strength.
- Privacy zones that hide the start and the end. The app has no sharing, so only the athlete sees the
  route. They become necessary the day anything is shared.
- Offline maps.

## Anti-goals

- A run page that loads slower for everyone. The map library is only loaded on the run page, after
  the rest of the page, and the route is read with the activity row, never from Storage on a page
  view.
- A map that hijacks the page scroll on a phone.
- Any API key, account or paid map provider.
- The route reaching logs, error payloads, the coach prompt or any list query (calendar, progress).

## Constraints

- Specs and project rules in `CLAUDE.md` are binding: `roxcoach` schema, `DbTables`,
  `selectColumns`, `pnpm db:types` in the same change as the migration, errors as toasts only,
  `data-testid` locators, base-ui shadcn components, semantic color tokens.
- Zepp: only fields that exist in the mocks. `longitude_latitude` and `time` are in
  `mocks/zepp_detail_mock.json` and `mocks/zepp_ride_detail_mock.json`. The route in the mocks is
  anonymized (see "Zepp route format" below), so the decoding must be checked against one real run.
- The map tiles come from a third party (OpenFreeMap). It is free, needs no key, and runs on
  donations with no SLA. The design keeps the style URL in one constant so it can be swapped for a
  keyed provider (MapTiler) without other changes.

## Approaches

Three ways to get a map were considered:

1. **MapLibre GL JS with OpenFreeMap vector tiles** (chosen). Free, no account, no key. Vector tiles
   allow a light and a dark style that match the app, and WebGL keeps the replay smooth. Cost: a
   heavy library (about 250 KB gzip), loaded only on the run page, and a volunteer-run tile service.
2. **Leaflet with raster tiles (OSM or Carto).** Very light (about 40 KB). The tiles are fixed
   images that do not follow the dark theme or the app colors, and the OSM tile policy discourages
   use from apps, which would push it to Carto and its free limits.
3. **MapLibre with MapTiler or Mapbox and a key.** Closest to Strava (outdoor styles, hillshade).
   Needs an account, a new env variable exposed to the browser and a provider dependency.

The athlete picked option 1, because it gives the look they want with no account and no key, and
option 3 stays a style URL swap away.

For the data, one stored series feeds the map, the replay, the chart and the link between them (see
"Data"). The alternative, re-parsing the stored file or calling Zepp on each page view, breaks the
anti-goal on page speed and does not work for Zepp runs, which have no file.

## Data

### `activities.track` (migration `0028`)

A new nullable `jsonb` column, same pattern as `activities.hr_series` (`0027`):

```json
{ "v": 1, "step_s": 5, "points": [[offset_s, distance_m, lat, lon, hr, speed_mps]] }
```

- One point per 5 s bucket from the start, the same buckets as `hr_series`. Each value is the
  bucket's last known value (heart rate as the bucket mean, like `hr_series`).
- `offset_s` is seconds from `started_at`. Gaps in the offsets are pauses: no point is written for a
  bucket where the watch recorded nothing.
- `distance_m` is cumulative meters, rounded to 0.1.
- `lat` and `lon` are degrees rounded to 5 decimals (about 1 m), or `null` when the point has no
  position (treadmill, GPS lost, a GPX point without coordinates).
- `hr` is bpm (integer) or `null`. `speed_mps` is meters per second rounded to 0.01, or `null`.
- Size: about 50 bytes per point, so 36 KB for an hour, around 110 KB for a 3 hour run. Fine for a
  row read once per page view.
- Written for every activity with category `run` (other categories store `null`). Empty `points`
  means computed with no usable samples. A run with fewer than two positioned points still gets a
  track (for the chart), and the page shows no map for it.
- Not selected by any query except `getActivity` (the detail row, `selectActivityDetail`, used for
  runs and rides) and the backfill, which only reads whether it is null. The coach path (`withHeartRate: false`) does not read it.
- RLS: the existing `activities` policies cover it. The column is never logged.

### Zepp route format

From `mocks/zepp_detail_mock.json` (checked while writing this design):

- `longitude_latitude` has one entry per entry of `time` (723 in the mock run), separated by `;`.
  Each entry is `a,b` in units of 1e-8 degrees. The first entry is absolute (`3871000000,-913000000`
  is 38.71, -9.13), every later one is a delta from the previous point.
- Despite the field name, the first value is the latitude and the second the longitude.
- `time` holds the seconds since the previous point (the first entry is the lead-in before the first
  point). Summing it gives the offset of each position: the mock run ends at 1329 s, the same last
  offset as its heart rate series, and the decoded route is 3239 m long.
- `altitude` is `-2000000` (no data) at every point in both mocks, which is one more reason
  elevation is out of scope.
- The anonymizer replaced the real route with a loop from a fixed anchor, keeping point count and
  step lengths. Order (latitude first) and units must be confirmed with one real run: its first
  point must land where the athlete actually ran. Record the result in `zepp.md`.

A pure helper decodes the route (`zepp/utils/route.utils.ts`, next to `series.utils.ts`) and the
adapter adds positions to the samples it already builds. Points with both deltas at `0` keep the
previous position.

### Uploaded files

The parsers add the position to the samples they already produce:

- GPX: `lat` and `lon` attributes (already parsed for the distance).
- TCX: `Trackpoint/Position/LatitudeDegrees` and `LongitudeDegrees`.
- FIT: `positionLat` and `positionLong` of the record messages. The FIT SDK may return them in
  semicircles; convert with `deg = semicircles * 180 / 2^31` when the value is outside -180..180.

A shared pure helper (`training/helpers/build-track.helper.ts`) turns samples into the stored track,
for both sources.

### Backfill

- Zepp: the sync already refetches Zepp runs without laps with the budget the new runs leave. It
  extends to runs without a track: a Zepp run with no laps or no track is fetched again, and only the
  missing parts are written (the activity's other columns are untouched). `updated` counts runs that
  got laps or a track, and the final toast copy becomes "Updated 3 runs." instead of "Added splits
  to 3 runs.".
- Uploads: `tools/backfill-histograms.ts` also fills a missing track, re-parsing the stored file,
  with the same rules (safe to rerun, failures listed by activity id and error code only).

### DTO

`getActivity` returns `track: TrackDTO | null` for runs, where `TrackDTO` is
`{ stepS: number; points: TrackPoint[] }`, alongside `hrSeries` and `hrHistogram`.

## Page

### Layout

Desktop (`lg` and up), in the run page where `RunSplits` renders today:

```
+------------------+---------------------------------------------+
| Splits           |  [+] [-]                          [fullscr] |
| KM  Pace    HR   |                                             |
| 1   4:25    142  |        start o~~~~~~~                       |
| 2   4:16    147  |                      ~~~~~                  |
| 3   4:07    151  |                          ~~~~~ finish #     |
| ...              |  500 m                         (c) OSM  [>] |
+------------------+---------------------------------------------+

+----------------------------------------------------------------+
| 175 |~~~~ pace ~~~~~~~~~~~~~~~~~~                | 4:00        |
|     |      ~~~~ heart rate ~~~~~~~      |  4.0 km  17:24       |
| 120 |                                   |  Pace 4:35 /km       |
|     |                                   |  Heart rate 128 bpm  |
|     1 km    2 km    3 km    4 km    5 km                       |
|                                                                |
|            Pace [on]            Heart rate [on]                |
|    Avg     4:30 /km             138 bpm                        |
+----------------------------------------------------------------+
```

- Splits take one third and the map two thirds. The "Splits" heading sits above the row, so the
  splits card and the map share the same top and height: the row is as tall as the splits card
  (at least 360 px, at most 560 px, then the card scrolls) and the map stretches to it.
- Mobile: the map first (full width, 4:3), the splits table under it, then the chart.
- The time in zones section stays where it is.

### Map

- MapLibre GL JS (`maplibre-gl`, pinned to 6.18.0), in a client component loaded with
  `next/dynamic` and `ssr: false`, with a skeleton of the same size while it loads.
- Style: OpenFreeMap `positron`, in one constant (`MAP_STYLE_URL` in
  `src/modules/activity/map-constants.ts`). The app has no dark theme, so there is no dark style.
- CSP: `connect-src` allows `https://tiles.openfreemap.org`. The worker is served from
  `public/assets/maplibre-gl-worker.mjs` (`MAP_WORKER_URL`, set with `setWorkerUrl`), because
  maplibre-gl 6 looks for it next to its own module, which the Next bundle does not serve. After a
  `maplibre-gl` upgrade, copy `node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs` there again
  (`map-worker.test.ts` fails until then).
- Route line in `signal` (`#FF5B2E`, the design system's activity accent), about 4 px wide, with a
  thin `background`-colored casing so it reads on any tile. Start marker: a filled dot in
  `--color-green`. Finish marker: a checkered dot. Both have
  accessible labels ("Start", "Finish").
- The map fits the route bounds with padding on load.
- Controls: zoom in and out, fullscreen, the scale bar, the compact attribution (required by
  OpenFreeMap, OpenMapTiles and OpenStreetMap), and the replay button in the bottom right corner. All
  controls are at least 44x44 px on touch and keyboard reachable.
- Gestures: on touch devices the map uses MapLibre's cooperative gestures (two fingers to pan, a
  hint when one finger drags), so a one finger swipe scrolls the page.
- Hovering or tapping a split row highlights that kilometre on the route (a wider, darker segment of
  the line) and the row. It goes away when the pointer leaves the row or another row is tapped.
- Only positioned points are drawn. A gap of more than 30 s between positioned points (a pause or
  lost GPS) still draws a straight line between them, like Strava.
- A run whose track has fewer than two positioned points shows no map: the splits table takes the
  full width.
- If the style or the tiles fail to load, the map area renders nothing and one toast says "Could not
  load the map." (toast id `run-map`, so it shows once).

### Replay

- The replay button (play icon, `aria-label` "Replay run") starts a dot at the start of the route
  that travels to the finish in a fixed 12 s whatever the run's length. Its position follows the
  run's own time (`offset_s`), so it slows down where the athlete slowed down. Pauses are skipped
  (the replay clock runs over moving points only).
- While it plays the button becomes a pause button ("Pause replay"). At the end the dot stays on
  the finish and the button becomes "Replay run" again.
- The chart cursor and its tooltip follow the dot during the replay.
- Pointing at the chart, or tapping a split row, stops the replay.
- Animation runs on `requestAnimationFrame` and moves a GeoJSON point source. The map camera does
  not move during the replay. With `prefers-reduced-motion`, the replay still plays when asked
  (the athlete started it), but there is no easing on the dot.

### Chart

- One SVG chart over the distance (x axis in km), replacing the two per kilometre charts
  ("Pace" and "Heart rate") in `RunSplits` whenever the run has a track. Runs without a track keep
  the current per kilometre charts.
- Two series: pace in `--color-blue` (left axis, inverted so faster is higher, as the current pace
  chart does) and heart rate in `--color-destructive` (right axis), the same colors as today's
  charts. Lines only, no fill, so the two can overlap. Light grid lines.
- Pace comes from `speed_mps`, smoothed over a 30 s rolling window and clamped to 150..600 s/km like
  the pace histogram. Points with no speed or below the clamp are gaps in the line, not zero.
- Under the chart, one `Switch` per series ("Pace", "Heart rate") with its average under it ("Avg"
  row): the run's average pace from the summary and its average heart rate. At least one series stays
  on: the last switch that is on is disabled.
- Pointer: hovering (desktop) or pressing and dragging (touch) shows a vertical cursor and a tooltip
  with the elapsed time (`17:24`), the distance (`4.0 km`), the pace (`4:35 /km`) and the heart rate
  (`128 bpm`), and moves the map dot to the same point.
- Keyboard: the chart is focusable, and the left and right arrows move the cursor by one point.
- The chart reuses the helpers of `run-chart-utils.ts` (ticks, km ticks, smooth path) where they fit.

### Copy

All UI copy in English: "Splits", "Pace", "Heart rate", "Avg", "Replay run", "Pause replay",
"Start", "Finish", "Could not load the map.". The per kilometre column headers stay as they are in
`RunSplits`.

## Testing

- Pure helpers: Zepp route decoding against the mock (point count, offsets, decoded length close to
  3239 m), FIT semicircle conversion, `build-track` bucketing (pauses leave gaps, null positions
  kept, rounding), pace smoothing and clamp, replay position at a given progress (pauses skipped).
- Parsers: one fixture per format with positions.
- Services with a fake Supabase client: Zepp import writes the track, Zepp backfill fills only the
  missing parts, upload writes the track, `getActivity` returns it only for runs and not when
  `withHeartRate` is false.
- `db/tests/database-types.test.ts` after `pnpm db:types`.
- Components (`data-testid` only): chart switches (the last one cannot be turned off), averages,
  tooltip values, fallback to the per kilometre charts without a track, no map without positions.
  MapLibre does not run in jsdom: the map component is a thin wrapper that receives the prepared
  GeoJSON and the cursor position as props, and the logic it uses is tested in pure helpers.

## Left to the builder

- Exact component split and file names inside `src/modules/activity/`.
- Whether the split highlight uses a second line layer or a filter on one layer.
- Chart dimensions and tick density on mobile.

## Open questions

- None. The Zepp route order (latitude first) and units were confirmed with a real run on
  2026-12-01 (recorded in `zepp.md`).
