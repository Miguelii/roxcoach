# Web Module Folders Implementation Plan

**Goal:** Group the files of every web module by kind, with no behavior change.

**Architecture:** Files move with `git mv` from an explicit old to new path map, and every `@/modules/...` specifier is
rewritten from the same map. Mixed files are split by hand afterwards.

**Spec:** `tech-specs/initiatives/2026-12-30-web-module-folders/tech-spec.md`

## Global Constraints

- Imports use the `@/modules/...` alias, never relative paths.
- The number of passing tests stays at 3383 in 362 files, plus any file created by splitting a test.

## Review Focus

- Tests that read files relative to `import.meta.url` (`map-worker`, `pcm-worklet`): the depth changes with the move.
- `vi.mock('@/modules/...')` and dynamic `import('@/modules/...')`: the specifier must follow the file, or the mock silently stops applying.

## Tasks

- [x] **1. Move and rewrite.** Move every module file and rewrite its specifiers across `apps/web/src`.
- [x] **2. Split mixed files.** `races/utils.ts` (labels to `race.constants.ts`), `activity/strength-utils.ts` (`RECORD_LABELS`, `DENSITY_HINT` to `strength.constants.ts`), `compare-runs/constants.ts` (`comparedIds`, `compareRunsHref` to `compare-params.utils.ts`), `dashboard/utils.ts` (`rememberDashboardMode` to `helpers/remember-dashboard-mode.ts`, with its test).
- [x] **3. Split the dashboard areas.** Move `dashboard/{personal-bests,progress,triathlon}` to `dashboard-personal-bests`, `dashboard-progress` and `dashboard-triathlon`.
- [x] **4. Update docs.** Paths in `tech-specs/core`, the frontend layout in `architecture.md`, the placement rules in `CLAUDE.md`, the initiatives table.
- [x] **5. Verify.** `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test` and a production build of the web.
