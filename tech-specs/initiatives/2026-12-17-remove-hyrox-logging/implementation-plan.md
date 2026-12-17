# Remove Hyrox logging Implementation Plan

**Goal:** Hyrox stays only as a race type on the events page. Everything else about Hyrox is removed:
station results, station tagging of laps, the Hyrox division (profile and races), the "This is a Hyrox
session" upload option and the `hyrox` activity category. The race type keeps its pace table and the
coach taper plan.

**Specs amended:** [database.md](../../core/database.md), [athlete-races.md](../../core/athlete-races.md),
[manual-upload.md](../../core/manual-upload.md), [manual-logging.md](../../core/manual-logging.md),
[coach-chat.md](../../core/coach-chat.md), [ux-design.md](../../core/ux-design.md),
[dashboard-progress.md](../../core/dashboard-progress.md) and [architecture.md](../../core/architecture.md).

## Decisions

- Stored activities with the category `hyrox` become `cross` (decided by the athlete on 2026-12-17).
- The manual station logging was only specified, never built: its table, `station_results`, was never
  written by the app.
- A Hyrox race has no division. The rule "a Hyrox race has no distance" stays, as the check
  constraint `races_hyrox_no_distance_check`.
- `ParsedActivity.noteText` was only a Hyrox hint and is removed. The activity name still comes from
  the TCX `Notes` text.

## Steps

- [x] Migration `0040_remove_hyrox_logging.sql`: converts and drops the `hyrox` category, drops
      `station_results`, `activity_laps.station`, the `hyrox_station` type and both `hyrox_division`
      columns, adds the check constraint. Run `pnpm db:types`.
- [x] Remove `hyrox.constants.ts`, `label-hyrox-laps.helper.ts` and the `isHyrox` upload flag.
- [x] Remove the division from the profile (form, validation, repository, controller, coach context) and
      from races (form, card, validation, repository, input schema).
- [x] Remove the Hyrox checkbox and the TCX hint from the upload drawer, the lap station tags from the
      activity page and the `hyrox` calendar kind.
- [x] Update the core specs and the tests.
- [x] `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`.
