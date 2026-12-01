# Ride activities

Status: implemented on 2026-12-01. Amends: [zepp.md](../../core/zepp.md),
[manual-upload.md](../../core/manual-upload.md), [database.md](../../core/database.md), [ux-design.md](../../core/ux-design.md) and
[2026-12-01-run-route-map-design.md](../2026-12-01-run-route-map/tech-spec.md).

## Intent

The athlete also rides. Today a ride is invisible as a ride: a cycling FIT, TCX or GPX file becomes a
free activity (`other`), and a Zepp outdoor ride (type 9) is not imported at all. The athlete wants
rides to be their own kind of activity with a Strava-style page, including the route map built for
runs.

## Goals

- A new activity category `ride`, shown as "Ride" with its own icon and colour.
- Rides come from both sources: the Zepp sync (outdoor ride, type 9) and uploaded files.
- A ride page: header, key numbers in km/h, a full-width route map with the replay, one chart of
  speed and heart rate over the distance, and time in zones.
- Rides already stored as `other` (cycling files) become rides and get their track.

## Non-goals

- No splits table or per kilometre charts on the ride page.
- No elevation profile: Zepp sends no altitude (`-2000000` at every point in both mocks) and no
  track stores it. Only the stored total (`elevation_gain_m`, when a file gives it) is shown.
- No power, cadence or ride records (`pb`): Zepp sends `-1` or nothing without a power meter.
- No indoor rides (trainer, spin): only types with a mock, so Zepp type 9 only.
- Rides do not count in any run figure: weekly goals, week km, run progress, race readiness and run
  types stay run only, as they already filter on `run`.
- No ride goals, ride progress or ride dashboard mode. (Superseded: the weekly bike goal and the Ironman mode
  came in [2026-12-01-ironman-dashboard-design.md](../2026-12-01-ironman-dashboard/tech-spec.md).)

## Anti-goals

- A ride counted as a run anywhere (week km, goals, readiness, recent runs).
- A ride page that shows pace (min/km) as its main measure.
- Breaking the run page or the run map while generalising shared parts.

## Approaches

1. **New `ride` category (chosen).** Add `ride` to the `activity_category` enum and treat rides as a
   kind everywhere a category is listed. Costs a migration and touching every place that lists the
   categories, but rides are rides in the calendar, the coach and any future filter or total.
2. **Keep rides as `other` and detect cycling from `sport_type`.** No migration, but each source
   names the sport differently, rides stay mixed with free activities in the calendar and the coach,
   and there is no clean way to filter or total them. Rejected.

## Design

### Data

- Migration `0029_ride_category.sql`: `alter type roxcoach.activity_category add value 'ride'`, plus
  the `schema_migrations` insert. The new value is not used in the same transaction (Postgres
  refuses that). `pnpm db:types` in the same change. Every zod enum of categories
  (`activities.repository.ts`, the coach `get-activities` tool) gains `ride`.
- The `track` column (migration 0028) is stored for `run` and `ride`. Every place that reads or
  backfills it for `run` only now accepts both: the upload service, the backfill select
  (`and(category.in.(run,ride),track.is.null)`), `get-activity.service.ts` and the Zepp import.
- Rides keep laps like runs (Zepp `kilo_pace`, file laps), stored but not shown, so the coach and a
  later feature can use them. `run_type` stays null for rides.
- Heart rate histogram, pace histogram and series: stored for a ride as for any activity today
  (unchanged). The ride page reads only the heart rate histogram (time in zones) and the track.

### Sources

- **Zepp:** `ZEPP_IMPORTED_SPORT_TYPES` becomes `[1, 9]`. The adapter sets `category` from the
  summary type (`1` to `run`, `9` to `ride`) instead of the fixed `'run'`. Everything else is read
  the same way (the ride mock has the same fields, see `zepp.md`). The ride detail starts its heart
  rate with `0,95;0,0`: the decoder must keep skipping a zero step. The backfill of laps and track
  covers rides too. Zepp card copy says "activities" instead of "runs" ("Sync activities",
  "Updated 3 activities.", "Cleared 2 Zepp activities.").
- **FIT:** `categoryFromSport` maps `cycling` to `ride` (every sub sport except `indoor_cycling`
  and `spin`, which stay `other`).
- **TCX:** `Sport="Biking"` maps to `ride`.
- **GPX:** a `<type>` of `cycling`, `biking`, `ride` or `road_biking` (case insensitive) maps to
  `ride`.
- **Existing rides:** the backfill tool (`tools/backfill-histograms.ts`) reparses every stored file
  whose activity is `other`, and when the parsed category is now `ride` it updates the category and
  writes the track. Zepp rides were never imported, so the next sync imports them as new.

### Ride page

```
Header: name, date, "Ride" chip
Distance · Moving time · Avg speed · Max speed · Elevation gain · Avg HR · Max HR · Calories
Route map (full width, replay)
Speed and heart rate over the distance
Time in zones
```

- Key numbers: speed in km/h with one decimal (`28.4 km/h`), from `avgSpeedMps` (else distance over
  moving time). There is no max speed column: max speed is the top speed of the track, so it is
  omitted without a track. Elevation gain from `elevation_gain_m` (`312 m`). Missing values are
  omitted, like the run page.
- Map: the run map component unchanged (start, finish, zoom, fullscreen, scale, replay, cooperative
  gestures, toast and no map on failure), full width, `aspect-[16/9]` on desktop, `4:3` on a phone.
  No split highlight. A ride without positioned points shows no map.
- Chart: the run track chart generalised with a measure: pace for runs (left axis inverted, as
  today), speed for rides (left axis in km/h, not inverted, tooltip "Speed 28.4 km/h", average
  "Avg 28.4 km/h"). Speed is smoothed with the same centred window as pace and kept between 1 and
  25 m/s (90 km/h); outside it is null and breaks the line.
- Time in zones: the same section as runs and free activities, from the heart rate histogram.
- No track (not backfilled yet): the map and chart are not shown; the rest of the page stands.

### Calendar and coach

- `KINDS.ride`: label "Ride", tone `green`, `IconBike`.
- The coach context describes a ride with its speed in km/h instead of a pace, and the
  `get-activities` tool accepts `ride` as a category.

## Constraints

- Project rules in `CLAUDE.md`: English copy and identifiers, no em-dashes, `@/` imports, errors as
  toasts, `data-testid` in tests, `DbTables` and `selectColumns`, `pnpm db:types` with the migration.
- Zepp: no field outside the mocks. Type 9 is covered by `mocks/zepp_ride_detail_mock.json` and the
  history mock.
- The run page and run figures must not change.

## Left to the builder

- Whether the ride page is its own component or a branch of `ActivityView`.
- How the chart takes its measure (a prop, or a series config passed in).
- Test fixtures for a ride track and the exact coach wording.

## Open questions

- Confirm with one real Zepp ride after the sync that the route and speed look right.
