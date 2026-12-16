# Bike Tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Bike tab shows the cards of the Run tab with the data of the rides only.

**Architecture:** The sport (`EnduranceSport`, `run` or `ride`) becomes a parameter of the record search, of the weekly volume helpers and of the shared cards. `training.getPersonalBests` takes the sport. `training.getRideProgress` returns the shared part of `training.getRunProgress`. `training.getNextRace` takes over what is left of `training.getTriathlonProgress`.

**Tech Stack:** Effect v4, tRPC, React 19, TanStack Query, Recharts, vite-plus tests.

**Spec:** `tech-specs/initiatives/2026-12-16-bike-tab/tech-spec.md`

## Global Constraints

- English code and copy, no em-dashes, no comments unless they record an edge case or a business rule.
- Alias imports only, `type Props`, types at the top of the file, `cn()`, semantic tokens, `selectColumns`, every query filtered by `user_id`.
- Tests run with `pnpm test <path>`, never vitest, and locate elements by `data-testid` only.
- Ride distances: `20k`, `40k`, `60k`, `90k` (labels `20K`, `40K`, `60K`, `90K`; 20000, 40000, 60000, 90000 m).
- Limits: run 10 m/s between points and 150 s/km for an effort; ride 25 m/s and 60 s/km.
- The copy of the Run tab does not change.
- Errors are only the global toast: a failed query draws no card and leaves the others.
- No migration. Never start a dev server, never run the backfill without the owner's yes. Nothing is pushed.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A ride with a long stop: the stop stays in the time and the distance is still found across it (Task 1).
2. A fast descent does not cut a ride in two, and a GPS jump does (Task 1).
3. An athlete without any ride, or with none in the range: the empty copy names rides, never runs (Task 3).
4. Rides without heart rate: no average heart rate card and "-" in the four-week card (Task 4).
5. An upload, a Zepp sync or a Zepp clear refreshes the Bike tab too (Task 4).

---

### Task 1: Records of a ride

**Files:** `core/constants/{progress,ride-distances,best-efforts}.constants.ts`, `helpers/build-best-efforts.helper.ts`, `helpers/build-personal-bests.helper.ts`, `services/{backfill-best-efforts,get-personal-bests}.service.ts`, `controllers/get-personal-bests.controller.ts`, `repositories/activities.repository.ts`, `types/progress.ts` (all in `packages/bff/src`), their tests, and the callers in `apps/web`.

**Produces:**

- `ENDURANCE_SPORTS = ['run', 'ride']`, `EnduranceSport`, `isEnduranceSport(category)` (replace `TRACK_CATEGORIES` and `storesTrack`).
- `BEST_EFFORTS: Record<EnduranceSport, { version, distances, maxSpeedMps, minPaceSPerKm }>` and `BestEffortDistanceId = RaceDistanceId | RideDistanceId`.
- `buildBestEfforts(track: Track, sport: EnduranceSport): BestEfforts`.
- `buildPersonalBests({ sport, activities, races, today, from })`, with no races for a ride.
- `selectBestEffortTargets(supabase, userId, sport, afterId, limit)`, `selectBestEffortActivities(supabase, userId, sport)`.
- `training.getPersonalBests({ range, sport })`.

- [ ] **Step 1: Failing tests.** `buildBestEfforts(track, 'ride')`: a 30 km track at 8 m/s gives `20k` 2500 s and no `40k`; one at 13.9 m/s between points (a descent) is one stretch; a jump of 2000 m in 5 s cuts it; a 300 s stop counts in the time; a run keeps `5k` to `marathon`. `bestEffortsForCategory('ride', track)` is not null, `'other'` is null. `buildPersonalBests` for a ride gives the four ride distances, `kind: 'segment'` and `goal: null`. The backfill writes ride distances for a ride and run distances for a run. The repository filters by the given category. The controller refuses a missing sport.
- [ ] **Step 2: Run `pnpm test packages/bff/src/modules/training`.** Expected: those tests fail.
- [ ] **Step 3: Implement**, with `sport: 'run'` in the web callers.
- [ ] **Step 4: Run `pnpm test packages/bff apps/web/src/modules/dashboard`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: find the records of a ride`.

### Task 2: Four weeks, speed and heart rate of the rides

**Files:** `types/progress.ts`, `helpers/build-run-volume.helper.ts` (renamed `build-sport-volume.helper.ts`), new `helpers/build-sport-progress.helper.ts`, `helpers/build-run-progress.helper.ts`, new `services/get-ride-progress.service.ts`, new `controllers/get-ride-progress.controller.ts`, `training.router.ts`, `repositories/activities.repository.ts`, their tests, and the web files that read the renamed fields.

**Produces:**

- `VolumeTotalsDTO.sessions` (was `runs`), `VolumePeriodDTO.activeWeeks` (was `weeksWithRuns`), `hasSessions` (was `hasRuns`). `runsWithHeartRate` stays, only in the run volume.
- `SportBucketDTO = VolumeTotalsDTO & { start, avgHrBpm, fourWeekAverage }`; `RunBucketDTO` adds `paceSecPerKm` and `zones`.
- `SportProgressDTO = { range, granularity, hasSessions, buckets: SportBucketDTO[], volume: SportVolumeDTO, totals: VolumeTotalsDTO }`, returned by `training.getRideProgress({ range })`.
- `buildSportProgress({ activities, today, range, firstActivityDate }): SportProgressDTO`, used by `buildRunProgress` too.
- `selectFirstActivityDate(supabase, userId, sport)`; `selectRidesInRange` also returns `avgHr`.

- [ ] **Step 1: Failing tests** for `buildSportProgress` (weeks, totals, four-week average, time-weighted heart rate, `hasSessions`), `getRideProgress` (reads rides only, from three weeks before the range) and its controller.
- [ ] **Step 2: Run them.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement**, moving the shared part out of `buildRunProgress`, and rename the fields where `pnpm check` points.
- [ ] **Step 4: Run `pnpm test packages/bff apps/web/src/modules/dashboard` and `pnpm check`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: add the ride progress query`.

### Task 3: Cards that take the sport

**Files:** `apps/web/src/modules/dashboard/progress/` (new `sport-copy.ts`, `volume-trend-utils.ts`, `progress-utils.ts`, `progress-hero.tsx`, `four-weeks-summary.tsx`, `week-summary.tsx`, new `heart-rate-card.tsx`, `run-progress-view.tsx`), `personal-bests/` (`personal-bests-utils.ts`, `personal-bests-card.tsx`, `personal-bests.tsx`) and their tests.

**Produces:**

- `SPORT_COPY: Record<EnduranceSport, { session, sessions, sessionsLabel, didIt }>`: `run, runs, Runs, Ran` and `ride, rides, Rides, Rode`.
- `volumeChange(volume, metric, sport)`, `weeklyText(volume, metric, sport)`, `currentWeekText(week, metric, sport)`, `fourWeeksSummary(volume, metric, sport)`, `emptyRangeText(range, hasSessions, sport)`.
- `averageSpeed({ distanceKm, movingTimeS }): string | null`, `speedSummary(totals, range)`.
- `ProgressHero({ data: SportProgressDTO, sport })`, `ProgressHeroLoading({ sport })`, `HeartRateCard({ buckets, granularity })`, `PersonalBests({ range, sport })`, `PersonalBestsCard({ data, range, sport, isPreviousRange })`, `PersonalBestsCardLoading({ sport })`.

- [ ] **Step 1: Failing tests** for the ride copy: "Rode in 3 of 4 weeks", "No recorded rides from", "Your first ride here is from", "This week so far: no recorded rides", the tab "Rides", the stat "Avg speed" with `21.3 km/h`; in the records, "In a ride, 12 Dec 2026", "See the ride", "Ride the full distance to see it here.", the speed in the tile and in the readout, and no "No goal set". "Upload a ride to see your speed." without any ride.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `pnpm test apps/web/src/modules/dashboard`.** Expected: PASS, with the copy assertions of the Run tab unchanged.
- [ ] **Step 5: Commit** `feat: let the running cards show rides`.

### Task 4: The Bike tab

**Files:** new `progress/ride-progress-view.tsx`, `progress/ride-progress.tsx`, `triathlon/bike-tab.tsx`, `triathlon/overview-tab.tsx`, `app/(app)/dashboard/page.tsx`, the invalidations in `upload-activity.tsx`, `use-zepp-sync.ts`, `use-clear-zepp-activities.ts` and `invalidate-race-queries.ts`; new `get-next-race` service, controller and helper. Delete `triathlon/bike-hero*.ts(x)`, `triathlon/use-triathlon-progress.ts`, the `get-triathlon-progress` service, controller and helper, `weeksAtGoal` and the goal line of `SelectableBarChart`.

**Produces:** `training.getNextRace(): NextRaceDTO | null`.

- [ ] **Step 1: Failing tests.** The Bike tab shows `personal-bests`, `progress-hero`, `speed-chart`, `recent-rides` and `heart-rate-chart` in that order, reads only ride queries, has no `zone-chart`, shows each loading card, keeps the records when the progress fails and the reverse, and has the ride empty state. The Overview reads `getNextRace`. An upload, a Zepp sync and a Zepp clear invalidate `getRideProgress`; a race change invalidates `getNextRace`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Update the specs**: `dashboard-progress.md`, `ux-design.md`, `manual-upload.md`, `zepp.md`, `architecture.md`, `database.md`, the status of this spec and the row in `tech-specs/README.md`.
- [ ] **Step 5: Run `pnpm fmt`, `pnpm check`, `pnpm knip` and `pnpm test`.** Expected: all pass, 0 em-dashes added.
- [ ] **Step 6: Commit** `feat: give the Bike tab the cards of the Run tab`.

### Task 5: See it

- [ ] Render both tabs with the compiled styles at 375, 1024 and 1308 px: nothing leaves a card, no text is cut.
- [ ] Review the whole branch against the spec and the Review Focus, and fix what matters with a failing test first.
