# Manual upload

The athlete adds an activity by uploading the file exported from Strava (or any device). This
replaces the removed Strava sync. Status: implemented (migration `0008`, route, service, parsers, calendar drawer).

## Goal and scope

- An "Upload activity" button on Dashboard and Calendar opens an upload drawer. One file per
  upload: `.fit`, `.tcx` or `.gpx`.
- The server validates and parses the file, creates one `activities` row (plus `activity_laps`
  when the file has laps), and stores the original file.
- Out of scope for v1: bulk upload, `.fit.gz` or `.zip` archives, editing the parsed
  numbers, showing a map, storing every track point in the database.

## Formats

The athlete has two sources: Zepp (Amazfit Bip 6), which exports FIT and TCX, and Strava, which
exports the original (FIT when the activity came from a file) and GPX.

| Aspect     | FIT                                                          | TCX                                              | GPX                                            |
| ---------- | ------------------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------- |
| Format     | binary, written by the device                                | XML                                              | XML                                            |
| Laps       | yes, with per-lap totals                                     | yes, with per-lap totals                         | no (at most track segments)                    |
| Summary    | session message: sport, distance, time, calories, heart rate | per lap: time, distance, calories, heart rate    | none, everything is derived from track points  |
| Heart rate | yes, per second                                              | yes, per point                                   | only through a vendor extension, often present |
| Sport type | `sport` and `sub_sport`                                      | `Sport` attribute (`Running`, `Biking`, `Other`) | free text `type`, not always present           |

Decision: **support all three, one parser interface** (`parseActivityFile`). Each parser returns the same normalized
result, so the rest of the pipeline is format-agnostic. FIT is preferred when both exist (most
complete), TCX is close behind and shares the XML parser with GPX, and GPX is the fallback when
the source offers nothing else. Build order: FIT end to end first, then TCX, then GPX.

## Storage

Decision: **Supabase Storage for the original file, the database for everything queryable.**

| Data                              | Where                                       |
| --------------------------------- | ------------------------------------------- |
| Original file (bytes)             | Storage, private bucket `activity-files`    |
| File metadata, hash, parse status | table `activity_files`                      |
| Summary and laps                  | `activities` and `activity_laps` (existing) |
| Track points (per second records) | not stored; an HR histogram per run is      |

Why not the database for the bytes: files are up to a few MB each, are never queried, and would
bloat backups and the shared project. Why keep the original at all: a parser fix or a new field
can be applied again by reprocessing, without asking the athlete to upload again.

Track points are not stored. The one thing derived from them is the HR histogram saved in
`activities.hr_histogram` (migration `0015`): time and distance per heart rate, built while
parsing (FIT records, TCX trackpoints, GPX points with the heart rate extension) and used by the
dashboard zone chart, see [dashboard-progress.md](dashboard-progress.md). The second one is the pace
histogram in `activities.pace_histogram` (migration `0016`): time and distance per pace bin
(`[pace_s_per_km, time_s, distance_m]`, 5 s/km bins, paces clamped to 150..600 s/km), built in the
same pass with the same interval rules but without needing heart rate, only distance or speed (nothing
reads it today). The
third one is the heart rate
series in `activities.hr_series` (migration `0027`): the mean heart rate of every 5 s bucket from
the start (`{"v":1,"step_s":5,"points":[[offset_s,bpm]]}`), stationary time included, read by the
heart rate chart of the free activity page (see
[2026-11-28-free-activity-heart-rate-design.md](../initiatives/2026-11-28-free-activity-heart-rate/tech-spec.md)).
The fourth one, for runs and rides, is the track in `activities.track` (migration `0028`): one point per
5 s bucket with the cumulative distance, the GPS position (GPX `lat`/`lon`, TCX
`Position/LatitudeDegrees` and `LongitudeDegrees`, FIT `positionLat`/`positionLong` converted from
semicircles), the mean heart rate and the speed
(`{"v":1,"step_s":5,"points":[[offset_s,distance_m,lat,lon,hr,speed_mps]]}`), read by the run and ride page
maps and charts (see [2026-12-01-run-route-map-design.md](../initiatives/2026-12-01-run-route-map/tech-spec.md) and
[2026-12-01-ride-activity-design.md](../initiatives/2026-12-01-ride-activity/tech-spec.md)). Other categories store `null`.
Anything else a later feature needs is re-parsed from the stored file.

A run or a ride with a track also gets `activities.best_efforts` (migration `0035`), written in the same insert:
for each distance of the sport in `BEST_EFFORTS` (a run: `RACE_DISTANCES`, a ride: `RIDE_DISTANCES`), the fastest continuous segment of the track, in elapsed time,
with one end interpolated (`buildBestEfforts`). It needs at least two points and a GPS position, never
extends past the last point, and does not cross falling distance, speed above 10 m/s for a run or 25 m/s for a ride, or lost signal
(over 60 s without points advancing over 50 m); a segment faster than 150 s/km for a run or 60 s/km for a ride is discarded. Other
categories store `null`. See [dashboard-progress.md](dashboard-progress.md) for how it is read.

An uploaded `run` gets `activities.run_type` (long, fast, chill or null) from `classifyRun` with the athlete's
rules, loaded with the timezone; an upload labelled as Hyrox gets no type (see
[2026-11-27-weekly-goals-design.md](../initiatives/2026-11-27-weekly-goals/tech-spec.md)).

### Backfill of the histograms and the heart rate series

Runs uploaded before `0015` have no HR histogram, runs uploaded before `0016` have no pace
histogram, activities uploaded before `0027` have no heart rate series and runs uploaded before
`0028` have no track. After applying the
migration, the owner runs once:

```bash
pnpm dlx tsx --conditions=react-server tools/backfill-histograms.ts <user_id>
```

It reads every parsed file of that user whose activity lacks a histogram or the series (or, for a
run or a ride, the track), parses it again and writes only the missing ones. A free activity
(`other`) whose stored file is a ride (FIT `cycling`, TCX `Biking`, GPX ride type, or a stored
`sport_type` of `cycling`, `biking`, `ride` or `road_biking`) is reparsed too: when the parser now
says `ride`, its category becomes `ride` and its track is written. It is safe to rerun (only rows still missing one are touched), a failing file does
not stop it, and it prints `updated: N, skipped: S, failed: M` (skipped: reparsed with nothing to write) plus one `failed <activity id>: <error code>`
line per failure (never a path or file content). `--conditions=react-server` lets the
server-only modules load outside Next. A backfill that writes the track of a run or a ride writes its best efforts too.

Runs and rides that already have a track but no best efforts, or ones from an older catalog version, are filled by
`pnpm dlx tsx --conditions=react-server tools/backfill-best-efforts.ts <user_id>` (run it after `0035`).
It reads the stored track only (no file), works in pages of 20, can be run again, continues after a
failure and prints the same counts.

### Table `activity_files` (migration `0008`)

Standard rules apply: `user_id` default `auth.uid()` with cascade, RLS with the owner policy, grants
as in `0001`.

| Column          | Type      | Notes                                                                                                 |
| --------------- | --------- | ----------------------------------------------------------------------------------------------------- |
| `id`            | uuid      | primary key                                                                                           |
| `activity_id`   | uuid null | composite foreign key `(activity_id, user_id)` to `activities`, null while parsing or after a failure |
| `format`        | text      | check in `fit`, `tcx`, `gpx`                                                                          |
| `storage_path`  | text      | `<user_id>/<file_id>.<format>`                                                                        |
| `sha256`        | text      | unique per user, blocks the same file twice                                                           |
| `size_bytes`    | integer   |                                                                                                       |
| `original_name` | text      | display only, never used in a path                                                                    |
| `status`        | text      | `parsed`, `failed`                                                                                    |
| `error_code`    | text null | the tagged error code, never file content                                                             |

Deleting an activity row cascades to its row here, but Storage has no cascade: the stored object is
removed by code (the upload rollback does this today; a delete service with UI is not built yet,
see Known limitations).

### Bucket and policies

- Bucket `activity-files`, private (no public URL), file size limit 10 MB. `allowed_mime_types` is
  left null: the extension and the content are checked in code, not by the bucket.
- Storage policies on `storage.objects` for this bucket: select, insert and delete only when
  `(storage.foldername(name))[1] = auth.uid()::text` and `roxcoach.has_access()`. The bucket lives
  in the shared project, so the policies are scoped to this bucket id and must not touch the other
  app's buckets. The migration inserts the bucket without `on conflict`, so it fails loudly if a
  bucket with that id already exists. Before applying 0008 on the shared project run
  `select id, public from storage.buckets where id = 'activity-files';` (must return no rows) and
  review `select policyname, cmd, qual, with_check from pg_policies where schemaname = 'storage' and tablename = 'objects';`:
  permissive policies of the other app with no `bucket_id` filter would also grant access to this bucket.
- The app never hands the client a public URL. Downloads (if ever needed) use a short-lived signed
  URL created on the server.

## Upload drawer

Component `UploadActivityDrawer` in `apps/web/src/modules/dashboard/upload-activity-drawer.tsx` (rendered by
the shared `ActivityActions` component on Dashboard and Calendar). It opens from the right on
desktop and from the bottom on mobile, using
the shared `Drawer` default. Its title, close control, scrollable form body, Cancel button and
Upload action use `DrawerFormLayout`, the same layout as the race form. The form logic lives in
`use-upload-activity.ts` next to it (react-hook-form, zod schema, `detectHyroxHint`). Test ids:
`upload-activity-button`, `upload-activity-drawer`, `upload-close`, `upload-cancel`,
`upload-format-banner`,
`upload-file-input`, `upload-file-name`, `upload-file-error`, `upload-hyrox-checkbox`,
`upload-hyrox-label`, `upload-submit`. Opened by an "Upload activity" button on
Dashboard and Calendar.

Contents, top to bottom:

1. Header with title "Upload activity", a one-line description ("Add a workout file exported from
   your watch or Strava.") and a close button.
2. **Banner** (an informational note, semantic tokens only, no fixed colors) with this copy:
   "Accepted formats: FIT, TCX and GPX (up to 10 MB). FIT is the best choice for Hyrox: it keeps
   the laps, so your stations can be matched. TCX merges the laps and GPX has none. On Strava, the recommended option is "Export Original"."
   Test id `upload-format-banner`.
3. Dropzone (`upload-dropzone`): a dashed label around the visually hidden file input (`accept=".fit,.tcx,.gpx"`). It accepts a click or a dropped file, and shows the chosen file name and size (`upload-file-name`) with a check icon.
4. Checkbox "This is a Hyrox session". Unchecked by default, checked automatically when a TCX
   `Notes` text contains "HYROX". Hidden for GPX, which has no laps.
5. Footer with Cancel and Submit ("Upload"). On mobile they stack vertically at full width; on
   desktop they sit side by side and each fills half the footer. Submit is disabled until a valid
   file is chosen and shows a loading state during upload. Both dismissal buttons are disabled
   while uploading.

States: idle, uploading (button disabled, drawer stays open), error (message from the tagged error
class, shown as an error toast, the drawer stays open and the file stays selected), success (the drawer closes, a plain toast
"Activity uploaded" appears without a link, the calendar and week strip refresh). While uploading
the drawer cannot be dismissed. The message toasted on error is the `error` field of the response
(fixed strings in "Route behavior"), or "Something went wrong. Try again." when the body is not
readable. Client-side checks
(extension and size) give an immediate message but never replace the server checks below.

## Upload flow

1. The shared "Upload activity" action on Dashboard or Calendar opens a drawer
   (`apps/web/src/components/ui/drawer.tsx`). See "Upload drawer" above.
2. The browser posts `FormData` to a route handler `apps/web/src/app/api/activities/upload/route.ts`. tRPC
   does not carry multipart bodies, so this is the one non-tRPC entry point. The handler only
   checks the session and the access flag itself (the proxy matcher excludes `api/`), reads the
   file, and calls the `training` upload service. It holds no other logic.
3. The `upload-activity` service:
    1. Rejects a file over 10 MB (`ActivityFileTooLargeError`).
    2. `parseActivityFile` detects the real format from the content (FIT header `.FIT` at byte 8,
       `TrainingCenterDatabase` or `gpx` root element), never from the extension or file name
       (`UnsupportedActivityFileError` otherwise), then parses to the normalized result (below). A
       parse failure returns `ActivityFileParseError` and stores nothing. A GPX with track points but
       no `time` on any of them (for example a Strava export of another athlete's activity) returns
       `ActivityFileMissingTimeError` instead.
    3. Hashes the bytes (sha256) and rejects a duplicate for that user: same hash, or an activity
       of that user starting within 300 seconds of this one (`DUPLICATE_WINDOW_SECONDS`, so the same
       workout in another format, or already synced from Zepp, is also a duplicate). Both are
       `DuplicateActivityFileError`. Two different workouts that start less than five minutes
       apart are treated as one.
    4. Reads the athlete timezone through the `athlete` service and computes `local_date`. The two duplicate checks above and this read run together.
    5. Builds the lap rows. With the "Hyrox" flag, `labelHyroxLaps` sets `station` (below); when any
       lap got a station the activity `category` is `hyrox`, otherwise the category of its sport.
    6. Writes the object to Storage at `<user_id>/<file_id>.<format>`, then the `activities` row,
       then the laps (a plain insert, the activity is new) and the `activity_files` row together. If a later write fails, the activity (hard-deleted, laps
       cascade) and
       the object are removed, without masking the original error.
4. The response is `{ activityId }`. The drawer closes, shows the toast and invalidates the client
   calendar query (`getCalendar`), which refreshes both the calendar and week strip. It also
   invalidates `training.listRuns` (the runs to compare) and `athlete.getProfile`, since an upload can
   raise `max_hr`. The client does not navigate.

### Shared with the COROS import

Storing the file is one service, `store-activity-file.service.ts` (size check, hash, Storage object, rows and
the cleanup after a failed write), used by the upload and by `import-coros-activity.service.ts`. The COROS
import runs in a background job with the service-role client, keeps the COROS activity id in `source_id`,
and accepts FIT only. It skips, instead of failing, a file or an activity id that is already stored and an
activity that starts inside the duplicate window of one from another source. Clearing the COROS activities
removes their Storage objects first, then the rows.

### Route behavior

`apps/web/src/app/api/activities/upload/route.ts` exports `POST` and `maxDuration = 60`. The handler is built
by `createUploadHandler` in `helpers/upload-handler.helper.ts` (a Next route file may export only
HTTP verbs); the route wires in `getSession()` and `uploadActivity`. Checks run in this order, and
every error body is `{ "error": "<fixed message>" }`:

| Order | Check                                                        | Status | Message                                       |
| ----- | ------------------------------------------------------------ | ------ | --------------------------------------------- |
| 1     | Session lookup fails (infrastructure)                        | 500    | Something went wrong. Try again.              |
| 2     | No user                                                      | 401    | Sign in to upload                             |
| 3     | User without `app_metadata.roxcoach === true`                | 403    | You do not have access                        |
| 4     | `content-length` missing, invalid or above 10 MB plus 64 KiB | 413    | The file is larger than 10 MB                 |
| 5     | Body is not form data or has no `file` part                  | 422    | Choose a file to upload                       |
| 6     | `file.size` above 10 MB                                      | 413    | The file is larger than 10 MB                 |
| 7     | `UnsupportedActivityFileError`                               | 415    | This file is not a valid FIT, TCX or GPX file |
| 7     | `ActivityFileParseError`                                     | 422    | This file is not a valid FIT, TCX or GPX file |
| 7     | `ActivityFileMissingTimeError`                               | 422    | This GPX file has no timestamps (1)           |
| 7     | `DuplicateActivityFileError`                                 | 409    | This file was already uploaded                |
| 7     | `ActivityFileTooLargeError`                                  | 413    | The file is larger than 10 MB                 |
| 7     | Any other error or defect                                    | 500    | Something went wrong. Try again.              |

(1) The full message is "This GPX file has no timestamps. Upload the original file from your own
recording or log the activity manually."

Authentication and the access check run before anything is read (the proxy matcher excludes
`api/`). The optional form field `hyrox` is `true` only when the string is `"true"`. Logs carry the
tag and `error_hash` only, never the file name or content.

The upload runs with the session-bound client, so RLS applies. It needs no service-role client.

### Known limitations

- Hosting limit: serverless hosts that cap request bodies (Vercel Functions reject bodies over
  about 4.5 MB before the handler runs, returning a non-JSON 413) make uploads between that cap
  and 10 MB fail with the generic error. If the app is hosted on such a platform, lower the limit
  everywhere (client schema, handler, service, bucket, banner copy, this spec) or move uploads to
  signed Storage URLs.
- An upload without a valid `content-length` header is rejected with 413 before the body is read.
  The header check allows 64 KiB of multipart overhead; the 10 MB limit applies to the file itself.
- A concurrent upload of the same workout in two formats has different hashes, so both can pass
  the `started_at` pre-check and create two activities. There is deliberately no unique index on
  `(user_id, started_at)`, because manual sessions entered by hand may share a start time.
  Same-bytes races are caught by the unique `(user_id, sha256)`. Until a delete UI exists, the extra activity stays.
- Re-uploading the same bytes after soft-deleting the activity stays rejected as a duplicate,
  because the `activity_files` row still exists. There is no delete UI yet, so nothing in the app
  can trigger this today.

## Normalized parse result

One type shared by all parsers, in `packages/bff/src/modules/training/types`:

| Field                                      | FIT source              | TCX and GPX source                    |
| ------------------------------------------ | ----------------------- | ------------------------------------- |
| `startedAt`                                | session start time      | first track point time                |
| `sportType`, `category`                    | `sport` and `sub_sport` | TCX `Sport`, GPX `type`, else `other` |
| `distanceM`, `movingTimeS`, `elapsedTimeS` | session totals          | TCX lap sums, GPX derived from points |
| `elevationGainM`                           | session ascent          | derived from point elevations         |
| `avgHr`, `maxHr`                           | session values          | derived from the heart rate extension |
| `avgSpeedMps`, `calories`                  | session values          | derived speed, calories null          |
| `laps`                                     | lap messages            | TCX laps, GPX empty                   |
| `name`                                     | file name, then sport   | `name` element, then sport            |

The mapping to `category` is a pure helper with tests: FIT `running` is `run`, `cycling` is `ride`
except the `indoor_cycling` and `spin` sub sports (`other`); TCX `Running` is `run` and `Biking` is
`ride`; a GPX `type` of `running` or `run` is `run` and `cycling`, `biking`, `ride` or `road_biking`
is `ride` (case insensitive); everything else is `other`. Hyrox is recognised from the laps, not from
the sport alone (see below).

### Station detection

Zepp writes no station names, so stations are inferred from the lap order. The removed Strava
detector is not reused. `labelHyroxLaps` (`helpers/label-hyrox-laps.helper.ts`) returns labels only
when the file has exactly 16 laps: even indexes are runs (no station), odd indexes are the stations
in race order (`HYROX_STATION_ORDER`). Any other lap count returns null and the laps are stored
unlabelled. It runs only when the athlete ticked "This is a Hyrox session" (default off, auto-ticked
when a TCX `Notes` contains "HYROX", hidden for GPX). When any lap is labelled, the activity
`category` becomes `hyrox`; otherwise it keeps the category of its sport. GPX has no laps, so it is
never labelled. Manual tagging stays described in [manual-logging.md](manual-logging.md).

### What a real Zepp Hyrox export contains

Checked against one short Hyrox test (Amazfit Bip 6, two stations, 2 minutes, no GPS):

| Aspect                    | FIT                                                                              | TCX                                  |
| ------------------------- | -------------------------------------------------------------------------------- | ------------------------------------ |
| Laps                      | 3, each with start, elapsed time, average heart rate, calories, trigger `manual` | 1 (everything merged)                |
| Lap labels                | none: no name, no station, no type                                               | none                                 |
| Sport                     | `sport` 10, `sub_sport` 23                                                       | `Sport="Other"`                      |
| Name                      | none                                                                             | `Notes` = "Corrida HYROX"            |
| Distance, speed, position | absent (indoor, no GPS)                                                          | absent                               |
| Heart rate                | per second, plus session min, average, max                                       | per second, plus lap average and max |

Consequences:

- Zepp does **not** write station names. The only signal is the lap boundaries (the athlete presses
  the lap button between segments). FIT keeps them, TCX merges them into one lap in this sample, so
  **FIT is the format to use for Hyrox** and TCX is only good for the whole-activity summary.
- A name-based detector cannot work on Zepp laps: the station can only be inferred from the lap
  order (run, station, run, station, and so on), and only when the activity is known to be a Hyrox
  one. That is what `labelHyroxLaps` does.
- Recognising a Hyrox activity: the TCX `Notes` text is the only marker found. FIT has no name and
  a generic sport. So the drawer asks the athlete to confirm "This is a Hyrox session" (default off,
  or on when the TCX note contains "HYROX"). When confirmed and the lap count matches the 16
  segments, laps are labelled in order; otherwise the laps are stored unlabelled and the athlete
  tags them by hand ([manual-logging.md](manual-logging.md)).
- Distance and speed will be null for indoor segments. Outdoor runs are expected to carry them
  (not yet seen in a real file).

## Parsing libraries

Parsing is server-only and runs in Node, never in the browser.

- FIT: `@garmin/fitsdk` (`^21.222.0`) in `parse-fit.helper.ts`. Name is the sport, else "Activity".
- TCX and GPX: `fast-xml-parser` (`^5.12.1`) through `xml.helper.ts`, with `parse-tcx.helper.ts` and
  `parse-gpx.helper.ts`. XML is untrusted: entity processing is off, a `DOCTYPE` or `ENTITY`
  declaration is rejected, only the five predefined entities are decoded (single pass), and
  namespace prefixes are stripped. Trees are validated with zod before use.
- A timestamp without a zone is read as UTC. TCX `movingTimeS` is null; the TCX average heart rate
  is the mean of the lap averages weighted by lap elapsed time. GPX has no laps and
  `movingTimeS = elapsedTimeS` (last minus first point time). TCX name is `Notes`, else the sport;
  GPX name is the track `name`, else "Activity".

## Errors

Tagged errors in `packages/bff/src/lib/errors.ts` (codes `TRAINING_FILE_*` in `error-codes.ts`):
`UnsupportedActivityFileError`, `ActivityFileParseError`, `ActivityFileMissingTimeError`,
`DuplicateActivityFileError`,
`ActivityFileTooLargeError`, `ActivityFileStorageError`, plus `ActivityWriteError` for database
writes. The user sees only the fixed messages in "Route behavior" (415 and 422 share "This file is
not a valid FIT, TCX or GPX file"; storage and database failures are the generic 500). File content
and the original name never reach logs or error payloads.

## Tests

- Parsers: fixture files (a small FIT with laps, a Hyrox FIT and TCX from Zepp, a TCX with laps, a GPX with and without heart
  rate, a truncated file, a file with the wrong extension). Use real exports from Zepp and Strava.
- Service with a fake Supabase client and a fake storage client: success, duplicate hash, parse
  failure leaves nothing stored, database failure removes the object.
- Route handler: unauthenticated, no access flag, missing or oversized content-length, oversized file, error mapping.
- DB suites (`db/tests`): `activity_files` isolation, composite key, unique `(user_id, sha256)`.
- UI: drawer opens from the Dashboard and Calendar action group, banner text, form states (idle,
  uploading, error, success), all located by `data-testid`.

## Open questions

1. A full Hyrox export (16 segments, outdoor runs) to confirm the lap count and order, and that
   outdoor runs carry distance and speed. The sample so far had 2 stations and no GPS.
2. Whether to keep `sport_type` raw or map it only to `category` (the column exists).
3. Whether the Supabase plan of the shared project has enough Storage quota (check before first
   use).
