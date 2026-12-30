# Web module folders

Status: approved on 2026-12-30.

## Intent

Every module in `apps/web/src/modules` kept its components, hooks, utils and constants in one flat folder. Files are
now grouped by kind, so a reader finds them without scanning the whole module. Nothing changes for the athlete.

## Structure

| Folder          | Holds                                                                                          | File name              |
| --------------- | ---------------------------------------------------------------------------------------------- | ---------------------- |
| `components/`   | Every `.tsx` file                                                                              | `<name>.tsx`           |
| `hooks/`        | Hooks, with the zod schema and `FormValues` of a form hook                                     | `use-<name>.ts`        |
| `utils/`        | Pure functions: format, calculate, map                                                         | `<theme>.utils.ts`     |
| `helpers/`      | Code with effects or tied to a framework: requests, cache, cookies, browser APIs, `notFound()` | `<name>.ts`            |
| `constants/`    | Labels, configuration, fixed values, URL parsers                                               | `<theme>.constants.ts` |
| `__fixtures__/` | Test data and test setup used by the tests of more than one folder or module                   | `<name>.ts`            |

- A module has only the folders it needs, and no source file at its root.
- Tests live in a `__tests__/` inside the folder of the file they cover (`hooks/__tests__/use-race-form.test.ts`).
- A file that mixed shared labels with functions is split. A constant used only by the functions of one utils file stays there.
- The areas of the dashboard are modules of their own, next to `dashboard`: `dashboard-personal-bests`,
  `dashboard-progress` and `dashboard-triathlon`. No module is nested inside another.
- `dashboard-progress/components` is also split by theme: `run/`, `ride/`, `strength/` and `shared/`.

## Approaches

- **By kind, tests beside each kind (chosen by the athlete).** One rule for every module.
- **One `__tests__/` per module.** Fewer folders, but tests sit far from the code. Rejected in review.
- **No `helpers/`.** One folder less, but effects would hide among pure functions.

- **Dashboard areas nested in `dashboard`.** Built first, then replaced by sibling modules: `progress` alone had 65
  files and other modules already used it.

## Non-goals

The dashboard modules still import each other (`dashboard` renders `dashboard-triathlon`, which uses `dashboard`).
Separating them changed paths only; removing those dependencies is not part of this initiative.

No behavior, copy, component or public API changes. `packages/bff` and `apps/sync-engine` keep their layout.
