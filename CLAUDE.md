@AGENTS.md

# Project Conventions

Roxcoach is a training coach for endurance and strength athletes. Specs in `tech-specs/` are binding. Before touching a module, read
`tech-specs/core/<module>.md` (start from `tech-specs/README.md` and `tech-specs/core/architecture.md`), and update that spec
in the same change when behavior, data or contracts change.

- `tech-specs/core/`: one spec per module, always kept current.
- `tech-specs/initiatives/YYYY-MM-DD-<topic>/`: one folder per initiative, holding its `tech-spec.md` (when the
  initiative has its own design doc) and its `implementation-plan.md`. An implemented initiative stays binding together
  with the core specs it amends. Add each new one to the initiatives table in `tech-specs/README.md`.

## General Rules

- ALL code, identifiers, comments, cache keys, error tags and enum values are in English. UI copy is English too.
- Use `pnpm` always. Do not start a dev server unless explicitly asked. Never run vitest directly: use `pnpm test`.
- NEVER use em-dashes in anything: code, comments, UI copy, docs, commit messages. Use commas, colons, parentheses or separate sentences.
- shadcn components use `base-ui`, NEVER Radix.
- Types are declared at the top of the file, never in the middle.
- Comments are forbidden by default: see [Comments](#comments-forbidden-by-default).
- Nothing is pushed and no secrets are committed: `.env*` is git-ignored, only `.env.example` is tracked.
- Every commit passes the pre-commit hook (`pnpm fmt`, `pnpm check`, `pnpm knip`). Run `pnpm test` before committing.

## Comments: forbidden by default

Almost every comment is forbidden. Code explains itself through names: every function, constant, helper, hook,
component, type and variable is named so a reader knows what it is and what it does without a comment. If code seems to
need a comment, rename it, extract a well-named function or constant, or restructure it instead.

A comment is allowed only for:

- An edge case the code cannot show: a platform or browser quirk, a library workaround, an API that behaves in a
  surprising way.
- An important decision worth recording: a business rule, a trade-off, or why the obvious approach was not taken.

Never write a comment that:

- Restates a name, a signature or the next line.
- Narrates JSX markup or explains a style choice (for example "a real button so it is easy to tap").
- Says where a type, value or file lives, or who uses it.
- Documents a function, constant or prop whose name and type already say it.

```ts
// Wrong: the name already says it
// The toast of a query that sets no `meta.errorMessage` (typed in `src/types/query-meta.d.ts`).
const FALLBACK_QUERY_ERROR_MESSAGE = 'Could not load your data.'

// Correct
const FALLBACK_QUERY_ERROR_MESSAGE = 'Could not load your data.'
```

When in doubt, delete the comment. Lint-disable comments always keep their reason after `--`.

## Superpowers skills

These preferences override the default paths of the superpowers skills (brainstorming, writing-plans and the rest):

- Design docs and specs go in `tech-specs/initiatives/YYYY-MM-DD-<topic>/tech-spec.md`. Never create `docs/` or `docs/superpowers/`.
- Implementation plans go in the same folder as `implementation-plan.md` (a core-spec-only initiative gets a folder with
  just the plan).
- A plan names its spec by its `tech-specs/` path.

## Imports: ALWAYS use the aliases

Never use relative imports (`./`, `../`) for anything under a workspace `src/`.

- Domain code (`packages/bff/src`, the `@roxcoach/bff` package): `@roxcoach/bff/...`, inside the package and from the apps.
- The web's own code (`apps/web/src`): `@/...`.
- The sync engine's own code (`apps/sync-engine/src`): `@sync-engine/...`.
- Env presets (`packages/env/src`, the `@roxcoach/env` package): `@roxcoach/env/...`.

```tsx
// Wrong
import { getSession } from './get-session'
// Correct
import { getSession } from '@roxcoach/bff/modules/auth/services/get-session.service'
```

## Code placement

Ownership follows usage.

| Consumers              | Where it lives                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Frontend and `bff`     | `packages/bff/src/core/{constants,helpers,utils}/<theme>.<kind>.ts`, one per theme |
| 2+ frontend modules    | `apps/web/src/lib/constants.ts`, `apps/web/src/lib/formatters.ts`                  |
| A single module        | Its own `utils/`, `helpers/` or `constants/` folder (see [Module folders](#module-folders)) |

- `packages/bff` never imports from `apps/web` (`@/lib`, `@/modules`, `@/components`, `@/hooks` or `@/app`). Anything the frontend and `bff` both need goes in `packages/bff/src/core/`, and those files must stay importable from client components (no `server-only`, except `core/db/server.ts`).
- Never duplicate a formatter: read `packages/bff/src/core/utils/formatters.utils.ts`, `apps/web/src/lib/formatters.ts` and the module's own `utils/` first.
- Formatters are pure and null-safe, and their name says what they format and how.

## Backend (`packages/bff/src`)

Controller to service to (repository | processor | helper). Full layout in `tech-specs/core/architecture.md`.

- **Controller** (`controllers/<name>.controller.ts`): thin tRPC binding with a zod input, `runEffect(...)` and an exhaustive `Match.tag` error map. One file per route exporting exactly one constant `<NAME>_PROTECTED_CONTROLLER` or `<NAME>_PUBLIC_CONTROLLER`. No business logic, no Supabase access.
- **Service** (`services/<name>.service.ts`): exported `Effect.fn('name')` function on Effect v4. Creates the Supabase client (publishable or service-role key) and passes it to repositories.
- **Repository** (`repositories/<table>.repository.ts`): exported `Effect.fn` functions, one file per table, never imported across modules. First parameters are `supabase` then `userId`. Every query filters by `user_id` and every insert sets it, even when RLS also enforces it. Check both the `Effect.tryPromise` catch and the returned `error`.
- **Router** (`<module>.router.ts`): the only files that `import 'server-only'`. `packages/bff/src/trpc/router.ts` composes module routers by namespace.
- **Errors**: `Data.TaggedError` classes in `packages/bff/src/lib/errors.ts`, each with `cause: unknown` and `error_hash: ErrorCode`. Codes live in `packages/bff/src/lib/error-codes.ts`.
- Use `return yield*` when failing. Never use try/catch inside `Effect.gen`.
- `protectedProcedure` guarantees `ctx.user`. Never map `UnauthenticatedError` or `GetUserError` in a controller `Match`.
- Cross-module imports only through `services/` or `processors/`.
- Effect v4 translations: `Effect.catchAll` / `Effect.orElse` become `Effect.catch`, `Effect.catchAllCause` becomes `Effect.catchCause`, `Effect.fork` becomes `Effect.forkChild`, `Effect.zipRight` becomes `Effect.andThen`, `Either` / `Effect.either` become `Result` / `Effect.result`. `Cause` is a flat `cause.reasons` array.

## Sync engine (`apps/sync-engine`)

Effect program with two entry points, each launched with `NodeRuntime.runMain(Layer.launch(...))`: `main.ts` serves the enqueue API, health, Bull Board and the API docs; `worker.ts` runs the BullMQ workers of the Lyfta and Zepp syncs. Full layout in the "Background tasks" section of `tech-specs/core/architecture.md`.

- **Layout by process**: `api/` holds what only the HTTP process runs, `worker/` what only the worker runs, and `shared/` what both import (`redis.ts`, the queue contract `sync-queue.ts` with the queue names, job name, job options and backoff, and `release-or-log.ts`). `api/` and `worker/` never import each other, and `shared/` imports neither. Each error class lives in the file of the service that raises it.
- **HTTP** (`api/`): the API is declared with `effect/http-api` in `api/sync-api/sync-api.ts` (endpoints, Schema payloads, declared errors with their statuses) and implemented in `sync-api-handlers.ts` next to it. Handlers are thin like controllers: call one service (`SyncQueues`, `RedisPing`), map its failure to a declared error. No business logic. Cross-cutting checks are `HttpApiMiddleware` (`bearer-auth.ts`, `known-sync-provider.ts`, also in `api/sync-api/`); Bull Board (a Hono app) and the docs page sit in `api/admin/` behind `basic-auth.ts`. `api/routes.ts` composes the routes.
- **Contract**: the status codes are the contract (202 `{ jobId }`, 401, 404, 400, 503; health 200 / 503). Error bodies are whatever the declared HttpApi errors encode to, not `{ error: '<code>' }`: the web reads only the status and `jobId`.
- **Services**: every dependency is a `Context.Service` with a live layer (`HttpConfig`, `WorkerConfig`, `RedisConnection`, `RedisPing`, `SyncQueues`, `SyncWorkerFactory`). Resources (the Redis connection, the queues, the workers) are acquired with `Effect.acquireRelease`, so shutdown releases them in reverse order. Secrets are `Redacted<string>`.
- **Jobs** (`worker/jobs/<provider>.job.ts`): bindings like controllers. They wire the module's sync, finish service, permanent error classifier and `*_SYNC_FAILED` code into `runSyncJob` (`packages/bff/src/sync-jobs/`). No business logic, no Supabase access. `worker/sync-workers.ts` turns them into scoped BullMQ workers.
- Domain code stays in `packages/bff`. `runSyncJob` imports no queue library; among the job bindings only `worker/jobs/sync-job-binding.ts` knows BullMQ (the provider bindings `lyfta.job.ts` and `zepp.job.ts` do not).
- Build guard: `build.mjs` (esbuild) fails when the bundle reaches `next`, `react` or `react-dom`. Code the worker runs uses `createDBAdminClient` and `persistLog`, never `createDBServerClient` or `Logger`.
- Config: `HttpConfig` (`api/http-config.ts`) and `WorkerConfig` (`worker/worker-config.ts`) are built from the `sync-engine-http` and `sync-engine-worker` presets of `@roxcoach/env`; every variable is listed in the root `.env.example`. The web reaches the sync engine only through `enqueueSync` (`packages/bff/src/lib/sync-api-client.ts`).
- Tests: `// @vitest-environment node` first line. HTTP is driven in memory through `HttpRouter.toWebHandler` with `new Request(...)`, and services are replaced by fake layers (`Layer.succeed` for the config, the queues and the Redis ping; a fake `SyncWorkerFactory` and `RedisConnection` for the worker layers). Tests never need a running Redis and never mock modules.

## Database and auth

- Every Supabase client is created with `db: { schema: 'roxcoach' }`. Nothing is created in the `public` schema (the Supabase project is shared with another app). The one exception is `public.logs`, the log table shared with the other app: it is told apart by its `project` column (`'roxcoach'` for our rows), only the service-role client touches it, and only the logger module and the logs page code use a client on the `public` schema.
- Access flag is exactly `app_metadata.roxcoach === true` (strict boolean). Admin flag (admin-only pages such as `/logs`) is exactly `app_metadata.roxcoach_admin === true` on top of it, checked by `isRoxcoachAdmin` and enforced by `adminProcedure` and `ADMIN_PATHS` in the proxy.
- Table names are never string literals: use `DbTables` (`PublicDbTables.LOGS` for `public.logs`) from `packages/bff/src/core/db/tables.ts`, and give every new table a member. No `const TABLE = '...'` in a repository.
- Every column list of a `select()` goes through `selectColumns(DbTables.X, [...])` (`packages/bff/src/core/db/columns.ts`) so a column that does not exist fails the build. Always do this when touching a repository. Selects with joins or `*` are the only exception.
- `packages/bff/src/core/db/database.types.ts` is generated, never edited. Run `pnpm db:types` in the same change as every migration (`db/tests/database-types.test.ts` fails when it is stale).
- Login failure shows one generic message for a wrong password and for an account without the flag: "Invalid email or password".
- Secrets, tokens and passwords never reach logs or error payloads.
- Read `tech-specs/core/database.md` and `tech-specs/core/auth-security.md` before touching schema, RLS or auth.

## Env

Server variables are declared and validated in `packages/env/src/` (`@roxcoach/env`, `@t3-oss/env-core`), one preset per theme (`<theme>.env.ts` exporting `create<Theme>Env(source)` and `<Theme>Env`, the instance built from `process.env`); import the narrowest preset that holds what you read. The two sync engine presets, `sync-engine-http` and `sync-engine-worker`, are factory-only (`createSyncEngineHttpEnv`, `createSyncEngineWorkerEnv`, no eager `<Theme>Env`): their config layers (`HttpConfigLive`, `WorkerConfigLive`) call the factory with `process.env` when the layer is built, so importing them never validates the env. Client variables stay in `apps/web/src/env/client.ts` (`@t3-oss/env-nextjs`). Never read `process.env` anywhere else. Local values live in one place, the repository root: `.env`, overridden by `.env.local`. `apps/web/next.config.ts` loads them with `process.loadEnvFile`, the sync engine's `dev:*` scripts with `--env-file-if-exists`, and the `tools/` scripts with `loadEnvConfig`; never add a `.env` file inside an app. Add every new variable to the root `.env.example`, in the group of the processes that read it, and to the tables in `tech-specs/core/architecture.md`.

## Frontend

### Module folders

Files in `apps/web/src/modules/<feature>/` are grouped by kind, never loose at the module root. Create only the folders the module needs.

- `components/`: every `.tsx` file.
- `hooks/`: `use-<name>.ts`.
- `utils/`: pure functions, `<theme>.utils.ts`.
- `helpers/`: code with effects or tied to a framework (requests, cache, cookies, browser APIs), `<name>.ts`.
- `constants/`: labels, configuration and URL parsers, `<theme>.constants.ts`.
- Tests go in a `__tests__/` inside the folder of the file they cover (`hooks/__tests__/use-race-form.test.ts`). Test data shared by several folders or modules goes in `__fixtures__/` at the module root.
- Never nest a module inside another: an area that grows becomes a sibling with a prefix (`dashboard-progress`, `dashboard-triathlon`). A `components/` folder that grows too long is split by theme (`run/`, `ride/`, `strength/`, `shared/`).

### Props: ALWAYS a named `type Props`

```tsx
type Props = { title: string }

export function Card({ title }: Props) {}
```

### Styling

- Merge classes with `cn()` from `@/lib/utils`, never template literals or concatenation.
- Use semantic tokens (`text-primary-foreground`, `bg-primary`, `text-muted-foreground`), never `text-white`, `bg-black`, `text-gray-*`.

### Next.js page and layout props

Use only the generated helpers, never hand-written `params` / `searchParams` types. The string is the route path relative to `apps/web/src/app/`, without the filename.

```tsx
type Props = PageProps<'/dashboard/[id]'>
type Props = LayoutProps<'/dashboard'>
```

### Errors: ALWAYS an error toast, never inline

- Every error (a query that fails to load, a mutation that fails, a sign-in or sign-up that fails, a dialog action that fails, a coach request that fails or hits its limit) is shown with `toast.error(...)` from `sonner`, never as text or a block in the layout.
- No inline error messages, no `role="alert"` error blocks, no "Try again" / "Retry" buttons, no `text-destructive` error copy. A part of the page whose data failed to load simply renders nothing (or keeps its last data).
- Query load errors are toasted globally, once, by the `QueryCache` `onError` in the provider (`makeQueryClient`, `apps/web/src/providers/query-client.ts`), with the query hash as toast id. A query sets its copy with `meta: { errorMessage }` in its options (typed in `apps/web/src/types/query-meta.d.ts`); without it the toast says "Could not load your data.". Never toast a query error by hand. Mutations toast in their own handlers.
- The only inline errors allowed are form field validation messages (`FormMessage` under the field they belong to).

### Dialogs and drawers: ALWAYS the shared components

- To confirm an action (delete, cancel, disconnect, a short yes/no or a one-field prompt) use `ConfirmDialog` (`apps/web/src/components/ui/confirm-dialog.tsx`). It is a popup on desktop and the `DrawerFormLayout` drawer on mobile. Pass `form` when it holds a field.
- For forms in a drawer use `DrawerFormLayout` (`apps/web/src/components/ui/drawer-form-layout.tsx`) inside `Drawer` + `DrawerContent`.
- NEVER compose the base `Dialog*` or `Drawer*` primitives directly in a module to build a new dialog or sheet. If neither shared component fits, extend it instead of bypassing it. The only code that may use the primitives is `apps/web/src/components/ui/` itself.

### Forms (react-hook-form + shadcn)

Logic lives in a hook, UI in the component.

- Hook file `hooks/use-<name>.ts` in the component's module. The zod schema and `FormValues` type live in the hook file.
- Use `zodResolver` with `useForm<FormValues>`.
- The component uses the shadcn `Form` with `FormField` + `FormControl` + `FormMessage`, never raw inputs outside that pattern.
- Select with react-hook-form: `value={field.value}` and `onValueChange={field.onChange}`.

## Lyfta

`mocks/lyfta_mock.json` is a real response of `GET /workouts` from the Lyfta personal API (personal
data anonymized). It is the source of truth for the payload shape.

- Before touching anything in the Lyfta integration (`packages/bff/src/modules/lyfta`, the Lyfta import in
  the `training` module, `tech-specs/core/lyfta.md`), read this mock first.
- Before using a Lyfta field that is not imported yet, check that it exists in the mock and how it
  looks (types, string numbers, empty strings, comma separated lists). Never invent or assume a
  field. If it is not in the mock, ask the user for a real sample instead of guessing.
- When a real payload shows something the mock does not (a new field or format), update the mock
  in the same change and document the finding in `tech-specs/core/lyfta.md`.

## Zepp

`mocks/zepp_history_mock.json`, `mocks/zepp_detail_mock.json` (a run) and
`mocks/zepp_ride_detail_mock.json` (an outdoor ride) are real responses of the Zepp (Amazfit) cloud
API, anonymized. The API is not public, so they are the source of truth for the payload shape.

- Before touching anything in the Zepp integration (`packages/bff/src/modules/zepp`, the Zepp import in the
  `training` module, `tech-specs/core/zepp.md`), read the mocks first.
- Never invent or assume a field. If a field or workout type is not in a mock, ask the user for a
  real sample instead of guessing.
- When a real payload shows something the mock does not, update the mock in the same change and
  document the finding in `tech-specs/core/zepp.md`.

## Tests

- Unit tests (`pnpm test`, vite-plus) cover pure logic and services with a fake Supabase client. Knip treats test files as usage.
- Every element used in tests carries a `data-testid`. Locate by test id only: never by role, label, text, placeholder, CSS, tag or id. Verify copy with `getByTestId(...)` plus `toHaveText` / `toContainText`.
- Never mock modules in application tests when a fake dependency can be passed in.
