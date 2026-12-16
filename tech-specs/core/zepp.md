# Zepp integration

Zepp (the app of the Amazfit watches) is a read-only source for the athlete's outdoor runs. The
athlete signs in once with the Zepp email and password on the Integrations page (the password field
has an eye button to show what was typed, `PasswordInput`), and starts each sync manually. Imported runs and rides become normal Roxcoach run and ride activities, so they appear in the calendar,
the activity detail, the triathlon dashboard and the coach context. Each sync the athlete starts runs as a
background job on the sync engine, `apps/sync-engine` (see
[2026-11-23-background-sync-design.md](../initiatives/2026-11-23-background-sync/tech-spec.md) for the sync state and
[2026-12-10-sync-api](../initiatives/2026-12-10-sync-api/tech-spec.md) for the queue, amended by
[2026-12-10-sync-engine-effect](../initiatives/2026-12-10-sync-engine-effect/tech-spec.md)); there is no scheduled
or automatic sync. Binding mocks: `mocks/zepp_history_mock.json`, `mocks/zepp_detail_mock.json` (the
run) and `mocks/zepp_ride_detail_mock.json` (an outdoor ride), all real, anonymized responses. Read
them before touching the integration or reading a new field.

## Goals and scope

- Sign in with email and password, keep only the encrypted `app_token`, never the password.
- A manual `Sync` that imports new outdoor runs (type 1) and outdoor rides (type 9) with their heart
  rate and pace histograms, their kilometre splits and their track.
- Repeated syncs are idempotent and safe to retry or to press twice at once.
- Do not write, update or delete anything in Zepp.

Out of scope: Xiaomi, Google and Apple sign-ins, scheduled sync, the laps the athlete marks by hand, and the
workout types that have no mock yet: 6 (probably treadmill), 214 (Hyrox) and the rest. Type 52 looks
like strength and stays with Lyfta. Indoor rides are not imported (no mock).

## The Zepp API

Zepp has no public personal API. This uses the internal API of the Zepp app (the same calls the open
source `huami-token` makes), which can change without notice. The server is the US one
(`api-mifit-us2.zepp.com`), which also served a European account.

| Call                                                                   | Purpose                                                                 |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `POST api-user-us2.zepp.com/v2/registrations/tokens`                   | Login step 1: encrypted form, answers 303 with `access` in the redirect |
| `POST api-mifit-us2.zepp.com/v2/client/login`                          | Login step 2: `code=<access>`, answers `token_info.app_token`           |
| `GET api-mifit-us2.zepp.com/v1/sport/run/history.json`                 | All workout summaries, header `apptoken`                                |
| `GET api-mifit-us2.zepp.com/v1/sport/run/detail.json?trackid=&source=` | The series of one workout, header `apptoken`                            |

The step 1 body is the form (`emailOrPhone`, `password`, `client_id=HuaMi` and the constants in
`zepp/constants`) encrypted with AES-128-CBC and a fixed key and IV ported from `huami-token` (MIT).
Data calls send `apptoken`, `appPlatform: web` and `appname: com.huami.midong`.

An invalid token is answered with HTTP 401 or 403, a non-JSON body, or a body whose `code` is not
`1`: all become `ZeppSessionExpiredError`. The token lifetime is unknown.

## Payload

History: `{ code: 1, message, data: { next, summary: [...] } }`. `next` is `-1` when there is no
more; otherwise it is the `trackid` the following page starts from, asked as
`history.json?trackid=<next>` (the paging of the open source Mi-Fit-and-Zepp-workout-exporter, not
seen on our accounts: the spike account returned its whole history, 145 workouts, in one
response). `fetchZeppHistory` follows the pages and joins their summaries. It stops when `next` is
`-1` (or zero or below), when Zepp answers a `next` it already asked for, or after
`ZEPP_MAX_HISTORY_PAGES` (50) pages, a safety ceiling that returns what it has. A refused page fails
the whole fetch like the first one. Every number may be a string or a number. Fields read: `trackid` (Unix seconds of the
start, also the stable id), `source`, `type`, `dis` (meters), `run_time` (moving seconds),
`end_time` (Unix seconds), `avg_heart_rate`, `max_heart_rate`, `calorie`, `sport_title`. A value of
zero or below for heart rate and calories means "no value".

Detail: strings of `;` separated `dt,value` entries, where `dt` is the seconds since the previous
entry and the running sum is the offset from `trackid`.

| Field             | Value                                                       |
| ----------------- | ----------------------------------------------------------- |
| `heart_rate`      | delta coded, first value absolute (`142,99;1,-1` is 99, 98) |
| `currentDistance` | cumulative centimeters                                      |
| `speed`           | meters per second, absolute                                 |

`kilo_pace` is the exception: `;` separated entries of comma separated values, one entry per full
kilometre. Checked against the mock run (3 entries for 3119 m): value 1 is the moving seconds of
that kilometre, value 4 its mean heart rate, value 5 the offset from `trackid` where it ends (370,
859, 1302), value 6 the moving milliseconds. The sum of the moving seconds plus the pauses matches the
offsets. The other values are not understood and not read. An entry with a missing or non positive
moving time or offset is dropped.

`longitude_latitude` is the route and has its own clock: one `;` separated entry per entry of
`time`, where each `time` entry is the seconds since the previous point (the first one is the
lead-in before the first fix), so the running sum of `time` is the offset from `trackid`. Each route
entry is `a,b` in units of 1e-8 degrees; the first is absolute and every later one is the change
from the previous point. Despite the field name, `a` is the latitude and `b` the longitude
(`3871000000,-913000000` is 38.71, -9.13). A malformed entry still advances the clock but adds no
position (`decodeZeppRoute`, `zepp/utils/route.utils.ts`). `altitude` is `-2000000` (no data) at
every point in both mocks and is not read. Checked against the mock run: 723 route and time entries
(722 positions, the last entry is empty), the first fix at offset 142, the last at 1329 (the same
last offset as the heart rate), and the decoded route is 3239 m long. The mock route is anonymized
(see below). Confirmed on 2026-12-01 with a real synced run: latitude first and 1e-8 degrees, the
route lands on the real streets on the map.

Checked against the mock run: 721 heart rate points ending at offset 1329 (`end_time - trackid`),
mean 143 (the summary says 143), last distance 3115 m (the summary says 3119 m).

### Outdoor ride (type 9)

The history mock holds a 24.9 km outdoor ride (`trackid` 1796053286) and its detail is
`mocks/zepp_ride_detail_mock.json`. It uses the same `source`, the same summary fields and the same
detail fields as a run, so the parsers above read it without changes. Differences seen against the
run:

- Summary: no cadence or stride (`avg_frequency`, `total_step`, `avg_stride_length` and
  `max_frequency` are 0), `average_power` and `max_power` are `-1.0` (no power meter), `VO2_max` is
  `-1`, and the running dynamics keys (`averageGct`, `averageVo`, `avgVertStrideRatio`, `maxVo`,
  `minGct`) are absent. `pb` is a JSON string of ride records (`ride_5_mi`, `ride_10_mi`,
  `ride_longest_time` and more, in seconds).
- Detail: `gait` is all zeros and `runPosture`, `power_meter` and `fitnessStatus` are empty.
  `heart_rate` starts with `0,95;0,0`, a first entry with `dt` 0 followed by an empty step.
- Checked: 4496 heart rate points ending at offset 4801 (`end_time - trackid` is 4800), mean 103.5
  (the summary says 104), last distance 24905 m (the summary says 24905 m), top `speed` 10.2 m/s.
  `kilo_pace` has 24 entries for 24905 m; their moving seconds (4355) plus the one pause (294 s)
  match the last offset (4653).

Anonymized in the mocks: the route in `longitude_latitude` is replaced by a loop with the same point
count and step lengths starting at a fixed anchor, the geohashes in `location`, `kilo_pace` and
`mile_pace` are zeroed, and `city`, `deviceid` and `sn` are blanked or zeroed.

Imported since 2026-12-01 (`ZEPP_IMPORTED_SPORT_TYPES = [1, 9]`, `ZEPP_RIDE_SPORT_TYPE`): `adaptZeppActivity`
gives a type 9 summary the category `ride`, the sport type `cycling` and the fallback name "Ride",
and `run_type` stays null. Laps, histograms and the track are read exactly like a run. The card and
its toasts say "activities" ("Sync activities", "No new activities.", "Cleared 2 Zepp activities.").
See [2026-12-01-ride-activity-design.md](../initiatives/2026-12-01-ride-activity/tech-spec.md).

## Import

`adaptZeppRun` (pure, `zepp/utils/adapter.utils.ts`) maps a summary and a detail to the normalized
activity: `startedAt` is `trackid`, `elapsedTimeS` is `end_time - trackid` (it includes the pauses
and the lead-in the watch counts before the first sample), `movingTimeS` and `distanceM` come from
the summary, category `run`, no elevation. Samples are one per distance point, with heart
rate, speed and the route position carried forward (a sample before the first fix has no
position). The training import builds the heart rate and pace histograms from
them, builds the track (`activities.track`, see
[2026-12-01-run-route-map-design.md](../initiatives/2026-12-01-run-route-map/tech-spec.md)) and stores the row with
`source = 'zepp'` and `source_id = trackid`; there is no `activity_files` row. The best efforts of a run or a ride
(`activities.best_efforts`, see [manual-upload.md](manual-upload.md)) are written in the same insert as
its track, and in the same update when a backfill refetches the track.
Each imported run also gets `run_type` from `classifyRun` with the rules the import context loads
once per sync (`runTypeRules`).

Laps (`buildZeppLaps`, `zepp/utils/laps.utils.ts`): one lap per `kilo_pace` entry, 1000 m, starting
where the previous one ended, with the moving time and heart rate of the entry and an elapsed time
that includes its pauses. The rest of the run after the last full kilometre becomes a last partial
lap when it is at least 10 m and has moving time left (summary distance and moving time minus the
full laps), with the mean heart rate of the series in that span. A run without `kilo_pace` entries
gets one lap for the whole run. The laps are written right after the activity; if writing them fails
the activity is deleted, so the next sync tries the run again.

`zepp.syncActivities` (protected mutation) only starts the sync: `startZeppSync` takes the lease
(below), enqueues a job on the sync engine (`enqueueSync('zepp', payload)`, job id stored in
`sync_run_id`) and returns `{ startedAt }`. A refused lease is
`ZeppSyncInProgressError` (`CONFLICT`, fixed message "A Zepp sync is already running",
`ZEPP_SYNC_IN_PROGRESS_MESSAGE`), and a failed enqueue marks the run `failed` with `zepp018`.
`zepp.getConnectionStatus` returns `connected`, `lastSyncedAt` and `sync` (`SyncState`), where a
stale `running` row reads as `failed` with `zepp020`.

Sync (`syncZeppActivities(userId, startedAt)`, run by the sync engine worker binding `apps/sync-engine/src/worker/jobs/zepp.job.ts`, no request session: it uses the service-role client): read the
connection, fetch the history, keep type 1 with distance above zero whose start is within the last
360 days (`Number(trackid) * 1000 >= now - 360 days`, `ZEPP_SYNC_HISTORY_DAYS`), newest first. The
filter runs before anything else is computed, so an older run is neither imported nor backfilled.
Then drop the ids already imported and fetch and import the rest, spaced 500 ms apart.
`MAX_DETAILS_PER_SYNC = 1000` (about 8 minutes) is a safety ceiling, not a working limit: a normal
account finishes in one run. A run whose start is within 300 seconds of an activity the athlete
already has from another source (a hand uploaded Zepp file) is dropped before the batch is cut, with
one range query; an earlier Zepp activity does not count, so a stopped start-up run cannot block the
real one. A manual upload applies the same window, so a file uploaded after a sync is also a
duplicate. Runs imported before laps existed (a Zepp activity with no `activity_laps` row) or before
the track existed (`track` is null) are fetched again with the budget the new runs leave, newest
first (`findZeppRunsToBackfill`), and `backfillZeppRun` writes only what is missing: the laps, the
track or both; the other columns of the activity are not touched. A detail that Zepp refuses (HTTP error or `code` other than 1) is skipped for
that run only. The unique `(user_id, source, source_id)` index turns a concurrent second insert into
"already imported". The result is `{ imported, skipped, updated, remaining }`
(`zeppSyncResultSchema`), where `updated` counts the runs that got their laps or their track and
`remaining` counts both the new runs and the runs still missing either (above zero only when the
ceiling is hit). An
expired token aborts the sync. The lap lookup (`selectActivityIdsWithLaps`) returns one row per lap, so it is chunked by activity id and paged, because PostgREST cuts a response at its max rows without an error.

Every 25 detail requests the sync re-reads the connection. When it is gone (the athlete
disconnected) or no longer holds this run's lease (`ownsSyncLease`: `running` with `sync_started_at`
equal to the payload's `startedAt`, for example after the token was replaced) the run stops quietly
with the counts so far and does not write `last_synced_at`; the checkpoint update itself only
matches that lease, and zero rows updated is not an error.

Sync state (migration 0021 adds `sync_started_at` to `zepp_connections`; the other columns come from
the shared sync state): `takeZeppSyncLease` is a compare-and-set that takes the lease when no sync is
running or the running one started before the stale limit; `setZeppSyncRunId` and `finishZeppSync`
only touch the row whose `sync_started_at` is the run's and whose `sync_status` is `running`, so a
run that outlived its lease never overwrites a newer one. Connecting again resets the sync state
with `last_synced_at`. Write errors use `ZEPP_SYNC_LEASE`. `isPermanentZeppSyncError` marks the
errors that fail a background run without a retry: connection not found, configuration, credential,
connection parse and session expired. Everything else (including `ZeppApiResponseError`, which also
covers 5xx) is retried.

Finding: `trackid` is the start second of the run and `end_time - run_time >= trackid` (equal for
the 133 s run of the history mock, 607 s later for the 722 s run, which has pauses), so
`trackid * 1000` is the start time used by the 360 day filter.

## Sync button and Settings card

The Dashboard and Calendar `Sync` button lists Zepp next to Lyfta. Its row syncs only Zepp and
shows the start toast "Syncing your activities. They will be available shortly." A refused overlap
shows an info toast with "A Zepp sync is already running" and the hook follows the running sync
instead of reporting an error.

Every `zepp.getConnectionStatus` query polls every 5 seconds (`pollWhileSyncing`,
`SYNC_POLL_INTERVAL_MS`) only while `sync.status` is `running`; the row and the card show a spinner
and stay disabled while it is, so a reload keeps the spinner. `useZeppSync` is a thin binding of the
shared `useProviderSync` (`apps/web/src/hooks/use-provider-sync.ts`), which runs the start, error, dismissal and
completion logic of every provider. `useSyncCompletion` remembers the
`startedAt` the tab saw `running`; when that run turns `succeeded` or `failed`, the row shows the
final toast once ("Zepp synced: Imported 2 activities." or "Updated 3 activities.", an info toast
when `remaining` is above zero, or the mapped error) and the hook invalidates
`training.getCalendar`, `training.listRuns`, `training.getRunProgress`, `training.getRideProgress` and
`training.getPersonalBests` (clearing the Zepp activities invalidates the same ones). A finished sync
also invalidates `athlete.getProfile`, since an import can raise `max_hr`. A page that loads after the run ended shows
no toast. The "More activities to sync." copy only appears when the 1000 detail ceiling is hit.

The Settings card toasts that the sync started ("Syncing your activities. They will be available
shortly."), that one is already running and any failure; the result is not toasted, it shows
straight from the status until the athlete starts another sync. The last run's mapped error is
toasted when the card loads (an expired session toasts "Your Zepp session expired. Sign in again.",
and the card keeps its "Sign in again" button), with the same toast id as a fresh failure so one
failure never shows twice. Connect, disconnect and clear failures are toasts too; nothing is shown
inline except field validation. "Could not start the Zepp sync. Try again."
(`zepp018`) and "The Zepp sync stopped before finishing. Try again." (`zepp020`) cover a failed
enqueue and a run that failed without a specific code or went stale.

## Security

The password is used for the login call only. The `app_token` is encrypted at rest (AES-256-GCM,
`NEXT_ZEPP_ENCRYPTION_KEY`) in `zepp_connections`, a service-role-only table, and never reaches
logs, error payloads or the client. Errors never carry the upstream message.

## Errors

Codes `zepp001` to `zepp020` in `error-codes.ts`. The tRPC message is the error code and the client
maps it to copy (`apps/web/src/modules/zepp/zepp-ui.utils.ts`).

## Open questions

- How long an `app_token` lasts.
- Paging is implemented from the open source exporter but never seen on a real account: the first
  account with more than one page confirms it.
- Types 6 and 214 (and Hyrox stations) need a real detail mock before they are imported.

A login redirect that carries an `error` parameter instead of `access` (Zepp answered `error=401`) is Zepp refusing the login: it fails as `ZeppLoginRejectedError` ("Zepp did not accept this email or password."). The logged cause names the redirect's parameters and the `error` value, never the other values.

## Clear activities

`zepp.clearActivities` (protected mutation, no input) deletes every activity of the signed-in
athlete with `source = 'zepp'` and forgets the sync checkpoint (`last_synced_at = null`), so the
next Sync imports them again; the connection and the saved token stay. The kilometre laps and
heart rate histograms go with the runs (on delete cascade), and anything the athlete added by hand
to them is lost. Only the last 360 days come back with a Sync: older runs are gone for good.

Same fixed order as Lyfta: take the sync lease (a running sync makes it fail with
`ZeppSyncInProgressError`, "A Zepp sync is already running"), reset the checkpoint, delete through the
`training` module (`clearSourceActivities`) with the athlete's own client, filtered by `user_id` and `source`. It
returns `{ deleted }`. `zepp.getActivityCount` returns `{ count }`, the number of imported Zepp activities (runs and rides),
for the confirmation dialog and the card. The UI is in [ux-design.md](ux-design.md).
