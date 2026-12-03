# Chill Run Type Implementation Plan

**Goal:** A run between the short and the long thresholds that is not fast is a chill run, not a
long run. Only runs over the long run threshold are long. The thresholds and the fast pace stay the
athlete's own (Goals page); the defaults become 1 km and 7 km (were 3 and 6), the pace stays 5:00/km
(`DEFAULT_RUN_TYPE_RULES` and the `weekly_goals` column defaults).

**Rule** (`classifyRun`, twin of `roxcoach.classify_run_default`):

- under `shortRunMaxM`, or no positive distance or time: no type;
- over `longRunMinM`: `long`;
- otherwise faster than `fastPaceSPerKm`: `fast`;
- otherwise: `chill` (it was `long`).

**Specs amended:** `tech-specs/core/database.md` (enum, function, migrations),
`tech-specs/core/athlete-races.md` (rule), `tech-specs/core/manual-upload.md`,
`tech-specs/core/coach-chat.md`, `tech-specs/core/ux-design.md`, `tech-specs/core/dashboard-progress.md`.

## Tasks

### Task 1: Database

- [x] `0032_chill_run_type.sql`: `alter type roxcoach.run_type add value if not exists 'chill'`,
      alone, like `0031` (Postgres refuses a new enum value before the commit).
- [x] `0033_classify_chill_runs.sql`: the `weekly_goals` defaults become 1000 m and 7000 m (the
      pace stays 300 s/km); `classify_run_default()` uses them and returns `chill` instead of the
      last `long`; every live run typed by the rules is classified again with the athlete's rules,
      or the new defaults without a `weekly_goals` row. Runs typed by hand keep their type.
- [x] `pnpm db:types`.
- [x] Tests: the migration list, `classify_run_default` cases, the new column defaults, the
      backfill (own rules, default rules, by hand, short, fast, over the threshold).

### Task 2: Classification and the run type control

- [x] `RUN_TYPES` gets `chill`; `classifyRun` returns it; the `setRunType` input accepts it.
- [x] `describeRunTypeRules`: "... is fast, otherwise chill."
- [x] `RunTypeControl`: a "Chill run" option.
- [x] Weekly goals: the long runs goal counts only `long`, so a chill run no longer counts as a
      long run.
- [x] Tests: classifier, rule summary, reclassify, `setRunType`, the control.

### Task 3: Chill runs goal

- [x] `0034_chill_runs_goal.sql`: `weekly_goals.chill_runs_per_week` smallint, 1 to 7, null = no
      goal (like `fast_runs_per_week`).
- [x] `WeeklyGoals.chillRunsPerWeek` through the repository, the `saveWeeklyGoals` input,
      `validateWeeklyGoals` and the Goals form ("Chill runs per week", `goals-chill-runs`).
- [x] `computeWeeklyGoalProgress` counts `chill` runs (`chillRuns`); the dashboard card shows a
      "Chill runs" row after "Fast runs" in running and ironman mode; the coach context adds
      `Chill runs: N of M done`.
- [x] Tests: the column check, validation, form, progress, card and coach context.

### Task 4: Specs and checks

- [x] Core specs, this plan, the initiatives table.
- [x] `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`.
