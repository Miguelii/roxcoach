# Athlete and races

Two small modules (`athlete`, `races`) that capture the athlete's starting point and the races
that the coach works from. The coach chat (see [coach-chat.md](coach-chat.md)) reads
these inputs through the services of each module: `getProfile`, `getWeeklyGoals` and `listRaces`.

## Athlete profile

Edited in Settings (Profile tab). One row in `athlete_profiles` (see [database.md](database.md)).
Validation lives in `helpers/profile-validation.helper.ts`; the numeric limits are in
`PROFILE_LIMITS` (`packages/bff/src/core/constants/athlete.constants.ts`), shared by the helper, the
controller input and the form.

| Field              | Required | Rules                                                                                |
| ------------------ | -------- | ------------------------------------------------------------------------------------ |
| Display name       | yes      | trimmed, 1 to 60 characters                                                          |
| Timezone           | yes      | a valid IANA zone, default `Europe/Lisbon`                                           |
| Max heart rate     | no       | integer 120 to 230; editable and raised by valid activity peaks                      |
| Resting heart rate | no       | integer 30 to 120, must be below max heart rate when set; new profiles default to 60 |
| Hyrox division     | no       | a key from `HYROX_DIVISIONS`, default for new Hyrox races                            |
| Notes              | no       | at most 1000 characters, an empty string is stored as NULL                           |

What reads it today: the timezone drives `todayIn(timezone)` (the dashboard, the races page, the
calendar and race date validation) through `athlete.getTimezone`, and the division is the default
of the race form. The heart rates also feed the dashboard heart rate zones (`max_hr` and `resting_hr`, both
required, see [dashboard-progress.md](dashboard-progress.md)); the notes are stored for the coach
chat. The profile also carries `dashboardMode` (`triathlon` or `strength`, default
`triathlon`), saved on its own by `athlete.setDashboardMode`; `updateProfile` never writes it.

The Profile tab also shows the sign-in email as a read-only field (hidden when the account has
none). It is not a profile field: `athlete.getProfile` returns `ProfileViewDTO` (the profile plus
`email`, read from the auth user by `getProfileView`), the form does not hold it and `updateProfile`
never receives it. `ProfileDTO`, which the coach context reads, has no email.

Defaults: without a saved row, `getProfile` returns an empty display name, `Europe/Lisbon`, nulls
and mode `triathlon` (a missing row is not an error, but `setDashboardMode` needs the row to exist). `updateProfile` validates first, writes nothing on invalid
input and upserts the row for the signed-in user.
New accounts receive a profile through `roxcoach.grant_access`, where `resting_hr` defaults to 60.
This does not change existing profiles.

The row-level `roxcoach.update_athlete_max_hr_from_activity()` trigger runs `AFTER INSERT OR UPDATE
OF max_hr` on `activities`. It raises the athlete's profile `max_hr` when the activity peak rounds
to 120..230 bpm, exceeds the saved value, and remains above the resting heart rate. This
source-independent trigger covers manual uploads and every integration that writes activities.
Lower, missing or out-of-range peaks never lower or clear the profile value. The profile field
remains editable; a manually saved higher value is preserved.

## Weekly goals

One optional row per athlete in `weekly_goals` (see [database.md](database.md) and the design in
[2026-11-27-weekly-goals-design.md](../initiatives/2026-11-27-weekly-goals/tech-spec.md)). The type `WeeklyGoals`,
`DEFAULT_WEEKLY_GOALS`, `DEFAULT_RUN_TYPE_RULES` and `WEEKLY_GOAL_LIMITS` live in
`packages/bff/src/core/constants/weekly-goals.constants.ts` so the client can use them.

| Field                         | Rules                                         |
| ----------------------------- | --------------------------------------------- |
| `weeklyRunDistanceM`          | optional, meters, 1000 to 500000              |
| `weeklyRideDistanceM`         | optional, meters, 1000 to 1000000             |
| `longRunsPerWeek`             | optional, 1 to 7                              |
| `fastRunsPerWeek`             | optional, 1 to 7                              |
| `chillRunsPerWeek`            | optional, 1 to 7                              |
| `strengthSessionsPerWeek`     | optional, 1 to 14                             |
| `runTypeRules.shortRunMaxM`   | default 1000, above 0 and below `longRunMinM` |
| `runTypeRules.longRunMinM`    | default 7000, at most 100000                  |
| `runTypeRules.fastPaceSPerKm` | default 300 (5:00/km), 120 to 600             |

Read through `athlete.getWeeklyGoals` (`getWeeklyGoals`, or `getWeeklyGoalsWithClient` for callers
that already hold a client). An athlete without a row gets `DEFAULT_WEEKLY_GOALS` and no error.
Failures (`CreateSbClientError`, `WeeklyGoalsQueryError`) map to `INTERNAL_SERVER_ERROR`.

Saved through `athlete.saveWeeklyGoals` (`saveWeeklyGoals`, as the signed-in user). The zod input
checks the field ranges and `validateWeeklyGoals` (`helpers/weekly-goals-validation.helper.ts`)
checks them again plus `shortRunMaxM < longRunMinM`, failing with `WeeklyGoalsValidationError`
(`field` names the field, `BAD_REQUEST`). The service reads the previous rules and, only when one
of the three thresholds changed, calls `reclassifyRuns` of `training` (runs set by hand are skipped
there) before the upsert. A failed reclassify leaves the stored rules unchanged, so the next save
retries it. An upsert that fails after a successful reclassify leaves the runs on the new rules and
the stored rules on the old ones; the next save with the same values reclassifies again and repairs
it. If the athlete instead saves the old rules again after such a failure, the reclassify is skipped
and the runs keep the never-saved rules until the rules change again. It returns `{ goals, reclassified }`, the number of runs whose type changed.
`CreateSbClientError`, `WeeklyGoalsQueryError`, `ActivityQueryError` and `ActivityWriteError` map to
`INTERNAL_SERVER_ERROR`.

The rules classify a run with `classifyRun` (`packages/bff/src/modules/training/helpers/classify-run.helper.ts`,
twin of the SQL `roxcoach.classify_run_default`): no type below `shortRunMaxM` or without a
positive distance and time (moving time, else elapsed time); `long` above `longRunMinM`; otherwise
`fast` when the pace is under `fastPaceSPerKm`, else `chill`. Chill runs count toward the chill runs goal
only (the long runs goal counts only `long`) and toward the running distance.

Run types come from distance and pace only, never from heart rate, so none of them is named after a
heart rate zone: `chill` is "Chill run" everywhere (Goals, dashboard, activity page, coach). Z1 to Z5
are reserved for metrics measured from heart rate samples and the profile heart rates (time in zones,
pace by zone) and for the effort the coach prescribes. `describeRunTypeRules` explains the thresholds
and their order, and that heart rate is not used, on the Goals page and in the coach context.

## Races

The athlete can add any number of races. Each has its own goal. Validation lives in
`helpers/race-validation.helper.ts`; the controller input schema is `race-input.schema.ts` (same
ranges).

| Field       | Rules                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Name        | required, trimmed, 1 to 80 characters, for example `Hyrox Lisbon` or `S. Silvestre Guimaraes 10k`                                       |
| Type        | `hyrox`, `running`, `triathlon`, `duathlon`, `ironman` (`0031`) or `other`. Labels: Hyrox, Running, Triathlon, Duathlon, Ironman, Other |
| Date        | a real calendar date. see the date rules below                                                                                          |
| Location    | optional, at most 80 characters, blank is stored as NULL                                                                                |
| Distance    | required for `running` (integer meters, 400 to 200000), rejected for every other type                                                   |
| Division    | required for `hyrox` (a valid key). Rejected for every other type: non-hyrox races carry no division                                    |
| Target time | required integer seconds, 60 to 86400, entered as `h:mm:ss`. Examples: Hyrox `1:10:00`, 10k `0:39:59`                                   |
| Priority    | `A`, `B` or `C`, default `A`                                                                                                            |
| Status      | `upcoming`, `completed`, `cancelled`. A new race is `upcoming`, or `completed` when it is created with a result                         |
| Result time | integer seconds 1 to 86400. Set when completing a race, or sent with a race that already took place (see the date rules)                |
| Notes       | optional, at most 500 characters, blank is stored as NULL                                                                               |

Triathlon, duathlon and Ironman races behave like `other`: a goal time, no distance, no division
and no required pace. The format (sprint, olympic, 70.3, full) goes in the name. The Triathlon
dashboard can show one of them, like a Hyrox or running race, as its next event (see
[dashboard-progress.md](dashboard-progress.md)). Completed `running` races with a result count for
personal bests.

Goal examples that must be expressible: "Hyrox in 1h10" (target `1:10:00`) and "S. Silvestre 10k
sub 40 min" (target `0:39:59`). The app always shows the stored time, never rewrites it as "sub".

Priority meaning (the coach reads it from the race goals, see [coach-chat.md](coach-chat.md)):

| Priority | Treated as                                                 |
| -------- | ---------------------------------------------------------- |
| `A`      | The target of a full training block: peak and taper        |
| `B`      | A tune-up inside a block: short taper, still a real effort |
| `C`      | A training session: no taper, run as part of the load      |

Date rules ("today" is the athlete's local date from the profile timezone, never UTC):

- Creating a race dated after today has no result (`A future race has no result yet`) and is
  inserted `upcoming`. Creating a race dated today or earlier requires a result (`Enter the result
  time of a race that already took place`) and is inserted `completed`, in one insert.
- Editing an upcoming or cancelled race requires a future date unless the date is unchanged, so a
  race whose date has passed can still be edited if the date is kept. It never carries a result.
- Editing a completed race requires a date of today or earlier (`Date must be today or earlier`)
  and a result. Fields and result are saved in one update with no status change.
- An edit only applies while the race still has the status it was validated against. If it changed
  in the meantime (for example completed elsewhere), nothing is written and the answer is a state
  error (`CONFLICT`).

State rules (enforced in the services, answered with a state error):

- Complete: records `result_time_s` and sets the status to `completed`. A cancelled race cannot
  be completed.
- Cancel: the row stays with status `cancelled`. A completed race cannot be cancelled.
- Restore: a `cancelled` race goes back to `upcoming` while its date has not passed (today counts,
  in the athlete's timezone). Any other status, or a past date, is a state error (`CONFLICT`).
- Delete: a hard delete of any race, completed ones included. Deleting a race detaches planned
  sessions that point at it (`race_id` set null) instead of deleting the sessions.
- A race that is not found, or belongs to another user, is a not-found error (every query also
  filters by `user_id`).

Behaviour in the UI:

- The Races page lists upcoming races sorted by date with days remaining, then a collapsed
  history of completed and cancelled ones.
- The card is a double-bezel surface (outer shell, inner core) toned by state: amber for a target
  race, blue for a tune-up, slate for a training race or a cancelled one, green once completed. It
  shows the priority pill with a flag, the name as a display heading, the date and location with
  icons, the days to go in a tinted panel, then a data grid (race type, goal, required pace or
  result; the required pace of an upcoming race is the goal time over the distance for a running
  race and, for a Hyrox, the run pace from the Hyrox pace table for that goal), a goal-versus-result chip and the notes. Actions carry icons and are 44 px tall on a
  phone.
- The card offers Edit for upcoming and completed races, and Complete only for upcoming races dated today or
  earlier (the server is permissive and accepts a result for a future-dated race; the UI hides it). Cancel is only for
  upcoming races. New and Edit open a drawer (right side
  on desktop, bottom sheet on mobile) with the shared form layout: a bold title and close control,
  scrollable fields, then Cancel and submit actions in the footer. Footer actions stack at full
  width on mobile and sit side by side at equal widths on desktop. Dropdown and date controls remain
  interactive inside the modal drawer. Complete opens a result dialog;
  Cancel and Delete (offered for every status, completed included) open contextual confirmation dialogs; deleting a race
  with a result adds that its result no longer counts for personal bests. A cancelled race in the history whose date is today or later shows Restore, which acts at once, with no dialog. Delete
  explains that it is irreversible and that linked planned sessions remain without the race
  association (copy kept from the dialog; planned sessions no longer exist). A card's actions are disabled while its mutation runs.
- Completing a race shows goal versus result.
- The race list, timezone and profile division are loaded through tRPC client queries with a
  30-second stale time. Cached data stays visible during background refetches and route navigation.
- The form shows a required `Result time (h:mm:ss)` field (`race-form-result`) for a new race dated today or earlier,
  whatever its type, and always for a completed race being edited (which also needs a date of today or earlier). An
  upcoming or cancelled race kept on its past date shows no result. The value is sent only while the field is shown,
  so moving the date back to the future drops it.
- After any mutation, invalidate the tRPC races list, calendar feed, run progress, triathlon progress and personal bests queries so all update
  without refreshing the page.

Integration:

- Calendar: `training.getCalendar` merges activities with races from `listRacesInRange` (upcoming
  and completed, never cancelled) into a `CalendarItem` union. Races are shown as chips, and are
  ignored by the week totals and the week strip.
- Upcoming and completed races are listed on `/races`; the dashboard is reserved for training
  progress.

## Backend

Module `athlete` (`athlete.router.ts` is the namespace `athlete`):

| File                                                                                   | Purpose                                                                                             |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `controllers/get-profile.controller.ts`                                                | protected query                                                                                     |
| `controllers/get-timezone.controller.ts`                                               | protected query, the timezone string (default Europe/Lisbon); the dashboard derives today from it   |
| `controllers/update-profile.controller.ts`                                             | protected mutation                                                                                  |
| `controllers/delete-account.controller.ts`                                             | protected mutation without input: deletes the signed-in user's data (see Delete profile)            |
| `services/delete-account.service.ts`, `repositories/account-data.repository.ts`        | storage files, then the auth user (cascade), then local sign-out (service-role client)              |
| `services/get-profile`, `update-profile`                                               | business logic and validation, run as the signed-in user                                            |
| `services/get-athlete-timezone.service.ts`                                             | the timezone, used by the controller and by the races services                                      |
| `services/get-athlete-timezone-with-client.service.ts`                                 | the timezone with a given client (no Next.js import), used by the sync import context               |
| `helpers/profile-validation.helper.ts`                                                 | pure validation                                                                                     |
| `repositories/athlete-profiles.repository.ts`                                          | data access                                                                                         |
| `controllers/get-weekly-goals.controller.ts`                                           | protected query `athlete.getWeeklyGoals`                                                            |
| `services/get-weekly-goals.service.ts`, `repositories/weekly-goals.repository.ts`      | goals read (defaults without a row) and upsert on `user_id`                                         |
| `services/get-weekly-goals-with-client.service.ts`                                     | goals read with a given client (no Next.js import), used by the sync import context and the save    |
| `controllers/save-weekly-goals.controller.ts`, `services/save-weekly-goals.service.ts` | protected mutation `athlete.saveWeeklyGoals`: validate, reclassify when a threshold changed, upsert |
| `helpers/weekly-goals-validation.helper.ts`                                            | pure validation of the goal ranges and of `shortRunMaxM < longRunMinM`                              |

Module `races` (`races.router.ts` is the namespace `races`: `list`, `create`, `update`,
`complete`, `cancel`, `restore`, `delete`):

| File                                                                                                     | Purpose                                                                            |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `controllers/list-races.controller.ts`                                                                   | protected query, optional filter by status                                         |
| `controllers/create-race.controller.ts`, `update-race.controller.ts`                                     | protected mutations, input from `race-input.schema.ts`                             |
| `controllers/complete-race.controller.ts`, `cancel-race.controller.ts`, `restore-race.controller.ts`     | protected mutations, the result time, the cancellation and its undo                |
| `controllers/delete-race.controller.ts`                                                                  | protected mutation                                                                 |
| `services/list-races.service.ts`                                                                         | filter by status and dates; also the read entry point for other modules            |
| `services/list-races-in-range.service.ts`                                                                | upcoming and completed races between two dates, used by the training calendar feed |
| `services/create-race`, `update-race` (also `cancelRace`, `restoreRace`), `complete-race`, `delete-race` | business rules above                                                               |
| `services/races-client.service.ts`                                                                       | creates the session-bound Supabase client                                          |
| `helpers/race-validation.helper.ts`                                                                      | pure validation                                                                    |
| `repositories/races.repository.ts`                                                                       | data access, trims text and stores blank location and notes as NULL                |

The mutations do not call the coach.

## Delete profile

`athlete.deleteAccount` (protected, no input: it always acts on `ctx.user`, never on an id sent by
the client) deletes the user's account and everything Roxcoach stores for it.

1. The original activity files in the private `activity-files` bucket (folder `<userId>/`) are
   listed and removed through the Storage API, page by page. Storage objects are not removed by a
   database cascade, and deleting them from SQL would leave the files behind. A failure here stops
   everything, so nothing is lost and the user can retry.
2. The auth user is deleted with `supabase.auth.admin.deleteUser` (service-role client). Every
   Roxcoach table references `auth.users (id)` with `on delete cascade`, so all the user's rows go
   with it: activities (laps, station results, strength sets and file rows), races, weekly
   goals, coach conversations and messages, the Lyfta connection (the encrypted API key goes
   with it), the coach usage counter and the profile. There is no delete function to maintain: a
   table added later is covered by its own foreign key, and `db/tests/schema.test.ts` ("deleting a
   user") fails if one does not cascade.
3. A local sign-out clears the cookie session (best effort, logged on failure), and the client goes
   to `/login`.

- The account is removed from Supabase Auth completely. The project is shared with another app, so
  this also removes that account from the other app; this was a conscious choice. To use Roxcoach
  again the person signs up again on `/signup` with the access code.
- Nothing else is stored elsewhere: the coach keeps no data outside these tables, and Lyfta data is
  only what was imported into them.
